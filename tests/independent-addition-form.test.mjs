import assert from 'node:assert/strict';
import {test} from 'node:test';
import catalog from '../public/data/catalog.json' with {type:'json'};
import {cardOptions} from '../src/card-loadout.ts';
import {INDEPENDENT_ADDITIONS_IDS,independentAdditionalDamage} from '../src/independent-additional-damage.ts';
import {explicitAdditionEvent,isolatedAdditionManifest,legalAdditionVersions,selectedAdditionCards} from '../src/independent-addition-form.ts';
const options=cardOptions(catalog.cards,catalog.lapRules,'guillotine_cross'),step=catalog.lapRules.cardStep;
const selection=Object.fromEntries(INDEPENDENT_ADDITIONS_IDS.map(id=>[id,id+':0:1']));
const cards=selectedAdditionCards(options,selection,step);
const basic={eventConfirmed:'yes',targetMode:'single',targetListConfirmed:'yes',targetId:'live-a',targetKind:'normal',distance:'1',alive:'yes'};
const kill=(time,id,frozen,roll)=>({...basic,kind:'kill',time,victimId:id,victimKind:'normal',ordinaryKill:'yes',frozen,roll});
const revive={...basic,kind:'revive',time:'3',firstRevival:'yes'};
const event=(draft,index)=>explicitAdditionEvent(draft,cards,index);
test('actual catalogue only exact legal ordinary ranks, no implicit current-role selections',()=>{
 for(const id of INDEPENDENT_ADDITIONS_IDS){
  const list=legalAdditionVersions(options,id,step);assert.ok(list.length);
  assert.ok(list.every(c=>c.card.id===id&&!c.card.raidVariant));
  assert.equal(new Set(list.map(c=>c.key)).size,list.length);
  const valid=list[0],fake={...valid,key:'invalid'};
  assert.deepEqual(legalAdditionVersions([fake],id,step),[]);
 }
 assert.deepEqual(selectedAdditionCards(options,{},step),[]);
 assert.throws(()=>selectedAdditionCards(options,{4318:'4318:0:7'},step),/不合法/);
 assert.throws(()=>selectedAdditionCards(options,{4995:'4995:0:1'},step),/只允許/);
});
test('manual form builds one single explicit manifest and exact 1313 subtotal',()=>{
 const events=[event(kill('1','dead-a','yes','.9'),1),event(kill('2','dead-b','no','0'),2),event(revive,3)];
 assert.equal(events.length,3);assert.equal(events[0].kind,'kill');assert.equal(events[0].originId,'dead-a');
 const scenario=isolatedAdditionManifest(cards,'10','100',events,true),r=independentAdditionalDamage(scenario);
 assert.equal(r.status,'subtotal',r.reason);assert.equal(r.subtotal,1313);assert.equal(r.v2Dps,null);assert.equal(r.fullDamage,null);
 assert.deepEqual(r.rows.map(r=>r.amount),[300,213,800]);
});
test('missing event fields, target state, explicit context, basis or confirmation never create a calculable scenario',()=>{
 for(const [draft,match] of [
  [{...kill('1','dead-a','yes',''),roll:''},/擲值/],
  [{...kill('1','dead-a','','0')},/冰凍/],
  [{...kill('1','dead-a','yes','0'),eventConfirmed:''},/確認/],
  [{...kill('1','dead-a','yes','0'),targetListConfirmed:''},/完整/],
  [{...kill('1','dead-a','yes','0'),alive:''},/存活/],
  [{...kill('1','dead-a','yes','0'),time:''},/時點/],
  [{...revive,firstRevival:'no'},/首次復活/],
 ])assert.throws(()=>event(draft,1),match);
 const events=[event(kill('1','dead-a','yes','.9'),1)];
 assert.throws(()=>isolatedAdditionManifest(cards,'10','',events,true),/平均命中/);
 assert.throws(()=>isolatedAdditionManifest(cards,'','100',events,true),/測試時間/);
 assert.throws(()=>isolatedAdditionManifest(cards,'10','100',events,false),/核對/);
 assert.throws(()=>isolatedAdditionManifest(cards,'10','100',[],true),/至少/);
});
test('overlap rejects all, old events cannot be reused after changed isolated selection',()=>{
 const events=[event(kill('1','dead-a','yes','0'),1)],r=independentAdditionalDamage(isolatedAdditionManifest(cards,'10','100',events,true));
 assert.equal(r.status,'rejected');assert.match(r.reason,/Overlapping/);assert.equal(r.subtotal,null);
 const changed=selectedAdditionCards(options,{4318:selection[4318]},step);
 const reused=independentAdditionalDamage(isolatedAdditionManifest(changed,'10','100',events,true));
 assert.equal(reused.status,'rejected');assert.match(reused.reason,/undeclared/);
});
