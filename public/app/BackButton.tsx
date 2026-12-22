"use client";
import {useRouter} from 'next/navigation';

/** Shared public back navigation, including a safe fallback for direct visits. */
export default function BackButton() {
  const router=useRouter();
  return <button className="public-back-button" type="button" onClick={()=>{
    if(window.history.length>1)router.back();
    else router.push('/');
  }}>
    <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="m15 18-6-6 6-6"/></svg>
  </button>;
}
