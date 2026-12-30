import test from 'node:test';
import assert from 'node:assert/strict';
import {automaticEffectReference,classifyAutomaticEffect,EFFECT_V3_AUTO_IDS,EFFECT_V3_CURRENT_AUTO_IDS} from '../src/effect-v3-automatic-reference.ts';
import {EFFECT_V3_AUTO_STATIC_EXTRA_IDS,EFFECT_V3_AUTO_STATIC_COST_IDS} from '../src/effect-v3-automatic-static-extra.ts';
import {traceDummyV2} from '../src/dummy-v2-trace.ts';
import {cardAbilities} from '../src/card-combat-score.ts';
import {canonicalJson} from '../src/version-core.ts';
import catalog from '../public/data/catalog.json' with {type:'json'};
import skills from '../public/data/skills.json' with {type:'json'};
import {cardOptions} from '../src/card-loadout.ts';
import {runObservedSkillWithAutomaticReference} from '../src/effect-v3-observed-reference.ts';
import {runObservedSkillRun} from '../src/observed-skill-dummy.ts';

const c=(catalogId,level=6,slotId='c'+catalogId)=>({catalogId,level,slotId});
const all=EFFECT_V3_AUTO_STATIC_EXTRA_IDS.map(id=>c(id));
function fixture(cards=all,extra={}){
 const scene={modelId:'auto-static-fixture',job:'mage',skill:'rolling_cutter',level:1,mode:'raid',skillBonus:0,trial:false,signatureEnabled:false,burnCrit:false,unmodeledCards:cards.map(c=>'synthetic-'+c.catalogId),duration:6,gap:.5,targetCount:2,targetsHit:2,radius:1,hurtGap:0,crit:100,critMultiplier:2,dotBonus:0,hpBonus:0,burnMultiplier:1,incomingDamage:0,playerHp:80,primaryHp:90,primaryBoss:true,playerMaxHp:500,rawGearCardFlee:0,catalogIds:cards.map(c=>c.catalogId%1e6),abilities:[],direct:{basis:'measured-input-estimate',measuredCrit:200,overflow:0},...extra};
 const controls={trialId:'',hurtGap:'0',incomingDamage:'0',playerHp:String(scene.playerHp),primaryHp:String(scene.primaryHp),measured:scene.direct.basis==='measured-input-estimate'?String(scene.direct.measuredCrit):'',jerrySignature:'1'};
 const t=traceDummyV2(scene,controls);
 return {t,input:(model='jerry')=>({run:t.pair[model],ledger:t[model],cards,binding:'same-current-capture-selection'})};
}
const rows=(r,id,kind)=>r.rows.filter(x=>x.card.canonicalId===id&&x.detail.kind===kind);
test('static declaration plus first per-target count and RNG prerequisites, both models unchanged',()=>{
 const {t,input}=fixture(),before=canonicalJson(t);
 for(const model of ['jerry','reference']){
  const r=automaticEffectReference(input(model)),direct=t[model].events.filter(e=>e.effectId===null);
  assert.deepEqual(rows(r,4392,'static-turret-reference')[0].detail,{kind:'static-turret-reference',copies:1,perCard:3,registeredOrdinaryCap:15,baseCount:3,visualLimitPerSecond:4,nonDps:true});
  assert.deepEqual(rows(r,4686,'static-penalty-reference')[0].detail,{kind:'static-penalty-reference',mechanic:'skill-cooldown',registeredFraction:.08,baseOnlyFraction:.08,nonDps:true});
  const nightmare=rows(r,4590,'target-count-candidate');
  assert.equal(nightmare.length,1);assert.equal(nightmare[0].detail.targetId,'target:1');assert.equal(nightmare[0].detail.targetKind,'unknown');
  assert.equal(nightmare[0].detail.threshold,6);assert.equal(nightmare[0].detail.elapsedSeconds,2.5);
  assert.equal(nightmare[0].sourceEventId,direct.filter(e=>e.targetId==='target:1')[5].id);
  const poison=rows(r,27209,'target-count-candidate');
  assert.equal(poison.length,1);assert.equal(poison[0].detail.targetId,'target:0');assert.equal(poison[0].detail.threshold,5);
  assert.equal(poison[0].detail.elapsedSeconds,2);assert.equal(poison[0].sourceEventId,direct.filter(e=>e.targetId==='target:0')[4].id);
  for(const [id,target] of [[4674,'target:1'],[27360,'target:0']]){
   const candidates=rows(r,id,'roll-required-candidate');assert.equal(candidates.length,1);
   assert.equal(candidates[0].detail.targetId,target);assert.equal(candidates[0].detail.chance,cardAbilities[id].levels[5].chance);
   assert.equal(candidates[0].detail.requiresRoll,true);assert.equal(candidates[0].detail.eligibilityConfirmed,false);assert.equal(candidates[0].detail.readinessConfirmed,false);
  }
  assert.ok(r.rows.every(x=>!['damage','heal','state','spawn','control','modifier','mark','tick','actual-hit'].includes(x.detail.kind)));
  assert.equal(r.addedDamage,null);assert.deepEqual(r.v2Totals,{allDps:t.pair[model].allDps,primaryDps:t.pair[model].primaryDps});
 }
 assert.equal(canonicalJson(t),before);
});
test('distinct target counts, expiry boundary, short stream and boss-only nightmare/charm not invented',()=>{
 const boundary=automaticEffectReference(fixture([c(4590),c(27209)],{duration:12,gap:1.25,targetCount:2,targetsHit:2}).input());
   // Poison 5th same-target evaluation exactly 5s; nightmare 6th at 6.25s >6.
 assert.equal(rows(boundary,27209,'target-count-candidate').length,0);assert.equal(rows(boundary,4590,'target-count-candidate').length,0);
 const boss=automaticEffectReference(fixture([c(4590),c(4674)],{targetCount:1,targetsHit:1}).input());
 assert.equal(rows(boss,4590,'target-count-candidate').length,0);assert.equal(rows(boss,4674,'roll-required-candidate').length,0);
 const nonboss=automaticEffectReference(fixture([c(4590)],{primaryBoss:false}).input());
 assert.equal(rows(nonboss,4590,'target-count-candidate')[0].detail.targetKind,'primary-nonboss');
 const short=automaticEffectReference(fixture([c(27209)],{duration:1,gap:1}).input());
 assert.equal(rows(short,27209,'target-count-candidate').length,0);
});
test('same rank turret group base count once, mixed rank and S2/S8 effect unknown, no penalty effective under S8',()=>{
 const dup=automaticEffectReference(fixture([c(4392,6,'a'),c(4392,6,'b')]).input());
 assert.equal(rows(dup,4392,'static-turret-reference').length,1);
 assert.equal(rows(dup,4392,'static-turret-reference')[0].detail.baseCount,6);
 assert.ok(rows(dup,4392,'note').some(x=>x.detail.reason.includes('single grouped')));
 const mixed=automaticEffectReference(fixture([c(4392,1,'a'),c(4392,6,'b')]).input());
 assert.equal(rows(mixed,4392,'static-turret-reference').length,0);assert.equal(rows(mixed,4392,'note').filter(x=>x.status==='unknown').length,2);
 const sets=automaticEffectReference(fixture([c(4392),c(4674),c(4242),c(4686),c(4683),c(4685)]).input());
 assert.equal(rows(sets,4392,'static-turret-reference')[0].detail.baseCount,null);assert.equal(rows(sets,4392,'static-turret-reference')[0].status,'unknown');
 assert.equal(rows(sets,4674,'roll-required-candidate').length,0);
 assert.equal(rows(sets,4686,'static-penalty-reference')[0].detail.baseOnlyFraction,null);assert.equal(rows(sets,4686,'static-penalty-reference')[0].status,'unknown');
 const zero=automaticEffectReference(fixture(all,{job:'guillotine_cross',primaryBoss:false,direct:{basis:'model-input-estimate',baseBeforeSignature:0,bossFactor:1,overflow:0}}).input());
 assert.equal(zero.directStream.status,'incomplete');assert.equal(rows(zero,4392,'static-turret-reference')[0].detail.baseCount,3);
 assert.equal(rows(zero,4686,'static-penalty-reference')[0].detail.registeredFraction,.08);
 for(const id of [4590,27209,4674,27360])assert.ok(zero.rows.filter(r=>r.card.canonicalId===id).every(r=>r.status==='unknown'&&r.detail.kind==='note'));
});
test('current-only 22 prior routes; actual observed model/old five preserved, unsafe conditions manual',()=>{
 assert.equal(EFFECT_V3_AUTO_IDS.length,5);assert.deepEqual(EFFECT_V3_CURRENT_AUTO_IDS.slice(16,22),EFFECT_V3_AUTO_STATIC_EXTRA_IDS);assert.equal(new Set(EFFECT_V3_CURRENT_AUTO_IDS).size,EFFECT_V3_CURRENT_AUTO_IDS.length);
 for(const id of EFFECT_V3_AUTO_STATIC_EXTRA_IDS){assert.equal(classifyAutomaticEffect(id).status,'automatic-partial');assert.equal(classifyAutomaticEffect(id,1e6,'fixed-observed').status,'manual-required');}
 for(const id of [4354,27304,4145,4001])assert.notEqual(classifyAutomaticEffect(id).status,'automatic-partial');
 const ids=[...EFFECT_V3_AUTO_STATIC_EXTRA_IDS,...EFFECT_V3_AUTO_STATIC_COST_IDS,4988,4472],options=cardOptions(catalog.cards.filter(c=>ids.includes(c.id)),catalog.lapRules,'mage');
 const slots=ids.map(id=>({slotId:'slot-'+id,card:options.find(c=>c.card.id===id&&c.lap===1&&c.plus===0)}));
 const selected=Object.fromEntries(slots.map(s=>[s.slotId,s.card.key]));
 const scene={duration:6,gap:.5,targetCount:3,targetsHit:2,radius:1,hurtGap:0,incomingDamage:0,playerHp:100,primaryHp:1,primaryBoss:true,playerMaxHp:500,rawGearCardFlee:0,crit:100,critMultiplier:2,dotBonus:0,hpBonus:0,burnCrit:false,primaryNormal:40,primaryCritical:100,otherNormal:20,otherCritical:60};
 const input={binding:'same-current-capture-selection',catalog:skills,job:'mage',skillId:'firebolt',scene,slots,selected,cardStep:catalog.lapRules.cardStep,confirmed:true};
 const observed=runObservedSkillWithAutomaticReference(input,'jerry');
 assert.deepEqual(observed.value,runObservedSkillRun('jerry',skills,input.job,input.skillId,scene,slots.map(s=>s.card),input.cardStep,true));
 const ref=observed.references[0];for(const id of [...EFFECT_V3_AUTO_STATIC_EXTRA_IDS,...EFFECT_V3_AUTO_STATIC_COST_IDS]){assert.equal(ref.classification.find(x=>x.catalogId===id).status,'manual-required');assert.equal(ref.rows.filter(x=>x.card.canonicalId===id).length,0);}
 assert.equal(rows(ref,4988,'opening-immunity').length,1);assert.equal(rows(ref,4472,'counter-threshold').length,1);
});

