'use client';
import {FormEvent,useState} from 'react';
import DataTable,{type TableColumn} from './DataTable';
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
type AccountListRow={kind:'account';id:number;account:ManagedAccount}|{kind:'invitation';id:number;invitation:ManagedInvitation};
export default function AccountsPanel({accounts,invitations,loading,busy,inviteOpen,onInviteOpenChange,onInvite,onToggle,onResend,onRevoke}:{accounts:ManagedAccount[];invitations:ManagedInvitation[];loading:boolean;busy:boolean;inviteOpen:boolean;onInviteOpenChange:(open:boolean)=>void;onInvite:(data:NewInvitation)=>Promise<boolean>;onToggle:(account:ManagedAccount)=>void;onResend:(invitation:ManagedInvitation)=>void;onRevoke:(invitation:ManagedInvitation)=>void}){
 const[role,setRole]=useState('');const[revokeTarget,setRevokeTarget]=useState<ManagedInvitation|null>(null);const[formError,setFormError]=useState('');
 async function submit(event:FormEvent<HTMLFormElement>){event.preventDefault();const form=event.currentTarget;const validationError=validateNativeForm(form);if(validationError){setFormError(validationError);return}if(!role){setFormError('Choose an account role.');return}const email=String(new FormData(form).get('email')||'');if(await onInvite({email,role})){onInviteOpenChange(false);setRole('');setFormError('')}}
 const accountRows:AccountListRow[]=[...accounts.map(account=>({kind:'account' as const,id:account.id,account})),...invitations.filter(item=>item.status==='Pending').map(invitation=>({kind:'invitation' as const,id:invitation.id,invitation}))];
 const accountColumns:TableColumn<AccountListRow>[]=[
  {key:'username',heading:'User',render:row=>row.kind==='account'?<span className="account-identity"><AuthorAvatar src={row.account.photo_url} preview={row.account.photo_preview} name={[row.account.first_name,row.account.last_name].filter(Boolean).join(' ')||row.account.username}/><span className="account-identity-copy"><strong>{row.account.username}</strong><small className="account-mobile-name">{[row.account.first_name,row.account.last_name].filter(Boolean).join(' ')||'Name not provided'}</small></span></span>:<span className="account-identity"><AuthorAvatar name={row.invitation.email}/><span className="account-identity-copy"><strong>{row.invitation.email}</strong><small className="account-mobile-name">Invitation</small></span></span>},
  {key:'name',heading:'Name',render:row=>row.kind==='account'?[row.account.first_name,row.account.last_name].filter(Boolean).join(' ')||'—':'—'},
  {key:'role',heading:'Role',render:row=><span className="account-role">{row.kind==='account'?row.account.role:row.invitation.role}</span>},
  {key:'status',heading:'Status',render:row=>row.kind==='invitation'?<span className="account-status is-pending">Pending</span>:<span className={'account-status '+(row.account.is_active?'is-active':'is-inactive')}>{row.account.is_active?'Active':'Inactive'}</span>},
  {key:'actions',heading:'Actions',render:row=>row.kind==='invitation'?<span className="invitation-actions"><Button type="button" variant="secondary" size="small" disabled={busy} onClick={()=>onResend(row.invitation)}>Resend</Button><Button type="button" variant="danger" size="small" disabled={busy} onClick={()=>setRevokeTarget(row.invitation)}>Revoke</Button></span>:<Button type="button" variant={row.account.is_active?'danger':'secondary'} size="small" disabled={busy} onClick={()=>onToggle(row.account)}>{row.account.is_active?'Deactivate':'Activate'}</Button>},
 ];
 return <section className="accounts-panel">
  {loading?<AccountTableSkeleton/>:<DataTable className="accounts-data-table" columns={accountColumns} rows={accountRows} rowKey={row=>row.kind+'-'+row.id} emptyMessage="No users or pending invitations yet."/>}
  <ConfirmationDialog open={!!revokeTarget} title="Revoke invitation?" message={revokeTarget?`Revoke the invitation sent to ${revokeTarget.email}? Its link will stop working.`:''} confirmLabel="Revoke invitation" busy={busy} onCancel={()=>setRevokeTarget(null)} onConfirm={()=>{const item=revokeTarget;if(!item)return;setRevokeTarget(null);onRevoke(item)}}/>
  <ModalDialog open={inviteOpen} title="Invite an account" busy={busy} onClose={()=>{if(!busy){setRole('');setFormError('');onInviteOpenChange(false)}}}><form className="account-invite-form" noValidate onInputCapture={event=>{clearInvalidField(event.target);setFormError('')}} onSubmit={event=>void submit(event)}>
   <p>We’ll email a one-use invitation link. They’ll set up their name and password; their email address will be their username.</p>
   <label><FieldLabel required>Email address</FieldLabel><input name="email" type="email" autoComplete="email" required maxLength={254}/></label>
   <label><FieldLabel required>Role</FieldLabel><Dropdown ariaLabel="Role" value={role} placeholder="Select role" portalMenu onChange={value=>{setRole(value);setFormError('')}} options={[{value:'admin',label:'Admin'},{value:'owner',label:'Owner'}]}/></label>
   <FormError message={formError}/>
   <div className="form-dialog-actions"><Button type="button" variant="secondary" size="small" disabled={busy} onClick={()=>{setRole('');setFormError('');onInviteOpenChange(false)}}>Cancel</Button><Button type="submit" size="small" loading={busy} loadingText="Sending…">Send invitation</Button></div>
  </form></ModalDialog>
 </section>;
}
