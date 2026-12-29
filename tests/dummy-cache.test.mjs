import test from 'node:test';
import assert from 'node:assert/strict';
import {simulateTrainingDummy} from '../src/loadout-training-dummy.ts';
import {createDummyCache} from '../src/dummy-cache.ts';
const scenario={duration:3,gap:1,targetCount:2,targetsHit:2,radius:1,hurtGap:0,crit:25,critMultiplier:2,dotBonus:0,hpBonus:0,burnMultiplier:1,abilities:[],newer:false,direct:(target,crit)=>(target+1)*(crit?20:10)};
test('equal input and newly-created direct callbacks reuse immutable report; each numerical and model dependency invalidates',()=>{
 let calls=0;const cached=createDummyCache(s=>{calls++;return simulateTrainingDummy(s);});
 const first=cached(scenario,'model1');assert.deepEqual(first,simulateTrainingDummy(scenario));
 assert.strictEqual(cached({...scenario,direct:(t,c)=>(t+1)*(c?20:10)},'model1'),first);assert.equal(calls,1);
 assert.ok(Object.isFrozen(first.direct));
 cached({...scenario,crit:26},'model1');cached({...scenario,direct:()=>9},'model1');cached({...scenario,newer:true},'model1');cached(scenario,'model2');assert.equal(calls,5);
 assert.throws(()=>cached({...scenario,direct:()=>NaN},'model1'),/Non-finite/);
});
test('bounded cache evicts least recently used scenario',()=>{
 let calls=0;const cached=createDummyCache(s=>{calls++;return simulateTrainingDummy(s);},2);
 cached(scenario,'A');cached(scenario,'B');cached(scenario,'A');cached(scenario,'C');cached(scenario,'B');assert.equal(calls,4);
 assert.throws(()=>createDummyCache(undefined,0),/capacity/);
});
