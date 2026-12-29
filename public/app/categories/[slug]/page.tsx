import BackButton from '../../BackButton';
import StoryCard,{type StorySummary} from '../../StoryCard';
import {Suspense} from 'react';
import {Skeleton} from '../../Skeleton';
import {fetchBackendPublic} from '../../../lib/backendFetch';
import {cache} from 'react';
import type {Metadata} from 'next';
import EmptyState from '../../EmptyState';

type CategoryStory=StorySummary&{category_name?:string;category_slug?:string|null};
const categoryStories=cache(async(slug:string):Promise<CategoryStory[]>=>{const r=await fetchBackendPublic(`/api/public/stories/?published=1&category=${encodeURIComponent(slug)}`,{next:{revalidate:3600,tags:['public:stories:list','public:category:'+slug]}},false);if(!r.ok)throw Error('Unable to load section');const stories=await r.json();return Array.isArray(stories)?stories:[]});
function fallbackCategoryName(slug:string){return slug.replaceAll('-',' ').replace(/\b\w/g,letter=>letter.toUpperCase())}
export async function generateMetadata({params}:{params:Promise<{slug:string}>}):Promise<Metadata>{const{slug}=await params;let categoryName=fallbackCategoryName(slug);try{categoryName=(await categoryStories(slug))[0]?.category_name||categoryName}catch{}return{title:categoryName,description:`Read published ${categoryName.toLowerCase()} stories and reflections in the DanceTheorist journal.`,alternates:{canonical:`/categories/${encodeURIComponent(slug)}`}}}
async function Category({params}:{params:Promise<{slug:string}>}){const{slug}=await params;const stories=await categoryStories(slug);return <><main><small>From the journal</small><div className="page-heading-row"><BackButton/><h1>{stories[0]?.category_name||fallbackCategoryName(slug)}</h1></div><div className="grid story-grid">{stories.map((a:StorySummary)=><StoryCard key={a.id} article={a}/>)}</div>{!stories.length&&<EmptyState message="Stories in this section are coming soon."/>}</main></>}

export default function Page({params}:{params:Promise<{slug:string}>}){return <><Suspense fallback={<main><article><Skeleton lines={10}/></article></main>}><Category params={params}/></Suspense></>}
