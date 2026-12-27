import {headers} from 'next/headers';

type PublicFetchInit=RequestInit&{next?:{revalidate?:number|false;tags?:string[]}};

/** Fetch a public Django resource with a server-authenticated client IP hint. */
export async function fetchBackendPublic(path:string,init:PublicFetchInit={},forwardClientIp=true) {
  const secret=process.env.BACKEND_PROXY_SECRET;
  const requestHeaders=new Headers(init.headers);
  if(forwardClientIp){
    const incoming=await headers();
    const clientIp=incoming.get('x-forwarded-for')?.split(',')[0]?.trim();
    if(clientIp)requestHeaders.set('X-DT-Client-IP',clientIp);
  }
  if(secret){
    requestHeaders.set('X-DT-Proxy-Secret',secret);
  }
  const base=process.env.BACKEND_URL||'http://127.0.0.1:8002';
  const options:PublicFetchInit={...init,headers:requestHeaders};
  if(!init.cache&&!init.next)options.cache='no-store';
  return fetch(new URL(path,base),options);
}
