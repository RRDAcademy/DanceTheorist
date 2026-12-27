type JournalPosition={storyId:number;viewportTop:number;scrollY:number};

const storageKey='dancetheorist:journal-return-position';

export function rememberJournalPosition(storyId:number){
 if(typeof window==='undefined')return;
 const card=document.getElementById(`journal-story-${storyId}`);
 if(!card||!card.closest('main.homepage'))return;
 try{
  sessionStorage.setItem(storageKey,JSON.stringify({
   storyId,
   viewportTop:card.getBoundingClientRect().top,
   scrollY:window.scrollY,
  } satisfies JournalPosition));
 }catch{}
}

export function readJournalPosition():JournalPosition|null{
 if(typeof window==='undefined')return null;
 try{
  const raw=sessionStorage.getItem(storageKey);
  if(!raw)return null;
  sessionStorage.removeItem(storageKey);
  const value=JSON.parse(raw) as Partial<JournalPosition>;
  if(!Number.isInteger(value.storyId)||!Number.isFinite(value.viewportTop)||!Number.isFinite(value.scrollY))return null;
  return value as JournalPosition;
 }catch{return null}
}

export function clearJournalPosition(){
 if(typeof window==='undefined')return;
 try{sessionStorage.removeItem(storageKey)}catch{}
}

export function restoreJournalPosition(position:JournalPosition){
 const card=document.getElementById(`journal-story-${position.storyId}`);
 const documentTop=card?card.getBoundingClientRect().top+window.scrollY:position.scrollY;
 window.scrollTo(0,Math.max(0,documentTop-position.viewportTop));
}
