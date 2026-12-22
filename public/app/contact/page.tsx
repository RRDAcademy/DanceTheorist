import BackButton from '../BackButton';
import PublicNav from '../PublicNav';
import {Suspense} from 'react';
import {Skeleton} from '../Skeleton';
async function Content(){let value='';try{const r=await fetch(`${process.env.BACKEND_URL||'http://127.0.0.1:8002'}/api/public/settings/`,{cache:'no-store'});if(!r.ok)throw Error('Unable to retrieve publication details');value=(await r.json()).contact_email;}catch{return <p>We couldn’t retrieve these details. Please try again shortly.</p>}return value?<p>Email <a href={'mailto:'+value}>{value}</a></p>:<p>Contact details will be available soon.</p>}
export default function Page(){return <><PublicNav/><main><article><BackButton/><h1>Get in touch</h1><Suspense fallback={<Skeleton lines={5}/>}><Content/></Suspense></article></main></>}