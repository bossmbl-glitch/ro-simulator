import {compareDiagnosticScope} from '../src/dummy-v2-comparison.ts';
import {diagnoseV2} from '../src/dummy-v2-diagnostics.ts';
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

test('diagnostics preserve exact source totals, true main hits, model separation and input identity',()=>{
 const scene=fixture(['ifrit','reflect']);
 const pair=previewDummyV2(scene,controls);
 const data=diagnoseV2({pair,controls});
 for(const model of ['jerry','reference']){
  const {events,all,main}=data[model];
  assert.equal(events.length,all.hits);
  assert.equal(events.filter(e=>e.target===0).length,main.hits);
  for(const g of all.groups){
   assert.equal(g.damage,pair[model].report[g.source].damage);
   assert.equal(g.hits,pair[model].report[g.source].hits);
  }
  for(const g of main.groups)assert.equal(g.damage,pair[model].report[g.source].primary);
  assert.equal(all.damage/scene.duration,pair[model].allDps);
  assert.equal(main.damage/scene.duration,pair[model].primaryDps);
  assert.equal(events.find(e=>e.source==='reflect').time,.7);
 }
 assert.notEqual(data.jerry.all.damage,data.reference.all.damage);
 const bad=structuredClone(pair);bad.reference.report.direct.hits++;
 assert.throws(()=>diagnoseV2({pair:bad,controls}),/Different preview/);
 const partial=previewDummyV2({...fixture([]),unmodeledCards:['unknown']},controls);
 assert.equal(diagnoseV2({pair:partial,controls}).jerry.all.incomplete,true);
});

test('compare both models in one scope without filling absent event groups or adding them to totals',()=>{
 const scene={...fixture(['ifrit','reflect']),unmodeledCards:['not-modeled']};
 const data=diagnoseV2({pair:previewDummyV2(scene,controls),controls});
 for(const scope of ['all','main']){
  const comparison=compareDiagnosticScope(data,scope);
  assert.ok(comparison.incomplete);
  assert.equal(comparison.total.delta.damage,data.reference[scope].damage-data.jerry[scope].damage);
  assert.equal(comparison.total.delta.hits,0);
  assert.ok(comparison.rows.find(row=>row.source==='ifrit').delta.damage>0);
  assert.equal(comparison.rows.find(row=>row.source==='direct').delta.damage,0);
 }
 // Exercise one-sided display independently from engine accounting.
 const oneSided=structuredClone(data);
 oneSided.jerry.main.groups=oneSided.jerry.main.groups.filter(g=>g.source!=='reflect');
 const row=compareDiagnosticScope(oneSided,'main').rows.find(g=>g.source==='reflect');
 assert.equal(row.jerry,undefined);assert.equal(row.delta,null);assert.equal(row.reference.damage,60);
});

import {excludedEffects,sourceStatus} from '../src/dummy-v2-status.ts';
import {OPENING_SKILL,PORING_ABILITY_TEXT} from '../src/v0220.ts';

test('live report separates missing sources, positive events and unknown trigger outcomes',()=>{
 const scene=fixture(['reflect','pillar']);
 const hit=previewDummyV2(scene,controls);
 const quiet=previewDummyV2({...scene,hurtGap:0,incomingDamage:0},{...controls,hurtGap:'0',incomingDamage:'0'});
 for(const model of ['jerry','reference']){
  const run=hit[model];
  assert.match(sourceStatus(run,'reflect',String),/正傷害 [1-9]/);
  assert.equal(sourceStatus(quiet[model],'reflect',String),'無正傷害事件，觸發原因未知');
  assert.equal(sourceStatus(run,'ifrit',String),'未配置');
  assert.notEqual(sourceStatus(run,'pillarBurn',String),'未配置');
 }
});
test('only registered opening choice is support, preserving any additional unknown special',()=>{
 const id=OPENING_SKILL.cardId;
 assert.deepEqual(excludedEffects(id,[PORING_ABILITY_TEXT]),{support:true,unknown:false});
 assert.deepEqual(excludedEffects(id,[PORING_ABILITY_TEXT,'?']),{support:true,unknown:true});
 assert.deepEqual(excludedEffects(0,[PORING_ABILITY_TEXT]),{support:false,unknown:true});
});
