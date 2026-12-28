"use client";
import {Analytics} from '@vercel/analytics/next';

export default function PublicAnalytics(){
 return <Analytics beforeSend={event=>{
  try{
   const path=new URL(event.url,window.location.origin).pathname;
   if(path==='/review'||path.startsWith('/review/'))return null;
  }catch{return null}
  return event;
 }}/>;
}
