import {test} from 'node:test';
import assert from 'node:assert/strict';
import {compareJerryBattleReceipts as compare} from '../src/jerry-battle-calibration.ts';
const identity={gameVersion:'observed-example-version',profileFingerprint:'synthetic-role',scenarioFingerprint:'synthetic-1-target',durationSeconds:30,targetCount:1};
const row=(sourceId,damage,hits=5,activations=1)=>({sourceId,label:sourceId,damage,primaryDamage:damage,hits,activations});
const make=(origin,rows)=>({identity,origin,rows,totalDamage:rows.reduce((n,r)=>n+r.damage,0),primaryDamage:rows.reduce((n,r)=>n+r.primaryDamage,0),completeSourceBreakdown:true});
test('same exact fixed-receipts with <1% error and equal event counts pass',()=>{
 const a=make('game-observation',[row('skill:1',100),row('card:2',200)]);
 const b=make('wiki-model',[row('skill:1',100.5),row('card:2',198.5)]);
 const r=compare(a,b,{traceKind:'fixed'});
 assert.equal(r.passes,true);assert.equal(r.rows.length,2);
 assert.equal(r.totals.all.delta,-1);assert.equal(r.rows[0].hits.state,'within-tolerance');
 assert.equal(compare(a,b,{traceKind:'random'}).passes,false);
});
test('different version, duration, role or scenario must never be compared as same experiment',()=>{
 const a=make('game-observation',[row('skill:1',100)]);
 const b=make('wiki-model',[row('skill:1',100)]);
 for(const [k,v] of Object.entries({gameVersion:'other',profileFingerprint:'other',scenarioFingerprint:'other',durationSeconds:60,targetCount:2})){
  const r=compare(a,{...b,identity:{...identity,[k]:v}},{traceKind:'fixed'});
  assert.equal(r.status,'rejected');assert.equal(r.reason,'mismatch:'+k);
 }
});
test('missing source is unknown not zero; duplicates and internally invalid totals are rejected',()=>{
 const a=make('game-observation',[row('skill:1',100)]);
 const b=make('wiki-model',[row('card:1',100)]);
 const r=compare(a,b,{traceKind:'fixed'});
 assert.equal(r.passes,false);assert.equal(r.rows[0].damage.predicted,null);assert.equal(r.rows[0].damage.state,'unknown');
 assert.equal(compare(a,{...b,rows:[b.rows[0],b.rows[0]]},{traceKind:'fixed'}).status,'rejected');
 assert.equal(compare(a,{...b,totalDamage:99},{traceKind:'fixed'}).status,'rejected');
});
test('equal totals do not excuse missing event damage, count mismatch or unbalanced rows',()=>{
 const a=make('game-observation',[row('skill:1',100),row('card:2',100)]);
 const b=make('wiki-model',[row('skill:1',80),row('card:2',120)]);
 assert.equal(compare(a,b,{traceKind:'fixed'}).passes,false);
 assert.equal(compare(a,make('wiki-model',[row('skill:1',100,8),row('card:2',100)]),{traceKind:'fixed'}).passes,false);
 assert.equal(compare(a,{...a,origin:'wiki-model',completeSourceBreakdown:false},{traceKind:'fixed'}).passes,false);
});
