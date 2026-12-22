"use client";
import {useEffect,useRef} from 'react';

type ConfirmationDialogProps={open:boolean;title:string;message:string;confirmLabel?:string;cancelLabel?:string;busy?:boolean;onConfirm:()=>void;onCancel:()=>void};

export default function ConfirmationDialog({open,title,message,confirmLabel='Confirm',cancelLabel='Cancel',busy=false,onConfirm,onCancel}:ConfirmationDialogProps) {
  const ref=useRef<HTMLDialogElement>(null);
  useEffect(()=>{
    const dialog=ref.current;
    if(open&&!dialog?.open)dialog?.showModal();
    if(!open&&dialog?.open)dialog.close();
  },[open]);
  return <dialog ref={ref} className="confirmation-dialog" aria-labelledby="confirmation-title" aria-describedby="confirmation-message" onCancel={event=>{if(busy)event.preventDefault();else onCancel()}}>
    <h2 id="confirmation-title">{title}</h2>
    <p id="confirmation-message">{message}</p>
    <div className="confirmation-actions">
      <button type="button" className="confirmation-cancel" disabled={busy} onClick={onCancel}>{cancelLabel}</button>
      <button type="button" className="confirmation-accept" disabled={busy} onClick={onConfirm}>{busy?'Working…':confirmLabel}</button>
    </div>
  </dialog>;
}
