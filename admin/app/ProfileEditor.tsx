"use client";
import {useEffect,useState} from 'react';
import AuthorAvatar from './AuthorAvatar';
import Dropdown from './Dropdown';
import ConfirmationDialog from './ConfirmationDialog';
import AvatarCropDialog from './AvatarCropDialog';
import Button from './Button';
import {clearInvalidField,FieldLabel,FormError,validateNativeForm} from '../../shared/FormValidation';

export type Profile={id:number;username:string;role:string;title:string;first_name:string;middle_name:string;last_name:string;email:string;phone_country:string;phone_number:string;photo_url:string;photo_preview:string;display_name:string};
type ProfileDetails=Pick<Profile,'title'|'first_name'|'middle_name'|'last_name'|'email'|'phone_country'|'phone_number'>;
type Country={region:string;calling_code:string;name:string};

const titleOptions=[
  {value:'',label:'No title'},
  {value:'Mr',label:'Mr'},
  {value:'Mrs',label:'Mrs'},
  {value:'Ms',label:'Ms'},
  {value:'Miss',label:'Miss'},
  {value:'Mx',label:'Mx'},
  {value:'Dr',label:'Dr'},
  {value:'Prof',label:'Prof'},
  {value:'Rev',label:'Rev'},
  {value:'Adv',label:'Adv'},
];

