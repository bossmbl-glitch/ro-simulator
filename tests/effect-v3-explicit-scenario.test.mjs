import test from 'node:test';
import assert from 'node:assert/strict';
import {buildExplicitReferenceScenario,projectExplicitScenarioForEffect,EXPLICIT_SCENARIO_SCHEMA} from '../src/effect-v3-explicit-scenario.ts';
import {simulateEffectV3,EFFECT_V3_SCHEMA} from '../src/effect-v3-event-contract.ts';
import {simulateEffectV3CastBatch,EFFECT_V3_CAST_SCHEMA} from '../src/effect-v3-cast-batch.ts';
import {simulateEffectV3SurvivalBatch,EFFECT_V3_SURVIVAL_SCHEMA} from '../src/effect-v3-survival-batch.ts';
import {simulateEffectV3KillBatch,EFFECT_V3_KILL_SCHEMA} from '../src/effect-v3-kill-batch.ts';
import {simulateEffectV3FinalBatch,EFFECT_V3_FINAL_SCHEMA} from '../src/effect-v3-final-batch.ts';
const card=(id,level=1)=>({slotId:'card-'+id,catalogId:id,level});
const once=at=>({kind:'once',at});
const count=(firstAt,n,every)=>({kind:'count',firstAt,count:n,every});
const until=(firstAt,every)=>({kind:'until-end',firstAt,every});
const common=(id,schedule,kind,fields={},overrides)=>({id,schedule,template:{kind,fields},...(overrides?{overrides}:{})});
const exact=(id,schedule,canonicalId,event)=>({id,schedule,template:{kind:'exact',canonicalId,event}});
const request=(series,duration=30,actor='player',mode='ordinary')=>({schema:EXPLICIT_SCENARIO_SCHEMA,duration,actor,mode,series});
const build=(series,duration=30,actor='player',mode='ordinary')=>buildExplicitReferenceScenario(request(series,duration,actor,mode));
const target=(id,distance,kind='normal',alive=true)=>({id,distance,kind,alive});

test('explicit schedules only: once, counted and until-end; stable ties, synthetic kill IDs, override/omit and immutable result',()=>{
 const input=request([
  common('kills',count(2,3,2),'kill',{targetKind:'normal',cause:'ordinary',averageHit:100},[{index:2,fields:{targetKind:'elite'},omit:['averageHit']}]),
  common('casts',until(1,3),'cast',{skillId:'rolling_cutter'}),
  common('revive',once(4),'revive'),
 ],10);
 const before=structuredClone(input),p=buildExplicitReferenceScenario(input);
 assert.deepEqual(input,before);assert.equal(p.referenceOnly,true);assert.equal(p.source,'user-explicit-scenario');
 assert.deepEqual(p.events.map(e=>[e.id,e.time]),[
  ['scenario:start',0],['scenario:casts:1',1],['scenario:kills:1',2],['scenario:kills:2',4],['scenario:casts:2',4],['scenario:revive:1',4],['scenario:kills:3',6],['scenario:casts:3',7],
 ]);
 assert.ok(p.events.every(e=>e.evidence==='scenario'));assert.ok(Object.isFrozen(p.events[1].fields));
 const kills=p.events.filter(e=>e.kind==='kill');
 assert.equal(new Set(kills.map(e=>e.fields.targetId)).size,3);assert.ok(kills.every(e=>e.provenance.syntheticTargetId));
 assert.equal(kills[1].fields.targetKind,'elite');assert.equal(kills[1].fields.averageHit,undefined);
 assert.equal(kills[0].fields.rollByCard,undefined);assert.equal(p.events.find(e=>e.kind==='cast').fields.countsForNineLives,undefined);
 assert.equal(p.events.find(e=>e.kind==='revive').fields.hpBefore,undefined);
});

