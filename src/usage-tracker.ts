// Anonymous visit counting for the site owner.
// - Off unless VITE_USAGE_ENDPOINT is set at build time, and always off on localhost or when Do-Not-Track is on.
// - One "visit" beacon per tab session per Taipei day: random session id, device class (touch/desktop), referrer class
//   (discord, google, ... never the URL), entry page, and a bitmask of the features used so far.
// - Later features go out as a single small update when the tab is hidden, and only if the mask changed.
//   (Per-event counting cost ~2.5 D1 writes per click and exceeded the free quota.)
// - No cookies, no localStorage, no query text, no IP handling here (the collector does not store IPs).
import features from './data/usage-features.json';
import {referrerClass} from './usage-referrer';

const ENDPOINT=(import.meta.env.VITE_USAGE_ENDPOINT as string|undefined)?.trim()||'';
const BIT=new Map(features.map((f,i)=>[f.key,i]));
let mask=0;
let sent=0;
let started='';
let sid='';

function enabled(){
 if(!ENDPOINT||typeof window==='undefined')return false;
 if(/^(localhost|127\.0\.0\.1|\[::1\])$/.test(location.hostname))return false;
 if(navigator.doNotTrack==='1')return false;
 return true;
}
function sessionId(){
 if(sid)return sid;
 try{sid=sessionStorage.getItem('u.sid')||'';}catch{/* storage blocked */}
 if(!sid){
  sid=Array.from(crypto.getRandomValues(new Uint8Array(12)),b=>b.toString(16).padStart(2,'0')).join('');
  try{sessionStorage.setItem('u.sid',sid);}catch{/* storage blocked */}
 }
 return sid;
}
const taipeiDay=()=>new Date(Date.now()+8*3600e3).toISOString().slice(0,10);

function post(body:Record<string,unknown>){
 const text=JSON.stringify(body);
 try{
  if(!(navigator.sendBeacon&&navigator.sendBeacon(ENDPOINT+'/e',new Blob([text],{type:'text/plain'}))))
   fetch(ENDPOINT+'/e',{method:'POST',body:text,keepalive:true,mode:'cors',headers:{'content-type':'text/plain'}}).catch(()=>{});
 }catch{/* analytics must never break the site */}
}
export function flushUsage(){
 if(!enabled()||!started||mask===sent||started!==taipeiDay())return;
 post({s:sessionId(),f:mask});
 sent=mask;
}
export function trackUsage(keys:string[]){
 if(!enabled())return;
 let entry='';
 for(const k of keys){
  const bit=BIT.get(k);
  if(bit===undefined)continue;
  mask|=1<<bit;
  if(!entry&&k.startsWith('page:'))entry=k.slice(5);
 }
 const day=taipeiDay();
 if(started===day)return;
 started=day;
 let counted='';
 try{counted=sessionStorage.getItem('u.d')||'';}catch{/* storage blocked */}
 if(counted===day)return; // this tab was already counted today (e.g. a reload); features still go out via flushUsage
 try{sessionStorage.setItem('u.d',day);}catch{/* storage blocked */}
 const coarse=typeof matchMedia==='function'&&matchMedia('(pointer: coarse)').matches;
 post({s:sessionId(),d:coarse?'m':'d',r:referrerClass(document.referrer,location.hostname),e:entry,f:mask});
 sent=mask;
}
if(typeof document!=='undefined'){
 document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='hidden')flushUsage();});
 window.addEventListener('pagehide',flushUsage);
}
