import {Suspense} from 'react';
import {Skeleton} from '../Skeleton';
import {fetchBackendPublic} from '../../lib/backendFetch';
import ContactForm from '../ContactForm';
import type {Metadata} from 'next';

export const metadata:Metadata={title:'Contact',description:'Contact DanceTheorist with a question, comment or enquiry using the public contact form.',alternates:{canonical:'/contact'}};
async function Content(){let value='';try{const r=await fetchBackendPublic('/api/public/settings/');if(!r.ok)throw Error('Unable to retrieve publication details');value=(await r.json()).contact_email;}catch{return <><p>We couldn’t retrieve contact details right now.</p><ContactForm/></>}return <><p>{value?'Send a message using the form below.':'Use the form below to get in touch.'}</p><ContactForm/></>}
export default function Page(){return <><main><article><Suspense fallback={<Skeleton lines={5}/>}><Content/></Suspense></article></main></>}
