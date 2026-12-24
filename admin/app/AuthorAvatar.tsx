"use client";
import {useState} from 'react';
import ProgressiveImage from '../../shared/ProgressiveImage';

export default function AuthorAvatar({src,preview,name='Author'}:{src?:string;preview?:string;name?:string}) {
  const [failed,setFailed]=useState('');
  return <span className="author-avatar">
    {src&&failed!==src?<ProgressiveImage src={src} preview={preview} alt={name} onError={()=>setFailed(src)}/>
      :<svg viewBox="0 0 24 24" role="img" aria-label={`${name} avatar`} fill="none" stroke="currentColor" strokeWidth="1.6"><circle cx="12" cy="8" r="4"/><path d="M4 22v-3a8 8 0 0 1 16 0v3"/></svg>}
  </span>;
}
