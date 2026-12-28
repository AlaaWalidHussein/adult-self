// Central focus/Pomodoro timer state + floating mini-window.
// The timer lives above the pages (in App), so navigating never resets it.
// Remaining time is always derived from timestamps, never from counting ticks,
// so it stays correct when the tab is in the background, the device sleeps,
// or the page is reloaded.
import{w}from'./wording.js';
import{playSound,playSoundOnce}from'./sounds.js';
import React,{createContext,useCallback,useContext,useEffect,useMemo,useRef,useState}from'react';
import'./focusTimer.css';
import{Check,Maximize2,Minimize2,Pause,Play,Timer,X,GripVertical}from'lucide-react';

const CACHE_KEY='adult-self-focus-timer';
const UI_KEY='adult-self-focus-mini';
const FocusTimerContext=createContext(null);
export const useFocusTimerContext=()=>useContext(FocusTimerContext);
export const FocusTimerProvider=({value,children})=><FocusTimerContext.Provider value={value}>{children}</FocusTimerContext.Provider>;

const readJSON=(k,fallback)=>{try{const v=JSON.parse(localStorage.getItem(k)||'null');return v??fallback}catch{return fallback}};
const writeJSON=(k,v)=>{try{v==null?localStorage.removeItem(k):localStorage.setItem(k,JSON.stringify(v))}catch{}};
const ts=v=>v?new Date(v).getTime():null;
const OPEN=['active','paused'];

// Seconds of focus elapsed for a session row at local time `now`.
// `offset` = local clock minus server clock (ms), so a wrong device clock
// does not shift the countdown.
export function elapsedOf(row,now,offset=0){
 if(!row)return 0;
 const base=row.elapsed_seconds||0;
 if(row.status!=='active'||!row.segment_started_at)return base;
 return base+Math.max(0,Math.floor((now-offset-ts(row.segment_started_at))/1000));
}
export const fmt=s=>{s=Math.max(0,Math.ceil(s));const h=Math.floor(s/3600),m=Math.floor(s%3600/60),x=s%60;return(h?h+':'+String(m).padStart(2,'0'):String(m).padStart(2,'0'))+':'+String(x).padStart(2,'0')};

