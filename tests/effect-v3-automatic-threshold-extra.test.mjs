import test from 'node:test';
import assert from 'node:assert/strict';
import {automaticEffectReference,classifyAutomaticEffect,EFFECT_V3_AUTO_IDS,EFFECT_V3_CURRENT_AUTO_IDS} from '../src/effect-v3-automatic-reference.ts';
import {EFFECT_V3_AUTO_EXTRA_IDS} from '../src/effect-v3-automatic-threshold-extra.ts';
import {traceDummyV2} from '../src/dummy-v2-trace.ts';
import {cardAbilities} from '../src/card-combat-score.ts';
import {canonicalJson} from '../src/version-core.ts';
import catalog from '../public/data/catalog.json' with {type:'json'};
import skills from '../public/data/skills.json' with {type:'json'};
import {cardOptions} from '../src/card-loadout.ts';
import {runObservedSkillWithAutomaticReference} from '../src/effect-v3-observed-reference.ts';
import {runObservedSkillRun} from '../src/observed-skill-dummy.ts';

const c=(catalogId,level=6,slotId='c'+catalogId)=>({catalogId,level,slotId});
const all=EFFECT_V3_AUTO_EXTRA_IDS.map(id=>c(id));
function fixture(cards=all,extra={}){
 const scene={modelId:'auto-extra-fixture',job:'mage',skill:'rolling_cutter',level:1,mode:'raid',skillBonus:0,trial:false,signatureEnabled:false,burnCrit:false,unmodeledCards:cards.map(c=>'synthetic-'+c.catalogId),duration:6,gap:.5,targetCount:2,targetsHit:2,radius:1,hurtGap:0,crit:100,critMultiplier:2,dotBonus:0,hpBonus:0,burnMultiplier:1,incomingDamage:0,playerHp:80,primaryHp:90,primaryBoss:true,playerMaxHp:500,rawGearCardFlee:0,catalogIds:cards.map(c=>c.catalogId%1e6),abilities:[],direct:{basis:'measured-input-estimate',measuredCrit:200,overflow:0},...extra};
 const controls={trialId:'',hurtGap:'0',incomingDamage:'0',playerHp:String(scene.playerHp),primaryHp:String(scene.primaryHp),measured:scene.direct.basis==='measured-input-estimate'?String(scene.direct.measuredCrit):'',jerrySignature:'1'};
 const t=traceDummyV2(scene,controls);
 return {t,input:(model='jerry')=>({run:t.pair[model],ledger:t[model],cards,binding:'same-current-capture-selection'})};
}
const rows=(r,id,kind)=>r.rows.filter(x=>x.card.canonicalId===id&&x.detail.kind===kind);
test('five new first count checkpoints only, actual source direct ordinal, exact displayed threshold, no DPS or subsequent cycles',()=>{
 const {t,input}=fixture(),before=canonicalJson(t);
 for(const model of ['jerry','reference']){
  const result=automaticEffectReference(input(model)),direct=t[model].events.filter(e=>e.effectId===null);
  for(const [id,n,source,mechanic] of [[27298,10,'display-crosschecked','rock-armor'],[4526,10,'registry','abyssal-surge'],[4582,8,'registry','laughing-quake'],[4592,6,'registry','death-roll'],[4698,20,'registry','drill']]){
   const r=rows(result,id,'first-counter-candidate');
   assert.equal(r.length,1);assert.equal(r[0].sourceEventId,direct[n-1].id);
   assert.equal(r[0].detail.threshold,n);assert.equal(r[0].detail.thresholdSource,source);assert.equal(r[0].detail.mechanic,mechanic);
   assert.equal(r[0].detail.directCount,n);assert.equal(r[0].status,'conditional-reference');assert.equal(r[0].detail.candidateEffectOnly,true);
  }
  assert.ok(result.rows.every(r=>!['damage','control','bite','modifier','cast','hit','kill'].includes(r.detail.kind)));
  assert.equal(result.addedDamage,null);assert.deepEqual(result.v2Totals,{allDps:t.pair[model].allDps,primaryDps:t.pair[model].primaryDps});
 }
 assert.equal(canonicalJson(t),before);
});
test('exact level chance, no roll/readiness or target inference; first candidate only',()=>{
 const {t,input}=fixture([c(4529,12)]);
 const result=automaticEffectReference(input()),r=rows(result,4529,'roll-required-candidate');
 assert.equal(r.length,1);assert.equal(r[0].sourceEventId,t.jerry.events.find(e=>e.effectId===null).id);
 assert.equal(r[0].detail.chance,cardAbilities[4529].levels[11].chance);
 assert.equal(r[0].detail.mechanic,'rampage');assert.equal(r[0].detail.requiresRoll,true);
 assert.equal(r[0].detail.eligibilityConfirmed,false);assert.equal(r[0].detail.readinessConfirmed,false);assert.equal(r[0].detail.targetKind,'primary-boss');
 assert.ok(rows(result,4529,'note').some(x=>x.detail.reason.includes('phase')));
});
test('partial stream, short stream, and duplicates fail closed; pair/S11 does not invent damage or bites',()=>{
 const short=automaticEffectReference(fixture(all,{duration:1,gap:1,targetCount:1,targetsHit:1}).input());
 for(const id of EFFECT_V3_AUTO_EXTRA_IDS.filter(id=>id!==4529)){
  assert.equal(rows(short,id,'first-counter-candidate').length,0);assert.ok(rows(short,id,'note').some(x=>x.detail.reason.includes('does not reach')));
 }
 const incomplete=automaticEffectReference(fixture(all,{job:'guillotine_cross',primaryBoss:false,direct:{basis:'model-input-estimate',baseBeforeSignature:0,bossFactor:1,overflow:0}}).input());
 assert.equal(incomplete.directStream.status,'incomplete');assert.ok(incomplete.rows.every(x=>x.status==='unknown'&&x.detail.kind==='note'));
 const duplicate=automaticEffectReference(fixture([c(4592,1,'a'),c(4592,6,'b')]).input());
 assert.equal(rows(duplicate,4592,'first-counter-candidate').length,0);
 assert.equal(rows(duplicate,4592,'note').length,2);
 const multi=automaticEffectReference(fixture([c(4526),c(4591),c(4592),c(4590)]).input());
 assert.equal(rows(multi,4526,'first-counter-candidate').length,1);assert.equal(rows(multi,4592,'first-counter-candidate').length,1);
 assert.ok(rows(multi,4592,'note').some(r=>r.detail.reason.includes('S11')));
 assert.ok(multi.rows.every(r=>!['damage','bite','repeat'].includes(r.detail.kind)));
});

