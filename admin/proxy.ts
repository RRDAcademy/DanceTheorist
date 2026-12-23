import {NextRequest,NextResponse} from 'next/server';

export async function proxy(request:NextRequest) {
  const nonce=Buffer.from(crypto.randomUUID()).toString('base64');
  const dev=process.env.NODE_ENV==='development';
  const policy=[
    "default-src 'self'",
    `script-src 'self' https://challenges.cloudflare.com 'nonce-${nonce}' 'strict-dynamic'${dev?" 'unsafe-eval'":''}`,
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' blob: data:",
    "font-src 'self'",
    `connect-src 'self' https://challenges.cloudflare.com${dev?' ws: wss:':''}`,
    'frame-src https://challenges.cloudflare.com https://www.youtube-nocookie.com',
    "object-src 'none'",
    "base-uri 'none'",
    "form-action 'self'",
    "frame-ancestors 'none'",
    ...(!dev?['upgrade-insecure-requests']:[]),
  ].join('; ');
  const headers=new Headers(request.headers);
  headers.set('Content-Security-Policy',policy);
  headers.set('x-nonce',nonce);
  if(request.nextUrl.pathname.startsWith('/api/')){
    if(process.env.BACKEND_PROXY_SECRET){
      headers.set('X-DT-Proxy-Secret',process.env.BACKEND_PROXY_SECRET);
      const forwardedIp=request.headers.get('x-forwarded-for')?.split(',')[0]?.trim();
      if(forwardedIp)headers.set('X-DT-Client-IP',forwardedIp);
    }
    const response=NextResponse.next({request:{headers}});
    response.headers.set('Cache-Control','private, no-store');
    return response;
  }
  const authPages=['/login','/forgot-password','/reset-password','/accept-invite'];
  const login=request.nextUrl.pathname==='/login';
  const authPage=authPages.includes(request.nextUrl.pathname);
  let authenticated=false;
  const session=request.cookies.get('sessionid')?.value;
  if(session){
    try{
      const response=await fetch(new URL('/api/me/',process.env.BACKEND_URL||'http://127.0.0.1:8002'),{headers:{Cookie:'sessionid='+session},cache:'no-store',redirect:'error',signal:AbortSignal.timeout(10000)});
      authenticated=response.ok;
    }catch{authenticated=false}
  }
  let response:NextResponse;
  if(!authPage&&!authenticated){const url=new URL('/login',request.url);url.searchParams.set('next',request.nextUrl.pathname+request.nextUrl.search);response=NextResponse.redirect(url)}
  else if(authPage&&authenticated){const next=login?request.nextUrl.searchParams.get('next'):null;response=NextResponse.redirect(new URL(next&&next.startsWith('/')&&!next.startsWith('//')&&!next.includes('\\')&&!next.startsWith('/login')?next:'/stories',request.url))}
  else response=NextResponse.next({request:{headers}});
  response.headers.set('Content-Security-Policy',policy);
  response.headers.set('Cache-Control','private, no-store');
  return response;
}
export const config={matcher:['/((?!_next/|favicon.ico|images/).*)']};
