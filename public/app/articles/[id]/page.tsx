import {notFound, permanentRedirect} from 'next/navigation';

export default async function Page({params}:{params:Promise<{id:string}>}) {
  const {id}=await params;
  if(!/^[1-9]\d*$/.test(id))notFound();
  const response=await fetch(`${process.env.BACKEND_URL||'http://127.0.0.1:8002'}/api/public/articles/${encodeURIComponent(id)}/?published=1`,{cache:'no-store'});
  if(response.status===404)notFound();
  if(!response.ok)throw Error('Unable to load article');
  const article=await response.json();
  permanentRedirect(`/stories/${article.id}/${article.slug}`);
}
