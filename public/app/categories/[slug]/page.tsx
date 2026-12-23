import BackButton from '../../BackButton';
import StoryCard,{type StorySummary} from '../../StoryCard';
import {Suspense} from 'react';
import {Skeleton} from '../../Skeleton';
import {fetchBackendPublic} from '../../../lib/backendFetch';
async function Category({params}:{params:Promise<{slug:string}>}){const{slug}=await params;const r=await fetchBackendPublic(`/api/public/stories/?published=1&category=${encodeURIComponent(slug)}`);if(!r.ok)throw Error('Unable to load section');const stories=await r.json();return <><main><small>From the journal</small><div className="page-heading-row"><BackButton/><h1>{stories[0]?.category_name||slug.replaceAll('-',' ')}</h1></div><div className="grid story-grid">{stories.map((a:StorySummary)=><StoryCard key={a.id} article={a}/>)}</div>{!stories.length&&<p>Stories in this section are coming soon.</p>}</main></>}

export default function Page({params}:{params:Promise<{slug:string}>}){return <><Suspense fallback={<main><article><Skeleton lines={10}/></article></main>}><Category params={params}/></Suspense></>}
