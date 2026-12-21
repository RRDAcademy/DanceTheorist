import ArticleCover from '../../ArticleCover';
import PublicNav from '../../PublicNav';
import {Suspense} from 'react';
import {Skeleton} from '../../Skeleton';
import Link from 'next/link';
async function Category({params}:{params:Promise<{slug:string}>}){const{slug}=await params;const base=process.env.BACKEND_URL||'http://127.0.0.1:8002';const r=await fetch(`${base}/api/articles/?published=1&category=${encodeURIComponent(slug)}`,{cache:'no-store'});if(!r.ok)throw Error('Unable to load section');const articles=await r.json();return <><main><small>From the journal</small><h1>{articles[0]?.category_name||slug.replaceAll('-',' ')}</h1><div className="grid">{articles.map((a:{media?:{id:number;url:string;alt:string;content_type:string;is_cover:boolean}[];id:number;slug:string;title:string;excerpt:string})=><section className="card" key={a.id}><Link href={'/stories/'+a.slug}><ArticleCover media={a.media}/></Link><h2><Link href={'/stories/'+a.slug}>{a.title}</Link></h2><p>{a.excerpt}</p></section>)}</div>{!articles.length&&<p>Stories in this section are coming soon.</p>}</main></>}

export default function Page({params}:{params:Promise<{slug:string}>}){return <><PublicNav/><Suspense fallback={<main><article><Skeleton lines={10}/></article></main>}><Category params={params}/></Suspense></>}
