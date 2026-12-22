import {notFound, permanentRedirect} from 'next/navigation';

// Keep existing slug-only links working while moving readers to ID-based URLs.
export default async function Page({params}:{params:Promise<{id:string}>}) {
  const {id:slug}=await params;
  const response=await fetch(`${process.env.BACKEND_URL||'http://127.0.0.1:8002'}/api/public/stories/${encodeURIComponent(slug)}/`,{cache:'no-store'});
  if(response.status===404)notFound();
  if(!response.ok)throw Error('Unable to load article');
  const article=await response.json();
  permanentRedirect(`/stories/${article.id}/${article.slug}`);
}
