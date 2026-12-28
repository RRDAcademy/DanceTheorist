import BackButton from '../../BackButton';
import ArticleByline from '../../ArticleByline';
import ArticleContent from '../../ArticleContent';
import {notFound,redirect} from 'next/navigation';
import {cache} from 'react';
import {fetchBackendPublic} from '../../../lib/backendFetch';
import type {Metadata} from 'next';
import type {AuthorInfo} from '../../ArticleByline';

type Params=Promise<{token:string}>;
type Story=AuthorInfo&{id:number;title:string;slug:string;body:string;references?:string;status:'draft'|'published'|'archived';media?:{id:number;url:string;preview?:string;alt:string;content_type:string;is_cover:boolean}[]};
type PublishedRedirect={published:true;path:string};
const review=cache(async(token:string):Promise<Story|PublishedRedirect>=>{
 if(!/^[A-Za-z0-9_-]{40,180}$/.test(token))notFound();
 const response=await fetchBackendPublic(`/api/public/reviews/${encodeURIComponent(token)}/`,{cache:'no-store'});
 if(response.status===404)notFound();
 if(!response.ok)throw Error('Unable to load this story review.');
 return response.json();
});

export async function generateMetadata({params}:{params:Params}):Promise<Metadata>{
 const {token}=await params;
 const story=await review(token);
 if('published' in story)redirect(story.path);
 return {title:story.title,robots:{index:false,follow:false},referrer:'no-referrer'};
}

export default async function Page({params}:{params:Params}){
 const {token}=await params;
 const story=await review(token);
 if('published' in story)redirect(story.path);
 return <main className="article-page"><article className="public-article">
  <div className="article-title-row"><BackButton/><h1>{story.title}</h1></div>
  <ArticleByline article={story}/>
  <ArticleContent article={story}/>
  {story.references&&<section><h2>References</h2><p style={{whiteSpace:'pre-wrap'}}>{story.references}</p></section>}
 </article></main>;
}
