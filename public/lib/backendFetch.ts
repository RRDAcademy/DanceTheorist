import {headers} from 'next/headers';

/** Fetch a public Django resource with a server-authenticated client IP hint. */
export async function fetchBackendPublic(path:string,init:RequestInit={}) {
  const incoming=await headers();
  const secret=process.env.BACKEND_PROXY_SECRET;
  const clientIp=incoming.get('x-forwarded-for')?.split(',')[0]?.trim();
  const requestHeaders=new Headers(init.headers);
  if(secret){
    requestHeaders.set('X-DT-Proxy-Secret',secret);
    if(clientIp)requestHeaders.set('X-DT-Client-IP',clientIp);
  }
  const base=process.env.BACKEND_URL||'http://127.0.0.1:8002';
  return fetch(new URL(path,base),{...init,headers:requestHeaders,cache:'no-store'});
}
