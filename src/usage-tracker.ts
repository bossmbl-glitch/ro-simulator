// Anonymous daily visit counting for the site owner.
// - Off unless VITE_USAGE_ENDPOINT is set at build time, and always off on localhost or when Do-Not-Track is on.
// - Sends exactly one beacon per tab session per Taipei day, carrying only a random per-tab session id kept in sessionStorage.
//   (No feature names, no clicks, no query text: per-event counting exceeded D1's free write quota.)
// - No cookies, no localStorage, no IP handling here (the collector does not store IPs).
const ENDPOINT=(import.meta.env.VITE_USAGE_ENDPOINT as string|undefined)?.trim()||'';
let sid='';
let sentDay='';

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

export function trackVisit(){
 if(!enabled())return;
 const day=taipeiDay();
 let last='';
 try{last=sessionStorage.getItem('u.d')||'';}catch{/* storage blocked */}
 if(sentDay===day||last===day)return;
 sentDay=day;
 try{sessionStorage.setItem('u.d',day);}catch{/* storage blocked */}
 const body=JSON.stringify({s:sessionId()});
 try{
  if(!(navigator.sendBeacon&&navigator.sendBeacon(ENDPOINT+'/e',new Blob([body],{type:'text/plain'}))))
   fetch(ENDPOINT+'/e',{method:'POST',body,keepalive:true,mode:'cors',headers:{'content-type':'text/plain'}}).catch(()=>{});
 }catch{/* analytics must never break the site */}
}
