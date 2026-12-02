// Anonymous visit collector. One row per (Taipei day, salted session hash) in `budget`:
//   hour of first visit, device class, referrer class, entry page, and a bitmask of the features the visit used.
// Cost per visit: 2 D1 row writes for the insert (+1 each time the visit uses a feature it had not used yet, at most 30).
// A repeat beacon with nothing new is answered from one indexed read and writes nothing.
// Stats are read from `daily` (one summary row per finished day, written once) plus today's rows computed live.
// Feature bit i = features[i] in src/data/usage-features.json (append only, at most 30 entries).
import features from '../../../src/data/usage-features.json' with {type:'json'};

const KEYS=features.map(f=>f.key);
const MASK_LIMIT=2**KEYS.length;
const DEVICES=new Set(['m','d']);
const REFERRERS=new Set(['direct','self','discord','google','bing','facebook','line','youtube','baha','ptt','telegram','instagram','x','reddit','github','other']);
const PAGE=/^[a-z]{2,16}$/;
const MEMO_MS=300e3;
const memo=new Map();

const taipeiDay=(ms=Date.now())=>new Date(ms+8*3600e3).toISOString().slice(0,10);
const taipeiHour=(ms=Date.now())=>new Date(ms+8*3600e3).getUTCHours();
const enc=new TextEncoder();
async function sha(text){return [...new Uint8Array(await crypto.subtle.digest('SHA-256',enc.encode(text)))].slice(0,10).map(b=>b.toString(16).padStart(2,'0')).join('');}
function cors(env,req){
 const origin=req.headers.get('origin')||'';
 const allowed=(env.ALLOWED_ORIGINS||'').split(',').map(x=>x.trim()).filter(Boolean);
 const ok=allowed.includes(origin);
 return {ok,headers:{...(ok?{'access-control-allow-origin':origin,'vary':'origin'}:{}),'access-control-allow-methods':'POST,OPTIONS','access-control-allow-headers':'content-type','access-control-max-age':'86400'}};
}
const cleanMask=v=>Number.isInteger(v)&&v>0&&v<MASK_LIMIT?v:0;

export async function record(env,body,now=Date.now()){
 if(!body||typeof body.s!=='string'||!/^[0-9a-f]{16,40}$/.test(body.s))return {status:400,counted:0};
 const day=taipeiDay(now);
 // Session hash is salted per day with a server secret, so it cannot be linked across days or back to a browser.
 const h=await sha((env.HASH_SALT||'dev-salt')+'|'+day+'|'+body.s);
 const f=cleanMask(body.f);
 const row=await env.DB.prepare('SELECT f FROM budget WHERE day=? AND h=?').bind(day,h).first();
 if(row){
  const had=Number(row.f)||0;
  if(f&&(f|had)!==had)await env.DB.prepare('UPDATE budget SET f=f|? WHERE day=? AND h=?').bind(f,day,h).run();
  return {status:204,counted:0};
 }
 const dv=DEVICES.has(body.d)?body.d:'';
 const rf=REFERRERS.has(body.r)?body.r:'';
 const en=typeof body.e==='string'&&PAGE.test(body.e)?body.e:'';
 await env.DB.prepare('INSERT OR IGNORE INTO budget(day,h,n,hr,dv,rf,en,f) VALUES(?,?,1,?,?,?,?,?)').bind(day,h,taipeiHour(now),dv,rf,en,f).run();
 return {status:204,counted:1};
}

const bump=(o,k,n=1)=>{o[k]=(o[k]||0)+n;};
export function summarize(rows,legacy=[]){
 const s={v:rows.length,hr:Array(24).fill(0),hu:0,dv:{},rf:{},en:{},fu:{}};
 for(const r of rows){
  const hr=Number(r.hr);
  if(hr>=0&&hr<24)s.hr[hr]++;else s.hu++;
  bump(s.dv,r.dv||'?');bump(s.rf,r.rf||'?');bump(s.en,r.en||'?');
  const f=Number(r.f)||0;
  if(f)for(let i=0;i<KEYS.length;i++)if(f&(1<<i))bump(s.fu,KEYS[i]);
 }
 // Legacy per-feature table (until 2026-12-02): u = sessions that used the feature that day.
 for(const r of legacy)if(KEYS.includes(r.k)&&Number(r.u)>0)bump(s.fu,r.k,Number(r.u));
 return s;
}
async function daySummary(env,day){
 const rows=(await env.DB.prepare('SELECT hr,dv,rf,en,f FROM budget WHERE day=?').bind(day).all()).results||[];
 if(!rows.length)return summarize([]);
 const legacy=(await env.DB.prepare('SELECT k,u FROM counts WHERE day=?').bind(day).all()).results||[];
 return summarize(rows,legacy);
}

export async function stats(env,days,now=Date.now()){
 const today=taipeiDay(now),since=taipeiDay(now-(days-1)*864e5);
 const stored=new Map(((await env.DB.prepare('SELECT day,j FROM daily WHERE day>=?').bind(since).all()).results||[]).map(r=>[r.day,JSON.parse(r.j)]));
 const daily=[];
 for(let t=Date.parse(since+'T00:00:00Z');;t+=864e5){
  const day=new Date(t).toISOString().slice(0,10);
  if(day>today)break;
  let s=stored.get(day);
  if(!s){
   s=await daySummary(env,day);
   // A finished day never changes again, so its summary is written once; today is always computed live.
   if(s.v&&day<today)await env.DB.prepare('INSERT OR IGNORE INTO daily(day,j) VALUES(?,?)').bind(day,JSON.stringify(s)).run();
  }
  if(s.v)daily.push({day,...s});
 }
 return {generatedAt:now,today,since,days,features:features.map(({key,label,group})=>({key,label,group})),daily};
}

export default {
 async fetch(req,env){
  const url=new URL(req.url);
  if(url.pathname==='/e'){
   const c=cors(env,req);
   if(req.method==='OPTIONS')return new Response(null,{status:c.ok?204:403,headers:c.headers});
   if(req.method!=='POST'||!c.ok)return new Response(null,{status:403,headers:c.headers});
   const text=await req.text();
   if(text.length>2000)return new Response(null,{status:413,headers:c.headers});
   let body;try{body=JSON.parse(text);}catch{return new Response(null,{status:400,headers:c.headers});}
   const r=await record(env,body);
   return new Response(null,{status:r.status,headers:c.headers});
  }
  if(url.pathname==='/api/stats'&&req.method==='GET'){
   // Aggregate counts only, no password. The result is kept 5 minutes per isolate so repeat requests do not re-read D1.
   const days=[7,30,90].includes(Number(url.searchParams.get('days')))?Number(url.searchParams.get('days')):30;
   const now=Date.now(),hit=memo.get(days);
   const data=hit&&now-hit.at<MEMO_MS?hit.data:await stats(env,days,now);
   if(data!==hit?.data)memo.set(days,{at:now,data});
   return Response.json(data,{headers:{'cache-control':'public, max-age=300','x-robots-tag':'noindex'}});
  }
  return new Response('Not found',{status:404});
 },
 async scheduled(_e,env){
  const cut=taipeiDay(Date.now()-Number(env.RETENTION_DAYS||120)*864e5);
  // `daily` summaries are kept; raw per-visit rows and the legacy counts/seen tables are trimmed after RETENTION_DAYS.
  await env.DB.batch(['counts','seen','budget'].map(t=>env.DB.prepare(`DELETE FROM ${t} WHERE day<?`).bind(cut)));
 }
};
