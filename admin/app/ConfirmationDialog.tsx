"use client";
import {useEffect,useRef,useId} from 'react';
import Button from './Button';

type ConfirmationDialogProps={open:boolean;title:string;message:string;confirmLabel?:string;cancelLabel?:string;busy?:boolean;onConfirm:()=>void;onCancel:()=>void};

export default function ConfirmationDialog({open,title,message,confirmLabel='Confirm',cancelLabel='Cancel',busy=false,onConfirm,onCancel}:ConfirmationDialogProps) {
  const ref=useRef<HTMLDialogElement>(null);
  const id=useId();
  useEffect(()=>{
    const dialog=ref.current;
    if(open&&!dialog?.open)dialog?.showModal();
    if(!open&&dialog?.open)dialog.close();
  },[open]);
  return <dialog ref={ref} className="confirmation-dialog" aria-labelledby={id+'-title'} aria-describedby={id+'-message'} onCancel={event=>{if(busy)event.preventDefault();else onCancel()}}>
    <h2 id={id+'-title'}>{title}</h2>
    <p id={id+'-message'}>{message}</p>
    <div className="confirmation-actions">
      <Button type="button" variant="secondary" size="small" disabled={busy} onClick={onCancel}>{cancelLabel}</Button>
      <Button type="button" variant="danger" size="small" loading={busy} loadingText="Working…" onClick={onConfirm}>{confirmLabel}</Button>
    </div>
  </dialog>;
}
