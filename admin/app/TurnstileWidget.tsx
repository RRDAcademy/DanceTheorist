'use client';

import {useEffect,useRef} from 'react';

type WidgetOptions={
  sitekey:string;action:string;callback:(token:string)=>void;
  'expired-callback':()=>void;'error-callback':()=>void;
};
declare global {interface Window {turnstile?:{render:(element:HTMLElement,options:WidgetOptions)=>string;reset:(id:string)=>void;remove:(id:string)=>void}}}

export default function TurnstileWidget({action,onToken,onError,resetKey=0}:{action:string;onToken:(token:string)=>void;onError?:()=>void;resetKey?:number}){
  const element=useRef<HTMLDivElement>(null);
  const widget=useRef<string|null>(null);
  const callback=useRef(onToken);
  const errorCallback=useRef(onError);
  callback.current=onToken;errorCallback.current=onError;
  const sitekey=process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY||'';
  useEffect(()=>{
    if(!sitekey||!element.current)return;
    let disposed=false;
    const render=()=>{
      if(disposed||!element.current||!window.turnstile||widget.current)return;
      widget.current=window.turnstile.render(element.current,{
        sitekey,action,
        callback:(token)=>callback.current(token),
        'expired-callback':()=>callback.current(''),
        'error-callback':()=>{callback.current('');errorCallback.current?.()},
      });
    };
    const current=document.querySelector<HTMLScriptElement>('script[data-turnstile-loader]');
    if(window.turnstile)render();
    else if(current)current.addEventListener('load',render,{once:true});
    else{
      const script=document.createElement('script');
      script.src='https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';
      script.async=true;script.defer=true;script.dataset.turnstileLoader='true';
      script.addEventListener('load',render,{once:true});
      script.addEventListener('error',()=>errorCallback.current?.(),{once:true});
      document.head.appendChild(script);
    }
    return()=>{disposed=true;if(widget.current&&window.turnstile){window.turnstile.remove(widget.current);widget.current=null}};
  },[action,sitekey]);
  useEffect(()=>{if(widget.current&&window.turnstile)window.turnstile.reset(widget.current)},[resetKey]);
  if(!sitekey)return <p className="turnstile-unavailable" role="alert">Verification is not configured.</p>;
  return <div className="turnstile-widget" ref={element} aria-label="Cloudflare security verification"/>;
}
