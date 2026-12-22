import AuthorAvatar from './AuthorAvatar';

export type AuthorInfo={author_name?:string;author_photo_url?:string;published_at?:string;published_date?:string;published_time?:string;display_timezone?:string};
export default function ArticleByline({article}:{article:AuthorInfo}) {
  return <div className="article-byline">
    <AuthorAvatar src={article.author_photo_url} name={article.author_name||'Author'}/>
    <span className="author-name">{article.author_name||'Author'}</span>
    {article.published_date&&<><span aria-hidden="true">·</span><time dateTime={article.published_at} title={article.display_timezone||'Africa/Johannesburg'}>{article.published_date}{article.published_time&&<> · {article.published_time} SAST</>}</time></>}
  </div>;
}
