'use client';

import {FormEvent,useEffect,useState,type InputHTMLAttributes} from 'react';
import {useRouter} from 'next/navigation';
import Link from 'next/link';
import Button from './Button';
import TurnstileWidget from '../../shared/TurnstileWidget';
import {clearInvalidField,FieldLabel,validateNativeForm} from '../../shared/FormValidation';

type Mode='login'|'forgot'|'reset'|'invite';
async function post(path:string,data:Record<string,unknown>){
  const csrf=await fetch('/api/csrf/');
  if(!csrf.ok)throw Error('Security token unavailable. Refresh and try again.');
  const {csrfToken}=await csrf.json();
  const response=await fetch('/api/'+path,{method:'POST',headers:{'Content-Type':'application/json','X-CSRFToken':csrfToken},body:JSON.stringify(data)});
  const result=await response.json().catch(()=>({}));
  if(!response.ok)throw Error(Array.isArray(result.detail)?result.detail.join(' '):result.detail||'The request could not be completed.');
  return result;
}

function PasswordField({id,...props}:Omit<InputHTMLAttributes<HTMLInputElement>,'type'> & {id:string}){
  const [visible,setVisible]=useState(false);
  return <div className="password-field"><input {...props} id={id} type={visible?'text':'password'}/><Button variant="icon" size="small" className="password-toggle" type="button" aria-label={visible?'Hide password':'Show password'} aria-pressed={visible} aria-controls={id} onClick={()=>setVisible(value=>!value)}><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12Z"/><circle cx="12" cy="12" r="3"/>{visible&&<path d="m3 3 18 18"/>}</svg></Button></div>;
}

