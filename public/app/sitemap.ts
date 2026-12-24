import type {MetadataRoute} from 'next';

export const dynamic='force-dynamic';
type PublishedStory={id:number;slug:string;updated_at?:string;category_slug?:string|null};

export default async function sitemap():Promise<MetadataRoute.Sitemap>{
 const configuredOrigin=process.env.SITE_URL;
 if(!configuredOrigin)return [];
 let base:string;
 try{base=new URL(configuredOrigin).origin}catch{return []}
 const response=await fetch(`${process.env.BACKEND_URL||'http://127.0.0.1:8002'}/api/public/stories/?published=1`,{cache:'no-store'});
 if(!response.ok)throw Error('Published stories could not be loaded for the sitemap.');
 const value=await response.json();
 const stories:PublishedStory[]=Array.isArray(value)?value:[];
 const categories=Array.from(new Set(stories.map(story=>story.category_slug).filter((slug):slug is string=>!!slug)));
 return [
  {url:`${base}/`},
  {url:`${base}/about`},
  {url:`${base}/contact`},
  {url:`${base}/videos`},
  ...categories.map(slug=>({url:`${base}/categories/${encodeURIComponent(slug)}`})),
  ...stories.map(story=>({url:`${base}/stories/${story.id}/${encodeURIComponent(story.slug)}`,...(story.updated_at?{lastModified:new Date(story.updated_at)}:{})})),
 ];
}
