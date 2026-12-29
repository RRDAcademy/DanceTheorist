'use client';

import {useState,type ImgHTMLAttributes} from 'react';

type Props=Omit<ImgHTMLAttributes<HTMLImageElement>,'src'>&{src:string;preview?:string};

export default function ProgressiveImage({preview,src,className='',onLoad,onError,...props}:Props){
 const [loadedSource,setLoadedSource]=useState('');
 const [failedSource,setFailedSource]=useState('');
 const progressive=!!preview&&failedSource!==src;
 const loaded=loadedSource===src;
 return <img {...props} src={src} className={[className,progressive?'progressive-image'+(loaded?' is-loaded':''):''].filter(Boolean).join(' ')} style={{...props.style,...(progressive?{backgroundImage:`url("${preview}")`}:{} )}} onLoad={event=>{setLoadedSource(src||'');onLoad?.(event)}} onError={event=>{setFailedSource(src||'');onError?.(event)}}/>;
}
