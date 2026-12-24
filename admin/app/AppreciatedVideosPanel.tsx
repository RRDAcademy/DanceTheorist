'use client';

import {FormEvent,useEffect,useState} from 'react';
import {createPortal} from 'react-dom';
import Button from './Button';
import DataTable from './DataTable';
import Dropdown from './Dropdown';
import ModalDialog from './ModalDialog';
import ConfirmationDialog from './ConfirmationDialog';
import ResultDialog,{type ActionResult} from './ResultDialog';
import {Skeleton} from './Skeleton';
import {clearInvalidField,FieldLabel,FormError,validateNativeForm} from '../../shared/FormValidation';

type Video={id:number;youtube_id:string;note:string;status:'draft'|'published';created_at:string};
type VideoForm={youtube_url:string;note:string;status:''|'draft'|'published'};
const emptyForm:VideoForm={youtube_url:'',note:'',status:''};

async function request(path:string,method='GET',data?:VideoForm){
 let token='';
 if(method!=='GET'){
  const csrf=await fetch('/api/csrf/');
  if(!csrf.ok)throw Error('Security token unavailable. Refresh and try again.');
  token=(await csrf.json()).csrfToken;
 }
 const response=await fetch('/api/'+path,{method,headers:{...(method!=='GET'?{'Content-Type':'application/json','X-CSRFToken':token}:{})},...(data?{body:JSON.stringify(data)}:{})});
 const payload=await response.json().catch(()=>({}));
 if(!response.ok)throw Error(payload.detail||Object.values(payload).flat().filter(value=>typeof value==='string').join(' ')||'The request could not be completed.');
 return payload;
}

export default function AppreciatedVideosPanel(){
 const [headerActions,setHeaderActions]=useState<HTMLElement|null>(null);
 const [items,setItems]=useState<Video[]>([]);const [loading,setLoading]=useState(true);const [busy,setBusy]=useState(false);
 const [dialogOpen,setDialogOpen]=useState(false);const [selected,setSelected]=useState<Video|null>(null);const [playing,setPlaying]=useState<Video|null>(null);const [form,setForm]=useState<VideoForm>(emptyForm);const[formError,setFormError]=useState('');
 const [deleting,setDeleting]=useState<Video|null>(null);const [result,setResult]=useState<ActionResult|null>(null);
 async function load(){const value=await request('appreciated-videos/');setItems(value)}
 useEffect(()=>{let active=true;request('appreciated-videos/').then(value=>{if(active)setItems(value)}).catch(error=>{if(active)setResult({success:false,message:error instanceof Error?error.message:'Videos could not be loaded.'})}).finally(()=>{if(active)setLoading(false)});return()=>{active=false}},[]);
 useEffect(()=>{setHeaderActions(document.getElementById('videos-header-actions'))},[]);
 function open(item?:Video){setSelected(item||null);setForm(item?{youtube_url:'https://youtu.be/'+item.youtube_id,note:item.note,status:item.status}:emptyForm);setFormError('');setDialogOpen(true)}
 async function save(event:FormEvent<HTMLFormElement>){event.preventDefault();if(busy)return;const validationError=validateNativeForm(event.currentTarget);if(validationError){setFormError(validationError);return}if(!form.status){setFormError('Choose a status.');return}setBusy(true);setFormError('');try{await request('appreciated-videos/'+(selected?selected.id+'/':''),selected?'PATCH':'POST',form);await load();setDialogOpen(false);setResult({success:true,message:selected?'Video updated.':'Video added.'})}catch(error){setResult({success:false,message:error instanceof Error?error.message:'The video could not be saved.'})}finally{setBusy(false)}}
 async function remove(){if(!deleting||busy)return;setBusy(true);try{await request('appreciated-videos/'+deleting.id+'/','DELETE');setItems(current=>current.filter(item=>item.id!==deleting.id));setDeleting(null);setResult({success:true,message:'Video removed.'})}catch(error){setDeleting(null);setResult({success:false,message:error instanceof Error?error.message:'The video could not be removed.'})}finally{setBusy(false)}}
 return <section className="appreciated-videos-admin">
  <ResultDialog result={result} onClose={()=>setResult(null)} onConfirm={()=>{}}/>
  <ConfirmationDialog open={!!deleting} title="Remove this video?" message={deleting?'Remove this YouTube video and its note from the public page?':''} confirmLabel="Remove video" busy={busy} onCancel={()=>setDeleting(null)} onConfirm={()=>void remove()}/>
  <ModalDialog open={!!playing} title="Play video" onClose={()=>setPlaying(null)}><div className="admin-appreciated-player">{playing&&<iframe src={'https://www.youtube-nocookie.com/embed/'+playing.youtube_id} title="YouTube video player" allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share" referrerPolicy="strict-origin-when-cross-origin" allowFullScreen/>}</div>{playing?.note&&<p className="admin-appreciated-player-note">{playing.note}</p>}</ModalDialog>
  {headerActions&&createPortal(<Button type="button" onClick={()=>open()}>Add a video</Button>,headerActions)}
  {loading?<Skeleton lines={4}/>:<DataTable columns={[
   {key:'video',heading:'Video',render:(item:Video)=><Button type="button" variant="quiet" size="small" className="appreciated-video-play" onClick={()=>setPlaying(item)}>Play video</Button>},
   {key:'note',heading:'Owner’s note',render:(item:Video)=><span className="appreciated-video-note">{item.note}</span>},
   {key:'status',heading:'Status',render:(item:Video)=><span className={'article-status status-'+item.status}>{item.status}</span>},
   {key:'actions',heading:'Actions',render:(item:Video)=><span className="appreciated-video-actions"><Button type="button" variant="secondary" size="small" onClick={()=>open(item)}>Edit</Button><Button type="button" variant="quiet" size="small" onClick={()=>setDeleting(item)}>Remove</Button></span>},
  ]} rows={items} rowKey={item=>item.id} emptyMessage="No videos yet. Add a YouTube video you appreciate."/>}
  <ModalDialog open={dialogOpen} title={selected?'Edit video':'Add a video'} busy={busy} onClose={()=>{if(!busy)setDialogOpen(false)}}>
   <form className="appreciated-video-form" noValidate onInputCapture={event=>{clearInvalidField(event.target);setFormError('')}} onSubmit={save}>
    <label><FieldLabel required>YouTube link</FieldLabel><input type="url" value={form.youtube_url} maxLength={2048} placeholder="https://youtu.be/…" onChange={event=>setForm({...form,youtube_url:event.target.value})} required/></label>
    <label><FieldLabel required>Your note</FieldLabel><textarea value={form.note} maxLength={600} rows={3} placeholder="A short thought about this video" onChange={event=>setForm({...form,note:event.target.value})} required/></label>
    <label><FieldLabel required>Status</FieldLabel><Dropdown ariaLabel="Video status" value={form.status} placeholder="Select status" portalMenu options={[{value:'',label:'Select status',disabled:true},{value:'draft',label:'Draft'},{value:'published',label:'Published'}]} onChange={status=>{setForm({...form,status:status as VideoForm['status']});setFormError('')}}/></label>
    <FormError message={formError}/>
    <div className="form-dialog-actions"><Button type="button" variant="secondary" size="small" disabled={busy} onClick={()=>setDialogOpen(false)}>Cancel</Button><Button type="submit" size="small" loading={busy} loadingText="Saving…" disabled={!form.status}>Save video</Button></div>
   </form>
  </ModalDialog>
 </section>;
}
