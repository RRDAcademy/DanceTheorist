import Link from 'next/link';
import StoryPreview from './StoryPreview';
import AuthorAvatar from './AuthorAvatar';
import ArticleCover,{type CoverMedia} from './ArticleCover';
import {rememberJournalPosition} from './journalScroll';

export type StorySummary={
  id:number;
  title:string;
  slug:string;
  opening_text?:string;
  author_name?:string;
  author_photo_url?:string;
  author_photo_preview?:string;
  published_at?:string;
  published_date?:string;
  category_name?:string;
  media?:CoverMedia[];
};

export default function StoryCard({article}:{article:StorySummary}) {
  const href=`/stories/${article.id}/${article.slug}`;
  const rememberPosition=()=>rememberJournalPosition(article.id);
  return <section className="card story-card" id={`journal-story-${article.id}`}>
    <Link className="story-card-cover" href={href} onNavigate={rememberPosition} aria-label={'Read '+article.title}>
      <ArticleCover media={article.media}/>
    </Link>
    <div className="story-card-byline">
      <span className="story-card-avatar" aria-hidden="true"><AuthorAvatar src={article.author_photo_url} preview={article.author_photo_preview} name={article.author_name||'Author'}/></span>
      <span className="story-card-author-name">{article.author_name||'Author'}</span>
      {article.published_date&&<span className="story-card-date">
        <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round"><rect x="3" y="5" width="18" height="16" rx="2"/><path d="M16 3v4M8 3v4M3 11h18"/></svg>
        <time dateTime={article.published_at}>{article.published_date}</time>
      </span>}
      <small className="story-card-category">
        <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round"><path d="M20.6 13.4 13.4 20.6a2 2 0 0 1-2.8 0L3 13V4h9l8.6 6.6a2 2 0 0 1 0 2.8Z"/><circle cx="7.5" cy="8.5" r="1"/></svg>
        <span>{article.category_name||'Reflections'}</span>
      </small>
    </div>
    <div className="story-card-copy">
      <h2><Link href={href} onNavigate={rememberPosition}>{article.title}</Link></h2>
      <StoryPreview text={article.opening_text||''}/>
    </div>
    <Link className="story-card-read" href={href} onNavigate={rememberPosition}>Read story</Link>
  </section>;
}
