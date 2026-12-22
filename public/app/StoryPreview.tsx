"use client";
import {useLayoutEffect,useRef,useState} from 'react';

/** Fit whole words into the space left after this card's natural-height title. */
export default function StoryPreview({text}:{text:string}) {
  const element=useRef<HTMLParagraphElement>(null);
  const [visible,setVisible]=useState(text);

  useLayoutEffect(()=>{
    const paragraph=element.current;
    if(!paragraph)return;
    let active=true;
    let frame=0;
    const source=text.trim().replace(/(?:\.{3}|…)\s*$/,'');
    const words=source.split(/\s+/).filter(Boolean);

    function fit() {
      if(!active||!paragraph||!paragraph.clientWidth||!paragraph.clientHeight)return;
      paragraph.style.lineHeight='';
      if(!words.length){paragraph.textContent='';setVisible('');return;}
      const baseLineHeight=parseFloat(getComputedStyle(paragraph).lineHeight);
      const candidate=(count:number)=>words.slice(0,count).join(' ').replace(/[.…]+$/,'')+'...';
      const fits=(value:string)=>{
        paragraph.textContent=value;
        const range=document.createRange();
        range.selectNodeContents(paragraph);
        // Count visible text, not the trailing leading of its final line box.
        // This lets a complete last line fit without leaving a spare line blank.
        return range.getBoundingClientRect().bottom<=paragraph.getBoundingClientRect().bottom;
      };
      let low=0,high=words.length;
      while(low<high){
        const middle=Math.ceil((low+high)/2);
        if(fits(candidate(middle)))low=middle;else high=middle-1;
      }
      const result=candidate(low);
      // Assign plain text only, including before React commits the fitted value.
      paragraph.textContent=result;
      if(low<words.length){
        const range=document.createRange();range.selectNodeContents(paragraph);
        const lines=new Set(Array.from(range.getClientRects(),rect=>Math.round(rect.top*10))).size;
        const lineHeight=paragraph.getBoundingClientRect().height/lines;
        // Distribute a small remainder through the line spacing instead of
        // leaving a blank strip below the final line. Short stories stay natural.
        if(lines>1&&lineHeight>=baseLineHeight*.85&&lineHeight<=baseLineHeight*1.15){
          paragraph.style.lineHeight=`${lineHeight}px`;
        }
      }
      setVisible(result);
    }
    function schedule(){cancelAnimationFrame(frame);frame=requestAnimationFrame(fit);}
    fit();
    const observer=new ResizeObserver(schedule);
    observer.observe(paragraph);
    document.fonts.ready.then(()=>{if(active)schedule();});
    return ()=>{active=false;observer.disconnect();cancelAnimationFrame(frame);};
  },[text]);

  return <div className="story-card-preview"><p ref={element} className="story-card-opening">{visible}</p></div>;
}
