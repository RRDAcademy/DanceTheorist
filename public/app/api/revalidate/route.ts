import {timingSafeEqual} from 'node:crypto';
import {revalidateTag} from 'next/cache';

export const dynamic='force-dynamic';
export const runtime='nodejs';

const allowedTag=/^public:(?:stories:list|categories:list|publication|category:[a-zA-Z0-9_-]{1,100}|story:[1-9]\d{0,18}|story-slugs|media:[1-9]\d{0,18}|author:[1-9]\d{0,18})$/;

function authorized(supplied:string|null,expected:string){
 if(!supplied)return false;
 const suppliedBytes=Buffer.from(supplied);const expectedBytes=Buffer.from(expected);
 return suppliedBytes.length===expectedBytes.length&&timingSafeEqual(suppliedBytes,expectedBytes);
}

export async function POST(request:Request){
 const secret=process.env.BACKEND_PROXY_SECRET||'';
 if(!secret||!authorized(request.headers.get('x-dt-proxy-secret'),secret))return Response.json({detail:'Not found.'},{status:404,headers:{'Cache-Control':'no-store'}});
 const length=Number(request.headers.get('content-length')||0);
 if(length>4096)return Response.json({detail:'Request is too large.'},{status:413,headers:{'Cache-Control':'no-store'}});
 let payload:{tags?:unknown};
 try{
  const body=await request.text();
  if(body.length>4096)return Response.json({detail:'Request is too large.'},{status:413,headers:{'Cache-Control':'no-store'}});
  const parsed=JSON.parse(body);
  if(!parsed||typeof parsed!=='object'||Array.isArray(parsed))return Response.json({detail:'Invalid revalidation request.'},{status:400,headers:{'Cache-Control':'no-store'}});
  payload=parsed;
 }catch{return Response.json({detail:'Invalid revalidation request.'},{status:400,headers:{'Cache-Control':'no-store'}})}
 if(!Array.isArray(payload.tags)||payload.tags.length<1||payload.tags.length>50||payload.tags.some(tag=>typeof tag!=='string'||!allowedTag.test(tag)))return Response.json({detail:'Invalid revalidation tags.'},{status:400,headers:{'Cache-Control':'no-store'}});
 for(const tag of new Set(payload.tags as string[]))revalidateTag(tag,{expire:0});
 return Response.json({ok:true},{headers:{'Cache-Control':'no-store'}});
}
