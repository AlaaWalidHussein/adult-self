import React,{forwardRef,useEffect,useImperativeHandle,useRef} from 'react';

// Cloudflare Turnstile (free) for sign-in, sign-up, password reset and email links.
// The site key is public. The matching secret lives only in Supabase:
// Authentication > Attack Protection > CAPTCHA. The widget accepts only the live
// hostname; anywhere else the check fails quietly and no token is sent.
export const SITE_KEY=(import.meta.env.VITE_TURNSTILE_SITE_KEY||'0x4AAAAAAHMfnwtBY9Iksiiw').trim();
const SRC='https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';
const QUIET_WAIT=12000,INTERACTIVE_WAIT=120000;

let loading=null;
const load=()=>{
  if(window.turnstile)return Promise.resolve(window.turnstile);
  if(!loading)loading=new Promise((ok,no)=>{
    const s=document.createElement('script');
    s.src=SRC;s.async=true;
    s.onload=()=>window.turnstile?ok(window.turnstile):no(new Error('turnstile missing'));
    s.onerror=()=>{s.remove();no(new Error('turnstile blocked'))};
    document.head.appendChild(s);
  }).catch(e=>{loading=null;throw e});
  return loading;
};

// ref.current.token() runs one check and resolves to a single-use token.
// It resolves to undefined when the check could not run, so the request still
// goes out and the server decides. The box shows only if Cloudflare wants a tap.
export const Captcha=forwardRef(function Captcha({lang='ar',dark=false},ref){
  const box=useRef(null),id=useRef(null),pending=useRef(null);
  const settle=v=>{const p=pending.current;if(!p)return;pending.current=null;clearTimeout(p.timer);p.ok(v)};
  const wait=ms=>{const p=pending.current;if(!p)return;clearTimeout(p.timer);p.timer=setTimeout(()=>settle(undefined),ms)};
  const drop=()=>{if(id.current!==null){try{window.turnstile?.remove(id.current)}catch{}id.current=null}};
  useEffect(()=>{if(SITE_KEY)load().catch(()=>{});return()=>{settle(undefined);drop()}},[]);
  useImperativeHandle(ref,()=>({token:()=>{
    if(!SITE_KEY)return Promise.resolve(undefined);
    settle(undefined);
    return new Promise(ok=>{
      const mine=pending.current={ok};
      wait(QUIET_WAIT);
      load().then(ts=>{
        if(pending.current!==mine||!box.current)return;
        drop();
        id.current=ts.render(box.current,{
          sitekey:SITE_KEY,language:lang,theme:dark?'dark':'light',size:'flexible',appearance:'interaction-only',
          callback:settle,
          'before-interactive-callback':()=>wait(INTERACTIVE_WAIT),
          'error-callback':()=>{settle(undefined);return true},
          'timeout-callback':()=>settle(undefined),
          'unsupported-callback':()=>settle(undefined)
        });
      }).catch(()=>{if(pending.current===mine)settle(undefined)});
    });
  }}),[lang,dark]);
  return SITE_KEY?<div className="captcha-box" ref={box}/>:null;
});
