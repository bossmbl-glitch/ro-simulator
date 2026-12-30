import assert from 'node:assert/strict';import {test} from 'node:test';
import {readFileSync} from 'node:fs';import {gunzipSync} from 'node:zlib';import {createHash} from 'node:crypto';
import index from '../public/data/game-releases/index.json' with {type:'json'};
import {JERRY_REFERENCE_CHECKPOINT as c,frozenJerryReference} from '../src/jerry-reference-checkpoint.ts';
import {createReferenceRoleMigrationGate as make,LEGACY_JERRY_ROLE_MODEL as legacy,FROZEN_JERRY_REFERENCE_DRAFT as target} from '../src/jerry-reference-role-migration.ts';
import {CURRENT_MODEL} from '../src/equipment-comparison.ts';
import {createSimulationWorkspace,saveSimulationProfile,snapshotSimulationProfile,createSimulationSnapshotResult} from '../src/simulation-workspace.ts';
const snapshot=frozenJerryReference(index);
const read=kind=>{const p=snapshot.packs[kind],raw=gunzipSync(readFileSync('public/data/game-releases/'+p.file));assert.equal(createHash('sha256').update(raw).digest('hex'),p.sha256);return JSON.parse(raw);};
const catalog=read('catalog'),mech=read('mechanics'),profession=read('profession');const originalData=JSON.stringify([catalog,mech,profession]);const gate=make(snapshot,catalog,mech,profession);
const draft={job:'guillotine_cross',lap:6,off:'shield',extra:{},selected:{'main:0':'4017:0:6'},locked:{'main:0':true},settings:{baselineCards:{'main:0':'4017:0:6'}},required:{'main:0':'4017:0:6'},preserve:['4017:0:6'],minimums:[],recordedSkillLevels:{guillotine_cross:{rolling_cutter:1}}};
const valid=v=>!!v&&typeof v==='object'&&typeof v.job==='string'&&typeof v.selected==='object';
const ws=()=>{let w=saveSimulationProfile(createSimulationWorkspace(),'source-role','Original synthetic',legacy,draft);w=snapshotSimulationProfile(w,'source-role','history-1','2026-12-30T00:00:00Z',draft,createSimulationSnapshotResult(100,1,1,0,false,false));w=saveSimulationProfile(w,'other-role','Other synthetic',legacy,{...draft,lap:5});return {...w,activeId:'other-role',unassignedDraft:{...draft,lap:4}}};
const req={sourceProfileId:'source-role',newProfileId:'new-reference',newName:'Reference copy',sourceSavedDraftConfirmed:true,targetModel:target,targetCheckpointId:c.id};
const confirm={confirmed:true,referenceOnly:true,acceptReview:true,sourceSavedDraftConfirmed:true};
const preview=(w,r=req)=>gate.preview(w,r,valid);
test('exact checkpoint and current model isolation; no future HANS or altered profession',()=>{
 assert.ok(gate);assert.equal(CURRENT_MODEL,legacy);assert.notEqual(target,CURRENT_MODEL);
 assert.equal(gate.source.calculatorAvailable,false);assert.equal(gate.source.runtimeVerified,false);
 assert.equal(make({...snapshot,version:'0.39.0'},catalog,mech,profession),null);
 const changed=structuredClone(profession);changed['public/data/talents.json'].sourceCommit='00000000';
 assert.equal(make(snapshot,catalog,mech,changed),null);assert.equal(JSON.stringify([catalog,mech,profession]),originalData);
});
test('pure additive clone: old active role, other profiles, snapshots, unassigned draft, inventory envelope all exact unchanged',()=>{
 const workspace=ws(),outer={inventoryJournal:{origin:'synthetic',state:{history:[1],bag:{'4017:0:6':2},occupied:{}}},owned:{'4017:0:6':2},raidRecipes:{r:1},cardPrices:{'4017:0:6':100},saves:[{draft}],gearFavorites:[{itemId:1101,version:'normal:4'}],characters:workspace};
 const before=JSON.stringify(outer),profileBefore=JSON.stringify(workspace.profiles['source-role']);
 const p=preview(workspace);assert.equal(p.audit.status,'ready-reference-clone');assert.equal(p.targetModel,target);
 const r=gate.prepareAdditiveClone(workspace,p,confirm,valid);assert.ok(r);
 assert.equal(JSON.stringify(outer),before);assert.equal(JSON.stringify(r.workspace.profiles['source-role']),profileBefore);
 assert.strictEqual(r.workspace.profiles['source-role'],workspace.profiles['source-role']);assert.strictEqual(r.workspace.profiles['other-role'],workspace.profiles['other-role']);assert.strictEqual(r.workspace.unassignedDraft,workspace.unassignedDraft);
 assert.equal(r.workspace.activeId,workspace.activeId);assert.equal(r.profile.rulesVersionId,target);assert.deepEqual(r.profile.snapshots,[]);assert.equal(JSON.stringify(r.profile.draft),JSON.stringify(workspace.profiles['source-role'].draft));assert.notStrictEqual(r.profile.draft,workspace.profiles['source-role'].draft);
 assert.equal(r.actualGs,null);assert.equal(r.dps,null);assert.equal(r.requiresNewCalculator,true);
 assert.equal(JSON.stringify({...outer,characters:workspace}),before);
 const after={...outer,characters:r.workspace};for(const k of Object.keys(outer).filter(k=>k!=='characters'))assert.strictEqual(after[k],outer[k]);
 assert.equal(gate.prepareAdditiveClone(r.workspace,p,confirm,valid),null);
});
test('audit all four schemes and review source keys without translating or applying formulas',()=>{
 const w=ws(),d={...draft,gearLoadout:{main:{itemId:1101,version:'normal:4',quality:4,refine:5,stars:1,affixes:[]}},statPlan:{mode:'synthetic'},weaponPlans:{scope:'full-v1',active:0,stored:[null,{...draft,selected:{'main:0':'4019:0:6'}},{...draft,gearLoadout:{'head-top':{itemId:18691,version:'raid:10:5',quality:4,refine:0,stars:0,affixes:[]}}},{...draft,recordedSkillLevels:{guillotine_cross:{unknown_skill:1}}}]}};
 const x={...w,profiles:{...w.profiles,'source-role':{...w.profiles['source-role'],draft:d}}};
 const p=preview(x);assert.equal(p.audit.checkedSchemes,4);assert.equal(p.audit.status,'needs-review');
 assert.ok(p.audit.issues.some(i=>i.path.includes('stored.2')&&i.reason.includes('地獄Ⅴ')));
 assert.ok(p.audit.issues.some(i=>i.path.includes('stored.3')&&i.reason.includes('技能')));
 assert.equal(gate.prepareAdditiveClone(x,p,{...confirm,acceptReview:false},valid),null);
 const r=gate.prepareAdditiveClone(x,p,confirm,valid);assert.ok(r);assert.equal(JSON.stringify(r.profile.draft),JSON.stringify(d));
 assert.equal(r.actualGs,null);assert.equal(r.model.calculatorAvailable,false);
});
test('block wrong source/version/slot/card, malformed schemes, stale preview and absent confirmation',()=>{
 const w=ws(),p=preview(w);
 for(const bad of [{targetCheckpointId:'future-hans'},{targetModel:legacy},{sourceSavedDraftConfirmed:false},{newProfileId:'source-role'},{newProfileId:'other-role'},{newProfileId:'123'},{sourceProfileId:'missing'}])assert.equal(preview(w,{...req,...bad}),null,JSON.stringify(bad));
 for(const bad of [{confirmed:false},{referenceOnly:false},{sourceSavedDraftConfirmed:false}])assert.equal(gate.prepareAdditiveClone(w,p,{...confirm,...bad},valid),null);
 assert.equal(gate.prepareAdditiveClone({...w,activeId:'source-role'},p,confirm,valid),null);
 assert.equal(gate.prepareAdditiveClone(w,{...p,sourceDraftJson:'{}'},confirm,valid),null);
 for(const patch of [{selected:{'main:0':'999999:0:6'}},{selected:{'armor:0':'4017:0:6'}},{selected:{'main:0':'4017:0'}},{job:'unknown'},{weaponPlans:{active:0,stored:[null,{...draft,selected:{'main:0':'999999:0:6'}},null,null]}}]){
  const x={...w,profiles:{...w.profiles,'source-role':{...w.profiles['source-role'],draft:{...draft,...patch}}}};
  const bad=preview(x);assert.equal(bad.audit.status,'blocked',JSON.stringify(patch));assert.equal(gate.prepareAdditiveClone(x,bad,confirm,valid),null);
 }
});

test('caller validator cannot mutate original objects, malformed proposals fail closed',()=>{
 const w=ws(),before=JSON.stringify(w);
 const callback=v=>{if(v&&typeof v==='object')v.job='mutated-only-clone';return true;};
 const p=gate.preview(w,req,callback);assert.ok(p);assert.equal(JSON.stringify(w),before);
 const r=gate.prepareAdditiveClone(w,p,confirm,callback);assert.ok(r);assert.equal(JSON.stringify(w),before);
 assert.equal(r.profile.draft.job,'guillotine_cross');
 assert.equal(gate.prepareAdditiveClone(w,null,confirm,valid),null);
 assert.equal(gate.prepareAdditiveClone(w,p,null,valid),null);
 const cycle={...w};cycle.unassignedDraft=cycle;assert.equal(gate.prepareAdditiveClone(cycle,p,confirm,valid),null);
});
