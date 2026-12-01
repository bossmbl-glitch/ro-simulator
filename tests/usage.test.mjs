import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {DatabaseSync} from 'node:sqlite';
import worker,{record,stats,page} from '../workers/usage/src/index.js';

function fakeDb(){
 const db=new DatabaseSync(':memory:');
 db.exec(readFileSync(new URL('../workers/usage/schema.sql',import.meta.url),'utf8'));
 const stmt=(sql,args=[])=>({bind:(...a)=>stmt(sql,a),first:async()=>db.prepare(sql).get(...args)??null,all:async()=>({results:db.prepare(sql).all(...args)}),run:async()=>db.prepare(sql).run(...args)});
 return {raw:db,prepare:sql=>stmt(sql),batch:async list=>{db.exec('BEGIN');try{for(const s of list)await s.run();db.exec('COMMIT');}catch(e){db.exec('ROLLBACK');throw e;}return [];}};
}
const T=Date.UTC(2026,11,2,4,0,0);
const sid=n=>String(n).padStart(24,'a');
const changes=env=>Number(env.DB.raw.prepare('SELECT total_changes() AS c').get().c);
const visitors=env=>Number(env.DB.raw.prepare('SELECT COUNT(*) c FROM budget').get().c);

test('collector counts a session once per day and a repeat beacon writes nothing',async()=>{
 const env={DB:fakeDb(),HASH_SALT:'s'};
 assert.deepEqual(await record(env,{s:sid(1)},T),{status:204,counted:1});
 await record(env,{s:sid(2)},T);
 assert.equal(visitors(env),2);
 const before=changes(env);
 for(let i=0;i<50;i++)assert.equal((await record(env,{s:sid(1)},T)).counted,0);
 assert.equal(changes(env),before,'repeat beacons must not write any row');
 assert.equal(visitors(env),2);
});

test('collector rejects malformed session ids and never writes per-feature rows',async()=>{
 const env={DB:fakeDb(),HASH_SALT:'s'};
 for(const s of ['bad','',123,null,'g'.repeat(24)])assert.equal((await record(env,{s},T)).status,400);
 assert.equal((await record(env,null,T)).status,400);
 // Old cached clients still send {s,e:[...]}: the event list is ignored.
 await record(env,{s:sid(3),e:['page:items','detail:card','search:cards']},T);
 assert.equal(visitors(env),1);
 for(const t of ['counts','seen'])assert.equal(Number(env.DB.raw.prepare(`SELECT COUNT(*) c FROM ${t}`).get().c),0);
});

test('collector stores no raw session id and the hash differs per day',async()=>{
 const env={DB:fakeDb(),HASH_SALT:'s'};
 await record(env,{s:sid(7)},T);
 const dump=JSON.stringify(env.DB.raw.prepare('SELECT * FROM budget').all());
 assert.ok(!dump.includes(sid(7)));
 await record(env,{s:sid(7)},T+86400e3);
 assert.equal(visitors(env),2,'same session on another day is a new row');
});

test('stats lists visitors per Taipei day, newest first, and the page renders without raw data',async()=>{
 const env={DB:fakeDb(),HASH_SALT:'s'};
 for(let i=1;i<=3;i++)await record(env,{s:sid(i)},T);
 await record(env,{s:sid(1)},T+86400e3);
 const data=await stats(env,7,T+86400e3);
 assert.deepEqual(data.visitors.map(x=>[x.day,Number(x.v)]),[['2026-12-03',1],['2026-12-02',3]]);
 const html=page(data);
 assert.match(html,/維基每日人數/);assert.match(html,/noindex/);assert.match(html,/<b>4<\/b>/);
 assert.match(page({since:'2026-12-02',days:7,visitors:[]}),/沒有資料/);
});

test('http: /e needs an allowed origin; /stats needs the secret and answers 404 otherwise',async()=>{
 const env={DB:fakeDb(),HASH_SALT:'s',STATS_KEY:'secret-key',ALLOWED_ORIGINS:'https://hans-ro-fanwiki.github.io'};
 const post=(origin,body)=>worker.fetch(new Request('https://w.test/e',{method:'POST',headers:origin?{origin}:{},body:JSON.stringify(body)}),env);
 assert.equal((await post('https://evil.example',{s:sid(1)})).status,403);
 assert.equal((await post(null,{s:sid(1)})).status,403);
 const ok=await post('https://hans-ro-fanwiki.github.io',{s:sid(1)});
 assert.equal(ok.status,204);assert.equal(ok.headers.get('access-control-allow-origin'),'https://hans-ro-fanwiki.github.io');
 assert.equal((await post('https://hans-ro-fanwiki.github.io',{s:'nope'})).status,400);
 const get=(path,h={})=>worker.fetch(new Request('https://w.test'+path,{headers:h}),env);
 assert.equal((await get('/stats')).status,404);
 assert.equal((await get('/stats?key=wrong-key!')).status,404);
 const good=await get('/stats?key=secret-key&days=7');
 assert.equal(good.status,200);assert.match(await good.text(),/維基每日人數/);
 const api=await get('/api/stats',{authorization:'Bearer secret-key'});
 assert.equal((await api.json()).visitors.reduce((a,x)=>a+Number(x.v),0),1);
 assert.equal((await worker.fetch(new Request('https://w.test/stats'),{DB:env.DB})).status,404,'no STATS_KEY configured → closed');
});
