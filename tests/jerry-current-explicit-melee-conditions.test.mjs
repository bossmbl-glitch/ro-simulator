import assert from 'node:assert/strict';
import {test} from 'node:test';
import catalog from '../public/data/skills.json' with {type:'json'};
import {resolveJerryCurrentCrossRipper as ripper,resolveJerryCurrentUndeadCross as undead,jerryCurrentExplicitMeleeReference as resolve} from '../src/jerry-current-explicit-melee-conditions.ts';
import {estimateJerryCurrentHit} from '../src/jerry-current-hit.ts';
const panel={meleeAtk:100,rangedAtk:200,matk:300,damageBonus:10,critMult:1.6};
test('exact archived cross-ripper base 71 and explicit 0–5 stacks give only the local multiplier, consuming all stacks',()=>{
 const multipliers=[1,1.12,1.24,1.36,1.48,1.6];
 const baseRef=ripper(catalog,'guillotine_cross',0);
 const baseHit=estimateJerryCurrentHit(baseRef,'guillotine_cross','cross_ripper_slasher',3,panel);
 assert.ok(baseHit.normal>0);
 for(let n=0;n<=5;n++){
  const r=resolve(catalog,'guillotine_cross','cross_ripper_slasher',{kind:'rolling-stacks',stacks:n});
  assert.equal(r.rawBase,71);assert.equal(r.base,71*multipliers[n]);assert.equal(r.multiplier,multipliers[n]);
  assert.deepEqual(r.condition,{kind:'rolling-stacks',stacksBefore:n,consumedStacks:n,stacksAfter:0});
  const singleHit=estimateJerryCurrentHit(r,'guillotine_cross','cross_ripper_slasher',3,panel);
  assert.ok(Math.abs(singleHit.normal/baseHit.normal-multipliers[n])<1e-12);
  assert.equal(singleHit.dps,null);assert.ok(!Object.hasOwn(r,'hitCount'));
 }
});
test('cross-ripper: missing or invalid stack and source/lineage mismatches never silently use zero',()=>{
 for(const n of [null,undefined,'3',-1,6,2.5,NaN,Infinity])assert.equal(ripper(catalog,'guillotine_cross',n),null);
 assert.equal(resolve(catalog,'guillotine_cross','cross_ripper_slasher',null),null);
 assert.equal(resolve(catalog,'guillotine_cross','rolling_cutter',{kind:'rolling-stacks',stacks:5}),null);
 assert.equal(ripper(catalog,'assassin',5),null);
 assert.equal(ripper({...catalog,source:{...catalog.source,version:'0.37.0'}},'guillotine_cross',5),null);
 assert.equal(ripper({...catalog,source:{...catalog.source,sha256:'wrong'}},'guillotine_cross',5),null);
 assert.equal(ripper({...catalog,skills:catalog.skills.map(s=>s.id==='cross_ripper_slasher'?{...s,baseDamage:72}:s)},'guillotine_cross',5),null);
 assert.equal(ripper({...catalog,skills:catalog.skills.map(s=>s.id==='rolling_cutter'?{...s,description:'unknown'}:s)},'guillotine_cross',5),null);
 assert.equal(ripper({...catalog,jobs:catalog.jobs.map(j=>j.id==='guillotine_cross'?{...j,base:'rogue'}:j)},'guillotine_cross',5),null);
});
test('undead ×2 only when explicitly declared for Holy/Grand Cross, not boss or unknown race or Genesis Ray',()=>{
 for(const job of ['crusader','royal_guard'])for(const [skill,base] of [['holy_cross',66],['grand_cross',98]]){
  assert.equal(undead(catalog,job,skill,false).base,base);
  assert.equal(undead(catalog,job,skill,true).base,base*2);
  assert.equal(undead(catalog,job,skill,undefined),null);
  assert.equal(undead(catalog,job,skill,'undead'),null);
  assert.equal(undead(catalog,job,skill,'boss'),null);
 }
 assert.equal(undead(catalog,'rune_knight','holy_cross',true),null);
 assert.equal(undead(catalog,'royal_guard','genesis_ray',true),null);
 assert.equal(undead({...catalog,skills:catalog.skills.map(s=>s.id==='holy_cross'?{...s,description:'unknown'}:s)},'royal_guard','holy_cross',true),null);
});
