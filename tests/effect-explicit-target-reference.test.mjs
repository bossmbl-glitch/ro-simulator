import test from 'node:test';
import assert from 'node:assert/strict';
import {EXPLICIT_TARGET_REFERENCE_SCHEMA,replayExplicitTargets} from '../src/effect-explicit-target-reference.ts';
const card=(id,level=1,slotId=String(id))=>({catalogId:id,level,slotId});
const event=(kind,id,time,patch={})=>({kind,id,time,evidence:'scenario',...patch});
const t=(id,kind,x,y=0,alive=true)=>({id,kind,x,y,alive});
const snap=targets=>({complete:true,targets});
const sel=(targets,selectedIds,patch={})=>({origin:{x:0,y:0},geometryConfirmed:true,selectionConfirmed:true,snapshot:snap(targets),selectedIds,readyBefore:true,...patch});
const run=(cards,events,mode='ordinary')=>replayExplicitTargets({schema:EXPLICIT_TARGET_REFERENCE_SCHEMA,mode,cards,events:[event('start','start',0),...events]});
const rows=(r,kind)=>r.rows.filter(r=>r.status==='modeled'&&r.detail.kind===kind);
const close=(a,b)=>assert.ok(Math.abs(a-b)<1e-8,String(a)+' != '+String(b));
const linkHit=(id,time,targets,patch={})=>event('link-hit',id,time,{activationId:'link',targetId:'boss',eligible:true,readyBefore:true,activeIds:['boss','elite','near'],activeSelectionConfirmed:true,snapshot:snap(targets),damageBeforeLink:100,...patch});
const markHit=(id,time,targets,patch={})=>event('mark-hit',id,time,{activationId:'mark',targetId:'elite',eligible:true,markedBefore:true,snapshot:snap(targets),damageBeforeMark:100,critical:true,readyBefore:true,critFraction:.5,actualHitBasis:150,carry:{kind:'none-confirmed'},splash:{geometryConfirmed:true,selectionConfirmed:true,selectedIds:['normal','boss'],snapshot:snap(targets)},...patch});

