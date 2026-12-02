import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {DatabaseSync} from 'node:sqlite';
import features from '../src/data/usage-features.json' with {type:'json'};
import {usageEvents} from '../src/usage-events.ts';
import {referrerClass} from '../src/usage-referrer.ts';
import worker,{record,stats,summarize} from '../workers/usage/src/index.js';

const base={page:'items',slot:'all',job:'all',tier:'all',source:'all',query:'',attr:'all',mode:'list',stageType:'all',detail:null,stage:null,skillId:null,t:''};
const keys=new Set(features.map(f=>f.key));
const bit=k=>1<<features.findIndex(f=>f.key===k);

test('usage events: first view, navigation, detail, search and filters map to known anonymous keys',()=>{
 const all=[];
 const step=(prev,patch)=>{const next={...(prev||base),...patch};const ev=usageEvents(prev,next);all.push(...ev);return {next,ev};};
 let r=step(null,{});assert.deepEqual(r.ev,['page:items']);
 r=step(r.next,{page:'cards'});assert.deepEqual(r.ev,['page:cards']);
 r=step(r.next,{detail:'card-base:12'});assert.deepEqual(r.ev,['detail:card']);
 r=step(r.next,{detail:null});assert.deepEqual(r.ev,[]);
 r=step(r.next,{query:'a'});assert.deepEqual(r.ev,['search:cards']);
 r=step(r.next,{query:'ab'});assert.deepEqual(r.ev,[],'typing more letters is not another search');
 r=step(r.next,{mode:'gs'});assert.deepEqual(r.ev,['mode:gs']);
 r=step(r.next,{slot:'weapon',job:'all'});assert.deepEqual(r.ev,['filter:slot']);
 r=step(r.next,{slot:'all'});assert.deepEqual(r.ev,[],'clearing a filter is not a use');
 r=step(r.next,{page:'talents',t:'xyz'});assert.deepEqual(r.ev,['page:talents','talents:build']);
 assert.ok(all.every(k=>keys.has(k)));
 for(const ev of all)assert.doesNotMatch(ev,/\d{2,}/,'no ids in keys');
});

