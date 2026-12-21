export const dynamic='force-dynamic';
import type{MetadataRoute}from'next';
export default async function sitemap():Promise<MetadataRoute.Sitemap>{const origin=process.env.SITE_URL;if(!origin)return [];const base=origin.replace(/\/$/,'');let articles:{slug:string;updated_at:string}[]=[];try{const r=await fetch(`${process.env.BACKEND_URL||'http://127.0.0.1:8002'}/api/articles/?published=1`,{cache:'no-store'});if(r.ok)articles=await r.json()}catch{}return [{url:base},{url:base+'/about'},{url:base+'/contact'},...articles.map(a=>({url:base+'/stories/'+a.slug,lastModified:a.updated_at}))]}
