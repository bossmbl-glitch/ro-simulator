import {test} from 'node:test';
import assert from 'node:assert/strict';
import catalog from '../public/data/skills.json' with {type:'json'};
import {hansPublicExplicitOverflow as project,HANS_PUBLIC_OVERFLOW_SOURCE as source} from '../src/hans-public-explicit-overflow.ts';
const hunter={job:'hunter',skill:'beast_strafing',mode:'expedition',target:'normal'};
test('visible public examples, separate additions, and no combined or automatic damage',()=>{
 const v=project(catalog,{...hunter,critical:{chancePct:128,multiplierBasis:'without-overflow',baseCriticalMultiplier:1},
  doubleChancePct:110,pierce:{basis:'all-in-total',chancePct:105}});
 assert.equal(v.critical.overflowAddition,1.4);assert.equal(v.critical.criticalMultiplier,2.4);
 assert.equal(v.double.overflowAddition,.5);assert.equal(v.double.projectedCappedPct,100);
 assert.equal(v.pierce.overflowAddition,1.5);assert.equal(v.pierce.projectedCappedPct,75);
 assert.equal(v.cast.overflowAddition,null);
 assert.equal(v.damage,null);assert.equal(v.dps,null);assert.equal(v.combinedHitMultiplier,null);
 assert.equal(v.source.channel,'hans-preview');
});
test('panel critique multiplier is already inclusive; visible #damage case does not get counted twice',()=>{
 const e=source.example.hunterBlitz;
 const v=project(catalog,{...hunter,skill:'blitz_beat',critical:{chancePct:128,multiplierBasis:'panel-includes-overflow',panelCriticalMultiplier:2.4}});
 assert.equal(v.critical.overflowAddition,1.4);assert.equal(v.critical.criticalMultiplier,2.4);
 assert.equal(Math.round(e.normal*v.critical.criticalMultiplier*100)/100,e.critical);
 assert.equal(Math.round(e.normal*e.actualMultiplier*v.critical.criticalMultiplier*100)/100,e.scaledCritical);
 assert.equal(v.critical.alreadyIncluded,true);
});
test('bow and buff components add once, innate complete pierce does not qualify; exact ancestry',()=>{
 let v=project(catalog,{...hunter,pierce:{basis:'before-bow-and-buffs',chancePct:65,archerBow:true,buffPct:20}});
 assert.equal(v.pierce.rawPct,105);assert.equal(v.pierce.overflowAddition,1.5);
 v=project(catalog,{...hunter,skill:'phantasmic_arrow',pierce:{basis:'all-in-total',chancePct:105}});
 assert.equal(v.pierce.applicable,false);assert.equal(v.pierce.overflowAddition,null);
 assert.equal(project(catalog,{...hunter,job:'ranger'}).skill,'beast_strafing');
 assert.equal(project(catalog,{...hunter,job:'assassin'}),null);
});
test('cast speed only after documented DEX threshold; extra DEX not converted',()=>{
 const single={...hunter,job:'gunslinger',skill:'tracking'};
 const area={...hunter,job:'warlock',skill:'comet'};
 for(const [base,threshold] of [[single,100],[area,150]]){
  const low=project(catalog,{...base,cast:{dex:threshold-1,castSpeedPoints:30}});
  const exact=project(catalog,{...base,cast:{dex:threshold,castSpeedPoints:30}});
  const high=project(catalog,{...base,cast:{dex:threshold+99,castSpeedPoints:30}});
  assert.equal(low.cast.active,false);assert.equal(low.cast.overflowAddition,0);
  assert.equal(exact.cast.threshold,threshold);assert.equal(exact.cast.overflowAddition,.6);
  assert.equal(high.cast.overflowAddition,.6);
 }
});
test('invalid inputs, unverified context, missing and conditional flags fail closed',()=>{
 const v=project(catalog,{...hunter,critical:{chancePct:99,multiplierBasis:'without-overflow',baseCriticalMultiplier:1},doubleChancePct:100,pierce:{basis:'all-in-total',chancePct:75}});
 assert.equal(v.critical.projectedCappedPct,99);assert.equal(v.critical.overflowAddition,0);
 assert.equal(v.double.overflowAddition,0);assert.equal(v.pierce.overflowAddition,0);
 assert.equal(project(catalog,{...hunter,mode:'raid'}),null);
 assert.equal(project(catalog,{...hunter,target:'boss'}),null);
 assert.equal(project(catalog,{...hunter,doubleChancePct:-1}),null);
 assert.equal(project(catalog,{...hunter,doubleChancePct:NaN}),null);
 assert.equal(project({...catalog,source:{...catalog.source,sha256:'incorrect'}},hunter),null);
 const unknown=project(catalog,{...hunter,job:'bard',skill:'lokis_veil',doubleChancePct:150});
 assert.equal(unknown.double.applicable,null);assert.equal(unknown.double.overflowAddition,null);
});
