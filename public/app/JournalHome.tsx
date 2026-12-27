"use client";

import StoryCard,{type StorySummary} from './StoryCard';
import Dropdown from './Dropdown';
import {CardSkeletons} from './Skeleton';
import {useEffect,useLayoutEffect,useState} from 'react';
import {readJournalPosition,restoreJournalPosition} from './journalScroll';

export type Article=StorySummary&{category_name:string;category:number;published_at:string};
const articleCacheTtl=60_000;
let articleListCache:{stories:Article[];savedAt:number}|null=null;

export default function Home({initialStories=null}:{initialStories?:Article[]|null}){
 const cached=articleListCache&&Date.now()-articleListCache.savedAt<articleCacheTtl?articleListCache.stories:null;
 const initial=initialStories??cached;
 const [tag,setTag]=useState('');
 const [baseStories,setBaseStories]=useState<Article[]>(()=>initial||[]);
 const [stories,setStories]=useState<Article[]>(()=>initial||[]);
 const [q,setQ]=useState('');
 const [category,setCategory]=useState('');
 const [error,setError]=useState('');
 const [loading,setLoading]=useState(initial===null);
 const [searching,setSearching]=useState(false);

 useLayoutEffect(()=>{
  const routeTag=new URLSearchParams(window.location.search).get('tag')||'';
  if(loading||tag!==routeTag)return;
  const position=readJournalPosition();
  if(!position)return;
  let retryTimer=0;
  let secondFrame=0;
  const firstFrame=window.requestAnimationFrame(()=>{
   secondFrame=window.requestAnimationFrame(()=>restoreJournalPosition(position));
   retryTimer=window.setTimeout(()=>restoreJournalPosition(position),120);
  });
  return()=>{
   window.cancelAnimationFrame(firstFrame);
   if(secondFrame)window.cancelAnimationFrame(secondFrame);
   if(retryTimer)window.clearTimeout(retryTimer);
  };
 },[loading,tag]);

 useEffect(()=>{
  const selectedTag=new URLSearchParams(window.location.search).get('tag')||'';
  setTag(selectedTag);
  if(selectedTag){setLoading(true);setBaseStories([]);setStories([])}
  else if(initialStories!==null){articleListCache={stories:initialStories,savedAt:Date.now()};setBaseStories(initialStories);setStories(initialStories);setLoading(false);return}
  if(!selectedTag&&articleListCache&&Date.now()-articleListCache.savedAt<articleCacheTtl)return;
  const controller=new AbortController();
  fetch('/api/stories/?published=1'+(selectedTag?'&tag='+encodeURIComponent(selectedTag):''),{cache:'no-store',signal:controller.signal})
   .then(response=>{if(!response.ok)throw Error();return response.json()})
   .then((value:Article[])=>{if(!selectedTag)articleListCache={stories:value,savedAt:Date.now()};setBaseStories(value);setStories(value)})
   .catch(error=>{if(error.name!=='AbortError')setError('The journal is temporarily unavailable. Please try again.')})
   .finally(()=>{if(!controller.signal.aborted)setLoading(false)});
  return()=>controller.abort();
 },[]);

 useEffect(()=>{
  const query=q.trim();
  if(loading)return;
  if(!query){setStories(baseStories);setSearching(false);setError('');return}
  let active=true;
  const controller=new AbortController();
  setError('');
  const timer=window.setTimeout(()=>{
   setSearching(true);
   const params=new URLSearchParams({published:'1',q:query});
   if(tag)params.set('tag',tag);
   fetch('/api/stories/?'+params.toString(),{cache:'no-store',signal:controller.signal})
    .then(response=>{if(!response.ok)throw Error();return response.json()})
    .then((value:Article[])=>{if(active)setStories(value)})
    .catch(reason=>{if(active&&reason.name!=='AbortError')setError('Search is unavailable right now. Please try again.')})
    .finally(()=>{if(active)setSearching(false)});
  },300);
  return()=>{active=false;window.clearTimeout(timer);controller.abort()};
 },[q,tag,loading,baseStories]);

 const visible=stories.filter(article=>!category||article.category_name===category);
 return <>
  <main className="homepage"><section>
   <div className="toolbar">
    <h2>The Journal</h2>
    {tag&&<a href="/">#{tag} · Clear filter</a>}
    <Dropdown ariaLabel="Filter by category" style={{maxWidth:260,margin:0}} value={category} onChange={setCategory} options={[{value:'',label:'All sections'},...Array.from(new Set(baseStories.map(article=>article.category_name).filter(Boolean))).map(section=>({value:section,label:section}))]}/>
    <label className="homepage-search"><svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round"><circle cx="10.8" cy="10.8" r="6.8"/><path d="m16 16 4.5 4.5"/></svg><input aria-label="Search stories" maxLength={100} placeholder="Find a story or an idea" value={q} onChange={event=>setQ(event.target.value)}/></label>
   </div>
   {searching&&<span className="homepage-search-status" role="status">Searching…</span>}
   {loading&&<CardSkeletons/>}
   {error&&<p role="alert" className="error">{error}</p>}
   <div className="grid story-grid">{visible.map(article=><StoryCard key={article.id} article={article}/>)}</div>
   {!loading&&!error&&(q.trim()||category||tag)&&visible.length===0&&<p>No stories match your search. Try another search or category.</p>}
   {!loading&&!error&&!q.trim()&&!category&&!tag&&!stories.length&&<p className="notice">The first stories are on their way. A space for thoughtful writing, one reflection at a time.</p>}
  </section></main>
  <footer className="publication-footer"><div className="banner-introduction"><p className="banner-themes">{['Ideas','Education','Dance','Leadership','Research','Human Experience'].map((word,index,words)=><span key={word}>{word}{index===words.length-1?'.':','}</span>)}</p></div></footer>
 </>;
}
