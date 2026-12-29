import {Suspense} from 'react';
import {Skeleton} from '../Skeleton';
import ArticleContent from '../ArticleContent';
import type {Metadata} from 'next';
import EmptyState from '../EmptyState';

export const metadata:Metadata={title:'About',description:'Learn about DanceTheorist and the journal behind its stories, ideas and reflections.',alternates:{canonical:'/about'}};

type Publication={about:string;contact_email:string;media:{id:number;preview?:string}[]};
async function Content(){
 let value:Publication;
 try{
  const response=await fetch(`${process.env.BACKEND_URL||'http://127.0.0.1:8002'}/api/public/settings/`,{cache:'no-store'});
  if(!response.ok)throw Error('Unable to retrieve publication details');
  value=await response.json();
 }catch{return <p>We couldn’t retrieve these details. Please try again shortly.</p>}
 return value.about?<ArticleContent article={{body:value.about,media:value.media}}/>:<EmptyState message="This page will be updated by the publication owner."/>;
}
export default function Page(){return <><main className="wide-content-page"><article><div className="page-heading-row"><h1>DanceTheorist</h1></div><Suspense fallback={<Skeleton lines={5}/>}><Content/></Suspense></article></main></>}
