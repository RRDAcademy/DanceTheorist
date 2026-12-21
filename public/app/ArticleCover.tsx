type Media={id:number;url:string;alt:string;content_type:string;is_cover:boolean};
export default function ArticleCover({media=[]}:{media?:Media[]}){const cover=media.find(m=>m.is_cover&&m.content_type.startsWith('image/'))||media.find(m=>m.content_type.startsWith('image/'));return cover?<img className="article-cover" src={cover.url} alt={cover.alt||''} loading="lazy"/>:null}
