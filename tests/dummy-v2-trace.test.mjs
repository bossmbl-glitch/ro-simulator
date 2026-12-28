import test from 'node:test';
import assert from 'node:assert/strict';
import {aggregateDamage} from '../src/damage-event-ledger.ts';
import {cardAbilities} from '../src/card-combat-score.ts';
import {dummyCardIds,previewDummyV2} from '../src/dummy-v2-engine.ts';
import {traceDummyV2} from '../src/dummy-v2-trace.ts';

const controls={trialId:'',hurtGap:'0.7',incomingDamage:'20',playerHp:'80',primaryHp:'90',measured:'200',jerrySignature:'1'};
function fixture(effects){
 const catalogIds=effects.map(k=>dummyCardIds[k]);
 return {modelId:'fixture',job:'mage',skill:'rolling_cutter',level:1,mode:'raid',skillBonus:0,
  trial:false,signatureEnabled:false,burnCrit:false,unmodeledCards:[],duration:3,gap:2,targetCount:2,targetsHit:2,
  radius:1,hurtGap:.7,crit:100,critMultiplier:2,dotBonus:0,hpBonus:0,burnMultiplier:1,
  incomingDamage:20,playerHp:80,primaryHp:90,primaryBoss:true,playerMaxHp:500,rawGearCardFlee:0,catalogIds,
  abilities:effects.map((effect,i)=>({effect,hero:false,level:1,params:cardAbilities[catalogIds[i]].levels[0]})),
  direct:{basis:'measured-input-estimate',measuredCrit:200,overflow:0}};
}
test('record actual wave, timer and per-target burn times without altering either report',()=>{
 const scene=fixture(['reflect','ifrit']);
 const traced=traceDummyV2(scene,controls);
 assert.deepEqual(traced.pair,previewDummyV2(scene,controls));
 assert.notEqual(traced.jerry.versionId,traced.reference.versionId);
 for(const model of ['jerry','reference']){
  const ledger=traced[model],run=traced.pair[model];
  const main=effect=>ledger.events.filter(e=>e.effectId===effect&&e.targetId==='target:0');
  assert.deepEqual(main(null).map(e=>[e.time,e.amount]),[[0,200],[2,200]]);
  assert.deepEqual(main('reflect').map(e=>[e.time,e.amount]),[[.7,60]]);
  assert.deepEqual(main('ifrit').map(e=>e.time),[.5,1,1.5,2,2.5,3]);
  assert.ok(ledger.events.every(e=>e.role==='damage'&&e.formula===null&&e.evidence.confidence==='estimated'));
  for(const scope of ['all','main']){
   const total=aggregateDamage(ledger,'effect',scope);
   assert.ok(Math.abs(total.dps-(scope==='main'?run.primaryDps:run.allDps))<1e-8);
  }
  assert.ok(Object.isFrozen(ledger.events[0]));
 }
});
test('all 39 individual effects reconcile and unknown cards cannot become a known total',()=>{
 for(const effect of Object.keys(dummyCardIds)){
  const scene={...fixture([effect]),duration:12,gap:.5};
  assert.deepEqual(traceDummyV2(scene,controls).pair,previewDummyV2(scene,controls),effect);
 }
 const scene={...fixture([]),unmodeledCards:['fixture-unknown']};
 const trace=traceDummyV2(scene,controls);
 const summary=aggregateDamage(trace.jerry);
 assert.equal(summary.status,'unknown');assert.equal(summary.damage,null);assert.equal(summary.knownDamage,800);
 assert.throws(()=>traceDummyV2(scene,{...controls,trialId:'1'}));
});
test('large trace fails explicitly without truncating or restricting normal previews',()=>{
 const scene={...fixture(['earthquake']),duration:120,gap:.1,targetCount:12,targetsHit:12};
 const regular=previewDummyV2(scene,controls);
 assert.ok(regular.jerry.report.earthquake.hits+regular.jerry.report.direct.hits>20000);
 assert.throws(()=>traceDummyV2(scene,controls),/trace event limit/);
 assert.deepEqual(previewDummyV2(scene,controls),regular);
});
