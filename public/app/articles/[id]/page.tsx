import {notFound, permanentRedirect} from 'next/navigation';
import {fetchBackendPublic} from '../../../lib/backendFetch';

export default async function Page({params}:{params:Promise<{id:string}>}) {
  const {id}=await params;
  if(!/^[1-9]\d*$/.test(id))notFound();
  const response=await fetchBackendPublic(`/api/public/stories/${encodeURIComponent(id)}/?published=1`);
  if(response.status===404)notFound();
  if(!response.ok)throw Error('Unable to load story');
  const article=await response.json();
  permanentRedirect(`/stories/${article.id}/${article.slug}`);
}
