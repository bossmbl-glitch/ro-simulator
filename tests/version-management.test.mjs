import test from 'node:test';
import assert from 'node:assert/strict';
import {createVersionRegistry} from '../src/version-core.ts';
import {stageRuleSnapshot,versionImpact,affectedConsumers} from '../src/version-management.ts';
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
