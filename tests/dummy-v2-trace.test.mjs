import {compareDiagnosticScope} from '../src/dummy-v2-comparison.ts';
import {diagnoseV2} from '../src/dummy-v2-diagnostics.ts';
import test from 'node:test';
import assert from 'node:assert/strict';
import {aggregateDamage} from '../src/damage-event-ledger.ts';
import {cardAbilities} from '../src/card-combat-score.ts';
import {dummyCardIds,previewDummyV2,simulateTrainingDummy} from '../src/dummy-v2-engine.ts';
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
  assert.ok(main('ifrit').filter(e=>e.time>2).every(e=>e.parentId===undefined&&e.formula===null&&e.reason.includes('delayed pooled burn')));
  assert.ok(ledger.events.every(e=>e.role==='damage'&&e.parentId===undefined&&e.evidence.confidence==='estimated'));
  assert.ok(ledger.events.filter(e=>e.effectId!==null).every(e=>e.formula===null));
  assert.ok(ledger.events.filter(e=>e.effectId===null).every(e=>e.formula?.value===e.amount));
  for(const scope of ['all','main']){
   const total=aggregateDamage(ledger,'effect',scope);
   assert.ok(Math.abs(total.dps-(scope==='main'?run.primaryDps:run.allDps))<1e-8);
  }
  assert.ok(Object.isFrozen(ledger.events[0]));
 }
});
test('direct estimates trace the original measured and resolved-signature branches, never infer a game formula',()=>{
 for(const critical of [false,true]){
  const measured={...fixture([]),crit:critical?100:0,direct:{basis:'measured-input-estimate',measuredCrit:200,overflow:.5}};
  const m=traceDummyV2(measured,controls);
  assert.deepEqual(m.pair,previewDummyV2(measured,controls));
  for(const side of ['jerry','reference'])for(const event of m[side].events){
   assert.equal(event.amount,critical?200:120);
   assert.equal(event.formula.value,event.amount);assert.equal(event.formula.versionId,m[side].versionId);
   const target=event.targetId==='target:0'?0:1;
   assert.deepEqual(event.formula.trace.inputs,{measuredCrit:200,overflow:.5,critMultiplier:2,critical,target});
   assert.equal(event.formula.confidence,'estimated');
  }
  for(const [mode,refSignature] of [['raid',1.1],['expedition',1.15]]){
   const model={...fixture([]),job:'guillotine_cross',mode,signatureEnabled:true,crit:critical?100:0,
    direct:{basis:'model-input-estimate',baseBeforeSignature:100,bossFactor:2,overflow:.5}};
   const values={...controls,measured:'',jerrySignature:'1.2'};
   const traced=traceDummyV2(model,values);
   assert.deepEqual(traced.pair,previewDummyV2(model,values));
   assert.equal(traced.pair.jerry.signature,1.2);assert.equal(traced.pair.reference.signature,refSignature);
   for(const side of ['jerry','reference']){
    const run=traced.pair[side];
    for(const event of traced[side].events){
     const target=event.targetId==='target:0'?0:1,critFactor=critical?2:1,appliedBossFactor=target===0?2:1;
     assert.deepEqual(event.formula.trace.inputs,{baseBeforeSignature:100,signature:run.signature,critFactor,overflow:.5,appliedBossFactor,critical,target});
     assert.equal(event.amount,run.hits[target][critical?1:0]);
     assert.equal(event.formula.value,event.amount);
     assert.ok(Math.abs(event.amount-100*run.signature*(critFactor+.5)*appliedBossFactor)<1e-8);
    }
   }
  }
 }
});
test('immediate hit multiplier events keep the exact triggering target and operands even in a shared wave',()=>{
 const quiet={...controls,hurtGap:'0',incomingDamage:'0'};
 for(const effect of ['thunder','pharaoh']){
  const scene={...fixture([effect]),duration:5,gap:1,targetCount:3,targetsHit:2,hurtGap:0,incomingDamage:0};
  const traced=traceDummyV2(scene,quiet);
  assert.deepEqual(traced.pair,previewDummyV2(scene,quiet));
  for(const model of ['jerry','reference']){
   const ledger=traced[model],run=traced.pair[model];
   const direct=ledger.events.filter(e=>e.effectId===null);
   const triggered=ledger.events.filter(e=>e.effectId===effect);
   assert.equal(direct.length,10);assert.equal(triggered.length,6);
   const parents=direct.filter(e=>e.time===4);
   assert.equal(parents.length,2);
   assert.deepEqual([...new Set(triggered.map(e=>e.parentId))],parents.map(e=>e.id));
   const multiplier=effect==='thunder'?.5:4.0825;
   for(const parent of parents){
    const children=triggered.filter(e=>e.parentId===parent.id);
    assert.deepEqual(children.map(e=>e.targetId).sort(),['target:0','target:1','target:2']);
    for(const child of children){
     assert.equal(child.time,parent.time);
     assert.equal(child.amount,200*multiplier);
     assert.equal(child.formula.value,child.amount);
     assert.equal(child.formula.versionId,ledger.versionId);assert.equal(child.formula.unit,'damage');
     assert.equal(child.formula.confidence,'estimated');
     assert.deepEqual(child.formula.trace.inputs,{hit:200,multiplier});
    }
   }
   assert.ok(Math.abs(aggregateDamage(ledger,'skill','all').knownDamage-(2000+6*200*multiplier))<1e-8);
   assert.ok(Math.abs(aggregateDamage(ledger,'target','main').knownDamage-(1000+2*200*multiplier))<1e-8);
   assert.ok(Math.abs(aggregateDamage(ledger,'effect','all').knownDamage/scene.duration-run.allDps)<1e-8);
   const diag=diagnoseV2({pair:traced.pair,controls:quiet})[model];
   for(const child of triggered){
    const projected=diag.events.find(e=>e.id===child.id);
    assert.equal(projected.parentId,child.parentId);
    assert.equal(projected.substituted,child.formula.trace.substituted);
   }

  }
 }
});
test('synthetic unequal hits in one wave capture exact thunder parents without guessing from timestamps',()=>{
 const scenario={duration:1,gap:1,targetCount:3,targetsHit:3,radius:1,hurtGap:0,crit:0,critMultiplier:2,
  dotBonus:0,hpBonus:0,burnMultiplier:1,incomingDamage:0,playerHp:100,primaryHp:100,primaryBoss:false,rawGearCardFlee:0,playerMaxHp:100,
  catalogIds:[4238],direct:target=>[100,200,300][target],abilities:[{effect:'thunder',level:1,hero:false,params:{n:1,bounce:2,pct:.5,range:10}}],newer:false};
 const events=[];
 const report=simulateTrainingDummy(scenario,(source,target,amount,time,meta)=>events.push([source,target,amount,time,meta.ordinal,meta.parentOrdinal]));
 assert.deepEqual(events,[
  ['direct',0,100,0,0,undefined],['thunder',0,50,0,1,0],['thunder',1,50,0,2,0],
  ['direct',1,200,0,3,undefined],['thunder',1,100,0,4,3],['thunder',0,100,0,5,3],
  ['direct',2,300,0,6,undefined],['thunder',2,150,0,7,6],['thunder',0,150,0,8,6],
 ]);
 assert.deepEqual(report,simulateTrainingDummy(scenario));
 assert.equal(report.direct.damage+report.thunder.damage,1200);
 assert.equal(report.direct.primary+report.thunder.primary,400);
});
test('four additional immediate hit effects preserve exact causes and operands without tracing same-name modifier damage',()=>{
 const quiet={...controls,hurtGap:'0',incomingDamage:'0'};
 const expectations={
  burrow:{times:[2,5,8,11,14],parents:[1],targets:[0,1],multiplier:4.0825},
  phantom:{times:[12,13,14,15],parents:[0,1],targets:parent=>[parent],multiplier:.497},
  energyLink:{times:[6,7,8,9,12,13,14,15],parents:[0],targets:[1,2],multiplier:.497},
  frostBite:{times:[5,10,15],parents:[0,1],targets:parent=>[0,1,2].filter(target=>target!==parent),multiplier:.852},
 };
 for(const [effect,{times,parents,targets,multiplier}] of Object.entries(expectations)){
  const scene={...fixture([effect]),duration:16,gap:1,targetCount:3,targetsHit:2,hurtGap:0,incomingDamage:0};
  const traced=traceDummyV2(scene,quiet);
  assert.deepEqual(traced.pair,previewDummyV2(scene,quiet),effect);
  for(const model of ['jerry','reference']){
   const ledger=traced[model],run=traced.pair[model];
   const direct=ledger.events.filter(e=>e.effectId===null);
   const triggered=ledger.events.filter(e=>e.effectId===effect&&e.formula!==null);
   const modifiers=ledger.events.filter(e=>e.effectId===effect&&e.formula===null);
   assert.equal(direct.length,32,effect);
   assert.deepEqual([...new Set(triggered.map(e=>e.time))],times,effect);
   assert.deepEqual([...new Set(triggered.map(e=>e.parentId))],times.flatMap(time=>parents.map(target=>direct.find(e=>e.time===time&&e.targetId==='target:'+target).id)),effect);
   if(effect==='frostBite'){
    assert.ok(modifiers.length>0);
    assert.ok(modifiers.every(e=>e.parentId===undefined&&e.reason.includes('formula operands not captured')));
   }else assert.equal(modifiers.length,0,effect);
   for(const time of times)for(const target of parents){
    const parent=direct.find(e=>e.time===time&&e.targetId==='target:'+target);
    const children=triggered.filter(e=>e.parentId===parent.id);
    const expectedTargets=typeof targets==='function'?targets(target):targets;
    assert.deepEqual(children.map(e=>e.targetId).sort(),expectedTargets.map(t=>'target:'+t).sort(),effect);
    const parentIndex=ledger.events.indexOf(parent);
    const nextDirect=ledger.events.findIndex((e,i)=>i>parentIndex&&e.effectId===null);
    const beforeNextHit=ledger.events.slice(parentIndex+1,nextDirect===-1?undefined:nextDirect);
    const extra=beforeNextHit.filter(e=>e.effectId===effect&&e.formula===null);
    const hit=extra.reduce((amount,e)=>amount+e.amount,parent.amount);
    for(const child of children){
     assert.equal(child.time,parent.time);
     assert.ok(beforeNextHit.includes(child));
     assert.equal(child.amount,hit*multiplier);
     assert.equal(child.formula.value,child.amount);
     assert.equal(child.formula.versionId,ledger.versionId);
     assert.equal(child.formula.confidence,'estimated');
     assert.deepEqual(child.formula.trace.inputs,{hit,multiplier});
    }
   }
   if(effect==='frostBite')assert.ok(triggered.some(e=>e.formula.trace.inputs.hit>direct.find(p=>p.id===e.parentId).amount));
   for(const [scope,dps] of [['all',run.allDps],['main',run.primaryDps]])
    assert.ok(Math.abs(aggregateDamage(ledger,'effect',scope).knownDamage/scene.duration-dps)<1e-8,effect);
  }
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
 assert.ok(data.jerry.events.filter(e=>e.source==='ifrit').every(e=>e.parentId===undefined&&e.substituted===undefined));
 assert.ok(data.jerry.events.filter(e=>e.source==='direct').every(e=>e.substituted!==undefined&&e.parentId===undefined));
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