export function useFocusTimer({sb,session,demo,lang,notify,onChanged}){
 const ar=lang==='ar';
 const userId=session?.user?.id||(demo?'demo':null);
 const cached=readJSON(CACHE_KEY,null);
 const initial=cached&&cached.userId===userId?cached:null;
 const[row,setRow]=useState(initial?.row||null);
 const[offset,setOffset]=useState(initial?.offset||0);
 const[now,setNow]=useState(Date.now());
 const[busy,setBusy]=useState(false);
 const[miniHidden,setMiniHiddenState]=useState(()=>!!readJSON(UI_KEY+'-hidden',false));
 const setMiniHidden=useCallback(v=>{setMiniHiddenState(v);writeJSON(UI_KEY+'-hidden',v||null)},[]);
 const[timeUpIds,setTimeUpIds]=useState(()=>new Set(readJSON(CACHE_KEY+'-timeup',[])));
 const rowRef=useRef(row);rowRef.current=row;
 const offsetRef=useRef(offset);offsetRef.current=offset;
 const notifyRef=useRef(notify);notifyRef.current=notify;
 const changedRef=useRef(onChanged);changedRef.current=onChanged;

 // Persist a snapshot so a reload restores instantly, before the server answers,
 // and so other tabs of the app follow along (storage event).
 const commit=useCallback((next,nextOffset=offsetRef.current)=>{
  const r=next&&OPEN.includes(next.status)?next:null;
  setRow(r);setOffset(nextOffset);
  writeJSON(CACHE_KEY,r?{userId,row:r,offset:nextOffset,savedAt:Date.now()}:null);
 },[userId]);

 // Reset when the signed-in user changes (sign out / another account).
 const lastUser=useRef(userId);
 useEffect(()=>{if(lastUser.current!==userId){lastUser.current=userId;const c=readJSON(CACHE_KEY,null);if(c&&c.userId===userId){setRow(c.row);setOffset(c.offset||0)}else{setRow(null);setOffset(0)}}},[userId]);

 // Server is the source of truth whenever we are signed in.
 const reload=useCallback(async()=>{
  if(demo||!sb||!session)return rowRef.current;
  const{data,error}=await sb.from('user_focus_sessions').select('*').in('status',OPEN).order('created_at',{ascending:false}).limit(1).maybeSingle();
  if(error)return rowRef.current;
  commit(data||null);
  return data||null;
 },[sb,session,demo,commit]);

 useEffect(()=>{reload()},[reload]);

 // Re-sync when coming back to the tab, regaining network, or another tab changed the timer.
 useEffect(()=>{
  const wake=()=>{setNow(Date.now());if(document.visibilityState==='visible')reload()};
  const onStorage=e=>{if(e.key!==CACHE_KEY)return;const c=readJSON(CACHE_KEY,null);if(!c){setRow(null);return}if(c.userId===userId){setRow(c.row);setOffset(c.offset||0)}};
  document.addEventListener('visibilitychange',wake);window.addEventListener('focus',wake);window.addEventListener('online',wake);window.addEventListener('storage',onStorage);
  return()=>{document.removeEventListener('visibilitychange',wake);window.removeEventListener('focus',wake);window.removeEventListener('online',wake);window.removeEventListener('storage',onStorage)};
 },[reload,userId]);

 // Render tick. Only drives the display; the value itself comes from timestamps.
 useEffect(()=>{if(!row||row.status!=='active')return;setNow(Date.now());const id=setInterval(()=>setNow(Date.now()),500);return()=>clearInterval(id)},[row?.id,row?.status]);

 // Run a server action and measure the clock offset from the row it returns.
 const rpc=async(fn,args)=>{
  if(!session){notifyRef.current?.(ar?'سجّل الدخول عشان تتسجّل جلساتك.':'Sign in to save sessions');return{ok:false}}
  const t0=Date.now();
  const{data,error}=await sb.rpc(fn,args);
  const t1=Date.now();
  if(error){notifyRef.current?.(error.message);return{ok:false,error}}
  return{ok:true,data,mid:(t0+t1)/2};
 };
 const offsetFrom=(r,mid)=>{const s=ts(r?.segment_started_at||r?.updated_at);return s&&mid?Math.round(mid-s):offsetRef.current};

 const start=useCallback(async(kind,seconds,{taskId=null,lessonId=null}={})=>{
  if(busy)return{ok:false};setBusy(true);
  try{
   if(demo){const nowIso=new Date().toISOString();const fake={id:'preview-'+Date.now(),session_type:kind,planned_duration_seconds:seconds,status:'active',elapsed_seconds:0,segment_started_at:nowIso,created_at:nowIso};commit(fake,0);playSound('focusStart');setMiniHidden(false);notifyRef.current?.(ar?'بدأت جلسة تجريبية؛ لن تُحفظ في حسابك.':'Preview session started; it will not be saved to an account.');return{ok:true,data:fake}}
   const res=lessonId?await rpc('start_lesson_focus_session',{p_planned_duration_seconds:seconds,p_lesson_id:lessonId}):await rpc('start_focus_session',{p_session_type:kind,p_planned_duration_seconds:seconds,p_task_instance_id:taskId});
   if(!res.ok)return res;
   const{data}=await sb.from('user_focus_sessions').select('*').eq('id',res.data).maybeSingle();
   commit(data,offsetFrom(data,res.mid));playSound('focusStart');setMiniHidden(false);changedRef.current?.();return{ok:true,data};
  }finally{setBusy(false)}
 },[busy,demo,session,sb,commit,ar,setMiniHidden]);

 const pause=useCallback(async()=>{
  const r=rowRef.current;if(!r||r.status!=='active'||busy)return{ok:false};setBusy(true);
  // The timer also pauses itself when the time runs out; that moment has its own sound.
  const sound=()=>{if(elapsedOf(r,Date.now(),offsetRef.current)<r.planned_duration_seconds)playSound('focusPause')};
  try{
   if(demo){const n=Date.now();commit({...r,status:'paused',elapsed_seconds:Math.min(r.planned_duration_seconds,elapsedOf(r,n,0)),segment_started_at:null,paused_at:new Date(n).toISOString()},0);sound();return{ok:true}}
   const res=await rpc('pause_focus_session',{p_session_id:r.id});
   if(!res.ok){await reload();return res}
   commit(res.data);sound();changedRef.current?.();return res;
  }finally{setBusy(false)}
 },[busy,demo,commit,reload,session,sb]);

 const resume=useCallback(async()=>{
  const r=rowRef.current;if(!r||r.status!=='paused'||busy)return{ok:false};setBusy(true);
  try{
   if(demo){commit({...r,status:'active',segment_started_at:new Date().toISOString(),paused_at:null},0);playSound('focusStart');return{ok:true}}
   const res=await rpc('resume_focus_session',{p_session_id:r.id});
   if(!res.ok){await reload();return res}
   commit(res.data,offsetFrom(res.data,res.mid));playSound('focusStart');changedRef.current?.();return res;
  }finally{setBusy(false)}
 },[busy,demo,commit,reload,session,sb]);

 const finish=useCallback(async(completed=true)=>{
  const r=rowRef.current;if(!r||busy)return{ok:false};setBusy(true);
  try{
   if(demo){commit(null);playSound(completed?'done':'focusPause');notifyRef.current?.(ar?'انتهت الجلسة التجريبية. سجّل الدخول عشان تحفظ جلساتك.':'Preview session finished. Sign in to save sessions.');return{ok:true}}
   const res=await rpc('finish_focus_session',{p_session_id:r.id,p_cancelled:!completed});
   if(!res.ok){await reload();return res}
   commit(null);playSound(completed?'done':'focusPause');changedRef.current?.();return res;
  }finally{setBusy(false)}
 },[busy,demo,commit,reload,ar,session,sb]);

 const elapsed=row?elapsedOf(row,now,offset):0;
 const planned=row?.planned_duration_seconds||0;
 const remaining=row?Math.max(0,planned-elapsed):0;
 const timeUp=!!row&&remaining<=0;

 // When the planned time runs out: pause on the server (so the recorded
 // focus time does not keep growing), tell the person once, and wait for
 // them to end the session. Works the same after a reload.
 const handled=useRef(new Set());
 useEffect(()=>{
  if(!row||!timeUp)return;
  if(row.status==='active'&&!busy&&!handled.current.has(row.id+':pause')){handled.current.add(row.id+':pause');pause()}
  if(!timeUpIds.has(row.id)){
   playSoundOnce(row.session_type==='focus'?'focusEnd':'breakEnd',row.id);
   const next=new Set(timeUpIds);next.add(row.id);setTimeUpIds(next);writeJSON(CACHE_KEY+'-timeup',[...next].slice(-20));
   const msg=row.session_type==='focus'?(ar?w('خلص وقت جلسة التركيز. أحسنتِ إنك رجعتي لنفسك.','خلص وقت جلسة التركيز. أحسنت إنك رجعت لنفسك.'):'Your focus time is up. Well done for showing up.'):(ar?'خلص وقت الاستراحة.':'Your break is over.');
   notifyRef.current?.(msg);
   try{if('Notification'in window&&Notification.permission==='granted'&&document.visibilityState!=='visible')new Notification(ar?'يانع':'Yanea',{body:msg,tag:'focus-'+row.id})}catch{}
  }
 },[row,timeUp,busy,pause,timeUpIds,ar]);

 // Remaining time in the tab title while a session runs.
 useEffect(()=>{
  const base=document.title.replace(/^(⏸ |⏰ )?\d+(:\d\d){1,2} · /,'');
  if(row)document.title=(timeUp?'⏰ ':row.status==='paused'?'⏸ ':'')+fmt(remaining)+' · '+base;
  else document.title=base;
 },[row?.id,row?.status,remaining,timeUp]);

 return useMemo(()=>({row,elapsed,remaining,planned,timeUp,paused:row?.status==='paused',busy,start,pause,resume,finish,reload,miniHidden,setMiniHidden}),[row,elapsed,remaining,planned,timeUp,busy,start,pause,resume,finish,reload,miniHidden,setMiniHidden]);
}

