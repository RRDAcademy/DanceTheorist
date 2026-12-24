'use client';

import {useEffect,useMemo,useRef} from 'react';
import {renderYouTubeFigures} from '../../shared/youtube';
import {addImagePreviews,type ImagePreview} from '../../shared/imagePreviews';
type Article={body:string;media?:ImagePreview[]};
export default function ArticleContent({article}:{article:Article}){
 const root=useRef<HTMLDivElement>(null);
 const html=useMemo(()=>addImagePreviews(renderYouTubeFigures(article.body),article.media),[article.body,article.media]);
 useEffect(()=>{
  const listeners:Array<()=>void>=[];
  root.current?.querySelectorAll<HTMLElement>('figure[data-image-preview]').forEach(figure=>{
   const preview=figure.dataset.imagePreview;
   const image=figure.querySelector<HTMLImageElement>('img');
   if(!preview||!image)return;
   figure.style.backgroundImage=`url("${preview}")`;
   image.classList.add('progressive-image');
   const loaded=()=>image.classList.add('is-loaded');
   if(image.complete&&image.naturalWidth)loaded();
   else{image.addEventListener('load',loaded);listeners.push(()=>image.removeEventListener('load',loaded))}
  });
  return()=>listeners.forEach(remove=>remove());
 },[html]);
 return <div ref={root} className="article-content rich-document" dangerouslySetInnerHTML={{__html:html}}/>;
}
