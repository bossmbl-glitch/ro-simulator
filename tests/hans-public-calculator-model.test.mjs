import {test} from 'node:test';
import assert from 'node:assert/strict';
import {estimatePublicCalculatorHit} from '../src/hans-public-calculator-model.ts';
const close=(a,b)=>assert.ok(Math.abs(a-b)<.00001,[a,b].join(' != '));
const base={job:'hunter',skill:'blitz_beat',kind:'ranged',base:33,normalHit:52.14,normalFactor:1.58,canCrit:true,notes:'Source UI 12/30'};
const input={job:base.job,skill:base.skill,level:1,mode:'expedition',target:'normal',signature:false,powerPct:100,damageMultiplier:1,skillBonusPct:0,criticalMultiplier:1};
test('public hunter sample scales same as observed calculator; no generic critical assumption',()=>{
 close(estimatePublicCalculatorHit(base,input).normal,52.14);
 const scaled=estimatePublicCalculatorHit(base,{...input,powerPct:500,damageMultiplier:2,criticalMultiplier:3});
 close(scaled.normal,521.4);close(scaled.critical,1564.2);
 assert.equal(estimatePublicCalculatorHit({...base,canCrit:false},input).critical,null);
 assert.equal(scaled.dps,null);
});
test('all-hit estimate gated by explicit count and matching total, conditional inputs fail closed',()=>{
 const row={...base,job:'ranger',skill:'arrow_storm',base:23,normalHit:56.12,normalFactor:2.44,hitCount:3,totalIfAllHit:168.36};
 const scenario={...input,job:'ranger',skill:'arrow_storm'};
 close(estimatePublicCalculatorHit(row,scenario).allIfHit,168.36);
 assert.equal(estimatePublicCalculatorHit({...row,totalIfAllHit:999},scenario).allIfHit,null);
 for(const bad of [{level:30},{job:'hunter'},{mode:'raid'},{target:'boss'},{signature:true},{powerPct:Infinity}]){
  assert.equal(estimatePublicCalculatorHit(row,{...scenario,...bad}),null);
 }
});
