import type {Metadata} from 'next';
import {connection} from 'next/server';
import JournalHome,{type Article} from './JournalHome';
import {fetchBackendPublic} from '../lib/backendFetch';

export const metadata:Metadata={
 title:'Dance, Education and Ideas',
 description:'Read thoughtful stories and reflections on dance, education, leadership, research and human experience.',
 alternates:{canonical:'/'},
};

const siteNameData={
 '@context':'https://schema.org',
 '@type':'WebSite',
 name:'DanceTheorist',
 url:new URL('/',process.env.SITE_URL||'http://localhost:3000').toString(),
};

export default async function Page(){
 await connection();
 let initialStories:Article[]|null=null;
 try{
  const response=await fetchBackendPublic('/api/public/stories/?published=1',{next:{revalidate:3600,tags:['public:stories:list']}},false);
  if(response.ok){const value=await response.json();if(Array.isArray(value))initialStories=value}
 }catch{}
 const jsonLd=JSON.stringify(siteNameData).replace(/</g,'\\u003c');
 return <><script type="application/ld+json" dangerouslySetInnerHTML={{__html:jsonLd}}/><JournalHome initialStories={initialStories}/></>;
}