test('feature catalog: unique keys, labels and groups, every wiki page present, fits a 30-bit mask',()=>{
 assert.equal(keys.size,features.length);
 assert.ok(features.length<=30,'bitmask must stay below 2^30');
 for(const f of features){assert.match(f.key,/^[a-z]+:[A-Za-z]+$/);assert.ok(f.label&&f.group);}
 const labels=readFileSync(new URL('../src/main.tsx',import.meta.url),'utf8').match(/const LABELS:Record<Page,string>=\{([^}]*)\}/)[1];
 const pages=[...labels.matchAll(/(\w+):'/g)].map(m=>m[1]);
 assert.ok(pages.length>=12,'found the wiki page list');
 for(const p of pages)assert.ok(keys.has('page:'+p),'usage-features.json is missing page:'+p);
});

test('referrer class is coarse and never keeps a URL',()=>{
 assert.equal(referrerClass('','hans-ro-fanwiki.github.io'),'direct');
 assert.equal(referrerClass('https://hans-ro-fanwiki.github.io/?page=cards','hans-ro-fanwiki.github.io'),'self');
 assert.equal(referrerClass('https://discord.com/channels/1/2','hans-ro-fanwiki.github.io'),'discord');
 assert.equal(referrerClass('https://www.google.com.tw/search?q=x','hans-ro-fanwiki.github.io'),'google');
 assert.equal(referrerClass('https://forum.gamer.com.tw/C.php?bsn=1','hans-ro-fanwiki.github.io'),'baha');
 assert.equal(referrerClass('https://unknown.example/x','hans-ro-fanwiki.github.io'),'other');
 assert.equal(referrerClass('not a url','hans-ro-fanwiki.github.io'),'other');
});

function fakeDb(){
 const db=new DatabaseSync(':memory:');
 db.exec(readFileSync(new URL('../workers/usage/schema.sql',import.meta.url),'utf8'));
 const stmt=(sql,args=[])=>({bind:(...a)=>stmt(sql,a),first:async()=>db.prepare(sql).get(...args)??null,all:async()=>({results:db.prepare(sql).all(...args)}),run:async()=>db.prepare(sql).run(...args)});
 return {raw:db,prepare:sql=>stmt(sql),batch:async list=>{db.exec('BEGIN');try{for(const s of list)await s.run();db.exec('COMMIT');}catch(e){db.exec('ROLLBACK');throw e;}return [];}};
}
const T=Date.UTC(2026,11,2,4,0,0); // 2026-12-02 12:00 in Taipei
const sid=n=>String(n).padStart(24,'a');
const changes=env=>Number(env.DB.raw.prepare('SELECT total_changes() AS c').get().c);
const rowsOf=env=>env.DB.raw.prepare('SELECT * FROM budget ORDER BY h').all();

test('first beacon stores hour, device, referrer, entry page and feature mask; a session is one row',async()=>{
 const env={DB:fakeDb(),HASH_SALT:'s'};
 assert.deepEqual(await record(env,{s:sid(1),d:'m',r:'discord',e:'cards',f:bit('page:cards')},T),{status:204,counted:1});
 const [row]=rowsOf(env);
 assert.deepEqual({hr:row.hr,dv:row.dv,rf:row.rf,en:row.en,f:row.f,n:row.n},{hr:12,dv:'m',rf:'discord',en:'cards',f:bit('page:cards'),n:1});
 assert.equal(rowsOf(env).length,1);
});

test('repeat beacons write nothing; a new feature costs one update and merges with OR',async()=>{
 const env={DB:fakeDb(),HASH_SALT:'s'};
 await record(env,{s:sid(1),d:'d',r:'direct',e:'items',f:bit('page:items')},T);
 const before=changes(env);
 for(let i=0;i<30;i++)await record(env,{s:sid(1),f:bit('page:items')},T);
 await record(env,{s:sid(1)},T);
 await record(env,{s:sid(1),d:'m',r:'discord',e:'cards'},T);
 assert.equal(changes(env),before,'nothing new → no writes, and later beacons cannot rewrite the first-visit fields');
 await record(env,{s:sid(1),f:bit('search:items')},T);
 assert.equal(changes(env),before+1);
 await record(env,{s:sid(1),f:bit('search:items')|bit('page:items')},T);
 assert.equal(changes(env),before+1);
 const [row]=rowsOf(env);
 assert.equal(row.f,bit('page:items')|bit('search:items'));
 assert.deepEqual({dv:row.dv,rf:row.rf,en:row.en},{dv:'d',rf:'direct',en:'items'});
});

test('collector rejects malformed ids and sanitizes every other field',async()=>{
 const env={DB:fakeDb(),HASH_SALT:'s'};
 for(const s of ['bad','',123,null,'g'.repeat(24)])assert.equal((await record(env,{s},T)).status,400);
 assert.equal((await record(env,null,T)).status,400);
 await record(env,{s:sid(2),d:'<script>',r:'evil.example',e:'Items?x=1',f:-5},T);
 await record(env,{s:sid(3),d:'x',r:7,e:['page:items'],f:2**40},T);
 await record(env,{s:sid(4),f:1.5},T);
 for(const row of rowsOf(env))assert.deepEqual({dv:row.dv,rf:row.rf,en:row.en,f:row.f},{dv:'',rf:'',en:'',f:0});
 for(const t of ['counts','seen'])assert.equal(Number(env.DB.raw.prepare(`SELECT COUNT(*) c FROM ${t}`).get().c),0,'no per-feature rows are written any more');
});

test('collector stores no raw session id and the hash differs per day',async()=>{
 const env={DB:fakeDb(),HASH_SALT:'s'};
 await record(env,{s:sid(7)},T);
 assert.ok(!JSON.stringify(rowsOf(env)).includes(sid(7)));
 await record(env,{s:sid(7)},T+86400e3);
 assert.equal(rowsOf(env).length,2,'same session on another day is a new row');
});

test('summarize buckets hours, devices, referrers, entry pages and features; unknown legacy rows go to ?',()=>{
 const s=summarize([
  {hr:9,dv:'m',rf:'discord',en:'items',f:bit('page:items')|bit('search:items')},
  {hr:9,dv:'d',rf:'direct',en:'cards',f:bit('page:cards')},
  {hr:-1,dv:'',rf:'',en:'',f:0},
 ],[{k:'page:items',u:5},{k:'nope:x',u:9},{k:'page:cards',u:0}]);
 assert.equal(s.v,3);assert.equal(s.hr[9],2);assert.equal(s.hu,1);
 assert.deepEqual(s.dv,{m:1,d:1,'?':1});
 assert.deepEqual(s.rf,{discord:1,direct:1,'?':1});
 assert.deepEqual(s.en,{items:1,cards:1,'?':1});
 assert.deepEqual(s.fu,{'page:items':6,'search:items':1,'page:cards':1});
});

test('stats: finished days are summarised once and stored, today is always live, empty days are skipped',async()=>{
 const env={DB:fakeDb(),HASH_SALT:'s'};
 const D1=T-86400e3,D2=T;
 for(let i=1;i<=3;i++)await record(env,{s:sid(i),d:'m',r:'google',e:'items',f:bit('page:items')},D1);
 await record(env,{s:sid(9),d:'d',r:'direct',e:'fusion',f:bit('page:fusion')},D2);
 env.DB.raw.prepare("INSERT INTO counts(day,k,n,u) VALUES('2026-12-01','page:combat',7,2)").run();
 const first=await stats(env,7,D2);
 assert.deepEqual(first.daily.map(x=>[x.day,x.v]),[['2026-12-01',3],['2026-12-02',1]]);
 assert.equal(first.daily[0].fu['page:combat'],2,'legacy per-feature sessions are merged');
 assert.equal(first.daily[0].fu['page:items'],3);
 assert.equal(first.today,'2026-12-02');
 assert.equal(Number(env.DB.raw.prepare('SELECT COUNT(*) c FROM daily').get().c),1,'only the finished day is stored');
 const before=changes(env);
 const second=await stats(env,7,D2);
 assert.equal(changes(env),before,'second read writes nothing');
 assert.deepEqual(second.daily,first.daily);
 await record(env,{s:sid(10),d:'m',r:'direct',e:'items'},D2);
 assert.equal((await stats(env,7,D2)).daily.at(-1).v,2,'today stays live');
 assert.equal((await stats(env,30,D2)).features.length,features.length);
});

test('http: /e needs an allowed origin; /api/stats is open without a password; the old /stats page is gone',async()=>{
 const env={DB:fakeDb(),HASH_SALT:'s',ALLOWED_ORIGINS:'https://hans-ro-fanwiki.github.io'};
 const post=(origin,body)=>worker.fetch(new Request('https://w.test/e',{method:'POST',headers:origin?{origin}:{},body:JSON.stringify(body)}),env);
 assert.equal((await post('https://evil.example',{s:sid(1)})).status,403);
 assert.equal((await post(null,{s:sid(1)})).status,403);
 const ok=await post('https://hans-ro-fanwiki.github.io',{s:sid(1),d:'d',r:'direct',e:'items',f:bit('page:items')});
 assert.equal(ok.status,204);assert.equal(ok.headers.get('access-control-allow-origin'),'https://hans-ro-fanwiki.github.io');
 assert.equal((await post('https://hans-ro-fanwiki.github.io',{s:'nope'})).status,400);
 const get=(path,init)=>worker.fetch(new Request('https://w.test'+path,init),env);
 const api=await get('/api/stats?days=7');
 assert.equal(api.status,200);assert.equal(api.headers.get('x-robots-tag'),'noindex');
 const data=await api.json();
 assert.equal(data.daily.reduce((a,x)=>a+x.v,0),1);assert.equal(data.days,7);
 assert.equal((await get('/api/stats',{method:'POST'})).status,404);
 assert.equal((await get('/stats')).status,404);
 assert.equal((await get('/stats?key=anything')).status,404);
});
