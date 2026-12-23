'use client';
import {FormEvent,useState} from 'react';
import DataTable from './DataTable';
import Dropdown from './Dropdown';
import ModalDialog from './ModalDialog';
import ConfirmationDialog from './ConfirmationDialog';
import {AccountTableSkeleton} from './Skeleton';
import AuthorAvatar from './AuthorAvatar';
import Button from './Button';

export type ManagedAccount={id:number;username:string;first_name:string;last_name:string;role:string;is_active:boolean;photo_url?:string};
type NewAccount={username:string;first_name:string;last_name:string;password:string;role:string};
export default function AccountsPanel({accounts,loading,busy,createOpen,onCreateOpenChange,onCreate,onToggle}:{accounts:ManagedAccount[];loading:boolean;busy:boolean;createOpen:boolean;onCreateOpenChange:(open:boolean)=>void;onCreate:(data:NewAccount)=>Promise<boolean>;onToggle:(account:ManagedAccount)=>void}){
 const[role,setRole]=useState('admin');
 const[deactivateTarget,setDeactivateTarget]=useState<ManagedAccount|null>(null);
 async function submit(event:FormEvent<HTMLFormElement>){event.preventDefault();const data=Object.fromEntries(new FormData(event.currentTarget)) as unknown as NewAccount;data.role=role;if(await onCreate(data)){onCreateOpenChange(false);setRole('admin')}}
 const columns=[
  {key:'username',heading:'Username',render:(account:ManagedAccount)=><span className="account-identity"><AuthorAvatar src={account.photo_url} name={[account.first_name,account.last_name].filter(Boolean).join(' ')||account.username}/><strong>{account.username}</strong></span>},
  {key:'name',heading:'Name',render:(account:ManagedAccount)=>[account.first_name,account.last_name].filter(Boolean).join(' ')||'—'},
  {key:'role',heading:'Role',render:(account:ManagedAccount)=><span className="account-role">{account.role}</span>},
  {key:'status',heading:'Status',render:(account:ManagedAccount)=><span className={'account-status '+(account.is_active?'is-active':'is-inactive')}>{account.is_active?'Active':'Inactive'}</span>},
  {key:'actions',heading:'Actions',render:(account:ManagedAccount)=><Button type="button" variant={account.is_active?'danger':'secondary'} size="small" disabled={busy} onClick={()=>account.is_active?setDeactivateTarget(account):onToggle(account)}>{account.is_active?'Deactivate':'Activate'}</Button>},
 ];
 return <section className="accounts-panel">{loading?<AccountTableSkeleton/>:<DataTable columns={columns} rows={accounts} rowKey={account=>account.id} emptyMessage="No accounts have been created yet."/>}<ConfirmationDialog open={!!deactivateTarget} title="Deactivate account?" message={deactivateTarget?`Deactivate ${deactivateTarget.username}? They will no longer be able to sign in.`:''} confirmLabel="Deactivate account" busy={busy} onCancel={()=>setDeactivateTarget(null)} onConfirm={()=>{const account=deactivateTarget;if(!account)return;setDeactivateTarget(null);onToggle(account)}}/><ModalDialog open={createOpen} title="Create account" busy={busy} onClose={()=>{if(!busy)onCreateOpenChange(false)}}><form className="account-create-form" onSubmit={event=>void submit(event)}><label>Username<input name="username" autoComplete="username" required maxLength={150}/></label><div className="account-create-fields"><label>First name<input name="first_name" autoComplete="given-name" maxLength={150}/></label><label>Surname<input name="last_name" autoComplete="family-name" maxLength={150}/></label></div><label>Initial password<input name="password" type="password" required minLength={8} autoComplete="new-password"/></label><label>Role<Dropdown ariaLabel="Role" value={role} onChange={setRole} options={[{value:'admin',label:'Admin'},{value:'owner',label:'Owner'}]}/></label><div className="form-dialog-actions"><Button type="button" variant="secondary" size="small" disabled={busy} onClick={()=>onCreateOpenChange(false)}>Cancel</Button><Button type="submit" size="small" loading={busy} loadingText="Creating…">Create account</Button></div></form></ModalDialog></section>
}
