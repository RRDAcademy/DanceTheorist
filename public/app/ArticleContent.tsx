import {renderYouTubeFigures} from '../../shared/youtube';
type Article={body:string;};
export default function ArticleContent({article}:{article:Article}){return <div className="article-content rich-document" dangerouslySetInnerHTML={{__html:renderYouTubeFigures(article.body)}}/>}
