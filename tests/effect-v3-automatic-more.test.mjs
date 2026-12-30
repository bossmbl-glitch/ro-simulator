import test from 'node:test';
import assert from 'node:assert/strict';
import {automaticEffectReference,classifyAutomaticEffect,EFFECT_V3_AUTO_IDS,EFFECT_V3_CURRENT_AUTO_IDS} from '../src/effect-v3-automatic-reference.ts';
import {EFFECT_V3_AUTO_MORE_IDS} from '../src/effect-v3-automatic-more.ts';
import {traceDummyV2} from '../src/dummy-v2-trace.ts';
import {cardAbilities} from '../src/card-combat-score.ts';
import {canonicalJson} from '../src/version-core.ts';
import catalog from '../public/data/catalog.json' with {type:'json'};
import skills from '../public/data/skills.json' with {type:'json'};
import {cardOptions} from '../src/card-loadout.ts';
import {runObservedSkillWithAutomaticReference} from '../src/effect-v3-observed-reference.ts';
import {runObservedSkillRun} from '../src/observed-skill-dummy.ts';
const c=(catalogId,level=6,slotId='c'+catalogId)=>({catalogId,level,slotId});
const all=EFFECT_V3_AUTO_MORE_IDS.map(id=>c(id));
function fixture(cards=all,extra={}){
 const abilities=cards.flatMap(c=>[4365,4975].includes(c.catalogId)?[{effect:'overload',hero:c.catalogId===4975,level:c.level,params:cardAbilities[c.catalogId].levels[c.level-1]}]:[]);
 const scene={modelId:'auto-more-fixture',job:'mage',skill:'rolling_cutter',level:1,mode:'raid',skillBonus:0,trial:false,signatureEnabled:false,burnCrit:false,unmodeledCards:cards.filter(c=>![4365,4975].includes(c.catalogId)).map(c=>'synthetic-'+c.catalogId),duration:6,gap:.5,targetCount:2,targetsHit:2,radius:1,hurtGap:0,crit:100,critMultiplier:2,dotBonus:0,hpBonus:0,burnMultiplier:1,incomingDamage:0,playerHp:80,primaryHp:90,primaryBoss:true,playerMaxHp:500,rawGearCardFlee:0,catalogIds:cards.map(c=>c.catalogId%1e6),abilities,direct:{basis:'measured-input-estimate',measuredCrit:200,overflow:0},...extra};
 const controls={trialId:'',hurtGap:'0',incomingDamage:'0',playerHp:String(scene.playerHp),primaryHp:String(scene.primaryHp),measured:scene.direct.basis==='measured-input-estimate'?String(scene.direct.measuredCrit):'',jerrySignature:'1'};
 const t=traceDummyV2(scene,controls);
 const input=(model='jerry')=>({run:t.pair[model],ledger:t[model],cards,binding:'same-current-capture-selection'});
 return {t,input};
}
const rows=(r,id,kind)=>r.rows.filter(x=>x.card.canonicalId===id&&x.detail.kind===kind);
test('three first count checkpoints only, no later reset/damage, both V2 models unchanged',()=>{
 const {t,input}=fixture(),before=canonicalJson(t);
 for(const model of ['jerry','reference']){
  const result=automaticEffectReference(input(model));
  const direct=t[model].events.filter(x=>x.effectId===null);
  for(const [id,n,source] of [[4367,8,'registry'],[300272,12,'registry'],[300148,8,'display-crosschecked']]){
   const candidates=rows(result,id,'first-counter-candidate');assert.equal(candidates.length,1);
   assert.equal(candidates[0].sourceEventId,direct[n-1].id);assert.equal(candidates[0].detail.threshold,n);
   assert.equal(candidates[0].detail.thresholdSource,source);assert.equal(candidates[0].status,'conditional-reference');
   assert.equal(candidates[0].detail.candidateEffectOnly,true);
  }
  assert.equal(result.addedDamage,null);assert.deepEqual(result.v2Totals,{allDps:t.pair[model].allDps,primaryDps:t.pair[model].primaryDps});
  assert.ok(result.rows.every(x=>!['hit','damage','cast','basic-hit','kill','proc','roll'].includes(x.detail.kind)));
 }
 assert.equal(canonicalJson(t),before);
});
test('falcon exact ordinary 4365 setN, hero alias/duplicate never default',()=>{
 const {t,input}=fixture([c(4367,6),c(4365,8)]);
 const result=automaticEffectReference(input()),candidate=rows(result,4367,'first-counter-candidate')[0];
 assert.equal(candidate.detail.threshold,6);assert.equal(candidate.detail.thresholdSource,'exact-set-registry');
 assert.equal(candidate.detail.relatedPartner.catalogId,4365);assert.equal(candidate.detail.relatedPartner.level,8);
 assert.deepEqual(candidate.detail.distanceCap,{value:cardAbilities[4367].levels[5].setMax,source:'setMax'});
 assert.deepEqual(candidate.detail.falconHitOverload,{stacks:1,targetPartner:{catalogId:4365,level:8,slotId:candidate.detail.relatedPartner.slotId},status:'rule-only'});
 assert.equal(result.addedDamage,null);assert.deepEqual(result.v2Totals,{allDps:t.pair.jerry.allDps,primaryDps:t.pair.jerry.primaryDps});
 const plain=rows(automaticEffectReference(fixture([c(4367,6)]).input()),4367,'first-counter-candidate')[0];
 assert.deepEqual(plain.detail.distanceCap,{value:cardAbilities[4367].levels[5].max,source:'max'});
 assert.equal(plain.detail.falconHitOverload,undefined);

 assert.equal(candidate.sourceEventId,t.jerry.events.filter(x=>x.effectId===null)[5].id);
 for(const cards of [[c(4367),c(4975)],[c(4367),c(4365,1,'p1'),c(4365,6,'p2')],[c(4367,1,'s1'),c(4367,6,'s2')]]){
  const r=automaticEffectReference(fixture(cards).input());
  assert.equal(rows(r,4367,'first-counter-candidate').length,0);assert.ok(rows(r,4367,'note').some(x=>x.status==='unknown'));
 }
});
test('RNG candidate exact chance and unknown readiness/eligibility, boss-only freeze excluded',()=>{
 const {t,input}=fixture([c(4305,8),c(4318,6)]);
 const r=automaticEffectReference(input()),direct=t.jerry.events.filter(x=>x.effectId===null);
 const explosion=rows(r,4305,'roll-required-candidate')[0],freeze=rows(r,4318,'roll-required-candidate')[0];
 assert.equal(explosion.sourceEventId,direct[0].id);assert.equal(explosion.detail.targetKind,'primary-boss');
 assert.equal(explosion.detail.chance,cardAbilities[4305].levels[7].chance);
 assert.equal(freeze.sourceEventId,direct[1].id);assert.equal(freeze.detail.targetKind,'unknown');
 assert.equal(freeze.detail.chance,cardAbilities[4318].levels[5].chance);
 for(const x of [explosion,freeze]){
  assert.equal(x.detail.requiresRoll,true);assert.equal(x.detail.eligibilityConfirmed,false);assert.equal(x.detail.readinessConfirmed,false);
  assert.equal(x.status,'conditional-reference');assert.equal(rows(r,x.card.canonicalId,'roll-required-candidate').length,1);
 }
 const boss=automaticEffectReference(fixture([c(4318)],{targetCount:1,targetsHit:1,primaryBoss:true}).input());
 assert.equal(rows(boss,4318,'roll-required-candidate').length,0);assert.ok(rows(boss,4318,'note').some(x=>x.status==='excluded'));
 const nonboss=automaticEffectReference(fixture([c(4318)],{primaryBoss:false}).input());
 assert.equal(rows(nonboss,4318,'roll-required-candidate')[0].detail.targetKind,'primary-nonboss');
});
test('short or incomplete direct stream never invents threshold or RNG opportunities',()=>{
 const short=automaticEffectReference(fixture(all,{duration:1,gap:1,targetCount:1,targetsHit:1}).input());
 for(const id of [4367,300272,300148]){
  assert.equal(rows(short,id,'first-counter-candidate').length,0);assert.ok(rows(short,id,'note').some(x=>x.detail.reason.includes('does not reach')));
 }
 const incomplete=automaticEffectReference(fixture(all,{job:'guillotine_cross',primaryBoss:false,direct:{basis:'model-input-estimate',baseBeforeSignature:0,bossFactor:1,overflow:0}}).input());
 assert.equal(incomplete.directStream.status,'incomplete');assert.ok(incomplete.rows.every(x=>x.status==='unknown'&&x.detail.kind==='note'));
});
test('only current V2 upgrades classifications; observed existing five fixed and unsupported unchanged',()=>{
 assert.equal(EFFECT_V3_AUTO_IDS.length,5);assert.deepEqual(EFFECT_V3_CURRENT_AUTO_IDS.slice(0,10),[...EFFECT_V3_AUTO_IDS,...EFFECT_V3_AUTO_MORE_IDS]);
 for(const id of EFFECT_V3_AUTO_MORE_IDS){
  assert.ok(EFFECT_V3_CURRENT_AUTO_IDS.includes(id));assert.equal(classifyAutomaticEffect(id).status,'automatic-partial');
  assert.equal(classifyAutomaticEffect(id,1e6,'fixed-observed').status,'manual-required');
 }
 assert.equal(classifyAutomaticEffect(4430).status,'already-v2');assert.equal(classifyAutomaticEffect(300009).status,'unsupported');assert.equal(classifyAutomaticEffect(27298,1e6,'fixed-observed').status,'manual-required');
 const ids=[...EFFECT_V3_AUTO_MORE_IDS,4988,4472];
 const options=cardOptions(catalog.cards.filter(c=>ids.includes(c.id)),catalog.lapRules,'mage');
 const slots=ids.map(id=>({slotId:'slot-'+id,card:options.find(c=>c.card.id===id&&c.lap===1&&c.plus===0)}));
 const selected=Object.fromEntries(slots.map(s=>[s.slotId,s.card.key]));
 const scene={duration:6,gap:.5,targetCount:3,targetsHit:2,radius:1,hurtGap:0,incomingDamage:0,playerHp:100,primaryHp:1,primaryBoss:true,playerMaxHp:500,rawGearCardFlee:0,crit:100,critMultiplier:2,dotBonus:0,hpBonus:0,burnCrit:false,primaryNormal:40,primaryCritical:100,otherNormal:20,otherCritical:60};
 const input={binding:'same-current-capture-selection',catalog:skills,job:'mage',skillId:'firebolt',scene,slots,selected,cardStep:catalog.lapRules.cardStep,confirmed:true};
 const observed=runObservedSkillWithAutomaticReference(input,'jerry');
 const expected=runObservedSkillRun('jerry',skills,input.job,input.skillId,scene,slots.map(s=>s.card),input.cardStep,true);
 assert.deepEqual(observed.value,expected);
 const ref=observed.references[0];
 for(const id of EFFECT_V3_AUTO_MORE_IDS){assert.equal(ref.classification.find(x=>x.catalogId===id).status,'manual-required');assert.equal(ref.rows.filter(x=>x.card.canonicalId===id).length,0);}
 assert.equal(rows(ref,4988,'opening-immunity').length,1);assert.equal(rows(ref,4472,'counter-threshold').length,1);
});
