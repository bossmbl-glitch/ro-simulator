import {exportManagement,previewManagementBackup} from '../src/management-backup.ts';
import test from 'node:test';
import assert from 'node:assert/strict';
import {CURRENT_MODEL,equipmentVersions,modelDifficulty} from '../src/equipment-comparison.ts';
import {createVersionRegistry,resolveRule} from '../src/version-core.ts';
import {appendCandidate,readManagement,previewCandidate,stageRuleSnapshot,affectedConsumers,versionImpact} from '../src/version-management.ts';
import {roleDifficultyReferences} from '../src/role-version-impact.ts';
import {compareDifficultyCoefficients} from '../src/difficulty-rule-comparison.ts';
import {createFormulaEngine} from '../src/formula-engine.ts';

const evidence={reference:'fixture',scope:'isolation test only',confidence:'unverified',sourceVersion:'synthetic'};
const known=value=>({status:'known',value,evidence});
const key='difficulty:5';
const base=modelDifficulty(CURRENT_MODEL,5).value;
const candidate=entries=>({id:'fixture:preview',baseVersionId:CURRENT_MODEL,channel:'hans-preview',entries,evidence});

test('same display name, exact saved item and tier, evidence only and unrelated roles',()=>{
 // Synthetic catalog separate from the live equipment registry.
 const items=new Map([90001,90002].map((id,i)=>[id,{id,name:'fixture',sources:[
  {sourceTier:6+i,sourceType:'raid',verificationState:'official',stageRefs:[]},
 ]}]));
 const entry=(itemId,version)=>({gearLoadout:{main:{itemId,version}}});
 const drafts={affected:entry(90001,'raid:6:5'),other:entry(90001,'raid:6:4'),
  wrongTier:entry(90001,'raid:7:5'),wrongItem:entry(90002,'raid:6:5'),empty:{}};
 const consumers=Object.entries(drafts).map(([id,draft])=>{
  const refs=roleDifficultyReferences(draft,items,new Map(),new Set([key,'difficulty:4']),CURRENT_MODEL);
  return {id,keys:refs.some(r=>r.status==='unknown')?null:refs.map(r=>r.key)};
 });
 const preview=value=>previewCandidate(equipmentVersions,CURRENT_MODEL,candidate({[key]:known(value)}));
 const same=preview(base);
 assert.deepEqual(same.impact,{values:[],evidence:[key]});
 assert.ok(!affectedConsumers(consumers,same.impact.values).some(r=>r.status==='affected'));
 const changed=preview({...base,multiplier:base.multiplier+1});
 assert.deepEqual(changed.impact.values,[key]);
 assert.deepEqual(affectedConsumers(consumers,changed.impact.values).map(r=>r.status),
  ['affected','unchanged','untracked','untracked','unchanged']);
 const staged=stageRuleSnapshot(equipmentVersions,changed.snapshot);
 assert.equal(staged.currentJerryVersionId,CURRENT_MODEL);
 assert.deepEqual(resolveRule(staged,CURRENT_MODEL,key).value,base);
 assert.equal(compareDifficultyCoefficients(staged,CURRENT_MODEL,changed.snapshot.id,key).whole.b,base.multiplier+1);
 assert.throws(()=>modelDifficulty(changed.snapshot.id,5),/Unknown rules version/);
 const bad=stageRuleSnapshot(equipmentVersions,preview({...base,id:4}).snapshot);
 assert.equal(compareDifficultyCoefficients(bad,CURRENT_MODEL,changed.snapshot.id,key),null);
});

