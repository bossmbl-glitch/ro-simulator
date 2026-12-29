import assert from 'node:assert/strict';
import {test} from 'node:test';
import catalog from '../public/data/catalog.json' with {type:'json'};
import {cardOptions} from '../src/card-loadout.ts';
import {INDEPENDENT_ADDITIONS_EXTENDED_IDS,extendedIndependentAdditionalDamage} from '../src/independent-additional-damage.ts';
import {explicitAdditionEvent,isolatedAdditionManifest,legalAdditionVersions,selectedAdditionCards,explicitExtendedAdditionEvent,extendedIsolatedAdditionManifest,legalExtendedAdditionVersions,selectedExtendedAdditionCards} from '../src/independent-addition-form.ts';
const options=cardOptions(catalog.cards,catalog.lapRules,'guillotine_cross'),step=catalog.lapRules.cardStep;
const selection=Object.fromEntries(INDEPENDENT_ADDITIONS_EXTENDED_IDS.map(id=>[id,id+':0:1']));
const cards=selectedExtendedAdditionCards(options,selection,step);
const basic={eventConfirmed:'yes',targetMode:'single',targetListConfirmed:'yes',targetId:'live-a',targetKind:'normal',distance:'1',alive:'yes'};
const kill=(time,id,frozen,roll)=>({...basic,kind:'kill',time,victimId:id,victimKind:'normal',ordinaryKill:'yes',frozen,roll});
const revive={...basic,kind:'revive',time:'3',firstRevival:'yes'};
const health={...basic,kind:'health-check',time:'7',hpAtCheck:'490',maxHp:'1000',readyBefore:'yes',playerOrigin:'yes',independentBurst:'yes',protectionResolved:'yes'};
const event=(draft,index)=>explicitExtendedAdditionEvent(draft,cards,index);
const legacyEvents=()=>[event(kill('1','dead-a','yes','.9'),1),event(kill('2','dead-b','no','0'),2),event(revive,3)];
test('4372 is opt-in exact ordinary catalogue registration, v1 helper still only allows prior three',()=>{
 const list=legalExtendedAdditionVersions(options,4372,step);
 assert.ok(list.length);assert.ok(list.every(c=>c.card.id===4372&&!c.card.raidVariant));
 assert.equal(new Set(list.map(c=>c.key)).size,list.length);
 assert.deepEqual(legalExtendedAdditionVersions([{...list[0],key:'bad'}],4372,step),[]);
 assert.deepEqual(legalAdditionVersions(options,4372,step),[]);
 assert.throws(()=>selectedAdditionCards(options,{4372:'4372:0:1'},step),/只允許/);
 assert.throws(()=>selectedExtendedAdditionCards(options,{4372:'4372:0:7'},step),/不合法/);
 assert.deepEqual(selectedExtendedAdditionCards(options,{},step),[]);
});
test('exact four-card manual form with explicit health check yields 1513 in v2, never shield damage',()=>{
 const events=[...legacyEvents(),event(health,4)];
 const input=extendedIsolatedAdditionManifest(cards,'10','100',events,true);
 const r=extendedIndependentAdditionalDamage(input);
 assert.equal(r.status,'subtotal',r.reason);assert.equal(r.subtotal,1513);assert.equal(r.v2Dps,null);assert.equal(r.fullDamage,null);
 assert.deepEqual(r.rows.map(r=>r.amount),[300,213,800,200]);
 assert.ok(r.notCounted.some(r=>r.cardId===4372&&r.kind==='shield'));
 assert.equal(r.manifestEvidence.events[3].checks['4372'].hpAtCheck,490);
 assert.throws(()=>isolatedAdditionManifest(cards,'10','100',events,true),/roster|Unregistered/);
});
test('4372 requires a health-check event and explicit HP, ready, player-origin, independent rule and protection confirmations',()=>{
 for(const [key,value,match] of [['hpAtCheck','',/當下 HP/],['maxHp','',/最大 HP/],['hpAtCheck','1001',/範圍/],['readyBefore','',/冷卻/],['playerOrigin','no',/效果中心/],['independentBurst','no',/獨立追加/],['protectionResolved','no',/競合/],['targetListConfirmed','',/完整/],['eventConfirmed','no',/明示/]]){
  assert.throws(()=>event({...health,[key]:value},1),match);
 }
 assert.throws(()=>extendedIsolatedAdditionManifest(cards,'10','100',legacyEvents(),true),/至少一筆/);
 assert.throws(()=>explicitAdditionEvent(health,cards,1),/明確事件類型/);
 assert.throws(()=>explicitExtendedAdditionEvent(health,cards.filter(c=>c.catalogId!==4372),1),/先選擇/);
});
test('health check with explicit not ready safely excludes, overlap rejects entire subtotal, selected version changes cannot reuse basis',()=>{
 const only=selectedExtendedAdditionCards(options,{4372:'4372:0:1'},step);
 const noReady=extendedIndependentAdditionalDamage(extendedIsolatedAdditionManifest(only,'10','100',[explicitExtendedAdditionEvent({...health,readyBefore:'no'},only,1)],true));
 assert.equal(noReady.status,'no-positive');assert.equal(noReady.subtotal,null);
 const overlap=extendedIndependentAdditionalDamage(extendedIsolatedAdditionManifest(cards,'10','100',[...legacyEvents(),event({...health,time:'4'},4)],true));
 assert.equal(overlap.status,'rejected');assert.match(overlap.reason,/Overlapping revival/);assert.equal(overlap.subtotal,null);
 const original=extendedIsolatedAdditionManifest(cards,'10','100',[...legacyEvents(),event(health,4)],true);
 const changed=selectedExtendedAdditionCards(options,{...selection,4372:'4372:0:6'},step);
 const reused=extendedIndependentAdditionalDamage({...original,cards:changed});assert.equal(reused.status,'rejected');assert.match(reused.reason,/basis/);
});
