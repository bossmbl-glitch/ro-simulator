import test from 'node:test';
import assert from 'node:assert/strict';
import catalogue from '../public/data/skills.json' with {type:'json'};
import {jerryCurrentArchivedTriggerCandidate as ref} from '../src/jerry-current-archived-trigger-candidates.ts';
import {estimateJerryCurrentHit} from '../src/jerry-current-hit.ts';
const panel={meleeAtk:110,rangedAtk:500,matk:900,damageBonus:10,critMult:2};
const rec=(receivedHit,target='primary')=>({kind:'received-hit',receivedHit,target});
const gen=(nearbyEnemies,undead)=>({kind:'genesis',nearbyEnemies,undead});
test('received-hit explicit primary nominal, not splash or unconfirmed activation',()=>{
 for(const [job,rank] of [['knight',2],['rune_knight',3]]){
  const r=ref(catalogue,job,'auto_counter',rec(true));
  assert.equal(r.descriptor.base,63);assert.equal(r.descriptor.kind,'melee');
  const a=estimateJerryCurrentHit(r.descriptor,job,'auto_counter',rank,panel);
  assert.ok(a.normal>0);assert.equal(a.dps,null);
  assert.equal(a.normal,estimateJerryCurrentHit(r.descriptor,job,'auto_counter',rank,{...panel,rangedAtk:1,matk:1}).normal);
  assert.equal(ref(catalogue,job,'auto_counter',rec(true,'splash')).descriptor,null);
  assert.equal(ref(catalogue,job,'auto_counter',rec(false)),null);
  assert.equal(ref(catalogue,job,'auto_counter',rec(undefined)),null);
 }
 assert.equal(ref(catalogue,'crusader','auto_counter',rec(true)),null);
});
test('genesis independent factors, cap, explicit zero, no invented combination or five-hit total',()=>{
 const value=(n,u)=>ref(catalogue,'royal_guard','genesis_ray',gen(n,u));
 assert.equal(value(0,false).descriptor.base,21);
 assert.equal(value(0,true).descriptor.base,42);
 assert.equal(value(2,false).descriptor.base,21*1.03);
 assert.equal(value(10,false).descriptor.base,21*1.15);
 assert.equal(value(50,false).descriptor.base,21*1.15);
 assert.deepEqual(value(2,true).factors,{nearby:1.03,undead:2});
 assert.equal(value(2,true).descriptor,null);
 for(const [n,u] of [[null,false],[undefined,false],[-1,false],[1.2,false],[Infinity,false],[0,undefined]])assert.equal(value(n,u),null);
 assert.equal(ref(catalogue,'rune_knight','genesis_ray',gen(0,false)),null);
 assert.ok(estimateJerryCurrentHit(value(0,false).descriptor,'royal_guard','genesis_ray',3,panel).normal>0);
});
test('dragon tail, tiger and rampage expose only explicit factors or unresolved base',()=>{
 const d=(markedTargets,target)=>ref(catalogue,'rebellion_rank3','dragon_tail',{kind:'dragon-tail',markedTargets,target});
 assert.deepEqual(d(0,'primary').factors,{isolated:0.6});
 assert.deepEqual(d(2,'primary').factors,{isolated:1});
 assert.deepEqual(d(3,'splash').factors,{isolated:0.4});
 assert.equal(d(1,'primary').descriptor,null);
 assert.equal(d(0,'splash'),null);assert.equal(d(4,'primary'),null);
 const t=ref(catalogue,'sura','tiger_cannon',{kind:'tiger'});assert.equal(t.rawBase,740);assert.equal(t.descriptor,null);assert.deepEqual(t.factors,{currentHpCostFraction:0.04,maximumBonus:0.5});
 const r=ref(catalogue,'sura','rampage_blaster',{kind:'rampage'});assert.equal(r.rawBase,103);assert.equal(r.descriptor,null);
});
test('rejects changed archive identity, duplicate registration, condition types, source text or tags',()=>{
 for(const c of [{...catalogue,source:{...catalogue.source,version:'0.28.42'}},{...catalogue,source:{...catalogue.source,sha256:'fake'}},{...catalogue,skills:[...catalogue.skills,catalogue.skills.find(s=>s.id==='auto_counter')]},{...catalogue,skills:catalogue.skills.map(s=>s.id==='auto_counter'?{...s,tags:[...s.tags,'magic']}:s)},{...catalogue,skills:catalogue.skills.map(s=>s.id==='auto_counter'?{...s,description:'changed'}:s)},{...catalogue,jobs:catalogue.jobs.map(j=>j.id==='rune_knight'?{...j,skills:[...j.skills,'auto_counter']}:j)}]){
  assert.equal(ref(c,'rune_knight','auto_counter',rec(true)),null);
 }
 assert.equal(ref(catalogue,'knight','auto_counter',null),null);
 assert.equal(ref(catalogue,'knight','auto_counter',gen(0,false)),null);
});
