import BackButton from '../../../BackButton';
import ArticleByline from '../../../ArticleByline';
import ArticleContent from '../../../ArticleContent';
import PublicNav from '../../../PublicNav';
import {notFound, permanentRedirect} from 'next/navigation';

type Params=Promise<{id:string;slug:string}>;

export default async function Page({params}:{params:Params}) {
  const {id,slug}=await params;
  if(!/^[1-9]\d*$/.test(id))notFound();

  const response=await fetch(
    `${process.env.BACKEND_URL||'http://127.0.0.1:8002'}/api/public/articles/${encodeURIComponent(id)}/?published=1`,
    {cache:'no-store'},
  );
  if(response.status===404)notFound();
  if(!response.ok)throw Error('Unable to load article');
  const article=await response.json();

  // Resolve the redirect before rendering so old slugs receive an HTTP 308.
  if(id!==String(article.id)||slug!==article.slug) {
    permanentRedirect(`/stories/${article.id}/${article.slug}`);
  }

  return <><PublicNav/><main className="article-page"><article className="public-article">
    <div className="article-title-row"><BackButton/><h1>{article.title}</h1></div>
    <p>{article.excerpt}</p>
    <ArticleByline article={article}/>
    <ArticleContent article={article}/>
    {article.media?.filter((media:{content_type:string})=>media.content_type==='application/pdf')
      .map((media:{id:number;url:string;name:string})=><p key={media.id}><a href={media.url}>Download {media.name}</a></p>)}
    {article.references&&<section><h2>References</h2><p style={{whiteSpace:'pre-wrap'}}>{article.references}</p></section>}
  </article></main></>;
}
