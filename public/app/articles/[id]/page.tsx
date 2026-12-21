import ArticleContent from '../../ArticleContent';
import PublicNav from '../../PublicNav';
import {Suspense} from 'react';
import {Skeleton} from '../../Skeleton';
import Link from 'next/link';import {notFound} from 'next/navigation';
async function Article({params}:{params:Promise<{id:string}>}){const{id}=await params;const r=await fetch(`${process.env.BACKEND_URL||'http://127.0.0.1:8002'}/api/articles/${encodeURIComponent(id)}/?published=1`,{cache:'no-store'});if(r.status===404)notFound();if(!r.ok)throw Error('Unable to load article');const a=await r.json();return <><main><article><small>{a.category_slug?<Link href={'/categories/'+a.category_slug}>{a.category_name}</Link>:'Reflections'}</small><h1>{a.title}</h1><p>{a.excerpt}</p><p>{a.author_name}{a.published_at?' · '+new Date(a.published_at).toLocaleDateString('en-ZA'):''}</p><ArticleContent article={a}/>{a.media?.filter((m:{content_type:string})=>m.content_type==='application/pdf').map((m:{id:number;url:string;name:string})=><p key={m.id}><a href={m.url}>Download {m.name}</a></p>)}{a.references&&<section><h2>References</h2><p style={{whiteSpace:'pre-wrap'}}>{a.references}</p></section>}</article></main></>}

export default function Page({params}:{params:Promise<{id:string}>}){return <><PublicNav/><Suspense fallback={<main><article><Skeleton lines={10}/></article></main>}><Article params={params}/></Suspense></>}