// Exercise the library contract explicitly. The management UI does not wire this cache to saved roles.
test('explicit invalidation touches only exact formula dependencies in the requested version',()=>{
 const deps=['fixture:5','fixture:50'];
 const entries=Object.fromEntries(deps.flatMap(dep=>[[dep,known({implementation:'fixture'})],
  ['read:'+dep,known({implementation:'read:'+dep})]]));
 const registry=createVersionRegistry([
  {id:'fixture:A',channel:'jerry-current',entries,evidence},
  {id:'fixture:B',channel:'hans-preview',baseVersionId:'fixture:A',entries:{[deps[0]]:known({implementation:'changed'})},evidence},
 ],'fixture:A');
 let calls=0;
 const engine=createFormulaEngine(registry,deps.map(dep=>({id:'read:'+dep,domain:'attributes',unit:'fixture',dependencies:[dep],
  inputUnits:{x:'fixture'},compute({x}){calls++;return {value:x,expression:'{x}',rounding:'none',assumptions:['identity probe']};}})));
 const evaluate=()=>['fixture:A','fixture:B'].flatMap(id=>deps.map(dep=>engine.evaluate(id,'read:'+dep,{x:1})));
 const initial=evaluate();
 assert.ok(initial.every(r=>r.status==='known'));assert.equal(calls,4);
 engine.invalidate('fixture:B',['fixture:500']);
 evaluate();assert.equal(calls,4);
 const impact=versionImpact(registry,'fixture:A','fixture:B',deps);
 engine.invalidate('fixture:B',impact.values);
 const next=evaluate();
 assert.equal(calls,5);
 assert.deepEqual(next.map((v,i)=>v===initial[i]),[true,true,false,true]);
});

test('only name and suffix on matching difficulty rows are display-only',()=>{
 const entry=equipmentVersions.snapshots[CURRENT_MODEL].entries[key];
 const impact=cell=>previewCandidate(equipmentVersions,CURRENT_MODEL,candidate({[key]:cell})).impact;
 for(const edit of [{name:'fixture'},{suffix:''},{name:'fixture',suffix:'label'}]){
  assert.deepEqual(impact({...entry,value:{...base,...edit}}),{values:[],evidence:[key]});
 }
 for(const edit of [{name:''},{id:4},{affixMultiplier:0},{multiplier:base.multiplier+1},{suffix:null},{name:'fixture',future:1}]){
  assert.deepEqual(impact({...entry,value:{...base,...edit}}),{values:[key],evidence:[key]});
 }
 for(const status of ['unknown','not-existent']){
  assert.deepEqual(impact({status,reason:'fixture',evidence}),{values:[key],evidence:[key]});
 }
 const other=['difficulty:05','other:5'];
 const entries=value=>Object.fromEntries(other.map(k=>[k,known(value)]));
 const registry=createVersionRegistry([
  {id:'original',channel:'jerry-current',evidence,entries:entries(base)},
  {id:'relabel',channel:'history',evidence,entries:entries({...base,name:'fixture'})},
 ],'original');
 assert.deepEqual(versionImpact(registry,'original','relabel',other).values,other);
});

test('current and legacy display-only backups round-trip unchanged, inconsistent mixed rows fail',async()=>{
 const second='difficulty:4';
 const snapshot=candidate({[key]:known({...base,name:'label'}),
  [second]:known({...modelDifficulty(CURRENT_MODEL,4).value,suffix:'fixture'})});
 const preview=previewCandidate(equipmentVersions,CURRENT_MODEL,snapshot);
 const data=appendCandidate(readManagement(null,equipmentVersions),preview,'fixture:row','2026-12-29T00:00:00Z');
 const row=data.history[0];
 assert.deepEqual(row.valueKeys,[]);
 for(const valueKeys of [[],[second,key]]){
  const original={...data,history:[{...row,valueKeys}]};
  const backup=await exportManagement(JSON.stringify(original),equipmentVersions);
  assert.deepEqual((await previewManagementBackup(backup,null,equipmentVersions)).next,original);
 }
 for(const edit of [{valueKeys:[key]},{valueKeys:[second,key],evidenceKeys:[]},{valueKeys:[key,second]}]){
  await assert.rejects(exportManagement(JSON.stringify({...data,history:[{...row,...edit}]}),equipmentVersions),/歷史差異不一致/);
 }
});
