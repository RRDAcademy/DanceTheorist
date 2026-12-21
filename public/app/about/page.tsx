import PublicNav from '../PublicNav';
import {Suspense} from 'react';
import {Skeleton} from '../Skeleton';
async function Content(){let value='';try{const r=await fetch(`${process.env.BACKEND_URL||'http://127.0.0.1:8002'}/api/settings/`,{cache:'no-store'});if(!r.ok)throw Error('Unable to retrieve publication details');value=(await r.json()).about;}catch{return <p>We couldn’t retrieve these details. Please try again shortly.</p>}return <p style={{whiteSpace:'pre-wrap'}}>{value||'This page will be updated by the publication owner.'}</p>}
export default function Page(){return <><PublicNav/><main><article><h1>About DanceTheorist</h1><Suspense fallback={<Skeleton lines={5}/>}><Content/></Suspense></article></main></>}