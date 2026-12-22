import Link from 'next/link';
import StoryPreview from './StoryPreview';
import AuthorAvatar from './AuthorAvatar';
import ArticleCover,{type CoverMedia} from './ArticleCover';

export type StorySummary={
  id:number;
  title:string;
  slug:string;
  excerpt:string;
  opening_text?:string;
  author_name?:string;
  author_photo_url?:string;
  published_at?:string;
  published_date?:string;
  category_name?:string;
  media?:CoverMedia[];
};

export default function StoryCard({article}:{article:StorySummary}) {
  const href=`/stories/${article.id}/${article.slug}`;
  return <section className="card story-card">
    <Link className="story-card-cover" href={href} aria-label={'Read '+article.title}>
      <ArticleCover media={article.media}/>
    </Link>
    <div className="story-card-byline">
      <span className="story-card-author">
        <span aria-hidden="true"><AuthorAvatar src={article.author_photo_url} name={article.author_name||'Author'}/></span>
        <span>{article.author_name||'Author'}</span>
      </span>
      {article.published_date&&<span className="story-card-date">
        <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round"><rect x="3" y="5" width="18" height="16" rx="2"/><path d="M16 3v4M8 3v4M3 11h18"/></svg>
        <time dateTime={article.published_at}>{article.published_date}</time>
      </span>}
      <small>{article.category_name||'Reflections'}</small>
    </div>
    <div className="story-card-copy">
      <h2><Link href={href}>{article.title}</Link></h2>
      <StoryPreview text={article.opening_text||''}/>
    </div>
    <Link className="story-card-read" href={href}>Read article</Link>
  </section>;
}
