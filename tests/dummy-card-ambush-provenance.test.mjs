import test from 'node:test';
import assert from 'node:assert/strict';
import catalogue from '../public/data/catalog.json' with {type:'json'};
import {cardDamageSourceProvenance,sourceNames} from '../src/dummy-v2-labels.ts';
import {dummyCardIds,dummyCardAbility,previewDummyV2} from '../src/dummy-v2-engine.ts';
import {dummyCardIds as legacyIds} from '../src/loadout-training-dummy.ts';
import {traceDummyV2} from '../src/dummy-v2-trace.ts';
import {aggregateDamage} from '../src/damage-event-ledger.ts';
import {dummyModelEvidence} from '../src/dummy-model-evidence.ts';

const controls={trialId:'',hurtGap:'0',incomingDamage:'0',playerHp:'100',primaryHp:'100',measured:'100',jerrySignature:'1'};
function scene(catalogIds,crit=100){
 const abilities=catalogIds.map(id=>dummyCardAbility({card:catalogue.cards.find(c=>c.id===id),lap:1,plus:0},catalogue.lapRules.cardStep));
 assert.ok(abilities.every(Boolean));
 return {modelId:'ambush-provenance-fixture',job:'guillotine_cross',skill:'rolling_cutter',level:1,mode:'expedition',skillBonus:50,
  trial:false,signatureEnabled:false,burnCrit:false,unmodeledCards:[],duration:1,gap:2,targetCount:3,targetsHit:1,
  radius:1,hurtGap:0,crit,critMultiplier:2,dotBonus:0,hpBonus:0,burnMultiplier:1,incomingDamage:0,playerHp:100,primaryHp:100,
  primaryBoss:false,playerMaxHp:500,rawGearCardFlee:0,catalogIds,abilities,direct:{basis:'measured-input-estimate',measuredCrit:100,overflow:0}};
}
const source=(ledger,effectId)=>ledger.events.filter(e=>e.effectId===effectId);
const approx=(a,b)=>assert.ok(Math.abs(a-b)<1e-8, a+' != '+b);
test('model ambush and scythe labels are registered card origins, not talent or raw ID on the visible label',()=>{
 for(const key of ['ambush','scythe']){
  const p=cardDamageSourceProvenance[key];
  assert.equal(p.cardId,dummyCardIds[key]);assert.equal(p.cardName,catalogue.cards.find(c=>c.id===p.cardId).name);
  assert.equal(sourceNames[key],p.cardName+'・'+p.effectName);assert.doesNotMatch(sourceNames[key],/4678|4147|天賦/);
 }
 assert.equal(legacyIds.ambush,cardDamageSourceProvenance.ambush.cardId);
 assert.match(dummyModelEvidence([4678])[0],/傘蜥王卡片.*不是盜賊同名天賦.*尚未驗證/);
 assert.deepEqual(dummyModelEvidence([4147]),[]);
});
test('without the card, thief-lineage job and skill bonus do not create a card ambush event',()=>{
 const traced=traceDummyV2(scene([]),controls);
 for(const side of ['jerry','reference']){
  assert.equal(source(traced[side],null).length,1);
  assert.equal(source(traced[side],'ambush').length,0);
  assert.equal(traced.pair[side].report.ambush.damage,0);
 }
});
test('4678 adds one original-hit increment and per-neighbor splash, not another hit or activation',()=>{
 const input=scene([4678]),traced=traceDummyV2(input,controls);
 assert.deepEqual(traced.pair,previewDummyV2(input,controls));
 const p=input.abilities[0].params;
 for(const side of ['jerry','reference']){
  const l=traced[side],r=traced.pair[side].report,original=source(l,null);
  assert.equal(original.length,1);assert.equal(original[0].amount,100);
  const events=source(l,'ambush');assert.equal(events.length,3);assert.equal(r.ambush.activations,1);
  const increment=events.find(e=>e.targetId==='target:0');
  approx(increment.amount,100*(p.mult-1));assert.equal(increment.parentId,original[0].id);
  assert.equal(increment.formula.formulaKey,'dummy-v2:ambush:ambush-increment');
  assert.equal(events.filter(e=>e.targetId!=='target:0').length,2);
  for(const e of events.filter(e=>e.targetId!=='target:0')){
   approx(e.amount,100*p.mult*p.splash);assert.equal(e.parentId,original[0].id);
   assert.equal(e.formula.formulaKey,'dummy-v2:ambush:ambush-splash');
  }
  assert.equal(source(l,'scythe').length,0);
  approx(aggregateDamage(l).knownDamage,traced.pair[side].allDps);
 }
});
test('4678+4147 passes modified same original critical hit to scythe, not splash as extra triggering hits',()=>{
 const inputs=[scene([4147]),scene([4678,4147])],traces=inputs.map(s=>traceDummyV2(s,controls));
 traces.forEach((t,i)=>assert.deepEqual(t.pair,previewDummyV2(inputs[i],controls)));
 const a=inputs[1].abilities[0].params,b=inputs[1].abilities[1].params;
 for(const side of ['jerry','reference']){
  const [alone,both]=traces.map(t=>t[side]),single=source(alone,'scythe'),combined=source(both,'scythe');
  assert.equal(source(alone,'ambush').length,0);assert.equal(source(both,null).length,1);
  assert.equal(source(both,'ambush').length,3);
  assert.deepEqual(single.map(e=>e.targetId),['target:1','target:2']);
  assert.deepEqual(combined.map(e=>e.targetId),single.map(e=>e.targetId));
  assert.equal(traces[0].pair[side].report.scythe.activations,1);
  assert.equal(traces[1].pair[side].report.scythe.activations,1);
  // Both surrounding targets are the same radius from primary in V2.
  // No arbitrary A/B/C geometry or game parity is proven by this fixture.
  const boost=side==='reference'?1+b.xK:1;
  single.forEach(e=>approx(e.amount,100*b.pct*boost));
  combined.forEach((e,i)=>{approx(e.amount,100*a.mult*b.pct*boost);approx(e.amount,single[i].amount*a.mult);});
  assert.equal(combined.filter(e=>e.targetId==='target:0').length,0);
  approx(aggregateDamage(both).knownDamage,traces[1].pair[side].allDps);
  approx(aggregateDamage(both,'effect','main').knownDamage,traces[1].pair[side].primaryDps);
 }
});