test('declared rates only: invalid duration, overlapping duplicate death/entity, forbidden observed payload and invalid operands fail closed',()=>{
 assert.throws(()=>build([common('x',count(1,3,5),'kill')],10),/extends beyond/);
 assert.throws(()=>build([common('x',until(1,0),'hurt')]),/interval/);
 assert.throws(()=>build([common('x',once(1),'kill'),common('x',once(2),'kill')]),/duplicate scenario series/);
 assert.throws(()=>build([common('x',count(1,2,1),'kill',{targetId:'same',targetKind:'normal'})]),/Duplicate explicit killed target/);
 assert.throws(()=>build([exact('x',count(1,2,1),4669,{kind:'spawn',source:4669,parentKillId:'scenario:k:1',entityId:'same'})]),/Duplicate explicit spawn/);
 assert.throws(()=>build([common('x',once(1),'hurt',{hpBefore:200,maxHp:100})]),/HP/);
 assert.throws(()=>build([common('x',once(1),'basic-hit',{rollByCard:{4134:1}})]),/map/);
 assert.throws(()=>build([exact('x',once(1),4144,{kind:'revive',evidence:'observed'})]),/Invalid exact/);
 assert.throws(()=>build([common('x',once(1),'revive',{evidence:'observed'})]),/Unknown scenario/);
 assert.throws(()=>build([common('x',once(1),'hurt',{averageHit:Infinity})]),/operand/);
});

test('core projection and entrypoint: one explicit revival, exact geometry only, conditional damage not V2 addition',()=>{
 const p=build([common('revive',once(5),'revive',{averageHit:100,geometryFor:4144,radiusTargets:[target('a',3)]})]);
 const projection=projectExplicitScenarioForEffect(p,4144);
 assert.equal(projection.batch,'core');assert.equal(projection.addedDamage,null);
 assert.deepEqual(projection.events.map(e=>e.kind),['start','revive']);
 const r=simulateEffectV3({schema:EFFECT_V3_SCHEMA,mode:p.mode,cards:[card(4144)],events:projection.events});
 assert.equal(r.rows.find(e=>e.detail.kind==='damage').detail.amount,800);
 const missing=build([common('x',once(2),'revive',{averageHit:100,geometryFor:4996,radiusTargets:[target('a',1)]})]);
 const q=projectExplicitScenarioForEffect(missing,4144);assert.equal(q.events[1].targets,undefined);
 const unknown=simulateEffectV3({schema:EFFECT_V3_SCHEMA,mode:q.mode,cards:[card(4144)],events:q.events});
 assert.ok(unknown.rows.some(e=>e.status==='unknown'));assert.ok(!unknown.rows.some(e=>e.detail.kind==='damage'));
});

test('counted kill assumptions reach cooldown reference with distinct IDs and no inferred death/cast',()=>{
 const p=build([common('kills',count(2,3,2),'kill',{targetKind:'elite',cause:'ordinary',cooldowns:{skillA:1}})]);
 const q=projectExplicitScenarioForEffect(p,4403);
 assert.equal(q.events.filter(e=>e.kind==='kill').length,3);assert.equal(q.events.filter(e=>e.kind==='cast').length,0);
 const r=simulateEffectV3({schema:EFFECT_V3_SCHEMA,mode:p.mode,cards:[card(4403)],events:q.events});
 assert.deepEqual(r.rows.filter(e=>e.detail.kind==='cooldown').map(e=>e.detail.appliedSeconds),[1,1,1]);
 const unknown=projectExplicitScenarioForEffect(build([common('k',once(1),'kill')]),4403);
 assert.equal(unknown.events.length,1);assert.match(unknown.omissions[0].reason,/target identity and kind/);
});