test('two additional ongoing owner costs only, independent from hurt/regen/count and frozen observed',()=>{
 const ids=EFFECT_V3_AUTO_STATIC_COST_IDS, pair=ids.map(id=>c(id));
 assert.deepEqual(EFFECT_V3_CURRENT_AUTO_IDS.slice(22),ids);
 const {t,input}=fixture(pair),before=canonicalJson(t);
 for(const model of ['jerry','reference']){
  const r=automaticEffectReference(input(model));
  for(const [id,mechanic,fraction] of [[4683,'incoming-damage',.06],[4688,'natural-movement-regen',.5]]){
   const cost=rows(r,id,'static-penalty-reference');
   assert.equal(cost.length,1);assert.equal(cost[0].sourceEventId,null);
   assert.deepEqual(cost[0].detail,{kind:'static-penalty-reference',mechanic,registeredFraction:fraction,baseOnlyFraction:fraction,nonDps:true});
   assert.equal(classifyAutomaticEffect(id).status,'automatic-partial');
   assert.equal(classifyAutomaticEffect(id,1e6,'fixed-observed').status,'manual-required');
  }
  assert.ok(r.rows.every(x=>['static-penalty-reference','note'].includes(x.detail.kind)));
  assert.equal(r.addedDamage,null);assert.deepEqual(r.v2Totals,{allDps:t.pair[model].allDps,primaryDps:t.pair[model].primaryDps});
 }
 assert.equal(canonicalJson(t),before);
 const s8=automaticEffectReference(fixture([...pair,c(4686)]).input());
 for(const id of [4683,4688,4686]){
  const cost=rows(s8,id,'static-penalty-reference')[0];assert.equal(cost.detail.baseOnlyFraction,null);assert.equal(cost.status,'unknown');
 }
 const duplicate=automaticEffectReference(fixture([c(4688,6,'a'),c(4688,6,'b')]).input());
 assert.equal(rows(duplicate,4688,'static-penalty-reference').length,0);
 const zero=automaticEffectReference(fixture(pair,{job:'guillotine_cross',direct:{basis:'model-input-estimate',baseBeforeSignature:0,bossFactor:1,overflow:0}}).input());
 assert.equal(zero.directStream.status,'incomplete');assert.equal(rows(zero,4683,'static-penalty-reference')[0].detail.baseOnlyFraction,.06);
 assert.equal(rows(zero,4688,'static-penalty-reference')[0].detail.baseOnlyFraction,.5);
});
test('S2 exact distinct membership does not suppress same-rank turret copies',()=>{
 const same=automaticEffectReference(fixture([c(4392,6,'a'),c(4392,6,'b'),c(4392,6,'c')]).input());
 const turret=rows(same,4392,'static-turret-reference');
 assert.equal(turret.length,1);assert.equal(turret[0].status,'modeled');assert.equal(turret[0].detail.baseCount,9);assert.equal(same.addedDamage,null);
 const three=automaticEffectReference(fixture([c(4392),c(4674),c(4242)]).input());
 assert.equal(rows(three,4392,'static-turret-reference')[0].detail.baseCount,null);
 assert.equal(rows(three,4674,'roll-required-candidate').length,0);
 const mix=automaticEffectReference(fixture([c(4392,1,'a'),c(4392,6,'b')]).input());
 assert.equal(rows(mix,4392,'static-turret-reference').length,0);
 const alias=automaticEffectReference(fixture([c(4392),c(4641)]).input());
 assert.equal(rows(alias,4392,'static-turret-reference')[0]?.detail.baseCount,null);
});
