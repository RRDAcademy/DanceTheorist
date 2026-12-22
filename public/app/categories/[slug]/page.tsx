import BackButton from '../../BackButton';
import StoryCard,{type StorySummary} from '../../StoryCard';
import PublicNav from '../../PublicNav';
import {Suspense} from 'react';
import {Skeleton} from '../../Skeleton';
async function Category({params}:{params:Promise<{slug:string}>}){const{slug}=await params;const base=process.env.BACKEND_URL||'http://127.0.0.1:8002';const r=await fetch(`${base}/api/public/articles/?published=1&category=${encodeURIComponent(slug)}`,{cache:'no-store'});if(!r.ok)throw Error('Unable to load section');const articles=await r.json();return <><main><BackButton/><small>From the journal</small><h1>{articles[0]?.category_name||slug.replaceAll('-',' ')}</h1><div className="grid story-grid">{articles.map((a:StorySummary)=><StoryCard key={a.id} article={a}/>)}</div>{!articles.length&&<p>Stories in this section are coming soon.</p>}</main></>}

export default function Page({params}:{params:Promise<{slug:string}>}){return <><PublicNav/><Suspense fallback={<main><article><Skeleton lines={10}/></article></main>}><Category params={params}/></Suspense></>}
