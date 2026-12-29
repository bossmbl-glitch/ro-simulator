import test from 'node:test';
import assert from 'node:assert/strict';
import {captureDummyV2} from '../src/dummy-v2-adapter.ts';
import {dummyV2Sources} from '../src/dummy-v2-report.ts';
import {wrapDummyV2,isHistoricalDps,historyView} from '../src/historical-dps.ts';
import {createSimulationSnapshotResult,createSimulationWorkspace,saveSimulationProfile,snapshotSimulationProfile,isSimulationWorkspace} from '../src/simulation-workspace.ts';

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

const pair=captureDummyV2(engine,scene,controls);
const draft={job:scene.job,selected:{a:'4352:0:6',b:'4651:0:6'}};
const dps=wrapDummyV2(pair,scene.modelId,draft,10000);
const gs=createSimulationSnapshotResult(10,1,10,0,false,false);
const workspace=saveSimulationProfile(createSimulationWorkspace(),'a','A',scene.modelId,draft);
const save=(d=draft)=>snapshotSimulationProfile(workspace,'a','s','2026-12-28T00:00:00Z',d,{...gs,dps});
test('v2 history round trips original model and hero independently of subsequent GS and live values',()=>{
 const w=save(),copy=JSON.parse(JSON.stringify(w));
 assert.ok(isSimulationWorkspace(copy,()=>true));
 const frozen=copy.profiles.a.snapshots[0].result.dps;
 assert.deepEqual(frozen.pair,pair);
 assert.equal(historyView(frozen).basis,'model-input-estimate');
 assert.equal(historyView(frozen).jerry.inputs.abilities[1].hero,true);
 assert.equal(historyView(frozen).referenceSignature,1.1);
 assert.equal(gs.dps.status,'not-recorded');
 assert.ok(Object.isFrozen(dps.selected));
 const next=snapshotSimulationProfile(w,'a','gs','2026-12-29T00:00:00Z',draft,gs);
 assert.deepEqual(next.profiles.a.snapshots.map(s=>s.result.dps.status),['recorded-model','not-recorded']);
});
test('reject mixed versions, damaged pairs, mismatched rules and altered selection without mutating input',()=>{
 for(const change of [{engine:'future'},{engine:'rolling-cutter-dummy-v1'},{pair:null},{modelId:'other'},
  {selected:{}},{cardStep:0},{status:'not-recorded',reason:'no-frozen-scenario'}]){
  assert.equal(isHistoricalDps({...dps,...change}),false);
 }
 assert.throws(()=>wrapDummyV2(pair,'other',draft,10000));
 assert.throws(()=>save({...draft,job:'mage'}));
 assert.throws(()=>save({...draft,selected:{a:'4352:0:7',b:'4651:0:6'}}));
 for(const mutate of [p=>p.rulesVersionId='other',p=>p.snapshots[0].rulesVersionId='other',
  p=>p.snapshots[0].draft.selected.a='4352:0:8',p=>delete p.snapshots[0].result.dps.pair.reference.report.pillarBurn]){
  const w=structuredClone(save());mutate(w.profiles.a);
  const before=JSON.stringify(w);
  assert.equal(isSimulationWorkspace(w,()=>true),false);
  assert.equal(JSON.stringify(w),before);
 }
});
