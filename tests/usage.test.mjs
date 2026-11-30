import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {DatabaseSync} from 'node:sqlite';
import features from '../src/data/usage-features.json' with {type:'json'};
import {usageEvents} from '../src/usage-events.ts';
import worker,{record,stats,page} from '../workers/usage/src/index.js';

const base={page:'items',slot:'all',job:'all',tier:'all',source:'all',query:'',attr:'all',mode:'list',stageType:'all',detail:null,stage:null,skillId:null,t:''};
const keys=new Set(features.map(f=>f.key));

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

test('feature catalog has unique keys, labels and groups',()=>{
 assert.equal(keys.size,features.length);
 for(const f of features){assert.match(f.key,/^[a-z]+:[A-Za-z]+$/);assert.ok(f.label&&f.group);}
});

function fakeDb(){
 const db=new DatabaseSync(':memory:');
 db.exec(readFileSync(new URL('../workers/usage/schema.sql',import.meta.url),'utf8'));
 const stmt=(sql,args=[])=>({bind:(...a)=>stmt(sql,a),first:async()=>db.prepare(sql).get(...args)??null,all:async()=>({results:db.prepare(sql).all(...args)}),run:async()=>db.prepare(sql).run(...args)});
 return {raw:db,prepare:sql=>stmt(sql),batch:async list=>{db.exec('BEGIN');try{for(const s of list)await s.run();db.exec('COMMIT');}catch(e){db.exec('ROLLBACK');throw e;}return [];}};
}
const T=Date.UTC(2026,10,30,4,0,0);
const sid=n=>String(n).padStart(24,'a');

test('collector counts known keys, drops unknown ones and counts a session once per key and day',async()=>{
 const env={DB:fakeDb(),HASH_SALT:'s'};
 assert.equal((await record(env,{s:sid(1),e:['page:items','page:items','nope:x','detail:item']},T)).counted,3);
 await record(env,{s:sid(2),e:['page:items']},T);
 const row=env.DB.raw.prepare("SELECT n,u FROM counts WHERE k='page:items'").get();
 assert.deepEqual({n:Number(row.n),u:Number(row.u)},{n:3,u:2});
 assert.equal(Number(env.DB.raw.prepare("SELECT COUNT(*) c FROM counts WHERE k='nope:x'").get().c),0);
 assert.equal((await record(env,{s:'bad',e:['page:items']},T)).status,400);
});

test('collector stores no raw session id and caps events per session per day',async()=>{
 const env={DB:fakeDb(),HASH_SALT:'s'};
 for(let i=0;i<30;i++)await record(env,{s:sid(7),e:Array(20).fill('page:items')},T);
 assert.equal(Number(env.DB.raw.prepare("SELECT n FROM counts WHERE k='page:items'").get().n),400);
 const dump=JSON.stringify(['seen','budget'].map(t=>env.DB.raw.prepare(`SELECT * FROM ${t}`).all()));
 assert.ok(!dump.includes(sid(7)));
 await record(env,{s:sid(7),e:['page:items']},T+86400e3);
 assert.equal(Number(env.DB.raw.prepare("SELECT COUNT(*) c FROM budget").get().c),2,'hash differs per day');
});

test('stats lists every feature including unused ones, sorted view renders without raw data',async()=>{
 const env={DB:fakeDb(),HASH_SALT:'s'};
 await record(env,{s:sid(1),e:['page:items','search:items']},T);
 const data=await stats(env,30,T);
 assert.equal(data.features.length,features.length);
 assert.equal(data.features.find(f=>f.key==='page:items').n,1);
 assert.equal(data.features.find(f=>f.key==='page:combat').n,0);
 const html=page(data);
 assert.match(html,/沒人用/);assert.match(html,/noindex/);assert.match(html,/遊戲機制/);
});

test('http: /e needs an allowed origin; /stats needs the secret and answers 404 otherwise',async()=>{
 const env={DB:fakeDb(),HASH_SALT:'s',STATS_KEY:'secret-key',ALLOWED_ORIGINS:'https://hans-ro-fanwiki.github.io'};
 const post=(origin,body)=>worker.fetch(new Request('https://w.test/e',{method:'POST',headers:origin?{origin}:{},body:JSON.stringify(body)}),env);
 assert.equal((await post('https://evil.example',{s:sid(1),e:['page:items']})).status,403);
 assert.equal((await post(null,{s:sid(1),e:['page:items']})).status,403);
 const ok=await post('https://hans-ro-fanwiki.github.io',{s:sid(1),e:['page:items']});
 assert.equal(ok.status,204);assert.equal(ok.headers.get('access-control-allow-origin'),'https://hans-ro-fanwiki.github.io');
 const get=(path,h={})=>worker.fetch(new Request('https://w.test'+path,{headers:h}),env);
 assert.equal((await get('/stats')).status,404);
 assert.equal((await get('/stats?key=wrong-key!')).status,404);
 const good=await get('/stats?key=secret-key&days=7');
 assert.equal(good.status,200);assert.match(await good.text(),/維基功能使用量/);
 const api=await get('/api/stats',{authorization:'Bearer secret-key'});
 assert.equal((await api.json()).features.find(f=>f.key==='page:items').n,1);
 assert.equal((await worker.fetch(new Request('https://w.test/stats'),{DB:env.DB})).status,404,'no STATS_KEY configured → closed');
});

test('collector never rescans the seen table per event (D1 free-tier read quota)',async()=>{
 const db=fakeDb();const sqls=[];
 const prepare=db.prepare;db.prepare=sql=>{sqls.push(sql);return prepare(sql);};
 const env={DB:db,HASH_SALT:'s'};
 for(let i=1;i<=5;i++)await record(env,{s:sid(i),e:['page:items','detail:item','page:items']},T);
 await record(env,{s:sid(1),e:['page:items','page:cards']},T);
 assert.ok(!sqls.some(q=>/COUNT\(\*\)\s+FROM\s+seen/i.test(q)));
 const rows=Object.fromEntries(db.raw.prepare('SELECT k,n,u FROM counts').all().map(r=>[r.k,{n:Number(r.n),u:Number(r.u)}]));
 assert.deepEqual(rows['page:items'],{n:11,u:5});
 assert.deepEqual(rows['detail:item'],{n:5,u:5});
 assert.deepEqual(rows['page:cards'],{n:1,u:1});
});
