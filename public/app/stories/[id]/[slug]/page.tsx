import BackButton from '../../../BackButton';
import ArticleByline from '../../../ArticleByline';
import ArticleContent from '../../../ArticleContent';
import StoryInteractions from '../../../StoryInteractions';
import {notFound, permanentRedirect} from 'next/navigation';
import {cache} from 'react';
import {fetchBackendPublic} from '../../../../lib/backendFetch';
import type {Metadata} from 'next';
import type {AuthorInfo} from '../../../ArticleByline';

type Params=Promise<{id:string;slug:string}>;
type Story=AuthorInfo&{id:number;title:string;slug:string;body:string;references?:string;updated_at?:string;category_name?:string;media?:{id:number;url:string;preview?:string;alt:string;content_type:string;is_cover:boolean}[]};
const publishedStory=cache(async(id:string):Promise<Story>=>{
  if(!/^[1-9]\d*$/.test(id))notFound();
  const response=await fetchBackendPublic(`/api/public/stories/${encodeURIComponent(id)}/?published=1`,{next:{revalidate:3600,tags:['public:story:'+id]}},false);
  if(response.status===404)notFound();
  if(!response.ok)throw Error('Unable to load story');
  return response.json();
});
function storyDescription(body:string,title:string){
  const text=body.replace(/<[^>]*>/g,' ').replace(/&nbsp;|&#160;/gi,' ').replace(/&amp;/gi,'&').replace(/&quot;/gi,'"').replace(/&#39;|&apos;/gi,"'").replace(/&lt;/gi,'<').replace(/&gt;/gi,'>').replace(/\s+/g,' ').trim();
  const excerpt=text.length>160?text.slice(0,157).replace(/\s+\S*$/,'')+'...':text;
  return excerpt||`Read ${title} in the DanceTheorist journal.`;
}

export async function generateMetadata({params}:{params:Params}):Promise<Metadata>{
  const {id,slug}=await params;
  const article=await publishedStory(id);
  if(id!==String(article.id)||slug!==article.slug)permanentRedirect(`/stories/${article.id}/${article.slug}`);
  const cover=article.media?.find(media=>media.is_cover&&media.content_type.startsWith('image/'))||article.media?.find(media=>media.content_type.startsWith('image/'));
  const base=process.env.SITE_URL||'http://localhost:3000';
  const storyUrl=new URL(`/stories/${article.id}/${article.slug}`,base);
  const image=cover?new URL(`/api/media/${cover.id}/share/`,base).toString():undefined;
  const description=storyDescription(article.body,article.title);
  return {title:article.title,description,alternates:{canonical:storyUrl},openGraph:{type:'article',url:storyUrl,title:article.title,description,siteName:'DanceTheorist',...(image?{images:[{url:image,width:1200,height:630,type:'image/jpeg',alt:cover?.alt||article.title}]}:{})},twitter:{card:image?'summary_large_image':'summary',title:article.title,description,...(image?{images:[image]}:{})}};
}

export default async function Page({params}:{params:Params}) {
  const {id,slug}=await params;
  const article=await publishedStory(id);

  // Resolve the redirect before rendering so old slugs receive an HTTP 308.
  if(id!==String(article.id)||slug!==article.slug) {
    permanentRedirect(`/stories/${article.id}/${article.slug}`);
  }

  const base=process.env.SITE_URL||'http://localhost:3000';
  const cover=article.media?.find(media=>media.is_cover&&media.content_type.startsWith('image/'))||article.media?.find(media=>media.content_type.startsWith('image/'));
  const storyUrl=new URL(`/stories/${article.id}/${article.slug}`,base).toString();
  const articleData={
    '@context':'https://schema.org',
    '@type':'BlogPosting',
    headline:article.title,
    description:storyDescription(article.body,article.title),
    url:storyUrl,
    mainEntityOfPage:{'@type':'WebPage','@id':storyUrl},
    author:{'@type':'Person',name:article.author_name||'DanceTheorist'},
    publisher:{'@type':'Organization',name:'DanceTheorist',logo:{'@type':'ImageObject',url:new URL('/logo.png',base).toString()}},
    ...(article.published_at?{datePublished:article.published_at}:{}),
    ...(article.updated_at?{dateModified:article.updated_at}:article.published_at?{dateModified:article.published_at}:{}),
    ...(article.category_name?{articleSection:article.category_name}:{}),
    ...(cover?{image:[new URL(`/api/media/${cover.id}/share/`,base).toString()]}:{}),
  };
  const jsonLd=JSON.stringify(articleData).replace(/</g,'\\u003c');

  return <><script type="application/ld+json" dangerouslySetInnerHTML={{__html:jsonLd}}/><main className="article-page"><article className="public-article">
    <div className="article-title-row"><BackButton/><h1>{article.title}</h1></div>
    <ArticleByline article={article}/>
    <ArticleContent article={article}/>
    {article.references&&<section><h2>References</h2><p style={{whiteSpace:'pre-wrap'}}>{article.references}</p></section>}
    <StoryInteractions articleId={article.id}/>
  </article></main></>;
}