test('current-only 16 routes; original fixed observed adapter still 5, actual observed totals unchanged',()=>{
 assert.equal(EFFECT_V3_AUTO_IDS.length,5);assert.deepEqual(EFFECT_V3_CURRENT_AUTO_IDS.slice(10,16),EFFECT_V3_AUTO_EXTRA_IDS);
 assert.equal(new Set(EFFECT_V3_CURRENT_AUTO_IDS).size,EFFECT_V3_CURRENT_AUTO_IDS.length);
 for(const id of EFFECT_V3_AUTO_EXTRA_IDS){
  assert.ok(EFFECT_V3_CURRENT_AUTO_IDS.includes(id));assert.equal(classifyAutomaticEffect(id).status,'automatic-partial');
  assert.equal(classifyAutomaticEffect(id,1e6,'fixed-observed').status,'manual-required');
 }
 assert.equal(classifyAutomaticEffect(4688,1e6,'fixed-observed').status,'manual-required');assert.equal(classifyAutomaticEffect(4354).status,'manual-required');
 const ids=[...EFFECT_V3_AUTO_EXTRA_IDS,4988,4472];
 const options=cardOptions(catalog.cards.filter(c=>ids.includes(c.id)),catalog.lapRules,'mage');
 const slots=ids.map(id=>({slotId:'slot-'+id,card:options.find(c=>c.card.id===id&&c.lap===1&&c.plus===0)}));
 const selected=Object.fromEntries(slots.map(s=>[s.slotId,s.card.key]));
 const scene={duration:6,gap:.5,targetCount:3,targetsHit:2,radius:1,hurtGap:0,incomingDamage:0,playerHp:100,primaryHp:1,primaryBoss:true,playerMaxHp:500,rawGearCardFlee:0,crit:100,critMultiplier:2,dotBonus:0,hpBonus:0,burnCrit:false,primaryNormal:40,primaryCritical:100,otherNormal:20,otherCritical:60};
 const input={binding:'same-current-capture-selection',catalog:skills,job:'mage',skillId:'firebolt',scene,slots,selected,cardStep:catalog.lapRules.cardStep,confirmed:true};
 const observed=runObservedSkillWithAutomaticReference(input,'jerry');
 assert.deepEqual(observed.value,runObservedSkillRun('jerry',skills,input.job,input.skillId,scene,slots.map(s=>s.card),input.cardStep,true));
 const ref=observed.references[0];for(const id of EFFECT_V3_AUTO_EXTRA_IDS){assert.equal(ref.classification.find(x=>x.catalogId===id).status,'manual-required');assert.equal(ref.rows.filter(x=>x.card.canonicalId===id).length,0);}
 assert.equal(rows(ref,4988,'opening-immunity').length,1);assert.equal(rows(ref,4472,'counter-threshold').length,1);
});
