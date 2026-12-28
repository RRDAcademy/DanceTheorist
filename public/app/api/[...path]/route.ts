import {NextRequest} from 'next/server';

export const dynamic='force-dynamic';
const publicPath=/^(?:stories(?:\/[A-Za-z0-9_-]+)?|stories\/[1-9]\d*\/(?:comments|reaction)|reviews\/[A-Za-z0-9_-]{40,180}(?:\/(?:media\/[1-9]\d*|author-photo))?|categories|videos|settings|contact|media\/[1-9]\d*(?:\/share)?|authors\/[1-9]\d*\/photo)$/;

async function read(request:NextRequest,{params}:{params:Promise<{path:string[]}>}) {
  const {path}=await params;
  const route=path.join('/');
  if(route.length>500||!publicPath.test(route))return Response.json({detail:'Not found.'},{status:404});
  const url=new URL(`/api/public/${route}/`,process.env.BACKEND_URL||'http://127.0.0.1:8002');
  const category=request.nextUrl.searchParams.get('category');
  if(route==='stories'&&category)url.searchParams.set('category',category);
  const tag=request.nextUrl.searchParams.get('tag');
  if(route==='stories'&&tag)url.searchParams.set('tag',tag.slice(0,100));
  const query=request.nextUrl.searchParams.get('q')?.trim();
  if(route==='stories'&&query)url.searchParams.set('q',query.slice(0,100));
  try {
    const requestHeaders=new Headers({Accept:'application/json'});
    const forwardedIp=request.headers.get('x-forwarded-for')?.split(',')[0]?.trim();
    if(process.env.BACKEND_PROXY_SECRET){
      requestHeaders.set('X-DT-Proxy-Secret',process.env.BACKEND_PROXY_SECRET);
      if(forwardedIp)requestHeaders.set('X-DT-Client-IP',forwardedIp);
    }
    let body:BodyInit|undefined;
    if(request.method==='POST'){
      const raw=await request.text();
      if(raw.length>12000)return Response.json({detail:'Request is too large.'},{status:413});
      requestHeaders.set('Content-Type','application/json');body=raw;
    }
    const upstream=await fetch(url,{method:request.method,headers:requestHeaders,body,cache:'no-store',redirect:'error',signal:AbortSignal.timeout(25000)});
    const contentType=upstream.headers.get('content-type')||'application/json';
    const isPublicImage=upstream.ok&&contentType.toLowerCase().startsWith('image/')&&
      (route.startsWith('media/')||route.startsWith('authors/'));
    const headers=new Headers({
      'Content-Type':contentType,
      'Cache-Control':isPublicImage?'public, max-age=3600, s-maxage=3600':'no-store',
      'X-Content-Type-Options':'nosniff',
      'Content-Security-Policy':"default-src 'none'; frame-ancestors 'none'; sandbox",
    });
    for(const key of ['content-disposition','retry-after']){
      const value=upstream.headers.get(key);if(value)headers.set(key,value);
    }
    // No cookies or authorization are relayed. The backend receives the client
    // IP only with the server-only proxy secret attached above.
    return new Response(request.method==='HEAD'?null:upstream.body,{status:upstream.status,headers});
  } catch {
    return Response.json({detail:'The journal is temporarily unavailable.'},{status:503,headers:{'Cache-Control':'no-store'}});
  }
}
export {read as GET,read as HEAD};
export {read as POST};
