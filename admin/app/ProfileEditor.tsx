"use client";
import {useEffect,useState} from 'react';
import AuthorAvatar from './AuthorAvatar';
import Dropdown from './Dropdown';
import ConfirmationDialog from './ConfirmationDialog';

export type Profile={id:number;username:string;role:string;title:string;first_name:string;middle_name:string;last_name:string;email:string;phone_country:string;phone_number:string;photo_url:string;display_name:string};
type ProfileDetails=Pick<Profile,'title'|'first_name'|'middle_name'|'last_name'|'email'|'phone_country'|'phone_number'>;
type Country={region:string;calling_code:string;name:string};

export default function ProfileEditor({profile,busy,onSave,onPhoto}:{profile:Profile;busy:boolean;onSave:(data:ProfileDetails)=>Promise<void>;onPhoto:(file:File|null)=>Promise<void>}) {
  const [confirmRemove,setConfirmRemove]=useState(false);
  const [countries,setCountries]=useState<Country[]>([]);
  const [countryError,setCountryError]=useState(false);
  const [phoneCountry,setPhoneCountry]=useState(profile.phone_country);
  useEffect(()=>setPhoneCountry(profile.phone_country),[profile.phone_country]);
  useEffect(()=>{
    let active=true;
    fetch('/api/phone-countries/').then(response=>{
      if(!response.ok)throw Error('Unable to load phone countries');
      return response.json();
    }).then((items:{region:string;calling_code:string}[])=>{
      const names=new Intl.DisplayNames(['en'],{type:'region'});
      if(active)setCountries(items.map(item=>({...item,name:names.of(item.region)||item.region})).sort((a,b)=>a.name.localeCompare(b.name)));
    }).catch(()=>{if(active)setCountryError(true)});
    return ()=>{active=false};
  },[]);

  return <section className="editor profile-editor"><ConfirmationDialog open={confirmRemove} title="Remove profile photo?" message="Your profile photo will be permanently removed and replaced with the default avatar." confirmLabel="Remove photo" busy={busy} onCancel={()=>setConfirmRemove(false)} onConfirm={()=>{setConfirmRemove(false);void onPhoto(null)}}/>
    <h2>My profile</h2>
    <p>Username · {profile.username} · {profile.role}</p>
    <div className="profile-photo"><AuthorAvatar src={profile.photo_url} name={profile.display_name}/><div><strong>Author photo</strong><p>Your name and photo appear beside your stories. Email and phone details stay private.</p></div></div>
    <form onSubmit={async event=>{
      event.preventDefault();
      const form=event.currentTarget;
      const file=new FormData(form).get('photo');
      if(file instanceof File&&file.size){await onPhoto(file);form.reset()}
    }}>
      <label>Profile image<input name="photo" type="file" accept="image/png,image/jpeg,image/webp" required disabled={busy}/></label>
      <p className="field-help">PNG, JPEG or WebP, under 4 MB. A person avatar appears when you have no photo.</p>
      <div className="toolbar"><button disabled={busy}>Upload photo</button>{profile.photo_url&&<button type="button" disabled={busy} onClick={()=>setConfirmRemove(true)}>Remove photo</button>}</div>
    </form>
    <form key={JSON.stringify([profile.title,profile.first_name,profile.middle_name,profile.last_name,profile.email,profile.phone_country,profile.phone_number])} onSubmit={event=>{
      event.preventDefault();
      const data=Object.fromEntries(new FormData(event.currentTarget)) as ProfileDetails;
      onSave(data);
    }}>
      <h3>Personal details</h3>
      <div className="profile-fields">
        <label>Title (optional)<input name="title" defaultValue={profile.title} placeholder="e.g. Dr, Mr, Ms, Prof" maxLength={30} autoComplete="honorific-prefix"/></label>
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
      <button disabled={busy||!countries.length}>Save profile</button>
    </form>
  </section>;
}
