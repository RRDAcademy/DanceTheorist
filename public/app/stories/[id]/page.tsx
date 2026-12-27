import {notFound, permanentRedirect} from 'next/navigation';
import {fetchBackendPublic} from '../../../lib/backendFetch';

// Keep existing slug-only links working while moving readers to ID-based URLs.
export default async function Page({params}:{params:Promise<{id:string}>}) {
  const {id:slug}=await params;
  const response=await fetchBackendPublic(`/api/public/stories/${encodeURIComponent(slug)}/`,{next:{revalidate:3600,tags:['public:story-slugs']}},false);
  if(response.status===404)notFound();
  if(!response.ok)throw Error('Unable to load story');
  const article=await response.json();
  permanentRedirect(`/stories/${article.id}/${article.slug}`);
}