test('explicit skill cast and interval schedules preserve no fallback count or skill identity',()=>{
 const p=build([
  common('ready',once(8),'interval',{intervalSource:4145}),
  common('casts',count(9,9,1),'cast',{skillId:'rolling_cutter',cooldownBeforeEffect:14,countsForNineLives:true,canDouble:true}),
 ]);
 const a=projectExplicitScenarioForEffect(p,4145),b=projectExplicitScenarioForEffect(p,4131);
 const core=simulateEffectV3({schema:EFFECT_V3_SCHEMA,mode:p.mode,cards:[card(4145)],events:a.events});
 assert.equal(core.rows.find(e=>e.detail.kind==='cooldown').detail.appliedSeconds,7);
 const cast=simulateEffectV3CastBatch({schema:EFFECT_V3_CAST_SCHEMA,mode:p.mode,cards:[card(4131)],events:b.events});
 assert.equal(cast.rows.filter(e=>e.detail.kind==='guarantee-double'&&e.detail.guaranteed).length,1);
 assert.ok(b.events.every(e=>e.kind!=='interval'));
 const missing=projectExplicitScenarioForEffect(build([common('cast',once(1),'cast')]),4131);
 assert.equal(missing.events.length,1);assert.match(missing.omissions[0].reason,/skill ID/);
});

test('hurt and dodge are independent deliberate assumptions, optional HP/readiness remain absent',()=>{
 const p=build([
  common('hurt',once(1),'hurt',{confirmedHit:true,confirmedHpLoss:100,hpBefore:500,maxHp:1000}),
  common('dodge',once(2),'dodge',{successful:true,readyByCard:{4983:true},hpAtCheck:900,maxHp:1000}),
  common('dodge-unknown',once(3),'dodge'),
 ]);
 const core=projectExplicitScenarioForEffect(p,4363);
 const r=simulateEffectV3({schema:EFFECT_V3_SCHEMA,mode:p.mode,cards:[card(4363)],events:core.events});
 assert.ok(r.rows.some(e=>e.detail.kind==='survival'));
 const dodge=projectExplicitScenarioForEffect(p,4983);
 const d=simulateEffectV3SurvivalBatch({schema:EFFECT_V3_SURVIVAL_SCHEMA,mode:p.mode,cards:[card(4983)],events:dodge.events});
 assert.ok(d.rows.some(e=>e.eventId==='scenario:dodge:1'&&e.status==='modeled'));
 assert.ok(d.rows.some(e=>e.eventId==='scenario:dodge-unknown:1'&&e.status==='unknown'));
 assert.equal(dodge.events.find(e=>e.id==='scenario:dodge-unknown:1').readyBefore,undefined);
});

test('basic attack context and per-card rolls explicitly separate, no random skill assignment or V2 direct-hit inference',()=>{
 const p=build([common('basic',count(1,2,2),'basic-hit',{rollByCard:{4980:.01,4991:.2},
  learnedSkillIds:['rolling_cutter'],selectedSkillId:'rolling_cutter',skillDamageBeforeEffect:100})]);
 const doll=projectExplicitScenarioForEffect(p,4980),demon=projectExplicitScenarioForEffect(p,4991);
 assert.deepEqual(doll.events[1].rolls,{'4980':.01});assert.equal(demon.events[1].roll,.2);
 const r=simulateEffectV3CastBatch({schema:EFFECT_V3_CAST_SCHEMA,mode:p.mode,cards:[card(4980)],events:doll.events});
 assert.equal(r.rows.filter(e=>e.detail.kind==='proc-skill').length,2);
 const hero=projectExplicitScenarioForEffect(p,4430);
 assert.equal(hero.batch,null);assert.equal(hero.events.length,1);assert.equal(hero.addedDamage,null);
});

test('exact linked spawn and tick are deliberate separate events; projected only to designated card',()=>{
 const p=build([
  common('kill',once(1),'kill',{targetKind:'normal',cause:'ordinary',rollByCard:{4669:.01}}),
  exact('spawn',once(1),4669,{kind:'spawn',source:4669,entityId:'zone',parentKillId:'scenario:kill:1'}),
  exact('tick',once(1.5),4669,{kind:'tick',source:4669,entityId:'zone',averageHit:100,targets:[target('a',1)]}),
 ]);
 const q=projectExplicitScenarioForEffect(p,4669);
 assert.deepEqual(q.events.map(e=>e.kind),['start','kill','spawn','tick']);
 const r=simulateEffectV3KillBatch({schema:EFFECT_V3_KILL_SCHEMA,mode:p.mode,cards:[card(4669)],events:q.events});
 assert.equal(r.rows.find(e=>e.detail.kind==='damage').detail.amount,40);
 const other=projectExplicitScenarioForEffect(p,4681);
 assert.deepEqual(other.events.map(e=>e.kind),['start','kill']);
});

