import BackButton from '../../../BackButton';
import ArticleByline from '../../../ArticleByline';
import ArticleContent from '../../../ArticleContent';
import StoryInteractions from '../../../StoryInteractions';
import PublicNav from '../../../PublicNav';
import {notFound, permanentRedirect} from 'next/navigation';

type Params=Promise<{id:string;slug:string}>;

export default async function Page({params}:{params:Params}) {
  const {id,slug}=await params;
  if(!/^[1-9]\d*$/.test(id))notFound();

  const response=await fetch(
    `${process.env.BACKEND_URL||'http://127.0.0.1:8002'}/api/public/stories/${encodeURIComponent(id)}/?published=1`,
    {cache:'no-store'},
  );
  if(response.status===404)notFound();
  if(!response.ok)throw Error('Unable to load story');
  const article=await response.json();

  // Resolve the redirect before rendering so old slugs receive an HTTP 308.
  if(id!==String(article.id)||slug!==article.slug) {
    permanentRedirect(`/stories/${article.id}/${article.slug}`);
  }

  return <><PublicNav/><main className="article-page"><article className="public-article">
    <div className="article-title-row"><BackButton/><h1>{article.title}</h1></div>
    <ArticleByline article={article}/>
    <ArticleContent article={article}/>
    {article.references&&<section><h2>References</h2><p style={{whiteSpace:'pre-wrap'}}>{article.references}</p></section>}
    <StoryInteractions articleId={article.id}/>
  </article></main></>;
}
