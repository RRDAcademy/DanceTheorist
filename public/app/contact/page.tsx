import {Suspense} from 'react';
import {Skeleton} from '../Skeleton';
import {fetchBackendPublic} from '../../lib/backendFetch';
async function Content(){let value='';try{const r=await fetchBackendPublic('/api/public/settings/');if(!r.ok)throw Error('Unable to retrieve publication details');value=(await r.json()).contact_email;}catch{return <p>We couldn’t retrieve these details. Please try again shortly.</p>}return value?<p>Email <a href={'mailto:'+value}>{value}</a></p>:<p>Contact details will be available soon.</p>}
export default function Page(){return <><main><article><Suspense fallback={<Skeleton lines={5}/>}><Content/></Suspense></article></main></>}
