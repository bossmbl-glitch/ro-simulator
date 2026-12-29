import assert from 'node:assert/strict';
import test from 'node:test';
import catalog from '../public/data/skills.json' with {type:'json'};
import {runObservedSkill} from '../src/observed-skill-dummy.ts';
import {wrapObservedSkillHistory,isRecordedObservedDps} from '../src/observed-skill-history.ts';
import {isHistoricalDps,matchesHistory} from '../src/historical-dps.ts';
import {createSimulationWorkspace,createSimulationSnapshotResult,saveSimulationProfile,snapshotSimulationProfile,isSimulationWorkspace} from '../src/simulation-workspace.ts';
import {observedDpsDifference} from '../src/observed-dps.ts';
const scene={duration:2,gap:1,targetCount:2,targetsHit:2,radius:1,hurtGap:0,incomingDamage:0,playerHp:100,primaryHp:100,
 primaryBoss:false,playerMaxHp:500,rawGearCardFlee:0,crit:100,critMultiplier:2,dotBonus:0,hpBonus:0,burnCrit:false,
 primaryNormal:40,primaryCritical:100,otherNormal:20,otherCritical:60};
const card={key:'4430:0',card:{id:4430},name:'伊芙莉特',special:['燃燒'],lap:6,plus:0};
const draft={job:'mage',selected:{weapon:'4430:0'},recordedSkillLevels:{mage:{firebolt:7}}};
const produce=(comparison='rules')=>runObservedSkill(catalog,'mage','firebolt',scene,[card],100000,true,comparison);
test('fixed-hit snapshot retains exact role, frozen inputs, versioned modeled reports and separate actual measurements',()=>{
 const run=produce();
 const record=wrapObservedSkillHistory(run,draft,'火箭術',{all:500,primary:150});
 assert.ok(isHistoricalDps(record));assert.ok(matchesHistory(record,run.modelId,draft));
 assert.equal(record.skill,'firebolt');assert.equal(record.level,7);assert.deepEqual(record.scene,scene);
 assert.equal(record.old.allDps,run.old.allDps);assert.equal(record.reference.primaryDps,run.reference.primaryDps);
 assert.notEqual(record.old.versionId,record.reference.versionId);
 assert.deepEqual(record.observedDps,{all:500,primary:150});
 assert.deepEqual(observedDpsDifference(record.old.allDps,500),observedDpsDifference(run.old.allDps,500));
 assert.equal(record.old.ledger,undefined,'do not store thousands of events per role snapshot');
 assert.ok(Object.isFrozen(record.reference.abilities[0].params));assert.ok(Object.isFrozen(record.scene));
 const workspace=saveSimulationProfile(createSimulationWorkspace(),'roleA','A',run.modelId,draft);
 const snapshot={...createSimulationSnapshotResult(0,0,0,0,false,false),dps:record};
 const saved=snapshotSimulationProfile(workspace,'roleA','s1','2026-12-29T08:00:00Z',draft,snapshot);
 assert.ok(isSimulationWorkspace(JSON.parse(JSON.stringify(saved)),v=>!!v&&v.job==='mage'));
 assert.throws(()=>snapshotSimulationProfile(workspace,'roleA','bad','2026-12-29T08:00:00Z',{...draft,selected:{}},snapshot),/Invalid snapshot result/);
 const old=snapshotSimulationProfile(saved,'roleA','legacy','2026-12-29T08:01:00Z',draft);
 assert.ok(isSimulationWorkspace(old,v=>!!v&&v.job==='mage'),'old snapshots remain valid');
 assert.throws(()=>wrapObservedSkillHistory(run,{...draft,job:'wizard'},'火箭術'));
 assert.throws(()=>wrapObservedSkillHistory(run,{...draft,selected:{}},'火箭術'));
 assert.throws(()=>wrapObservedSkillHistory(run,draft,'火箭術',{all:3,primary:4}));
 assert.equal(matchesHistory(record,'different-version',draft),false);
 assert.equal(matchesHistory(record,run.modelId,{...draft,recordedSkillLevels:{mage:{firebolt:5}}}),false);
});
test('corrupt frozen scene, false totals, wrong card identity and mixed version rejected; parameter A/B remains labeled',()=>{
 const run=produce('card-parameters'),record=wrapObservedSkillHistory(run,draft,'火箭術');
 assert.ok(isRecordedObservedDps(record));assert.equal(record.comparison,'card-parameters');
 assert.equal(record.old.newer,true);assert.equal(record.reference.newer,true);
 assert.equal(record.observedDps,undefined);
 for(const mutate of [
  v=>v.reference.allDps++,v=>v.old.versionId=v.reference.versionId,
  v=>v.scene.primaryCritical=-1,v=>v.cardKeys[0]='99:0',v=>v.catalogIds[0]=99,
  v=>v.reference.abilities[0].level++,v=>v.level=-1,
 ]){const bad=structuredClone(record);mutate(bad);assert.equal(isHistoricalDps(bad),false);}
});
