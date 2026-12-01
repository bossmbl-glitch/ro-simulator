// Daily visitor counter only (since 2026-12-02). One row per (Taipei day, salted session hash) in `budget`.
// Per-feature counting (`counts`, `seen`) was dropped: it cost ~2.5 D1 row writes per event and exceeded the free 100k/day.
// A repeat beacon from the same session is answered from one indexed read and writes nothing.
// Old cached clients still post {s,e:[...]}: `e` is ignored, so they cost at most one write per session per day.

const taipeiDay=(ms=Date.now())=>new Date(ms+8*3600e3).toISOString().slice(0,10);
const enc=new TextEncoder();
async function sha(text){return [...new Uint8Array(await crypto.subtle.digest('SHA-256',enc.encode(text)))].slice(0,10).map(b=>b.toString(16).padStart(2,'0')).join('');}
function safeEqual(a,b){
 if(typeof a!=='string'||typeof b!=='string'||a.length!==b.length)return false;
 let d=0;for(let i=0;i<a.length;i++)d|=a.charCodeAt(i)^b.charCodeAt(i);return d===0;
}
function cors(env,req){
 const origin=req.headers.get('origin')||'';
 const allowed=(env.ALLOWED_ORIGINS||'').split(',').map(x=>x.trim()).filter(Boolean);
 const ok=allowed.includes(origin);
 return {ok,headers:{...(ok?{'access-control-allow-origin':origin,'vary':'origin'}:{}),'access-control-allow-methods':'POST,OPTIONS','access-control-allow-headers':'content-type','access-control-max-age':'86400'}};
}

export async function record(env,body,now=Date.now()){
 if(!body||typeof body.s!=='string'||!/^[0-9a-f]{16,40}$/.test(body.s))return {status:400,counted:0};
 const day=taipeiDay(now);
 // Session hash is salted per day with a server secret, so it cannot be linked across days or back to a browser.
 const h=await sha((env.HASH_SALT||'dev-salt')+'|'+day+'|'+body.s);
 if(await env.DB.prepare('SELECT 1 AS x FROM budget WHERE day=? AND h=?').bind(day,h).first())return {status:204,counted:0};
 await env.DB.prepare('INSERT OR IGNORE INTO budget(day,h,n) VALUES(?,?,1)').bind(day,h).run();
 return {status:204,counted:1};
}

export async function stats(env,days,now=Date.now()){
 const since=taipeiDay(now-(days-1)*86400e3);
 const visitors=(await env.DB.prepare('SELECT day,COUNT(*) AS v FROM budget WHERE day>=? GROUP BY day ORDER BY day DESC').bind(since).all()).results||[];
 return {since,days,visitors};
}

const esc=s=>String(s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
export function page(data){
 const max=Math.max(1,...data.visitors.map(x=>x.v));
 const total=data.visitors.reduce((a,x)=>a+x.v,0);
 const rows=data.visitors.map(x=>`<tr><td>${esc(x.day)}</td><td class="num">${x.v}</td><td><i style="width:${Math.round(x.v/max*100)}%"></i></td></tr>`).join('');
 return `<!doctype html><html lang="zh-Hant"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex,nofollow"><title>維基每日人數</title>
<style>:root{color-scheme:dark}body{margin:0;background:#12201c;color:#d8eadf;font:15px/1.5 -apple-system,"Noto Sans TC",system-ui,sans-serif;padding:16px 14px 40px;max-width:720px;margin-inline:auto}h1{font-size:20px;margin:4px 0 2px}p{margin:4px 0;color:#8fa89c;font-size:13px}table{width:100%;border-collapse:collapse;margin-top:10px}td{padding:9px 6px;border-top:1px solid #243a33;vertical-align:middle}td.num{text-align:right;font-variant-numeric:tabular-nums;width:64px}td:last-child{width:40%}i{display:block;height:8px;border-radius:4px;background:#5fb894;min-width:2px}.tabs a{display:inline-block;padding:9px 14px;margin-right:6px;border-radius:10px;background:#1c302a;color:#cfe6da;text-decoration:none;min-height:20px}.tabs a.on{background:#2e5a4a}</style></head><body>
<h1>維基每日人數</h1><p>近 ${data.days} 天（${esc(data.since)} 起，台灣日期）。每個瀏覽器分頁每天算一次工作階段，所以是「進站次數」，不是精確的獨立訪客。只有計數，不存 IP、搜尋字或可辨識資料。</p>
<p class="tabs"><a href="?days=7"${data.days===7?' class="on"':''}>7 天</a><a href="?days=30"${data.days===30?' class="on"':''}>30 天</a><a href="?days=90"${data.days===90?' class="on"':''}>90 天</a></p>
<p>期間合計：<b>${total}</b></p>
<table><tbody>${rows||'<tr><td>這段期間沒有資料</td></tr>'}</tbody></table>
</body></html>`;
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
  if(url.pathname==='/stats'||url.pathname==='/api/stats'){
   const key=req.headers.get('authorization')?.replace(/^Bearer /,'')||url.searchParams.get('key')||'';
   if(!env.STATS_KEY||!safeEqual(key,env.STATS_KEY))return new Response('Not found',{status:404});
   const days=[7,30,90].includes(Number(url.searchParams.get('days')))?Number(url.searchParams.get('days')):30;
   const data=await stats(env,days);
   if(url.pathname==='/api/stats')return Response.json(data,{headers:{'cache-control':'no-store'}});
   // keep the key in the links so the page stays usable from a phone bookmark
   return new Response(page(data).replaceAll('href="?days=','href="?key='+encodeURIComponent(key)+'&days='),{headers:{'content-type':'text/html; charset=utf-8','cache-control':'no-store','x-robots-tag':'noindex'}});
  }
  return new Response('Not found',{status:404});
 },
 async scheduled(_e,env){
  const cut=taipeiDay(Date.now()-Number(env.RETENTION_DAYS||120)*864e5);
  // counts/seen are legacy tables (no longer written); keep trimming them until they age out.
  await env.DB.batch(['counts','seen','budget'].map(t=>env.DB.prepare(`DELETE FROM ${t} WHERE day<?`).bind(cut)));
 }
};
