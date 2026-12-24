'use client';
import {FormEvent,useState} from 'react';
import DataTable from './DataTable';
import ModalDialog from './ModalDialog';
import ConfirmationDialog from './ConfirmationDialog';
import {AccountTableSkeleton} from './Skeleton';
import AuthorAvatar from './AuthorAvatar';
import Button from './Button';
import Dropdown from './Dropdown';
import {clearInvalidField,FieldLabel,FormError,validateNativeForm} from '../../shared/FormValidation';

export type ManagedAccount={id:number;username:string;first_name:string;last_name:string;role:string;is_active:boolean;photo_url?:string;photo_preview?:string};
export type ManagedInvitation={id:number;email:string;role:string;status:'Pending'|'Accepted'|'Expired'|'Revoked';created_at:string;expires_at:string};
type NewInvitation={email:string;role:string};
export default function AccountsPanel({accounts,invitations,loading,busy,inviteOpen,onInviteOpenChange,onInvite,onToggle,onResend,onRevoke}:{accounts:ManagedAccount[];invitations:ManagedInvitation[];loading:boolean;busy:boolean;inviteOpen:boolean;onInviteOpenChange:(open:boolean)=>void;onInvite:(data:NewInvitation)=>Promise<boolean>;onToggle:(account:ManagedAccount)=>void;onResend:(invitation:ManagedInvitation)=>void;onRevoke:(invitation:ManagedInvitation)=>void}){
 const[role,setRole]=useState('admin');const[revokeTarget,setRevokeTarget]=useState<ManagedInvitation|null>(null);const[formError,setFormError]=useState('');
 async function submit(event:FormEvent<HTMLFormElement>){event.preventDefault();const form=event.currentTarget;const validationError=validateNativeForm(form);if(validationError){setFormError(validationError);return}const email=String(new FormData(form).get('email')||'');if(await onInvite({email,role})){onInviteOpenChange(false);setRole('admin')}}
 const accountColumns=[
  {key:'username',heading:'Username',render:(account:ManagedAccount)=><span className="account-identity"><AuthorAvatar src={account.photo_url} preview={account.photo_preview} name={[account.first_name,account.last_name].filter(Boolean).join(' ')||account.username}/><span className="account-identity-copy"><strong>{account.username}</strong><small className="account-mobile-name">{[account.first_name,account.last_name].filter(Boolean).join(' ')||'Name not provided'}</small></span></span>},
  {key:'name',heading:'Name',render:(account:ManagedAccount)=>[account.first_name,account.last_name].filter(Boolean).join(' ')||'—'},
  {key:'role',heading:'Role',render:(account:ManagedAccount)=><span className="account-role">{account.role}</span>},
  {key:'status',heading:'Status',render:(account:ManagedAccount)=><span className={'account-status '+(account.is_active?'is-active':'is-inactive')}>{account.is_active?'Active':'Inactive'}</span>},
  {key:'actions',heading:'Actions',render:(account:ManagedAccount)=><Button type="button" variant={account.is_active?'danger':'secondary'} size="small" disabled={busy} onClick={()=>onToggle(account)}>{account.is_active?'Deactivate':'Activate'}</Button>},
 ];
 const invitationColumns=[
  {key:'email',heading:'Email',render:(item:ManagedInvitation)=><strong>{item.email}</strong>},
  {key:'role',heading:'Role',render:(item:ManagedInvitation)=><span className="account-role">{item.role}</span>},
  {key:'status',heading:'Status',render:(item:ManagedInvitation)=><span className={'account-status '+(item.status==='Pending'?'is-active':'is-inactive')}>{item.status}</span>},
  {key:'expires',heading:'Expires',render:(item:ManagedInvitation)=>new Intl.DateTimeFormat('en-GB',{timeZone:'Africa/Johannesburg',day:'2-digit',month:'2-digit',year:'numeric'}).format(new Date(item.expires_at))},
  {key:'actions',heading:'Actions',render:(item:ManagedInvitation)=>item.status==='Pending'?<span className="invitation-actions"><Button type="button" variant="secondary" size="small" disabled={busy} onClick={()=>onResend(item)}>Resend</Button><Button type="button" variant="danger" size="small" disabled={busy} onClick={()=>setRevokeTarget(item)}>Revoke</Button></span>:'—'},
 ];
 return <section className="accounts-panel">
  {loading?<AccountTableSkeleton/>:<DataTable className="accounts-data-table" columns={accountColumns} rows={accounts} rowKey={account=>account.id} emptyMessage="No accounts have been created yet."/>}
  <h2>Invitations</h2>
  {loading?<AccountTableSkeleton/>:<DataTable className="invitations-data-table" columns={invitationColumns} rows={invitations} rowKey={item=>item.id} emptyMessage="No invitations have been sent yet."/>}
  <ConfirmationDialog open={!!revokeTarget} title="Revoke invitation?" message={revokeTarget?`Revoke the invitation sent to ${revokeTarget.email}? Its link will stop working.`:''} confirmLabel="Revoke invitation" busy={busy} onCancel={()=>setRevokeTarget(null)} onConfirm={()=>{const item=revokeTarget;if(!item)return;setRevokeTarget(null);onRevoke(item)}}/>
  <ModalDialog open={inviteOpen} title="Invite an account" busy={busy} onClose={()=>{if(!busy)onInviteOpenChange(false)}}><form className="account-invite-form" noValidate onInputCapture={event=>{clearInvalidField(event.target);setFormError('')}} onSubmit={event=>void submit(event)}>
   <p>We’ll email a one-use invitation link. They’ll choose their username and password.</p>
   <label><FieldLabel required>Email address</FieldLabel><input name="email" type="email" autoComplete="email" required maxLength={254}/></label>
   <label><FieldLabel required>Role</FieldLabel><Dropdown ariaLabel="Role" value={role} onChange={setRole} options={[{value:'admin',label:'Admin'},{value:'owner',label:'Owner'}]}/></label>
   <FormError message={formError}/>
   <div className="form-dialog-actions"><Button type="button" variant="secondary" size="small" disabled={busy} onClick={()=>onInviteOpenChange(false)}>Cancel</Button><Button type="submit" size="small" loading={busy} loadingText="Sending…">Send invitation</Button></div>
  </form></ModalDialog>
 </section>;
}
