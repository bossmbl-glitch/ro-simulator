import test from 'node:test';
import assert from 'node:assert/strict';
import catalog from '../public/data/catalog.json' with {type:'json'};
import skills from '../public/data/skills.json' with {type:'json'};
import {cardOptions} from '../src/card-loadout.ts';
import {runObservedSkill} from '../src/observed-skill-dummy.ts';
import {runObservedSkillWithAutomaticReference as calculate} from '../src/effect-v3-observed-reference.ts';
import {canonicalJson} from '../src/version-core.ts';
const ids=[4988,4134,4357,4472,4458,4430];
const options=cardOptions(catalog.cards.filter(c=>ids.includes(c.id)),catalog.lapRules,'mage');
const slots=ids.map(id=>({slotId:'slot-'+id,card:options.find(c=>c.card.id===id&&c.lap===1&&c.plus===0)}));
const selected=Object.fromEntries(slots.map(s=>[s.slotId,s.card.key]));
const scene={duration:6,gap:.5,targetCount:3,targetsHit:2,radius:1,hurtGap:0,incomingDamage:0,playerHp:100,primaryHp:1,
 primaryBoss:true,playerMaxHp:500,rawGearCardFlee:0,crit:100,critMultiplier:2,dotBonus:0,hpBonus:0,burnCrit:false,
 primaryNormal:40,primaryCritical:100,otherNormal:20,otherCritical:60};
const input={binding:'same-current-capture-selection',catalog:skills,job:'mage',skillId:'firebolt',scene,slots,selected,cardStep:catalog.lapRules.cardStep,confirmed:true};
const rows=(ref,id,kind)=>ref.rows.filter(r=>r.card.canonicalId===id&&r.detail.kind===kind);
test('current actual catalog slot binding produces reference-only rows and unchanged observed model',()=>{
 const expected=runObservedSkill(skills,input.job,input.skillId,scene,slots.map(s=>s.card),input.cardStep,true);
 const capture=calculate(input,'compare');
 assert.deepEqual(capture.value,expected);
 for(const [i,ref] of capture.references.entries()){
  const run=i?capture.value.reference:capture.value.old;
  const direct=run.ledger.events.filter(e=>e.effectId===null);
  assert.equal(ref.directStream.status,'complete');
  assert.equal(ref.directStream.capturedPositiveHitCount,24);
  assert.equal(ref.addedDamage,null);
  assert.equal(ref.skillId,'firebolt');
  assert.ok(Object.isFrozen(ref.rows));
  assert.deepEqual(ref.v2Totals,{allDps:run.allDps,primaryDps:run.primaryDps});
  assert.equal(rows(ref,4988,'opening-immunity')[0].detail.modelWindowEnd,6);
  assert.equal(rows(ref,4988,'opening-immunity')[0].status,'conditional-reference');
  assert.equal(rows(ref,4988,'opening-immunity')[0].detail.openingConfirmed,false);
  assert.equal(rows(ref,4988,'opening-immunity')[0].detail.modeConfirmed,false);
  assert.equal(rows(ref,4134,'passive-rate')[0].detail.rate,.02);
  assert.deepEqual(rows(ref,4357,'boss-exclusion').map(r=>r.sourceEventId),direct.filter(e=>e.targetId==='target:0').map(e=>e.id));
  assert.deepEqual(rows(ref,4472,'counter-threshold').map(r=>r.sourceEventId),[direct[9].id]);
  assert.equal(rows(ref,4458,'counter-next-hit')[0].sourceEventId,direct[10].id);
  assert.ok(run.ledger.events.some(e=>e.effectId==='ifrit'));
  assert.ok(ref.rows.every(r=>!['damage','kill','cast','basic-hit','heal'].includes(r.detail.kind)));
  assert.equal(ref.classification.find(c=>c.catalogId===4430).status,'already-v2');
 }
 assert.equal(canonicalJson(capture.value),canonicalJson(expected));
});
test('single-side runs and no boss type do not fabricate boss or HP checks; parameter A/B is baseline V3 only',()=>{
 const result=calculate({...input,scene:{...scene,primaryBoss:false},comparison:'card-parameters'},'reference');
 assert.equal(result.references.length,1);
 const ref=result.references[0];
 assert.equal(rows(ref,4357,'boss-exclusion').length,0);
 assert.equal(rows(ref,4357,'note')[0].status,'unknown');
 assert.match(ref.sourceScope.join(' '),/No newer V3 parameters/);
 assert.equal(ref.sourceVersionId,result.value.result.ledger.versionId);
});
test('historical/mismatched slots, ranks, confirmation or skill rejected, no inferred adapter input',()=>{
 for(const bad of [
  {...input,binding:'historical'},
  {...input,confirmed:false},
  {...input,skillId:'rolling_cutter'},
  {...input,cardStep:100000},
  {...input,slots:[...slots.slice(0,-1)]},
  {...input,selected:{...selected,[slots[0].slotId]:'4988:0:2'}},
  {...input,slots:slots.map((s,i)=>i? s:{...s,card:{...s.card,lap:2}})},
  {...input,slots:slots.map((s,i)=>i? s:{...s,card:{...s.card,card:{...s.card.card,id:9994988}}})},
 ])assert.throws(()=>calculate(bad,'compare'));
 assert.throws(()=>calculate({value:runObservedSkill(skills,input.job,input.skillId,scene,[],input.cardStep,true)},'compare'));
});
test('mixed duplicate versions refuse priority, identical opening protection does not stack',()=>{
 const card=options.find(c=>c.card.id===4472&&c.lap===2&&c.plus===0);
 const duplicate={slotId:'extra',card};
 const ref=calculate({...input,slots:[...slots,duplicate],selected:{...selected,extra:card.key}},'jerry').references[0];
 assert.equal(rows(ref,4472,'counter-threshold').length,0);
 assert.equal(rows(ref,4472,'note').length,2);
 const identical=calculate({...input,slots:[...slots,{slotId:'extra',card:slots[0].card}],selected:{...selected,extra:slots[0].card.key}},'jerry').references[0];
 assert.equal(rows(identical,4988,'opening-immunity').length,1);
 assert.equal(rows(identical,4988,'note')[0].status,'excluded');
});
