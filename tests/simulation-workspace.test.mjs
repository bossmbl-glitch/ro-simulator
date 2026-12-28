import test from 'node:test';
import assert from 'node:assert/strict';
import {createSimulationSnapshotResult,createSimulationWorkspace,saveSimulationProfile,selectSimulationProfile,snapshotSimulationProfile,isSimulationSnapshotResult,isSimulationWorkspace,captureSimulationDraft,switchSimulationDraft} from '../src/simulation-workspace.ts';
const draft={job:'fixture',selected:{main:'4678:0:6'},weaponPlans:{active:0,stored:[null,null,null,null]}};
test('outgoing changed draft and unnamed editor survive add/switch/roundtrip independently',()=>{
 let w=captureSimulationDraft(createSimulationWorkspace(),draft);
 w=saveSimulationProfile(w,'A','same name','current',{...draft,job:'A'});
 w=saveSimulationProfile(captureSimulationDraft(w,{...draft,job:'A-edited'}),'B','same name','current',{...draft,job:'B'});
 let next=switchSimulationDraft(w,'A',{...draft,job:'B-edited'});
 assert.equal(next.draft.job,'A-edited');assert.equal(next.workspace.profiles.B.draft.job,'B-edited');
 next=switchSimulationDraft(next.workspace,null,next.draft);assert.equal(next.draft.job,'fixture');
 next=switchSimulationDraft(next.workspace,'B',{...draft,job:'unnamed-edited'});assert.equal(next.draft.job,'B-edited');
 assert.equal(next.workspace.unassignedDraft.job,'unnamed-edited');
 assert.ok(isSimulationWorkspace(JSON.parse(JSON.stringify(next.workspace)),d=>!!d&&typeof d.job==='string'));
});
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


test('historical snapshot freezes current model GS and coverage, not a later result or live game measurement',()=>{
 const current=createSimulationSnapshotResult(123,1,10,0,false,true);
 const w=saveSimulationProfile(createSimulationWorkspace(),'a','A','current',draft);
 const captured=snapshotSimulationProfile(w,'a','s','2026-12-28T00:00:00Z',draft,current);
 const next=snapshotSimulationProfile(captured,'a','s2','2026-12-28T00:01:00Z',draft,createSimulationSnapshotResult(456,2,10,1,true,false));
 assert.equal(captured.profiles.a.snapshots[0].result.gs.value,123);
 assert.equal(next.profiles.a.snapshots[0].result.gs.value,123);
 assert.equal(next.profiles.a.snapshots[1].result.gs.value,456);
 assert.equal(next.profiles.a.snapshots[0].rulesVersionId,'current');
 assert.equal(next.profiles.a.snapshots[1].result.gs.unknownCardGs,true);
 assert.deepEqual(next.profiles.a.snapshots[0].result.dps,{status:'not-recorded',reason:'no-frozen-scenario'});
 assert.throws(()=>{next.profiles.a.snapshots[0].result.gs.value=999;},TypeError);
 assert.ok(isSimulationWorkspace(JSON.parse(JSON.stringify(next)),x=>!!x&&typeof x.job==='string'));
});
test('unknown historical GS is null, zero is retained only for recorded coverage; legacy results remain missing',()=>{
 const empty=createSimulationSnapshotResult(0,0,10,0,false,false);
 assert.equal(empty.gs.value,null);
 const exactZero=createSimulationSnapshotResult(0,1,10,0,false,false);
 assert.equal(exactZero.gs.value,0);
 const w=saveSimulationProfile(createSimulationWorkspace(),'a','A','current',draft);
 const older=snapshotSimulationProfile(w,'a','old','2026-12-28T00:00:00Z',draft);
 assert.equal(older.profiles.a.snapshots[0].result,undefined);
 assert.ok(isSimulationWorkspace(JSON.parse(JSON.stringify(older)),x=>!!x&&typeof x.job==='string'));
 assert.throws(()=>createSimulationSnapshotResult(3,11,10,0,false,false),/Invalid/);
 assert.throws(()=>createSimulationSnapshotResult(Infinity,1,10,0,false,false),/Invalid/);
 assert.equal(isSimulationSnapshotResult({...empty,gs:{...empty.gs,value:0}}),false);
 const invalid=JSON.parse(JSON.stringify(older));invalid.profiles.a.snapshots[0].result={...empty,gs:{...empty.gs,scoredEquipment:99}};
 assert.equal(isSimulationWorkspace(invalid,x=>!!x&&typeof x.job==='string'),false);
});
