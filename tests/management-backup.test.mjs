import test from 'node:test';
import assert from 'node:assert/strict';
import {createVersionRegistry} from '../src/version-core.ts';
import {readManagement,previewCandidate,appendCandidate} from '../src/version-management.ts';
import {exportManagement,previewManagementBackup} from '../src/management-backup.ts';

const evidence={reference:'fixture',sourceVersion:'fixture',confidence:'unverified',scope:'synthetic only'};
const base=createVersionRegistry([{id:'current',channel:'jerry-current',evidence,entries:{}}],'current');
function append(raw,id,from='current'){
 const state=readManagement(raw,base);
 const preview=previewCandidate(state.registry,from,{id,channel:'history',baseVersionId:from,evidence,
  entries:{[id]:{status:'known',value:'staged only',evidence}}});
 return JSON.stringify(appendCandidate(state,preview,'row-'+id,'2026-12-28T00:00:00Z'));
}
const one=append(null,'one'),two=append(one,'two','one');
test('management-only restore accepts empty or identical prefix and rejects replacement, rollback and duplicates',async()=>{
 const backup=await exportManagement(two,base);
 const empty=await previewManagementBackup(backup,null,base);
 assert.deepEqual(empty.next,JSON.parse(two));assert.deepEqual(empty.added,['one','two']);
 const plan=await previewManagementBackup(backup,one,base);
 assert.equal(plan.expected,one);assert.deepEqual(plan.added,['two']);
 assert.ok(Object.isFrozen(plan.next.snapshots[0]));
 await assert.rejects(previewManagementBackup(backup,two,base),/已存在/);
 await assert.rejects(previewManagementBackup(backup,append(null,'other'),base),/衝突/);
 await assert.rejects(previewManagementBackup(await exportManagement(one,base),two,base),/衝突/);
 await assert.rejects(previewManagementBackup(backup,'{',base));
});
test('reject broken envelope, stale baseline, wrong history and foreign recovery scopes',async()=>{
 const backup=await exportManagement(two,base);
 for(const value of ['{',backup.replace('staged only','changed'),backup.replace('backup-v1','backup-v2'),
  JSON.stringify({...JSON.parse(backup),loadout:{}}),JSON.stringify({loadout:null,updates:two})]){
  await assert.rejects(previewManagementBackup(value,null,base));
 }
 await assert.rejects(previewManagementBackup(backup,null,{...base,currentJerryVersionId:'other'}),/不相容/);
 for(const mutate of [d=>d.history[1].to='current',d=>d.history[1].id=d.history[0].id,
  d=>d.history[0].valueKeys=[],d=>d.snapshots.pop(),d=>d.owned={A:23},d=>d.history[1].kind='site']){
  const data=JSON.parse(two);mutate(data);
  await assert.rejects(exportManagement(JSON.stringify(data),base));
 }
});