test('explicit geometry and basis routed to selected card only, caller eligibility absent remains omission',()=>{
 const p=build([common('hit',once(1),'hit',{targetId:'target',targetKind:'normal',damageBeforeEffect:100,geometryFor:4305,radiusTargets:[target('a',1)]})]);
 const q=projectExplicitScenarioForEffect(p,4305);
 assert.equal(q.events.length,1);assert.match(q.omissions[0].reason,/qualifying eligibility/);
 const explicit=build([common('hit',once(1),'hit',{targetId:'target',targetKind:'normal',eligible:true,geometryFor:4305,radiusTargets:[target('a',1)]})]);
 const a=projectExplicitScenarioForEffect(explicit,4305),b=projectExplicitScenarioForEffect(explicit,4367);
 assert.equal(a.events[1].explosionTargets.length,1);assert.equal(b.events[1].falconTargets,undefined);
});

test('player-only batch does not silently consume mercenary assumption; card-actor batches keep actor',()=>{
 const p=build([common('cast',once(1),'cast',{skillId:'rolling_cutter',countsForNineLives:true,canDouble:true}),common('hurt',once(2),'hurt',{confirmedHit:true})],30,'mercenary');
 const core=projectExplicitScenarioForEffect(p,4145),cast=projectExplicitScenarioForEffect(p,4131),insanity=projectExplicitScenarioForEffect(p,4683);
 assert.equal(core.events.length,1);assert.match(core.omissions[0].reason,/mercenary/);
 assert.equal(cast.events[1].actor,'mercenary');assert.equal(insanity.events[1].actor,'mercenary');
});

test('4001 explicit opening context and no inferred selection, unknown timing and tampered plan fail closed',()=>{
 const p=build([common('entry',once(0),'entry',{openingMode:'expedition',entryKind:'first',rebirth:10,roleJobId:'guillotine_cross'})]);
 const q=projectExplicitScenarioForEffect(p,4001);
 const r=simulateEffectV3FinalBatch({schema:EFFECT_V3_FINAL_SCHEMA,mode:p.mode,cards:[card(4001)],events:q.events});
 assert.equal(r.rows.find(e=>e.detail.kind==='opening-picks').detail.totalAdditionalPicks,2);
 assert.ok(!r.rows.some(e=>e.detail.kind==='opening-choice'));
 const bad=structuredClone(p);bad.events[1].evidence='observed';
 assert.throws(()=>projectExplicitScenarioForEffect(bad,4001),/tampered/);
 const duplicate=structuredClone(p);duplicate.events.push(structuredClone(duplicate.events[1]));
 assert.throws(()=>projectExplicitScenarioForEffect(duplicate,4001),/tampered/);
});

test('declared schedule provenance cannot silently change or omit a repeated event; exact actor remains explicit',()=>{
 const p=build([common('k',count(1,2,1),'kill',{targetKind:'elite',cause:'ordinary'})]);
 const wrongTime=structuredClone(p);wrongTime.events[2].time=2.5;
 assert.throws(()=>projectExplicitScenarioForEffect(wrongTime,4403),/schedule/);
 const incomplete=structuredClone(p);incomplete.events.pop();
 assert.throws(()=>projectExplicitScenarioForEffect(incomplete,4403),/scheduled scenario occurrence/);
 const merc=build([exact('cast',once(1),4131,{kind:'cast',skillId:'a',countsForNineLives:true,canDouble:true})],30,'mercenary');
 assert.equal(projectExplicitScenarioForEffect(merc,4131).events[1].actor,'mercenary');
});
