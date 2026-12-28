import test from 'node:test';
import assert from 'node:assert/strict';
import {createSimulationWorkspace,saveSimulationProfile,selectSimulationProfile,snapshotSimulationProfile,isSimulationWorkspace} from '../src/simulation-workspace.ts';
const draft={job:'fixture',selected:{main:'4678:0:6'},weaponPlans:{active:0,stored:[null,null,null,null]}};
test('profiles and snapshots preserve drafts without copying shared inventory or counting save slots as owners',()=>{
 const bag={A:42},before=JSON.stringify(bag);
 let w=saveSimulationProfile(createSimulationWorkspace(),'a','A','current',draft);
 w=saveSimulationProfile(w,'b','B','current',{...draft,job:'other'});
 const selected=selectSimulationProfile(w,'a');assert.equal(selected.profiles.a.draft.job,'fixture');
 w=snapshotSimulationProfile(selected,'a','s','2026-12-28T00:00:00Z',draft);
 assert.equal(w.profiles.a.snapshots.length,1);assert.equal(w.profiles.b.snapshots.length,0);
 assert.equal(JSON.stringify(bag),before);assert.equal('owned' in w.profiles.a,false);
 assert.equal(w.profiles.a.draft.weaponPlans.stored.length,4);
 assert.throws(()=>{w.profiles.a.draft.selected.main='new';},TypeError);
 assert.throws(()=>snapshotSimulationProfile(w,'a','s','2026-12-28T00:00:00Z',draft),/Duplicate/);
});
test('workspace restore validates version, active identity and each historical draft',()=>{
 const valid=x=>!!x&&typeof x.job==='string';
 const w=saveSimulationProfile(createSimulationWorkspace(),'a','A','current',draft);
 assert.ok(isSimulationWorkspace(JSON.parse(JSON.stringify(w)),valid));
 assert.equal(isSimulationWorkspace({...w,activeId:'missing'},valid),false);
 assert.equal(isSimulationWorkspace({...w,schemaVersion:99},valid),false);
 assert.equal(isSimulationWorkspace({...w,profiles:{a:{...w.profiles.a,draft:{}}}},valid),false);
 assert.throws(()=>selectSimulationProfile(w,'missing'),/Unknown/);
});