// ---------- Floating mini-window ----------
const MARGIN=8;
function clampPos(p,w,h){
 const vw=window.innerWidth,vh=window.innerHeight;
 let minX=MARGIN;
 // Keep clear of the desktop sidebar so the window can always be grabbed.
 const side=document.querySelector('.sidebar');
 if(side&&!side.classList.contains('open')){const r=side.getBoundingClientRect();const visible=r.width>0&&r.right>0&&r.left<vw&&getComputedStyle(side).visibility!=='hidden'&&r.width<vw*.6;if(visible){if(r.left<=1)minX=Math.max(minX,r.right+MARGIN);}}
 let maxX=vw-w-MARGIN;
 if(side&&!side.classList.contains('open')){const r=side.getBoundingClientRect();if(r.width>0&&r.right>=vw-1&&r.left>0&&r.width<vw*.6)maxX=Math.min(maxX,r.left-w-MARGIN)}
 const x=Math.min(Math.max(p.x,minX),Math.max(minX,maxX));
 const y=Math.min(Math.max(p.y,MARGIN),Math.max(MARGIN,vh-h-MARGIN));
 return{x,y};
}

export function FocusMiniWindow({timer,lang,onOpenFocus}){
 const hidden=timer.miniHidden,setHidden=timer.setMiniHidden;
 const ar=lang==='ar';
 const[ui,setUi]=useState(()=>readJSON(UI_KEY,{}));
 const save=patch=>setUi(u=>{const n={...u,...patch};writeJSON(UI_KEY,n);return n});
 const ref=useRef(null);
 const drag=useRef(null);
 const[pos,setPos]=useState(null);
 const minimized=!!ui.minimized;

 // Place at saved spot (stored as viewport ratios so it adapts to rotation/resizes),
 // or at the bottom corner on the reading-end side by default.
 const place=useCallback(()=>{
  const el=ref.current;if(!el)return;const w=el.offsetWidth,h=el.offsetHeight,vw=window.innerWidth,vh=window.innerHeight;
  const p=ui.pos?{x:ui.pos.rx*vw-w/2,y:ui.pos.ry*vh-h/2}:{x:ar?MARGIN+16:vw-w-MARGIN-16,y:vh-h-84};
  setPos(clampPos(p,w,h));
 },[ui.pos,ar]);
 // The timer row arrives after the first render on a fresh load, so placing also waits for it.
 const hasRow=!!timer.row;
 useEffect(()=>{if(!hidden&&hasRow)place()},[place,hidden,minimized,hasRow]);
 useEffect(()=>{const f=()=>place();window.addEventListener('resize',f);window.addEventListener('orientationchange',f);return()=>{window.removeEventListener('resize',f);window.removeEventListener('orientationchange',f)}},[place]);

 const onPointerDown=e=>{
  if(e.button!==undefined&&e.button!==0)return;
  if(e.target.closest('button:not(.mini-drag)'))return;
  const el=ref.current;if(!el||!pos)return;
  drag.current={id:e.pointerId,sx:e.clientX,sy:e.clientY,ox:pos.x,oy:pos.y,moved:false};
  el.setPointerCapture?.(e.pointerId);
 };
 const onPointerMove=e=>{
  const d=drag.current;if(!d||d.id!==e.pointerId)return;
  const dx=e.clientX-d.sx,dy=e.clientY-d.sy;
  if(!d.moved&&Math.hypot(dx,dy)<5)return;
  d.moved=true;e.preventDefault();
  const el=ref.current;setPos(clampPos({x:d.ox+dx,y:d.oy+dy},el.offsetWidth,el.offsetHeight));
 };
 const endDrag=e=>{
  const d=drag.current;if(!d||d.id!==e.pointerId)return;drag.current=null;
  const el=ref.current;el?.releasePointerCapture?.(e.pointerId);
  if(d.moved){const r=el.getBoundingClientRect();save({pos:{rx:(r.left+r.width/2)/window.innerWidth,ry:(r.top+r.height/2)/window.innerHeight}})}
  else if(minimized&&e.type==='pointerup')save({minimized:false});
 };
 const onKey=e=>{
  const step=e.shiftKey?40:12,map={ArrowLeft:[-step,0],ArrowRight:[step,0],ArrowUp:[0,-step],ArrowDown:[0,step]};
  const m=map[e.key];if(!m||!pos)return;e.preventDefault();
  const el=ref.current,p=clampPos({x:pos.x+m[0],y:pos.y+m[1]},el.offsetWidth,el.offsetHeight);setPos(p);
  save({pos:{rx:(p.x+el.offsetWidth/2)/window.innerWidth,ry:(p.y+el.offsetHeight/2)/window.innerHeight}});
 };

 const{row,remaining,planned,timeUp,paused,busy}=timer;
 if(!row||hidden)return null;
 const label=row.session_type==='focus'?(ar?'جلسة تركيز':'Focus'):row.session_type==='short_break'?(ar?'استراحة قصيرة':'Short break'):(ar?'استراحة طويلة':'Long break');
 const state=timeUp?(ar?'الوقت خلص':'Time is up'):paused?(ar?'متوقفة مؤقتًا':'Paused'):(ar?'شغّالة':'Running');
 const pct=planned?Math.min(100,(planned-remaining)/planned*100):0;
 const style=pos?{left:pos.x,top:pos.y}:{visibility:'hidden'};
 const cls='focus-mini'+(minimized?' minimized':'')+(paused?' is-paused':'')+(timeUp?' is-up':'');
 const common={ref,style,className:cls,dir:ar?'rtl':'ltr',onPointerDown,onPointerMove,onPointerUp:endDrag,onPointerCancel:endDrag,role:'region','aria-label':(ar?'مؤقت التركيز: ':'Focus timer: ')+label};

 if(minimized)return <div {...common} title={ar?w('اضغطي للتكبير، واسحبي للتحريك','اضغط للتكبير، واسحب للتحريك'):'Tap to expand, drag to move'}>
  <button type="button" className="mini-drag mini-bubble" onKeyDown={onKey} onClick={e=>{if(e.detail===0)save({minimized:false})}} aria-label={(ar?'تكبير المؤقت، المتبقي ':'Expand timer, remaining ')+fmt(remaining)}>
   <span className="mini-bubble-ring" style={{'--mini-progress':pct+'%'}}/><b>{fmt(remaining)}</b>{paused&&!timeUp&&<Pause size={11}/>}
  </button>
 </div>;

 return <div {...common}>
  <div className="mini-head">
   <button type="button" className="mini-drag" onKeyDown={onKey} aria-label={ar?w('اسحبي لتحريك النافذة (أو استخدمي الأسهم)','اسحب لتحريك النافذة (أو استخدم الأسهم)'):'Drag to move (or use arrow keys)'} title={ar?w('اسحبي للتحريك','اسحب للتحريك'):'Drag to move'}><GripVertical size={15}/></button>
   <span className="mini-label"><Timer size={13}/>{label}</span>
   <span className="mini-head-actions">
    <button type="button" onClick={onOpenFocus} aria-label={ar?'فتح صفحة التركيز':'Open focus page'} title={ar?'فتح صفحة التركيز':'Open focus page'}><Maximize2 size={14}/></button>
    <button type="button" onClick={()=>save({minimized:true})} aria-label={ar?'تصغير':'Minimize'} title={ar?'تصغير':'Minimize'}><Minimize2 size={14}/></button>
    <button type="button" onClick={()=>setHidden(true)} aria-label={ar?'إخفاء النافذة (المؤقت هيفضل شغال)':'Hide window (timer keeps running)'} title={ar?'إخفاء (المؤقت هيفضل شغال)':'Hide (timer keeps running)'}><X size={14}/></button>
   </span>
  </div>
  <div className="mini-time" aria-live="off"><strong>{fmt(remaining)}</strong><small>{state}</small></div>
  <div className="mini-progress"><span style={{width:pct+'%'}}/></div>
  <div className="mini-actions">
   {!timeUp&&<button type="button" className="mini-btn" disabled={busy} onClick={()=>paused?timer.resume():timer.pause()}>{paused?<Play size={14}/>:<Pause size={14}/>}<span>{paused?(ar?'استكمال':'Resume'):(ar?'إيقاف مؤقت':'Pause')}</span></button>}
   <button type="button" className="mini-btn primary" disabled={busy} onClick={()=>timer.finish(true)}><Check size={14}/><span>{ar?'إنهاء':'End'}</span></button>
  </div>
 </div>;
}

// Small chip for the top bar: shows the timer while the window is hidden.
export function FocusChip({timer,lang,onShow}){
 const ar=lang==='ar';if(!timer.row)return null;
 return <button type="button" className={'focus-chip'+(timer.paused?' is-paused':'')+(timer.timeUp?' is-up':'')} onClick={onShow} aria-label={(ar?'إظهار مؤقت التركيز، المتبقي ':'Show focus timer, remaining ')+fmt(timer.remaining)}><Timer size={14}/><b>{fmt(timer.remaining)}</b></button>;
}
