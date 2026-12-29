import test from 'node:test';
import assert from 'node:assert/strict';
import {createVersionRegistry} from '../src/version-core.ts';
import {stageRuleSnapshot,versionImpact,affectedConsumers,readManagement,previewCandidate,appendCandidate,saveManagement,privateUpdateStorageKey} from '../src/version-management.ts';
const e={reference:'synthetic test only',sourceVersion:'fixture',confidence:'verified',scope:'not game evidence'};
const cell=value=>({status:'known',value,evidence:e});
const base={id:'fixture:current',channel:'jerry-current',evidence:e,entries:{gear:cell(1.13),card:cell(7)}};
test('candidate is immutable, validates bases, rejects duplicate IDs and cannot change Jerry default',()=>{
 const registry=createVersionRegistry([base],base.id),candidate={id:'fixture:next',channel:'hans-preview',baseVersionId:base.id,evidence:e,entries:{gear:cell(1.15)}};
 const staged=stageRuleSnapshot(registry,candidate);assert.equal(staged.currentJerryVersionId,base.id);assert.ok(!registry.snapshots[candidate.id]);
 assert.ok(Object.isFrozen(staged.snapshots[candidate.id]));
 assert.throws(()=>stageRuleSnapshot(staged,candidate),/已存在/);
 assert.throws(()=>stageRuleSnapshot(registry,{...candidate,channel:'jerry-current'}),/不能/);
 assert.throws(()=>stageRuleSnapshot(registry,{...candidate,baseVersionId:'missing'}),/Missing/);
 assert.throws(()=>stageRuleSnapshot(registry,{...candidate,baseVersionId:candidate.id}),/Cyclic/);
 assert.throws(()=>stageRuleSnapshot(registry,{...candidate,evidence:{}}),/evidence/);
});
test('synthetic 1.13→1.15 invalidates only gear; evidence-only change refreshes disclosures, quantities unchanged',()=>{
 const registry=createVersionRegistry([base],base.id),bag={card:23};
 const staged=stageRuleSnapshot(registry,{id:'fixture:next',channel:'history',evidence:e,baseVersionId:base.id,entries:{gear:cell(1.15)}});
 const impact=versionImpact(staged,base.id,'fixture:next',['gear','card']);assert.deepEqual(impact.values,['gear']);
 assert.deepEqual(affectedConsumers([{id:'panel',keys:['gear']},{id:'GS',keys:['gear']},{id:'DPS',keys:['gear']},{id:'cards',keys:['card']},{id:'legacy-profile',keys:null}],impact.values).map(c=>c.status),['affected','affected','affected','unchanged','untracked']);
 const evidenceOnly=stageRuleSnapshot(registry,{id:'fixture:evidence',channel:'history',evidence:e,baseVersionId:base.id,entries:{gear:{...cell(1.13),evidence:{...e,reference:'new synthetic citation'}}}});
 assert.deepEqual(versionImpact(evidenceOnly,base.id,'fixture:evidence',['gear','card']),{values:[],evidence:['gear']});assert.deepEqual(bag,{card:23});
 const unknown=stageRuleSnapshot(registry,{id:'fixture:unknown',channel:'history',evidence:e,entries:{gear:{status:'unknown',reason:'no evidence',evidence:e},card:{status:'not-existent',reason:'not available',evidence:e}}});
 assert.deepEqual(versionImpact(unknown,base.id,'fixture:unknown',['gear','card','missing']).values,['gear','card']);
});

test('freeze preview identity and changed keys before saving and refuse changed impact',()=>{
 const current=readManagement(null,createVersionRegistry([base],base.id));
 const snapshot={id:'candidate',channel:'history',evidence:e,baseVersionId:base.id,entries:{gear:cell('unverified')}};
 const preview=previewCandidate(current.registry,base.id,snapshot);
 snapshot.id='different';snapshot.entries.gear.value=5;
 const next=appendCandidate(current,preview,'row','2026-12-28T00:00:00Z');
 assert.equal(next.snapshots[0].id,'candidate');
 assert.equal(next.snapshots[0].entries.gear.value,'unverified');
 assert.deepEqual(next.history[0].valueKeys,['gear']);assert.equal(next.history[0].to,'candidate');
 assert.equal(next.history[0].from,base.id);
 assert.throws(()=>appendCandidate(current,{...preview,impact:{values:[],evidence:[]}},'x','x'),/重新預覽/);
 assert.throws(()=>previewCandidate(current.registry,base.id,{...snapshot,entries:{gear:{status:'known',evidence:e}}}));
});
test('write checks raw bytes inside the exclusive lock and rejects stale, corrupt or failed writes',async()=>{
 const registry=createVersionRegistry([base],base.id),current=readManagement(null,registry);
 const snapshot={id:'local',channel:'history',evidence:e,entries:{}};
 const next=appendCandidate(current,previewCandidate(registry,base.id,snapshot),'x','2026-12-28T00:00:00Z');
 let raw=null,quota=true,writes=0;
 const storage={getItem:()=>raw,setItem(k,v){assert.equal(k,privateUpdateStorageKey);if(quota)throw Error('quota');writes++;raw=v;}};
 const locks={request:async(k,o,fn)=>{assert.equal(k,privateUpdateStorageKey);return fn({});}};
 await assert.rejects(saveManagement(storage,locks,registry,null,next),/quota/);
 assert.equal(raw,null);quota=false;
 const saved=await saveManagement(storage,locks,registry,null,next);
 assert.equal(saved.raw,raw);
 assert.equal(await saveManagement(storage,locks,registry,null,next),null);
 for(const invalid of ['','{','{}','null']){
  raw=invalid;assert.throws(()=>readManagement(raw,registry));
  assert.equal(await saveManagement(storage,locks,registry,saved.raw,next),null);
  assert.equal(raw,invalid);
 }
 assert.equal(writes,1);
});

test('local management load and write reject shape-valid but inconsistent candidate history',async()=>{
 const registry=createVersionRegistry([base],base.id),state=readManagement(null,registry);
 const snapshot={id:'local:history',channel:'history',evidence:e,baseVersionId:base.id,entries:{gear:cell(1.15)}};
 const next=appendCandidate(state,previewCandidate(registry,base.id,snapshot),'row-history','2026-12-29T01:00:00Z');
 assert.deepEqual(readManagement(JSON.stringify(next),registry).data,next);
 for(const edit of [d=>d.history.pop(),d=>d.history[0].to=base.id,d=>d.history[0].valueKeys=[],d=>d.history[0].title='inconsistent',d=>d.history[0].from='absent']){
  const broken=structuredClone(next);edit(broken);const raw=JSON.stringify(broken);
  assert.throws(()=>readManagement(raw,registry),/歷史|基準/);
  let writes=0;const storage={getItem:()=>raw,setItem(){writes++}};
  await assert.rejects(async()=>saveManagement(storage,{request:async(k,o,fn)=>fn({})},registry,raw,broken));
  assert.equal(writes,0);
 }
});
