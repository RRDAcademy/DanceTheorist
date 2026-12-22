"use client";
import {useEffect,useState} from 'react';
import AuthorAvatar from './AuthorAvatar';
import Dropdown from './Dropdown';
import ConfirmationDialog from './ConfirmationDialog';

export type Profile={id:number;username:string;role:string;title:string;first_name:string;middle_name:string;last_name:string;email:string;phone_country:string;phone_number:string;photo_url:string;display_name:string};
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

export default function ProfileEditor({profile,busy,onSave,onPhoto}:{profile:Profile;busy:boolean;onSave:(data:ProfileDetails)=>Promise<boolean>;onPhoto:(file:File|null)=>Promise<void>}) {
  const [confirmRemove,setConfirmRemove]=useState(false);
  const [editingDetails,setEditingDetails]=useState(false);
  const [countries,setCountries]=useState<Country[]>([]);
  const [countryError,setCountryError]=useState(false);
  const [phoneCountry,setPhoneCountry]=useState(profile.phone_country);
  const [title,setTitle]=useState(profile.title);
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
  const phone=[profile.phone_country,profile.phone_number].filter(Boolean).join(' · ');

  return <section className="editor profile-editor"><ConfirmationDialog open={confirmRemove} title="Remove profile photo?" message="Your profile photo will be permanently removed and replaced with the default avatar." confirmLabel="Remove photo" busy={busy} onCancel={()=>setConfirmRemove(false)} onConfirm={()=>{setConfirmRemove(false);void onPhoto(null)}}/>
    <h2>My profile</h2>
    <p>Username · {profile.username} · {profile.role}</p>
    <div className="profile-photo"><AuthorAvatar src={profile.photo_url} name={profile.display_name}/><div><strong>Author photo</strong><p>Your name and photo appear beside your stories. Email and phone details stay private.</p></div></div>
    {!editingDetails&&<section className="profile-details-view" aria-label="Personal details">
      <h3>Personal details</h3>
      <dl>
        <div><dt>Name</dt><dd>{fullName}</dd></div>
        <div><dt>Email</dt><dd>{profile.email||'Not provided'}</dd></div>
        <div><dt>Phone</dt><dd>{phone||'Not provided'}</dd></div>
      </dl>
      <button type="button" disabled={busy} onClick={()=>setEditingDetails(true)}>Edit details</button>
    </section>}
    {editingDetails&&<>
      <form onSubmit={async event=>{
        event.preventDefault();
        const data=Object.fromEntries(new FormData(event.currentTarget)) as ProfileDetails;
        if(await onSave(data))setEditingDetails(false);
      }}>
        <h3>Edit personal details</h3>
        <div className="profile-fields">
          <label>Title (optional)<Dropdown ariaLabel="Title" name="title" value={title} onChange={setTitle} options={options}/></label>
          <label>First name<input name="first_name" defaultValue={profile.first_name} maxLength={150} required autoComplete="given-name"/></label>
          <label>Second name (optional)<input name="middle_name" defaultValue={profile.middle_name} maxLength={150} autoComplete="additional-name"/></label>
          <label>Surname<input name="last_name" defaultValue={profile.last_name} maxLength={150} required autoComplete="family-name"/></label>
        </div>
        <label>Email<input name="email" type="email" defaultValue={profile.email} autoComplete="email" required/></label>
        <div className="profile-fields">
          <label>Phone country and calling code<Dropdown ariaLabel="Phone country and calling code" name="phone_country" value={phoneCountry} onChange={setPhoneCountry} disabled={!countries.length} options={!countries.length?[{value:profile.phone_country,label:profile.phone_country==='ZA'?'South Africa (+27)':profile.phone_country}]:countries.map(country=>({value:country.region,label:country.name+' ('+country.calling_code+')'}))}/></label>
          <label>Phone number (optional)<input name="phone_number" type="tel" defaultValue={profile.phone_number} autoComplete="tel" placeholder="Enter your phone number" maxLength={30}/></label>
        </div>
        {countryError&&<p className="error" role="alert">Phone countries could not be loaded. Refresh the page to try again.</p>}
        <p className="field-help">Choose your country, then enter your local number or full international number.</p>
        <div className="toolbar"><button disabled={busy||!countries.length}>Save details</button><button type="button" className="profile-cancel" disabled={busy} onClick={()=>{setTitle(profile.title);setPhoneCountry(profile.phone_country);setEditingDetails(false)}}>Cancel</button></div>
      </form>
      <form onSubmit={async event=>{
        event.preventDefault();
        const form=event.currentTarget;
        const file=new FormData(form).get('photo');
        if(file instanceof File&&file.size){await onPhoto(file);form.reset()}
      }}>
        <h3>Profile photo</h3>
        <label>Choose a new photo<input name="photo" type="file" accept="image/png,image/jpeg,image/webp" required disabled={busy}/></label>
        <p className="field-help">PNG, JPEG or WebP, under 4 MB. A person avatar appears when you have no photo.</p>
        <div className="toolbar"><button disabled={busy}>Upload photo</button>{profile.photo_url&&<button type="button" disabled={busy} onClick={()=>setConfirmRemove(true)}>Remove photo</button>}</div>
      </form>
    </>}
  </section>;
}
