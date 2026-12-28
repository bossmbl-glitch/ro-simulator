import test from 'node:test';
import assert from 'node:assert/strict';
import {dummyV2Engine as engine,dummyV2Sources} from '../src/dummy-v2-report.ts';
import {freezeDummyV2Pair,isDummyV2Pair} from '../src/dummy-v2-scene.ts';
import {isHistoricalDps} from '../src/historical-dps.ts';

function run(newer){
 const signature=newer?1.5:1;
 const scene={modelId:'fixture',job:'guillotine_cross',skill:'rolling_cutter',level:1,mode:'raid',skillBonus:0,
  trial:false,signatureEnabled:true,burnCrit:false,unmodeledCards:[],duration:10,gap:5,targetCount:2,targetsHit:2,
  radius:1,hurtGap:0,crit:0,critMultiplier:2,dotBonus:0,hpBonus:0,burnMultiplier:1,
  incomingDamage:0,playerHp:80,primaryHp:90,primaryBoss:true,playerMaxHp:500,rawGearCardFlee:0,
  catalogIds:[4651],abilities:[{effect:'earthquake',hero:true,level:1,params:{n:10,r:3,mult:1.5,hpMul:1}}],
  direct:{basis:'model-input-estimate',baseBeforeSignature:100,bossFactor:2,overflow:0}};
 const report=Object.fromEntries(dummyV2Sources.map(k=>[k,{damage:0,primary:0,hits:0,activations:0}]));
 report.direct={damage:600*signature,primary:400*signature,hits:4,activations:2};
 return {engine,newer,scene,signature,report,hits:newer?[[300,600],[150,300]]:[[200,400],[100,200]],
  allDps:60*signature,primaryDps:40*signature};
}
const pair=()=>({engine,jerry:run(false),reference:run(true)});
test('v2 freezes both reports, exact hits and hero params without entering v1 history',()=>{
 const {jerry,reference}=pair();
 const frozen=freezeDummyV2Pair(jerry,reference);
 jerry.scene.abilities[0].params.n=3;
 assert.equal(frozen.jerry.scene.abilities[0].params.n,10);
 assert.throws(()=>{frozen.reference.report.direct.damage=0},TypeError);
 assert.equal(frozen.reference.allDps,90);
 assert.ok(isDummyV2Pair(JSON.parse(JSON.stringify(frozen))));
 assert.equal(isHistoricalDps(frozen),false);
});
test('measured expedition override ignores signature and boss for every target',()=>{
 const p=pair();
 for(const r of [p.jerry,p.reference]){
  Object.assign(r.scene,{job:'mage',mode:'expedition',direct:{basis:'measured-input-estimate',measuredCrit:120,overflow:1}});
  r.hits=[[80,120],[80,120]];
  Object.assign(r.report.direct,{damage:320,primary:160});r.allDps=32;r.primaryDps=16;
 }
 assert.ok(isDummyV2Pair(p));
 p.reference.hits[0][1]=180;
 assert.equal(isDummyV2Pair(p),false);
});
test('reject mismatched conditions, key order independent, no model or trial leakage',()=>{
 for(const key of Object.keys(run(false).scene)){
  const p=pair();delete p.jerry.scene[key];delete p.reference.scene[key];
  assert.equal(isDummyV2Pair(p),false,key);
 }
 for(const change of [{mode:'expedition'},{primaryHp:0},{playerHp:99},{incomingDamage:1},{rawGearCardFlee:1},
  {playerMaxHp:510},{modelId:'other'},{catalogIds:[4651,1]},{level:2},{unmodeledCards:['other']}]){
  const p=pair();Object.assign(p.reference.scene,change);
  assert.equal(isDummyV2Pair(p),false,JSON.stringify(change));
 }
 for(const mutate of [r=>r.scene.trial=true,r=>r.scene.abilities[0].hero=false,r=>r.scene.abilities[0].params={},
  r=>r.scene.abilities[0].effect='pillar',r=>r.scene.incomingDamage=null,r=>r.scene.playerHp=101,
  r=>r.scene.job='mage',r=>r.scene.burnCrit=true,r=>r.scene.signatureEnabled=false,r=>r.scene.extra=0,
  r=>r.report.pillarBurn.hits++,r=>r.engine='rolling-cutter-dummy-v1',r=>r.newer=false,r=>r.allDps++,
  r=>r.hits[1][0]++,r=>r.scene.direct.overflow=NaN]){
  const p=pair();mutate(p.jerry);mutate(p.reference);
  assert.throws(()=>freezeDummyV2Pair(p.jerry,p.reference),undefined,String(mutate));
 }
 const p=pair();p.reference.scene.abilities[0].params.n++;
 assert.equal(isDummyV2Pair(p),false);
});
