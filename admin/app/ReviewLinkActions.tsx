"use client";
import {useCallback,useEffect,useState} from 'react';
import Button from './Button';
import ConfirmationDialog from './ConfirmationDialog';

type LinkStatus={active:boolean;expires_at:string|null};
type CreatedLink={url:string;expires_at:string};

export default function ReviewLinkActions({storyId,disabled=false}:{storyId:number;disabled?:boolean}){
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
 async function create(){setBusy(true);setMessage('');setUncopiedUrl('');try{const created=await request('POST') as CreatedLink;setStatus({active:true,expires_at:created.expires_at});try{await navigator.clipboard.writeText(created.url);setMessage('Review link copied. It expires after 24 hours or when the story is published.')}catch{setUncopiedUrl(created.url);setMessage('Copy this review link. It expires after 24 hours or when the story is published.')}}catch(error){setMessage(error instanceof Error?error.message:'The review link could not be created.')}finally{setBusy(false)}}
 async function revoke(){setBusy(true);try{await request('DELETE');setStatus({active:false,expires_at:null});setUncopiedUrl('');setMessage('Review link revoked.')}catch(error){setMessage(error instanceof Error?error.message:'The review link could not be revoked.')}finally{setBusy(false);setConfirmRevoke(false)}}
 const expiry=status?.expires_at?new Intl.DateTimeFormat('en-ZA',{day:'2-digit',month:'2-digit',year:'numeric',hour:'2-digit',minute:'2-digit',hourCycle:'h23',timeZone:'Africa/Johannesburg'}).format(new Date(status.expires_at))+' SAST':null;
 return <div className="review-link-actions">
  <ConfirmationDialog open={confirmRevoke} title="Revoke review link?" message="Anyone with this link will immediately lose access to the draft." confirmLabel="Revoke link" busy={busy} onCancel={()=>setConfirmRevoke(false)} onConfirm={()=>{void revoke()}}/>
  <Button type="button" size="small" variant="secondary" disabled={busy||disabled} loading={busy} loadingText="Working…" onClick={()=>{void create()}}>{status?.active?'Create new review link':'Create review link'}</Button>
  {status?.active&&<Button type="button" size="small" variant="quiet" disabled={busy} onClick={()=>setConfirmRevoke(true)}>Revoke link</Button>}
  {disabled&&<span className="review-link-expiry">Save the draft before creating or replacing its review link.</span>}
  {expiry&&<span className="review-link-expiry">Active until {expiry}</span>}
  {message&&<p className="review-link-message" role="status">{message}</p>}
  {uncopiedUrl&&<input className="review-link-copy-field" aria-label="Review link to copy" readOnly value={uncopiedUrl} onFocus={event=>event.currentTarget.select()}/>}
 </div>;
}
