'use client';
import {ReactNode,useEffect,useRef} from 'react';
import Button from './Button';

export default function ModalDialog({open,title,onClose,children,busy=false}:{open:boolean;title:string;onClose:()=>void;children:ReactNode;busy?:boolean}){
 const ref=useRef<HTMLDialogElement>(null);
 useEffect(()=>{const dialog=ref.current;if(open&&!dialog?.open)dialog?.showModal();if(!open&&dialog?.open)dialog.close()},[open]);
 return <dialog ref={ref} className="form-dialog" aria-labelledby="form-dialog-title" onCancel={event=>{if(busy)event.preventDefault();else onClose()}}><div className="form-dialog-heading"><h2 id="form-dialog-title">{title}</h2><Button variant="icon" size="small" type="button" disabled={busy} aria-label="Close dialog" onClick={onClose}>×</Button></div>{children}</dialog>
}
