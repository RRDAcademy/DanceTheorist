import {fetchBackendPublic} from '../../lib/backendFetch';
import YouTubePlayer from '../YouTubePlayer';

export const dynamic='force-dynamic';
type AppreciatedVideo={id:number;youtube_id:string;note:string;created_at:string};

async function videos():Promise<AppreciatedVideo[]>{
 const response=await fetchBackendPublic('/api/public/videos/');
 if(!response.ok)throw Error('Appreciated videos could not be loaded.');
 const value=await response.json();
 return Array.isArray(value)?value:[];
}

export default async function Page(){
 let items:AppreciatedVideo[]=[];let failed=false;
 try{items=await videos()}catch{failed=true}
 return <main className="videos-appreciated-page"><h1>Videos I appreciate</h1>{failed?<p role="alert" className="error">The videos are temporarily unavailable. Please try again.</p>:items.length?<div className="appreciated-video-list">{items.map(item=><article className="appreciated-video-public" key={item.id}><YouTubePlayer videoId={item.youtube_id}/><p>{item.note}</p></article>)}</div>:<p className="videos-empty-message">No videos have been added yet.</p>}</main>;
}
