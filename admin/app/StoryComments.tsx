'use client';
import {useEffect,useState} from 'react';
import DataTable from './DataTable';
import ConfirmationDialog from './ConfirmationDialog';
import ResultDialog,{type ActionResult} from './ResultDialog';
import {CommentTableSkeleton} from './Skeleton';
import Button from './Button';

type Comment={id:number;name:string;body:string;created_at:string;article_id:number;article__title:string;article__slug:string;article__status:string};
export default function StoryComments({articleId}:{articleId:number}){
 const[items,setItems]=useState<Comment[]>([]);const[loading,setLoading]=useState(true);const[busy,setBusy]=useState(false);const[chosen,setChosen]=useState<Comment|null>(null);const[result,setResult]=useState<ActionResult|null>(null);
 useEffect(()=>{let active=true;fetch('/api/comments/?article='+articleId).then(async response=>{if(!response.ok)throw Error('Comments could not be loaded.');return response.json()}).then(value=>{if(active)setItems(value)}).catch(error=>{if(active)setResult({success:false,message:error instanceof Error?error.message:'Comments could not be loaded.'})}).finally(()=>{if(active)setLoading(false)});return()=>{active=false}},[articleId]);
 async function remove(){if(!chosen)return;setBusy(true);try{const csrf=await fetch('/api/csrf/').then(response=>response.json());const response=await fetch('/api/comments/'+chosen.id+'/',{method:'DELETE',headers:{'X-CSRFToken':csrf.csrfToken}});if(!response.ok)throw Error('Could not delete this comment. Please try again.');setItems(current=>current.filter(item=>item.id!==chosen.id));setChosen(null);setResult({success:true,message:'Comment deleted.'})}catch(error){setChosen(null);setResult({success:false,message:error instanceof Error?error.message:'Could not delete this comment.'})}finally{setBusy(false)}}
 const columns=[
  {key:'comment',heading:'Comment',render:(item:Comment)=><div className="comment-table-copy"><strong>{item.name||'Anonymous'}</strong><p>{item.body}</p></div>},
  {key:'date',heading:'Date',render:(item:Comment)=>new Intl.DateTimeFormat('en-GB',{timeZone:'Africa/Johannesburg',dateStyle:'short',timeStyle:'short'}).format(new Date(item.created_at))},
  {key:'actions',heading:'Actions',render:(item:Comment)=><Button type="button" variant="icon" size="small" className="table-icon-button" aria-label={'Delete comment by '+(item.name||'Anonymous')} title="Delete comment" disabled={busy} onClick={()=>setChosen(item)}><svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M3 6h18M8 6V4h8v2m3 0-1 14H6L5 6m4 4v6m6-6v6"/></svg></Button>},
 ];
 return <section className="story-comments-admin"><h2>Comments <span>({items.length})</span></h2>{loading?<CommentTableSkeleton/>:<DataTable columns={columns} rows={items} rowKey={item=>item.id} emptyMessage="No comments on this story yet."/>}<ConfirmationDialog open={!!chosen} title="Delete comment?" message={chosen?'Delete this comment by '+(chosen.name||'Anonymous')+'? This cannot be undone.':''} confirmLabel="Delete comment" busy={busy} onCancel={()=>setChosen(null)} onConfirm={()=>void remove()}/><ResultDialog result={result} onClose={()=>setResult(null)} onConfirm={()=>{}}/></section>
}
