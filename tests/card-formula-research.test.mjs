// Independent hand cases for the existing model, not evidence of live-game mechanics.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {simulateTrainingDummy} from '../src/loadout-training-dummy.ts';
import {createDamageLedger,aggregateDamage} from '../src/damage-event-ledger.ts';
const levels=JSON.parse(readFileSync(new URL('../src/data/hans-card-abilities.json',import.meta.url),'utf8'))['4678'].levels;
const base={duration:1,gap:2,targetCount:5,targetsHit:1,radius:1.5,hurtGap:0,crit:0,critMultiplier:2,dotBonus:0,hpBonus:0,burnMultiplier:1,
 direct:()=>1_000_000,abilities:[{effect:'ambush',params:levels[6],level:7}],newer:true};
test('isolated ambush hand case reconciles direct, incremental main damage and four splash contributions',()=>{
 const report=simulateTrainingDummy(base);
 assert.equal(report.direct.damage,1_000_000);assert.equal(report.ambush.primary,1_920_000);
 assert.equal(report.ambush.damage,11_264_000);
 const evidence={reference:'existing-model hand fixture',sourceVersion:'d744708',confidence:'estimated',scope:'not game verification'};
 const entry=(id,amount,targetId,effectId=null)=>({id,amount,targetId,effectId,versionId:'model-fixture',time:0,skillId:'fixture',role:'damage',formula:null,evidence,reason:'Hand contribution'});
 const events=[entry('direct',1_000_000,'main'),entry('increment',1_920_000,'main','ambush'),
  ...Array.from({length:4},(_,i)=>entry('splash-'+i,2_336_000,'other-'+i,'ambush'))];
 const ledger=createDamageLedger('model-fixture',1,'main',events);
 assert.equal(aggregateDamage(ledger).damage,12_264_000);
 assert.equal(aggregateDamage(ledger,'effect','main').damage,2_920_000);
});
test('range boundary, trigger timing and duplicate copies are model limitations made reproducible',()=>{
 assert.equal(simulateTrainingDummy({...base,radius:1.5001}).ambush.damage,1_920_000);
 assert.equal(simulateTrainingDummy({...base,duration:8,gap:1}).ambush.activations,3);
 assert.equal(simulateTrainingDummy({...base,duration:8,gap:.5}).ambush.activations,4);
 assert.equal(simulateTrainingDummy({...base,abilities:[...base.abilities,...base.abilities]}).ambush.damage,11_264_000);
});
test('all 22 registered ambush parameter rows remain finite and non-negative in isolated scenarios',()=>{
 assert.equal(levels.length,22);
 for(const [index,params] of levels.entries())for(const targetCount of [1,5])for(const crit of [0,100]){
  for(const key of ['still','mult','r','splash'])assert.ok(Number.isFinite(params[key])&&params[key]>=0);
  const result=simulateTrainingDummy({...base,targetCount,crit,abilities:[{effect:'ambush',params,level:index+1}]});
  assert.ok(Number.isFinite(result.ambush.damage)&&result.ambush.damage>=0);
  assert.ok(result.ambush.primary<=result.ambush.damage);
 }
});
