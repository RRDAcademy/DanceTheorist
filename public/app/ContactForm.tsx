'use client';

import {FormEvent,useState} from 'react';
import TurnstileWidget from '../../shared/TurnstileWidget';
import {clearInvalidField,FieldLabel,validateNativeForm} from '../../shared/FormValidation';

async function responseMessage(response:Response){
  const data=await response.json().catch(()=>({}));
  if(!response.ok)throw Error(data.detail||'Your message could not be sent. Please try again.');
  return data.detail||'Thank you. Your message has been sent.';
}

export default function ContactForm(){
  const [token,setToken]=useState('');const [resetKey,setResetKey]=useState(0);
  const [busy,setBusy]=useState(false);const [message,setMessage]=useState('');const [error,setError]=useState('');
  async function submit(event:FormEvent<HTMLFormElement>){
    event.preventDefault();if(busy)return;const form=event.currentTarget;
    const validationError=validateNativeForm(form);if(validationError){setError(validationError);return}
    if(!token){setError('Complete the verification before sending your message.');return}
    setBusy(true);setMessage('');setError('');
    try{
      const values=Object.fromEntries(new FormData(form));
      const response=await fetch('/api/contact',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({...values,turnstile_token:token})});
      setMessage(await responseMessage(response));form.reset();
    }catch(reason){setError(reason instanceof Error?reason.message:'Your message could not be sent. Please try again.')}
    finally{setToken('');setResetKey(value=>value+1);setBusy(false)}
  }
  return <form className="public-contact-form" noValidate onInputCapture={event=>{clearInvalidField(event.target);setError('')}} onSubmit={submit}>
    <div className="public-contact-identity"><label><FieldLabel required>Your name</FieldLabel><input name="name" autoComplete="name" maxLength={100} required/></label>
    <label><FieldLabel required>Email address</FieldLabel><input name="email" type="email" autoComplete="email" maxLength={254} required/></label></div>
    <label><FieldLabel required>Subject</FieldLabel><input name="subject" maxLength={160} required/></label>
    <label><FieldLabel required>Message</FieldLabel><textarea name="message" rows={5} maxLength={5000} required/></label>
    <TurnstileWidget action="contact_submit" resetKey={resetKey} onToken={setToken} onError={()=>setError('Security verification could not load. Refresh the page and try again.')}/>
    {error&&<p role="alert" className="error">{error}</p>}{message&&<p role="status" className="notice">{message}</p>}
    <button type="submit" disabled={busy||!token}>{busy?'Sending…':'Send message'}</button>
  </form>;
}
