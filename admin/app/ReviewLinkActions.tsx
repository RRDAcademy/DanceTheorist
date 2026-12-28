"use client";
import {useCallback,useEffect,useState} from 'react';
import Button from './Button';
import ConfirmationDialog from './ConfirmationDialog';

type LinkStatus={active:boolean;expires_at:string|null;url:string|null};
type CreatedLink={url:string;expires_at:string};

export default function ReviewLinkActions({storyId,title}:{storyId:number;title:string}){
 const [status,setStatus]=useState<LinkStatus|null>(null);
 const [busy,setBusy]=useState(false);
 const [confirmRevoke,setConfirmRevoke]=useState(false);
 const [message,setMessage]=useState('');
 const [uncopiedUrl,setUncopiedUrl]=useState('');
 const endpoint='/api/stories/'+storyId+'/review-link/';
 const request=useCallback(async(method:'GET'|'POST'|'DELETE')=>{
  const headers=new Headers();
  if(method!=='GET'){
   const csrf=await fetch('/api/csrf/',{cache:'no-store'});
   if(!csrf.ok)throw Error('Your session could not be verified. Refresh and try again.');
   headers.set('X-CSRFToken',(await csrf.json()).csrfToken);
  }
  const response=await fetch(endpoint,{method,headers,cache:'no-store'});
  if(response.status===204)return null;
  const data=await response.json().catch(()=>({detail:'The review link request failed.'}));
  if(!response.ok)throw Error(data.detail||'The review link request failed.');
  return data;
 },[endpoint]);
 useEffect(()=>{let current=true;request('GET').then(value=>{if(current)setStatus(value)}).catch(error=>{if(current)setMessage(error.message)});return()=>{current=false}},[request]);
 async function share(){
  if(busy)return;
  setBusy(true);setMessage('');setUncopiedUrl('');
  try{
   const link=await request('POST') as CreatedLink;
   setStatus({active:true,expires_at:link.expires_at,url:link.url});
   if(navigator.share){
    try{await navigator.share({title,url:link.url});setMessage('Draft link shared. It expires at the time shown, or when the story is published.');return}
    catch(error){if(error instanceof Error&&error.name==='AbortError')return}
   }
   try{await navigator.clipboard.writeText(link.url);setMessage('Draft link copied. It expires at the time shown, or when the story is published.')}
   catch{setUncopiedUrl(link.url);setMessage('Copy this draft link. It expires at the time shown, or when the story is published.')}
  }catch(error){setMessage(error instanceof Error?error.message:'The draft link could not be shared.')}
  finally{setBusy(false)}
 }
 async function revoke(){
  setBusy(true);
  try{await request('DELETE');setStatus({active:false,expires_at:null,url:null});setUncopiedUrl('');setMessage('Draft link revoked.')}
  catch(error){setMessage(error instanceof Error?error.message:'The draft link could not be revoked.')}
  finally{setBusy(false);setConfirmRevoke(false)}
 }
 const expiry=status?.expires_at?new Intl.DateTimeFormat('en-ZA',{day:'2-digit',month:'2-digit',year:'numeric',hour:'2-digit',minute:'2-digit',hourCycle:'h23',timeZone:'Africa/Johannesburg'}).format(new Date(status.expires_at))+' SAST':null;
 return <div className="review-link-actions">
  <ConfirmationDialog open={confirmRevoke} title="Revoke draft link?" message="Anyone with this link will immediately lose access to the draft." confirmLabel="Revoke link" busy={busy} onCancel={()=>setConfirmRevoke(false)} onConfirm={()=>{void revoke()}}/>
  <Button type="button" size="small" variant="secondary" disabled={busy} loading={busy} loadingText="Preparing…" onClick={()=>{void share()}}><svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><circle cx="18" cy="5" r="3"/><circle cx="6" cy="12" r="3"/><circle cx="18" cy="19" r="3"/><path d="m8.7 10.5 6.6-4M8.7 13.5l6.6 4"/></svg> Share</Button>
  {status?.active&&<Button type="button" size="small" variant="quiet" disabled={busy} onClick={()=>setConfirmRevoke(true)}>Revoke</Button>}
  {expiry&&<span className="review-link-expiry">Link expires {expiry}</span>}
  {message&&<p className="review-link-message" role="status">{message}</p>}
  {uncopiedUrl&&<input className="review-link-copy-field" aria-label="Draft link to copy" readOnly value={uncopiedUrl} onFocus={event=>event.currentTarget.select()}/>}
 </div>;
}
