import AuthorAvatar from './AuthorAvatar';
import Link from 'next/link';

export type AuthorInfo={author_name?:string;author_photo_url?:string;author_photo_preview?:string;published_at?:string;published_date?:string;published_time?:string;display_timezone?:string;category_name?:string;category_slug?:string};
export default function ArticleByline({article}:{article:AuthorInfo}) {
  return <div className="article-byline">
    <AuthorAvatar src={article.author_photo_url} preview={article.author_photo_preview} name={article.author_name||'Author'}/>
    <span className="author-name">{article.author_name||'Author'}</span>
    {article.published_date&&<time className="article-byline-date" dateTime={article.published_at} title={article.display_timezone||'Africa/Johannesburg'}>
      <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round"><rect x="3" y="5" width="18" height="16" rx="2"/><path d="M16 3v4M8 3v4M3 11h18"/></svg>
      {article.published_date}
    </time>}
    <span className="article-byline-category"><svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round"><path d="M20.6 13.4 13.4 20.6a2 2 0 0 1-2.8 0L3 13V4h9l8.6 6.6a2 2 0 0 1 0 2.8Z"/><circle cx="7.5" cy="8.5" r="1"/></svg>{article.category_slug?<Link href={'/categories/'+article.category_slug}>{article.category_name||'Reflections'}</Link>:article.category_name||'Reflections'}</span>
  </div>;
}
