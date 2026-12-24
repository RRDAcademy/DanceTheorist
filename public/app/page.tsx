import type {Metadata} from 'next';
import JournalHome from './JournalHome';

export const metadata:Metadata={
 title:'Dance, Education and Ideas',
 description:'Read thoughtful stories and reflections on dance, education, leadership, research and human experience.',
 alternates:{canonical:'/'},
};

const siteNameData={
 '@context':'https://schema.org',
 '@type':'WebSite',
 name:'DanceTheorist',
 url:new URL('/',process.env.SITE_URL||'http://localhost:3000').toString(),
};

export default function Page(){
 const jsonLd=JSON.stringify(siteNameData).replace(/</g,'\\u003c');
 return <><script type="application/ld+json" dangerouslySetInnerHTML={{__html:jsonLd}}/><JournalHome/></>;
}