test('energyLink validates priority groups independent of distance and never chooses boss vs elite or equal distance itself',()=>{
 const targets=[t('near','normal',.2),t('elite','elite',4),t('boss','boss',5),t('other','normal',1),t('far','boss',5.01),t('dead','boss',1,0,false)];
 const r=run([card(4374)],[event('link-select','unknown',.1,{selection:sel(targets,undefined,{selectionConfirmed:false})}),event('link-select','bad',.2,{selection:sel(targets,['near','other','boss'])}),event('link-select','link',1,{selection:sel(targets,['boss','elite','near'])}),linkHit('linked-hit',1.1,targets)]);
 const candidate=r.rows.find(x=>x.eventId==='unknown');assert.deepEqual(candidate.detail.priorityCandidates,['elite','boss']);assert.equal(candidate.status,'eligible');
 assert.ok(r.rows.some(x=>x.eventId==='bad'&&x.status==='unknown'));
 assert.deepEqual(rows(r,'selection')[0].detail.targets.map(x=>x.id),['boss','elite','near']);assert.deepEqual(rows(r,'damage').map(x=>x.detail.targetId),['elite','near']);close(rows(r,'damage')[0].detail.amount,49.7);
 // Different explicitly chosen same-priority boss/elite subset remains acceptable.
 const tie=[t('b1','boss',5),t('b2','boss',4),t('e1','elite',1),t('e2','elite',1)];
 for(const picked of [['b1','b2','e1'],['e2','e1','b2']]){
  const x=run([card(4374)],[event('link-select','link',1,{selection:sel(tie,picked)})]);assert.deepEqual(rows(x,'selection')[0].detail.targets.map(t=>t.id),picked);
 }
});
test('energyLink explicit currently linked IDs, alive target state, base and cooldown phase; no inferred membership or solo proc',()=>{
 const targets=[t('boss','boss',3),t('elite','elite',2),t('near','normal',1),t('new','normal',2)];
 const r=run([card(4374)],[event('link-select','initial',.2,{selection:sel(targets,['boss','elite','near'],{readyBefore:undefined})}),event('link-select','link',1,{selection:sel(targets,['boss','elite','near'])}),
 linkHit('missing-members',1.1,targets,{activeIds:undefined}),linkHit('new-target',1.2,targets,{activeIds:['boss','new']}),linkHit('solo',1.3,targets,{activeIds:['boss']}),
 linkHit('missing-ready',1.4,targets,{readyBefore:undefined}),linkHit('missing-base',1.5,targets,{damageBeforeLink:undefined}),linkHit('cooldown-uncertain',1.6,targets),linkHit('valid',1.7,targets,{activeIds:['boss','elite']}),linkHit('expired',5,targets)])
 assert.deepEqual(rows(r,'damage').map(x=>[x.eventId,x.detail.targetId]),[['valid','elite']]);
 for(const id of ['initial','missing-members','new-target','missing-ready','cooldown-uncertain','expired'])assert.ok(r.rows.some(x=>x.eventId===id&&x.status==='unknown'),id);
 assert.ok(r.rows.some(x=>x.eventId==='solo'&&x.status==='excluded'));assert.ok(r.rows.some(x=>x.eventId==='missing-base'&&x.status==='eligible'));
 const hero=run([card(4972,6)],[event('link-select','link',1,{selection:sel(targets,['boss','elite','near'])}),linkHit('hero',1.1,targets)]);
 close(rows(hero,'damage')[0].detail.amount,121.16);assert.equal(rows(hero,'damage')[0].catalogId,4972);
});
test('nightmare elite becomes eligible even when a boss exists; no automatic mark priority and normal cannot be forced',()=>{
 const targets=[t('elite','elite',2),t('boss','boss',3),t('normal','normal',4),t('far','elite',10.01)];
 const r=run([card(4485)],[event('mark-select','candidates',.1,{selection:sel(targets,undefined,{selectionConfirmed:false})}),event('mark-select','normal',.2,{selection:sel(targets,['normal'])}),
 event('mark-select','far',.3,{selection:sel(targets,['far'])}),event('mark-select','mark',1,{selection:sel(targets,['elite'])}),markHit('strike',1.1,targets,{critical:false})]);
 assert.deepEqual(rows(r,'selection')[0].detail.targets,[{id:'elite',kind:'elite',distance:2}]);
 assert.deepEqual(r.rows.find(x=>x.eventId==='candidates').detail.eligibleCandidates,['elite','boss']);
 assert.ok(r.rows.some(x=>x.eventId==='normal'&&x.status==='unknown'));assert.ok(r.rows.some(x=>x.eventId==='far'&&x.status==='excluded'));
 close(rows(r,'modifier')[0].detail.factor,1.25);close(rows(r,'modifier')[0].detail.incrementDamage,25);assert.equal(rows(r,'damage').length,0);
});
test('nightmare explicit actual critical basis independent of pre-mark increment, confirmed carry geometry and selected targets; no synthetic solo return',()=>{
 const targets=[t('elite','elite',2),t('boss','boss',3),t('normal','normal',4),t('other','normal',5)];
 const r=run([card(4485)],[event('mark-select','mark',1,{selection:sel(targets,['elite'])}),
 markHit('unknown-mark',1.01,targets,{markedBefore:undefined}),markHit('no-basis',1.1,targets,{actualHitBasis:undefined}),
 markHit('cd',1.2,targets),markHit('selected',1.6,targets,{carry:{kind:'confirmed',rawDamage:100,oldestTime:1.2},splash:{geometryConfirmed:true,selectionConfirmed:true,selectedIds:['normal'],snapshot:snap(targets)}}),
 markHit('expired-carry',2.2,targets,{carry:{kind:'confirmed',rawDamage:100,oldestTime:0}}),
 markHit('late',6,targets)]);
 assert.deepEqual(rows(r,'damage').map(x=>[x.eventId,x.detail.targetId]),[['selected','normal']]);
 close(rows(r,'damage')[0].detail.amount,(150+100*.667)*.4*(1+.5*3.46));close(rows(r,'modifier').find(x=>x.eventId==='selected').detail.resultDamage,125);
 assert.ok(r.rows.some(x=>x.eventId==='selected'&&x.detail.mechanic==='nightmare solo return'&&x.status==='eligible'));
 assert.ok(r.rows.some(x=>x.eventId==='unknown-mark'&&x.status==='unknown'));assert.ok(r.rows.some(x=>x.eventId==='cd'&&x.status==='unknown'));assert.ok(r.rows.some(x=>x.eventId==='expired-carry'&&x.status==='unknown'));assert.ok(r.rows.some(x=>x.eventId==='late'&&x.status==='unknown'));
});
test('nightmare pair activation requires exact explicit partner, and supplied splash geometry/selection fail closed',()=>{
 const targets=[t('elite','elite',2),t('normal','normal',4),t('boss','boss',3)];
 const cards=[card(4485,6),card(4407,6)];
 const unknown=run(cards,[event('mark-select','mark',1,{selection:sel(targets,['elite'])})]);assert.equal(rows(unknown,'selection').length,0);
 const paired=run(cards,[event('mark-select','mark',1,{selection:sel(targets,['elite']),pairActive:true}),markHit('pair-hit',7,targets,{critical:false})]);
 assert.equal(rows(paired,'selection')[0].detail.until,8);close(rows(paired,'modifier')[0].detail.factor,1.525);
 const missing=run([card(4485)],[event('mark-select','mark',1,{selection:sel(targets,['elite']),pairActive:true})]);assert.equal(rows(missing,'selection').length,0);
 const changed=run([card(4485)],[event('mark-select','mark',1,{selection:sel(targets,['elite'])}),markHit('changed',1.1,targets,{splash:{geometryConfirmed:true,selectionConfirmed:true,selectedIds:['normal'],snapshot:snap([t('elite','elite',2),t('normal','normal',5)])}})]);
 assert.equal(rows(changed,'damage').length,0);assert.ok(changed.rows.some(x=>x.detail.mechanic==='nightmare splash geometry'&&x.status==='unknown'));
 const noGeometry=run([card(4485)],[event('mark-select','mark',1,{selection:sel(targets,['elite'],{geometryConfirmed:false})})]);assert.equal(rows(noGeometry,'selection').length,0);
});
test('malformed coordinates, offsets, mixed hero, duplicates, incomplete snapshots and restricted scenes fail closed',()=>{
 const targets=[t('elite','elite',2),t('boss','boss',3),t('normal','normal',4)];
 const mixed=run([card(4374),card(4972),card(6_004_485)],[event('link-select','link',1,{selection:sel(targets,['boss','elite','normal'])})]);assert.equal(mixed.unresolved.length,3);assert.equal(mixed.rows.length,0);
 const incomplete=run([card(4374)],[event('link-select','link',1,{selection:sel(targets,['boss','elite','normal'],{snapshot:{complete:false,targets}})})]);assert.equal(rows(incomplete,'selection').length,0);
 const pvp=run([card(4485)],[event('mark-select','mark',1,{selection:sel(targets,['elite'])})],'pvp');assert.equal(rows(pvp,'selection').length,0);assert.equal(pvp.rows[0].status,'unknown');assert.equal(pvp.referenceOnly,true);assert.equal(pvp.rows[0].provenance.runtimeVerified,false);
 assert.throws(()=>run([card(4374)],[event('link-select','link',1,{selection:sel([t('bad','normal',NaN)],['bad'])})]),/Invalid/);
 assert.throws(()=>run([card(4374)],[event('link-select','link',1,{selection:sel(targets,['boss','boss'])})]),/Invalid/);
});
