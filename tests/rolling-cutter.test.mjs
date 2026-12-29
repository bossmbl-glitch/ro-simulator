import test from 'node:test';
import assert from 'node:assert/strict';
import {cutterDirect,cutterRecord} from '../src/rolling-cutter.ts';
import {CURRENT_MODEL,PREVIEW_MODEL} from '../src/equipment-comparison.ts';
const id={modelId:CURRENT_MODEL,job:'guillotine_cross',skill:'rolling_cutter'};
const levels=n=>({guillotine_cross:{rolling_cutter:n}});
test('only the exact supported role skill and recorded level select the model',()=>{
 for(const level of [1,30])assert.equal(cutterRecord(id,levels(level)).level,level);
 for(const level of [0,31,1.5])assert.equal(cutterRecord(id,levels(level)).level,undefined);
 assert.notEqual(cutterRecord(id,{}).reason,cutterRecord(id,levels(0)).reason);
 for(const change of [{skill:'rolling_cutter_old'},{job:'mage'},{modelId:null},{modelId:PREVIEW_MODEL}]){
  assert.equal(cutterRecord({...id,...change},levels(7)).level,undefined);
  assert.throws(()=>cutterDirect({...id,...change,level:7,measuredHit:0}),/Unsupported/);
 }
});
test('legacy direct damage preserves panel, skill bonus and signature order, measured input bypasses scaling',()=>{
 const input={...id,level:1,mode:'raid',stats:{doubleCast:0,rawPierce:0,stats:{dex:0},meleeAtk:100,damageBonus:0,
  critMult:2,bossElite:0,bossUndead:0},bonus:0,signature:1,boss:false,measuredHit:0};
 const base=cutterDirect(input).direct(0,false);
 assert.ok(Math.abs(base-195.7905848404011)<1e-10);
 const scaled={...input,level:6,bonus:25,signature:3};
 assert.ok(Math.abs(cutterDirect(scaled).direct(0,true)-base*2*1.25*3*2)<1e-9);
 assert.equal(cutterDirect({...scaled,measuredHit:123}).direct(0,true),123);
});
