import test from 'node:test';import assert from 'node:assert/strict';
import {cardAbilities} from '../src/card-combat-score.ts';
import {simulateSharedV2NativeTimeline,dummyCardIds} from '../src/dummy-v2-engine.ts';
import {sharedRoleEventLedger} from '../src/shared-role-event-ledger.ts';
const card=(effect,level=1)=>({effect,level,hero:false,params:cardAbilities[dummyCardIds[effect]].levels[level-1]});
const cast=(id,skillId,time)=>({kind:'cast',id,skillId,time});
const hit=(id,castId,skillId,time,target=0,preCardDamage=100)=>({kind:'contact',id,castId,skillId,time,target,preCardDamage,critical:true});
const scene=(effects,events,extra={})=>({basis:'pre-card-model',modelVersion:'RC41-V2',duration:8,targetCount:2,radius:1,hurtGap:0,crit:100,critMultiplier:2,dotBonus:0,hpBonus:0,burnMultiplier:1,incomingDamage:0,playerHp:100,primaryHp:100,primaryBoss:false,rawGearCardFlee:0,playerMaxHp:100,catalogIds:effects.map(e=>dummyCardIds[e]),abilities:effects.map(e=>card(e)),events,...extra});
test('interleaved cutter and fan contacts share a single card ICD rather than resetting per skill',()=>{
 const events=[cast('c1','rolling_cutter',0),hit('h1','c1','rolling_cutter',0),cast('c2','fan_of_knives',.1),hit('h2','c2','fan_of_knives',.1),cast('c3','fan_of_knives',2),hit('h3','c3','fan_of_knives',2)];
 const result=sharedRoleEventLedger(scene(['firework'],events),[]);
 assert.equal(result.report.firework.activations,2);assert.equal(result.report.direct.hits,3);
 const fire=result.events.filter(e=>e.source==='firework');
 assert.deepEqual(fire.map(e=>e.observation.skillId),['rolling_cutter','fan_of_knives']);
 assert.deepEqual(fire.map(e=>e.observation.nativeEventId),['h1','h3']);
 assert.ok(fire.every(e=>Number.isInteger(e.observation.parentOrdinal)));
 assert.equal(result.all.knownDamage,Object.values(result.report).reduce((sum,r)=>sum+r.damage,0));
 assert.equal(result.all.dps,null);assert.equal(result.all.status,'unknown');
 assert.equal(new Set(result.ledger.events.map(e=>e.id)).size,result.ledger.events.length);
});
test('card 4678 and separate explicit thief talent damage never conflate or recursively trigger',()=>{
 const input=scene(['ambush'],[cast('c1','rolling_cutter',4),hit('h1','c1','rolling_cutter',4)]);
 const raw=simulateSharedV2NativeTimeline(input);
 const result=sharedRoleEventLedger(input,[],[{id:'amb1',sourceId:'talent:thief.2.ambush',parentNativeId:'h1',skillId:'rolling_cutter',target:1,time:4,amount:123,reference:'synthetic settled leaf',basis:'resolved-model-leaf'}]);
 const cardRows=result.ledger.events.filter(e=>e.effectId==='card:4678'),talent=result.ledger.events.filter(e=>e.effectId==='talent:thief.2.ambush');
 assert.ok(cardRows.length);assert.ok(cardRows.every(e=>e.formula?.status==='known'));assert.equal(talent.length,1);assert.equal(talent[0].amount,123);
 assert.equal(talent[0].parentId,'v2:0');assert.deepEqual(result.report,raw.report);
 assert.equal(result.all.knownDamage,raw.events.reduce((n,e)=>n+e.amount,0)+123);
});
test('shared burn ticks preserve each effect source and native parent contributors without duplicate amounts',()=>{
 const input=scene(['ifrit','areaBurn'],[cast('c1','rolling_cutter',0),hit('h1','c1','rolling_cutter',0),cast('c2','fan_of_knives',.3),hit('h2','c2','fan_of_knives',.3)]);
 const result=sharedRoleEventLedger(input,[]);assert.deepEqual(structuredClone(result),result);assert.deepEqual(JSON.parse(JSON.stringify(result)),result);const burn=result.events.filter(e=>['ifrit','areaBurn'].includes(e.source));
 assert.ok(burn.some(e=>e.source==='ifrit'));assert.ok(burn.some(e=>e.source==='areaBurn'));
 for(const tick of burn){
  const cs=tick.observation.contributors;
  assert.ok(cs?.length);assert.ok(Math.abs(cs.reduce((n,c)=>n+c.amount,0)-tick.amount)<1e-7);
  assert.ok(cs.every(c=>['h1','h2'].includes(c.nativeEventId)));
 }
 assert.ok(burn.some(e=>e.source==='ifrit'&&e.observation.contributors.length===2&&e.observation.skillId==='role:shared-burn'));
 assert.ok(result.ledger.events.some(e=>e.effectId==='card:4430'&&e.formula?.trace));assert.ok(result.ledger.events.some(e=>e.effectId==='card:4330'&&e.formula?.trace));
 const total=Object.values(result.report).reduce((n,e)=>n+e.damage,0);
 assert.ok(Math.abs(result.all.knownDamage-total)<1e-7);
});
test('reject unresolved or duplicate native identity; exact card matching; unknown talent not zero',()=>{
 const c=cast('c','rolling_cutter',0),h=hit('h','c','rolling_cutter',0);
 assert.throws(()=>simulateSharedV2NativeTimeline(scene([],[c,h,h])),/order or identity/);
 assert.throws(()=>simulateSharedV2NativeTimeline(scene([],[c,{...h,skillId:'fan_of_knives'}])),/cast parent/);
 assert.throws(()=>simulateSharedV2NativeTimeline(scene([],[c,{...h,preCardDamage:NaN}])),/contact/);
 const bad=scene(['ifrit'],[c,h]);bad.abilities[0]={...bad.abilities[0],params:{pct:99}};assert.throws(()=>sharedRoleEventLedger(bad,[]),/Unverified/);
 const result=sharedRoleEventLedger(scene([],[c,h]),[],[{id:'unknown',sourceId:'talent:thief.2.ambush',parentNativeId:'h',skillId:'rolling_cutter',target:1,time:0,amount:null,reference:'No settled amount',basis:'unknown'}]);
 assert.equal(result.all.knownDamage,100);assert.equal(result.all.dps,null);assert.equal(result.all.unknownEventIds.length,1);
});

test('an explicit native pre-card operand expands its true historical formula but bare amount does not',()=>{
 const c=cast('c','rolling_cutter',0),h=hit('h','c','rolling_cutter',0);
 const operand={sourceVersion:'0.28.31',sourceSha:'67556f4465a9351d0350f1ca3ec79c2de205be9114319307d5b4d7a85c9fd16b',baseComponent:50,factors:{power:2},unrounded:100,rounding:'nearest-min-one'};
 const a=sharedRoleEventLedger(scene([],[c,{...h,critical:false,operand}]),[]);
 assert.equal(a.ledger.events[0].formula?.value,100);assert.deepEqual(a.ledger.events[0].formula.trace.inputs.factors,{power:2});
 assert.equal(a.activationByDamageEvent['v2:0'],'cast:c');assert.equal(a.missingFormulaSources.length,0);
 const b=sharedRoleEventLedger(scene([],[c,h]),[]);
 assert.equal(b.ledger.events[0].formula,null);assert.equal(b.missingFormulaSources.length,1);
});
