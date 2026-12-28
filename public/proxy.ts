import {NextRequest,NextResponse} from 'next/server';

export function proxy(request:NextRequest) {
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
    "frame-ancestors https://cuthtech.online",
    ...(!dev?['upgrade-insecure-requests']:[]),
  ].join('; ');
  const headers=new Headers(request.headers);
  headers.set('Content-Security-Policy',policy);
  headers.set('x-nonce',nonce);
  const response=NextResponse.next({request:{headers}});
  response.headers.set('Content-Security-Policy',policy);
  response.headers.set('Cache-Control','private, no-store');
  return response;
}
export const config={matcher:['/((?!api(?:/|$)|_next/|favicon.ico|images/).*)']};