export default function ProfileEditor({profile,busy,editingDetails,editingPhoto,onEditingDetailsChange,onEditingPhotoChange,onSave,onPhoto,onPassword}:{profile:Profile;busy:boolean;editingDetails:boolean;editingPhoto:boolean;onEditingDetailsChange:(value:boolean)=>void;onEditingPhotoChange:(value:boolean)=>void;onSave:(data:ProfileDetails)=>Promise<boolean>;onPhoto:(file:File|null)=>Promise<boolean>;onPassword:(data:Record<string,FormDataEntryValue>)=>Promise<boolean>}) {
  const [confirmRemove,setConfirmRemove]=useState(false);
  const [editingPassword,setEditingPassword]=useState(false);
  const [countries,setCountries]=useState<Country[]>([]);
  const [countryError,setCountryError]=useState(false);
  const [detailsError,setDetailsError]=useState('');
  const [passwordError,setPasswordError]=useState('');
  const [phoneCountry,setPhoneCountry]=useState(profile.phone_country);
  const [title,setTitle]=useState(profile.title);
  const [cropFile,setCropFile]=useState<File|null>(null);
  useEffect(()=>{setPhoneCountry(profile.phone_country);setTitle(profile.title)},[profile.phone_country,profile.title]);
  useEffect(()=>{
    if(!editingDetails)return;
    let active=true;
    fetch('/api/phone-countries/').then(response=>{
      if(!response.ok)throw Error('Unable to load phone countries');
      return response.json();
    }).then((items:{region:string;calling_code:string}[])=>{
      const names=new Intl.DisplayNames(['en'],{type:'region'});
      if(active)setCountries(items.map(item=>({...item,name:names.of(item.region)||item.region})).sort((a,b)=>a.name.localeCompare(b.name)));
    }).catch(()=>{if(active)setCountryError(true)});
    return ()=>{active=false};
  },[editingDetails]);

  const options=profile.title&&!titleOptions.some(option=>option.value===profile.title)
    ?[...titleOptions,{value:profile.title,label:profile.title}]
    :titleOptions;
  const fullName=[profile.title,profile.first_name,profile.middle_name,profile.last_name].filter(Boolean).join(' ')||profile.display_name||profile.username;
  const phone=profile.phone_number?[profile.phone_country,profile.phone_number].filter(Boolean).join(' · '):'';

  return <section className="editor profile-editor"><ConfirmationDialog open={confirmRemove} title="Remove profile photo?" message="Permanently delete your current profile photo? This cannot be undone." confirmLabel="Remove photo" busy={busy} onCancel={()=>setConfirmRemove(false)} onConfirm={async()=>{if(await onPhoto(null)){setConfirmRemove(false);onEditingPhotoChange(false)}}}/><AvatarCropDialog file={cropFile} onCancel={()=>setCropFile(null)} onSave={async file=>{if(await onPhoto(file)){setCropFile(null);onEditingPhotoChange(false)}}}/>
    <p>Username · {profile.username} · {profile.role}</p>
    <div className="profile-photo"><AuthorAvatar src={profile.photo_url} preview={profile.photo_preview} name={profile.display_name}/><strong className="profile-photo-name">{fullName}</strong></div>
    {editingPhoto&&<div className="profile-photo-upload"><label>{profile.photo_url?'Replace current photo':'Add a profile photo'}<input type="file" accept="image/png,image/jpeg,image/webp" disabled={busy} onChange={event=>{const file=event.currentTarget.files?.[0];if(file)setCropFile(file)}}/></label><p className="field-help">PNG, JPEG or WebP. Drag and zoom the round crop, then save it.</p><div className="profile-photo-edit-actions"><Button type="button" variant="secondary" size="small" disabled={busy} onClick={()=>{onEditingPhotoChange(false);setCropFile(null)}}>Cancel</Button>{profile.photo_url&&<Button type="button" variant="danger" size="small" disabled={busy} onClick={()=>setConfirmRemove(true)}>Remove current photo</Button>}</div></div>}
    {!editingDetails&&<section className="profile-details-view" aria-label="Personal details">
      <h3>Personal details</h3>
      <dl>
        <div><dt>Name</dt><dd>{fullName}</dd></div>
        <div><dt>Email</dt><dd>{profile.email||'Not provided'}</dd></div>
        <div><dt>Phone</dt><dd>{phone||'Not provided'}</dd></div>
      </dl>
    </section>}
    {editingDetails&&<>
      <form noValidate onInputCapture={event=>{clearInvalidField(event.target);setDetailsError('')}} onSubmit={async event=>{
        event.preventDefault();
        const validationError=validateNativeForm(event.currentTarget);if(validationError){setDetailsError(validationError);return}
        const data=Object.fromEntries(new FormData(event.currentTarget)) as ProfileDetails;
        if(await onSave(data))onEditingDetailsChange(false);
      }}>
        <h3>Edit personal details</h3>
        <div className="profile-fields">
          <label><FieldLabel>Title (optional)</FieldLabel><Dropdown ariaLabel="Title" name="title" value={title} onChange={setTitle} options={options}/></label>
          <label><FieldLabel required>First name</FieldLabel><input name="first_name" defaultValue={profile.first_name} maxLength={150} required autoComplete="given-name"/></label>
          <label><FieldLabel>Second name (optional)</FieldLabel><input name="middle_name" defaultValue={profile.middle_name} maxLength={150} autoComplete="additional-name"/></label>
          <label><FieldLabel required>Surname</FieldLabel><input name="last_name" defaultValue={profile.last_name} maxLength={150} required autoComplete="family-name"/></label>
        </div>
        <label><FieldLabel required>Email</FieldLabel><input name="email" type="email" defaultValue={profile.email} autoComplete="email" required/></label>
        <div className="profile-fields">
          <label><FieldLabel>Phone country and calling code</FieldLabel><Dropdown ariaLabel="Phone country and calling code" name="phone_country" value={phoneCountry} onChange={setPhoneCountry} disabled={!countries.length} options={!countries.length?[{value:profile.phone_country,label:profile.phone_country==='ZA'?'South Africa (+27)':profile.phone_country}]:countries.map(country=>({value:country.region,label:country.name+' ('+country.calling_code+')'}))}/></label>
          <label><FieldLabel>Phone number (optional)</FieldLabel><input name="phone_number" type="tel" defaultValue={profile.phone_number} autoComplete="tel" placeholder="Enter your phone number" maxLength={30}/></label>
        </div>
        {countryError&&<p className="error" role="alert">Phone countries could not be loaded. Refresh the page to try again.</p>}
        <FormError message={detailsError}/>
        <p className="field-help">Choose your country, then enter your local number or full international number.</p>
        <div className="toolbar"><Button type="submit" size="small" disabled={busy||!countries.length}>Save details</Button><Button type="button" variant="secondary" size="small" disabled={busy} onClick={()=>{setTitle(profile.title);setPhoneCountry(profile.phone_country);onEditingDetailsChange(false)}}>Cancel</Button></div>
      </form>
    </>}
    {!editingPassword?<div className="profile-password-action"><Button type="button" variant="secondary" size="small" disabled={busy} onClick={()=>setEditingPassword(true)}>Change password</Button></div>:<form className="profile-password-form" noValidate onInputCapture={event=>{clearInvalidField(event.target);setPasswordError('')}} onSubmit={async event=>{event.preventDefault();const form=event.currentTarget;const validationError=validateNativeForm(form);if(validationError){setPasswordError(validationError);return}const data=Object.fromEntries(new FormData(form));if(await onPassword(data)){form.reset();setEditingPassword(false)}}}><h3>Change password</h3><label><FieldLabel required>Current password</FieldLabel><input name="current_password" type="password" required autoComplete="current-password"/></label><label><FieldLabel required>New password</FieldLabel><input name="new_password" type="password" minLength={8} required autoComplete="new-password"/></label><FormError message={passwordError}/><div className="toolbar"><Button type="submit" size="small" loading={busy} loadingText="Changing…">Change password</Button><Button type="button" variant="secondary" size="small" disabled={busy} onClick={()=>setEditingPassword(false)}>Cancel</Button></div></form>}
  </section>;
}
