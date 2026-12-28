import test from 'node:test';
import assert from 'node:assert/strict';
import {captureDummyV2} from '../src/dummy-v2-adapter.ts';
import {dummyV2Sources} from '../src/dummy-v2-report.ts';
import {isDummyV2Pair} from '../src/dummy-v2-scene.ts';

const controls={trialId:'',hurtGap:'0',incomingDamage:'0',playerHp:'100',primaryHp:'100',measured:'',jerrySignature:'2'};
const scene={modelId:'fixture',job:'guillotine_cross',skill:'rolling_cutter',level:1,mode:'raid',skillBonus:0,
 trial:false,signatureEnabled:true,burnCrit:false,unmodeledCards:[],duration:1,gap:2,targetCount:1,targetsHit:1,
 radius:1,hurtGap:0,crit:0,critMultiplier:2,dotBonus:0,hpBonus:0,burnMultiplier:1,
 incomingDamage:0,playerHp:100,primaryHp:100,primaryBoss:false,playerMaxHp:100,rawGearCardFlee:0,
 catalogIds:[4352,4651],abilities:[4352,4651].map(id=>({effect:'earthquake',hero:id===4651,level:1,params:{n:10,r:3,mult:1.5,hpMul:1}})),
 direct:{basis:'model-input-estimate',baseBeforeSignature:10,bossFactor:1,overflow:0}};
const engine={dummySources:dummyV2Sources,simulateTrainingDummy(s){
 assert.equal('trial' in s,false);
 assert.deepEqual(s.abilities.map(a=>a.hero),[false,true]);
 assert.ok(Object.isFrozen(s.abilities[0].params));
 const report=Object.fromEntries(dummyV2Sources.map(k=>[k,{damage:0,primary:0,hits:0,activations:0}]));
 const damage=s.direct(0,false);
 report.direct={damage,primary:damage,hits:1,activations:1};
 return report;
}};
test('capture keeps both ability versions, uses mode-specific signature and measured override',()=>{
 for(const [mode,factor] of [['raid',1.1],['expedition',1.15]]){
  const p=captureDummyV2(engine,{...scene,mode},controls);
  assert.equal(p.jerry.allDps,20);assert.equal(p.reference.primaryDps,10*factor);
  assert.ok(isDummyV2Pair(JSON.parse(JSON.stringify(p))));
 }
 const p=captureDummyV2(engine,{...scene,job:'mage',direct:{basis:'measured-input-estimate',measuredCrit:80,overflow:0}},
  {...controls,measured:'80'});
 assert.equal(p.jerry.allDps,40);assert.equal(p.reference.allDps,40);
});
test('reject defaulted conditions, trial, stale catalog parameters and old engines before simulation',()=>{
 let calls=0;
 const spy={...engine,simulateTrainingDummy(){calls++}};
 for(const change of [{trialId:'4651'},{playerHp:''},{primaryHp:' '},{incomingDamage:''},{incomingDamage:'1'},
  {measured:'0'},{measured:'20'},{jerrySignature:''},{jerrySignature:'NaN'}]){
  assert.throws(()=>captureDummyV2(spy,scene,{...controls,...change}));
 }
 const stale=structuredClone(scene);stale.abilities[1].params.n=100;
 assert.throws(()=>captureDummyV2(spy,stale,controls),/ability/);
 assert.throws(()=>captureDummyV2({...spy,dummySources:dummyV2Sources.slice(0,6)},scene,controls),/engine/);
 assert.equal(calls,0);
});

test('new captures require explicit timing and bound the WIP hurt timer before either model runs',()=>{
 let calls=0;
 const spy={...engine,simulateTrainingDummy(s){calls++;return engine.simulateTrainingDummy(s)}};
 const capture=(hurtGap,incomingDamage,raw=String(hurtGap))=>captureDummyV2(spy,
  {...scene,duration:120,hurtGap,incomingDamage},{...controls,hurtGap:raw,incomingDamage:String(incomingDamage)});
 for(const raw of [undefined,'',' ','1','NaN']){
  assert.throws(()=>captureDummyV2(spy,scene,{...controls,hurtGap:raw}));
 }
 assert.throws(()=>capture(1,0),/zero-damage/);
 for(const gap of [120/14401,1e-8,Number.MIN_VALUE])assert.throws(()=>capture(gap,1),/Too many/);
 assert.equal(calls,0);
 assert.ok(isDummyV2Pair(capture(120/14400,1)));
 assert.ok(isDummyV2Pair(capture(0,0)));
 assert.equal(calls,4);
});
