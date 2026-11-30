import features from '../../../src/data/usage-features.json' with {type:'json'};

const KEYS=new Set(features.map(f=>f.key));
const DAY_BUDGET=400;      // max counted events per (hashed) session per day
const MAX_BATCH=20;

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
 if(!body||typeof body.s!=='string'||!/^[0-9a-f]{16,40}$/.test(body.s)||!Array.isArray(body.e))return {status:400,counted:0};
 const keys=body.e.slice(0,MAX_BATCH).filter(k=>typeof k==='string'&&KEYS.has(k));
 if(!keys.length)return {status:204,counted:0};
 const day=taipeiDay(now);
 // Session hash is salted per day with a server secret, so it cannot be linked across days or back to a browser.
 const h=await sha((env.HASH_SALT||'dev-salt')+'|'+day+'|'+body.s);
 const used=await env.DB.prepare('SELECT n FROM budget WHERE day=? AND h=?').bind(day,h).first();
 const room=DAY_BUDGET-(used?.n||0);
 if(room<=0)return {status:204,counted:0};
 const take=keys.slice(0,room);
 const tally=new Map();
 for(const k of take)tally.set(k,(tally.get(k)||0)+1);
 const distinct=[...tally.keys()];
 // One indexed lookup (≤ distinct keys rows) tells which keys this session already used today.
 // The old per-key `SELECT COUNT(*) FROM seen` re-scanned every session row on each event and exhausted D1's free read quota.
 const had=new Set(((await env.DB.prepare(`SELECT k FROM seen WHERE day=? AND h=? AND k IN (${distinct.map(()=>'?').join(',')})`).bind(day,h,...distinct).all()).results||[]).map(r=>r.k));
 const stmts=[env.DB.prepare('INSERT INTO budget(day,h,n) VALUES(?,?,?) ON CONFLICT(day,h) DO UPDATE SET n=n+excluded.n').bind(day,h,take.length)];
 for(const [k,n] of tally){
  stmts.push(env.DB.prepare('INSERT INTO counts(day,k,n,u) VALUES(?,?,?,?) ON CONFLICT(day,k) DO UPDATE SET n=n+excluded.n,u=u+excluded.u').bind(day,k,n,had.has(k)?0:1));
  if(!had.has(k))stmts.push(env.DB.prepare('INSERT OR IGNORE INTO seen(day,k,h) VALUES(?,?,?)').bind(day,k,h));
 }
 await env.DB.batch(stmts);
 return {status:204,counted:take.length};
}

export async function stats(env,days,now=Date.now()){
 const since=taipeiDay(now-(days-1)*86400e3);
 const rows=(await env.DB.prepare('SELECT k,SUM(n) AS n,SUM(u) AS u FROM counts WHERE day>=? GROUP BY k').bind(since).all()).results||[];
 const byKey=new Map(rows.map(r=>[r.k,r]));
 const daily=(await env.DB.prepare('SELECT day,k,n FROM counts WHERE day>=?').bind(since).all()).results||[];
 const visitors=(await env.DB.prepare('SELECT day,COUNT(*) AS v FROM budget WHERE day>=? GROUP BY day').bind(since).all()).results||[];
 const series=new Map();
 for(const r of daily){(series.get(r.k)||series.set(r.k,[]).get(r.k)).push([r.day,r.n]);}
 return {since,days,visitors,features:features.map(f=>({...f,n:byKey.get(f.key)?.n||0,sessionDays:byKey.get(f.key)?.u||0,series:series.get(f.key)||[]}))};
}

const esc=s=>String(s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
export function page(data){
 const max=Math.max(1,...data.features.map(f=>f.n));
 const total=data.visitors.reduce((a,x)=>a+x.v,0);
 const groups=[...new Set(data.features.map(f=>f.group))];
 const unused=data.features.filter(f=>!f.n);
 const rows=g=>data.features.filter(f=>f.group===g).sort((a,b)=>b.n-a.n).map(f=>`<tr class="${f.n?'':'zero'}"><td>${esc(f.label)}</td><td class="num">${f.n}</td><td class="num">${f.sessionDays}</td><td><i style="width:${Math.round(f.n/max*100)}%"></i></td></tr>`).join('');
 return `<!doctype html><html lang="zh-Hant"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex,nofollow"><title>維基使用量</title>
<style>:root{color-scheme:dark}body{margin:0;background:#12201c;color:#d8eadf;font:15px/1.5 -apple-system,"Noto Sans TC",system-ui,sans-serif;padding:16px 14px 40px;max-width:720px;margin-inline:auto}h1{font-size:20px;margin:4px 0 2px}h2{font-size:15px;margin:22px 0 6px;color:#9fd1b6}p{margin:4px 0;color:#8fa89c;font-size:13px}table{width:100%;border-collapse:collapse}td{padding:9px 6px;border-top:1px solid #243a33;vertical-align:middle}td.num{text-align:right;font-variant-numeric:tabular-nums;width:48px}td:last-child{width:34%}i{display:block;height:8px;border-radius:4px;background:#5fb894;min-width:2px}tr.zero td{color:#7f948a}tr.zero i{background:#3a4a44}.tabs a{display:inline-block;padding:9px 14px;margin-right:6px;border-radius:10px;background:#1c302a;color:#cfe6da;text-decoration:none;min-height:20px}.tabs a.on{background:#2e5a4a}.tag{display:inline-block;margin:2px 4px 2px 0;padding:3px 9px;border-radius:9px;background:#2a2f2c;color:#b9c5be;font-size:12px}th{font-weight:600;font-size:12px;color:#7f948a;text-align:right;padding:4px 6px}th:first-child{text-align:left}</style></head><body>
<h1>維基功能使用量</h1><p>近 ${data.days} 天（${esc(data.since)} 起，台灣日期）。次數＝功能被觸發幾次；日工作階段＝每天各有多少獨立工作階段用到，跨天加總。只有計數，不存 IP、搜尋字或可辨識資料。</p>
<p class="tabs"><a href="?days=7"${data.days===7?' class="on"':''}>7 天</a><a href="?days=30"${data.days===30?' class="on"':''}>30 天</a><a href="?days=90"${data.days===90?' class="on"':''}>90 天</a></p>
<p>每日工作階段合計：<b>${total}</b></p>
<h2>沒人用（${unused.length}）</h2><p>${unused.length?unused.map(f=>`<span class="tag">${esc(f.label)}</span>`).join(''):'每個功能都有人用'}</p>
${groups.map(g=>`<h2>${esc(g)}</h2><table><thead><tr><th>功能</th><th>次數</th><th>日工作階段</th><th></th></tr></thead><tbody>${rows(g)}</tbody></table>`).join('')}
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
  const cut=taipeiDay(Date.now()-Number(env.RETENTION_DAYS||120)*86400e3);
  await env.DB.batch(['counts','seen','budget'].map(t=>env.DB.prepare(`DELETE FROM ${t} WHERE day<?`).bind(cut)));
 }
};
