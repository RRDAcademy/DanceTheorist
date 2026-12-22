'use client';
import {useEffect,useState} from 'react';
type Counts={likes:number;dislikes:number};
export default function StoryReactionCounts({articleId}:{articleId:number}){
 const[counts,setCounts]=useState<Counts|null>(null);const[failed,setFailed]=useState(false);
 useEffect(()=>{let active=true;fetch('/api/stories/'+articleId+'/reactions/').then(async response=>{if(!response.ok)throw Error('Reaction totals could not be loaded.');return response.json()}).then(value=>{if(active)setCounts(value)}).catch(()=>{if(active)setFailed(true)});return()=>{active=false}},[articleId]);
 return <section className="admin-reaction-counts" aria-label="Story reactions"><h2>Reactions</h2>{counts?<div><span><b aria-hidden="true">♥</b> Likes {counts.likes}</span><span><b aria-hidden="true">▼</b> Dislikes {counts.dislikes}</span></div>:failed?<p role="status">Reaction totals are unavailable.</p>:<div role="status" aria-busy="true" aria-label="Loading reaction totals"><i/><i/></div>}</section>
}
