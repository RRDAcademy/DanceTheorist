import AuthorAvatar from './AuthorAvatar';

export type AuthorInfo={created_at?:string;author_name?:string;author_photo_url?:string;author_photo_preview?:string;published_at?:string;published_date?:string;published_time?:string;display_timezone?:string};
export default function ArticleByline({article}:{article:AuthorInfo&{status?:string;category_name?:string}}) {
  return <div className="article-byline">
    <AuthorAvatar src={article.author_photo_url} preview={article.author_photo_preview} name={article.author_name||'Author'}/>
    <span className="author-name">{article.author_name||'Author'}</span>
    {article.published_date&&<><span aria-hidden="true">·</span><time dateTime={article.published_at} title={article.display_timezone||'Africa/Johannesburg'}>{article.published_date}{article.published_time&&<> · {article.published_time} SAST</>}</time></>}
    {!article.published_date&&article.created_at&&<><span aria-hidden="true">·</span><time dateTime={article.created_at}>Drafted {new Intl.DateTimeFormat('en-GB',{dateStyle:'short',timeStyle:'short',timeZone:'Africa/Johannesburg'}).format(new Date(article.created_at))} SAST</time></>}
    {article.category_name&&<span className="article-byline-category">{article.category_name}</span>}
    {article.status&&<span className={'article-status status-'+article.status}>{article.status}</span>}
  </div>;
}