export default function AuthScreen({mode,onLogin,busy=false,error=''}:{mode:Mode;onLogin:(data:{username:string;password:string;turnstile_token:string})=>Promise<void>;busy?:boolean;error?:string}){
  const router=useRouter();
  const [localBusy,setLocalBusy]=useState(false);const [localError,setLocalError]=useState('');const [notice,setNotice]=useState('');
  const [completion,setCompletion]=useState('');
  const [turnstileToken,setTurnstileToken]=useState('');const [resetKey,setResetKey]=useState(0);
  const [invite,setInvite]=useState<{email:string;role:string}|null>(null);const [inviteLoading,setInviteLoading]=useState(mode==='invite');
  const working=busy||localBusy;
  useEffect(()=>{
    setLocalError('');setNotice('');setTurnstileToken('');
    if(mode==='login'){
      const params=new URLSearchParams(window.location.search);
      setCompletion(params.get('reset')==='complete'?'Your password was updated. Sign in with your new password.':params.get('invited')==='complete'?'Your account is ready. Sign in to continue.':'');
    }else setCompletion('');
  },[mode]);
  useEffect(()=>{
    if(mode!=='invite')return;
    const token=new URLSearchParams(window.location.search).get('token')||'';
    if(!token){setLocalError('This invitation link is missing its token. Ask the owner to send another invitation.');setInviteLoading(false);return}
    fetch('/api/invitations/accept/details/?token='+encodeURIComponent(token),{cache:'no-store'}).then(async response=>{
      const data=await response.json().catch(()=>({}));if(!response.ok)throw Error(data.detail||'This invitation is invalid or expired.');return data;
    }).then(setInvite).catch(reason=>setLocalError(reason instanceof Error?reason.message:'This invitation is invalid or expired.')).finally(()=>setInviteLoading(false));
  },[mode]);
  async function submit(event:FormEvent<HTMLFormElement>){
    event.preventDefault();if(working)return;setLocalError('');setNotice('');
    const validationError=validateNativeForm(event.currentTarget);if(validationError){setLocalError(validationError);return}
    const values=Object.fromEntries(new FormData(event.currentTarget));
    if(mode==='login'){
      if(!turnstileToken){setLocalError('Complete the security verification before signing in.');return}
      setLocalBusy(true);try{await onLogin({username:String(values.username),password:String(values.password),turnstile_token:turnstileToken})}catch(reason){setLocalError(reason instanceof Error?reason.message:'Sign-in failed. Please try again.')}finally{setTurnstileToken('');setResetKey(value=>value+1);setLocalBusy(false)}return;
    }
    if(!turnstileToken){setLocalError('Complete the security verification before continuing.');return}
    setLocalBusy(true);
    try{
      if(mode==='forgot'){
        const result=await post('password-reset/',{email:values.email,turnstile_token:turnstileToken});setNotice(result.detail||'If an active account matches that email, password reset instructions will be sent shortly.');
      }else if(mode==='reset'){
        const params=new URLSearchParams(window.location.search);
        await post('password-reset/confirm/',{uid:params.get('uid'),token:params.get('token'),password:values.password,confirm_password:values.confirm_password,turnstile_token:turnstileToken});
        router.replace('/login?reset=complete');return;
      }else{
        const params=new URLSearchParams(window.location.search);
        await post('invitations/accept/',{token:params.get('token'),first_name:values.first_name,last_name:values.last_name,password:values.password,confirm_password:values.confirm_password,turnstile_token:turnstileToken});
        router.replace('/login?invited=complete');return;
      }
    }catch(reason){setLocalError(reason instanceof Error?reason.message:'The request could not be completed. Please try again.')}
    finally{setTurnstileToken('');setResetKey(value=>value+1);setLocalBusy(false)}
  }
  const config={
    login:{title:'Sign in',description:'Sign in to your writing space.',submit:'Sign in',action:'admin_login'},
    forgot:{title:'Reset your password',description:'Enter the email address on your account and we’ll send a reset link if it matches.',submit:'Send reset link',action:'password_reset_request'},
    reset:{title:'Choose a new password',description:'Set a new password for your account.',submit:'Update password',action:'password_reset_confirm'},
    invite:{title:'Finish your account',description:'Choose your name and password to join DanceTheorist.',submit:'Complete account',action:'invite_accept'},
  }[mode];
  return <main className="login-page auth-screen"><section className="login-form-panel"><div className="login-form-content">
    <img className="auth-brand-logo" src="/images/logo.png" alt="DanceTheorist" />
    <h1 className="auth-screen-title">{config.title}</h1>
    {mode!=='login'&&<p>{config.description}</p>}
    {mode==='invite'&&invite&&<p className="auth-invite-details">Invitation for <strong>{invite.email}</strong> · {invite.role}</p>}
    {mode==='invite'&&inviteLoading?<p role="status">Checking invitation…</p>:mode==='invite'&&!invite?<p role="alert" className="error">{localError||'This invitation is invalid or expired. Ask the owner to send a new invitation.'}</p>:<form noValidate onInputCapture={event=>{clearInvalidField(event.target);setLocalError('')}} onSubmit={submit}>
      {mode==='login'&&<><label>Username or email<input name="username" type="text" autoComplete="username" required/></label><div className="auth-password-label"><label htmlFor="login-password">Password</label><Link href="/forgot-password">Forgot password?</Link></div><PasswordField id="login-password" name="password" autoComplete="current-password" required/></>}
      {mode==='forgot'&&<label>Email address<input name="email" type="email" autoComplete="email" required maxLength={254}/></label>}
      {mode==='reset'&&<><label htmlFor="reset-password">New password</label><PasswordField id="reset-password" name="password" autoComplete="new-password" minLength={8} maxLength={4096} required/><label htmlFor="reset-confirm-password">Confirm new password</label><PasswordField id="reset-confirm-password" name="confirm_password" autoComplete="new-password" minLength={8} maxLength={4096} required/></>}
      {mode==='invite'&&<><label><FieldLabel required>First name</FieldLabel><input name="first_name" autoComplete="given-name" maxLength={150} required/></label><label><FieldLabel required>Surname</FieldLabel><input name="last_name" autoComplete="family-name" maxLength={150} required/></label><label htmlFor="invite-password"><FieldLabel required>Password</FieldLabel></label><PasswordField id="invite-password" name="password" autoComplete="new-password" minLength={8} maxLength={4096} required/><label htmlFor="invite-confirm_password"><FieldLabel required>Confirm password</FieldLabel></label><PasswordField id="invite-confirm_password" name="confirm_password" autoComplete="new-password" minLength={8} maxLength={4096} required/></>}
      {mode!=='invite'||invite?<TurnstileWidget action={config.action} resetKey={resetKey} onToken={setTurnstileToken} onError={()=>setLocalError('Security verification could not load. Refresh the page and try again.')}/>:null}
      {(localError||error)&&<p role="alert" className="error">{localError||error}</p>}{completion&&<p role="status" className="notice">{completion}</p>}{notice&&<p role="status" className="notice">{notice}</p>}
      <Button type="submit" loading={working} loadingText={mode==='login'?'Signing in…':'Working…'} disabled={working||!turnstileToken}>{config.submit}</Button>
      {mode!=='login'&&<p className="auth-return-link"><Link href="/login">Back to sign in</Link></p>}
    </form>}
  </div></section><aside className="login-visual" aria-label="DanceTheorist journal"><div><span className="login-visual-kicker">DANCE · IDEAS · REFLECTION</span><h2>A space for stories, ideas and human experience.</h2><p>DanceTheorist Journal</p></div><span className="login-visual-mark">DT</span></aside></main>;
}
