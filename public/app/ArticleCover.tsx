import ProgressiveImage from '../../shared/ProgressiveImage';
export type CoverMedia={id:number;url:string;preview?:string;alt:string;content_type:string;is_cover:boolean};
export default function ArticleCover({media=[]}:{media?:CoverMedia[]}){const cover=media.find(m=>m.is_cover&&m.content_type.startsWith('image/'))||media.find(m=>m.content_type.startsWith('image/'));return cover?<ProgressiveImage className="article-cover" src={cover.url} preview={cover.preview} alt={cover.alt||''} loading="lazy"/>:<span className="article-cover article-cover-placeholder" aria-hidden="true">DT</span>}
