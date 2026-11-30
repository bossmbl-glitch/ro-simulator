// Anonymous, aggregate-only feature counting for the site owner.
// - Off unless VITE_USAGE_ENDPOINT is set at build time, and always off on localhost or when Do-Not-Track is on.
// - Sends only feature keys (src/data/usage-features.json) plus a random per-tab session id kept in sessionStorage.
// - No cookies, no localStorage, no query text, no IP handling here (the collector does not store IPs).
import features from './data/usage-features.json';

const ENDPOINT=(import.meta.env.VITE_USAGE_ENDPOINT as string|undefined)?.trim()||'';
const KNOWN=new Set(features.map(f=>f.key));
let queue:string[]=[];
let timer:number|undefined;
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
export function flushUsage(){
 if(timer){clearTimeout(timer);timer=undefined;}
 if(!queue.length||!enabled())return void(queue=[]);
 const body=JSON.stringify({s:sessionId(),e:queue.slice(0,20)});
 queue=queue.slice(20);
 try{
  if(!(navigator.sendBeacon&&navigator.sendBeacon(ENDPOINT+'/e',new Blob([body],{type:'text/plain'}))))
   fetch(ENDPOINT+'/e',{method:'POST',body,keepalive:true,mode:'cors',headers:{'content-type':'text/plain'}}).catch(()=>{});
 }catch{/* analytics must never break the site */}
}
export function trackUsage(keys:string[]){
 if(!enabled())return;
 for(const k of keys)if(KNOWN.has(k))queue.push(k);
 if(queue.length>=10)flushUsage();
 else if(!timer)timer=window.setTimeout(flushUsage,4000);
}
if(typeof document!=='undefined'){
 document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='hidden')flushUsage();});
 window.addEventListener('pagehide',flushUsage);
}
