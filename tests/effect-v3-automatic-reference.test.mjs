import test from 'node:test';
import assert from 'node:assert/strict';
import {automaticEffectReference,classifyAutomaticEffect,classifyAllAutomaticEffects,EFFECT_V3_AUTO_IDS} from '../src/effect-v3-automatic-reference.ts';
import {traceDummyV2} from '../src/dummy-v2-trace.ts';
import {cardAbilities} from '../src/card-combat-score.ts';
import {cardAbilityDetails} from '../src/card-abilities.ts';
import {canonicalJson} from '../src/version-core.ts';
const c=(catalogId,level=1,slotId='c'+catalogId)=>({catalogId,level,slotId});
const cards=[...EFFECT_V3_AUTO_IDS.map(id=>c(id)),c(4430)];
function fixture(selected=cards,extra={}){
 const ifrit=selected.filter(c=>c.catalogId===4430);
 const scene={modelId:'automatic-fixture',job:'mage',skill:'rolling_cutter',level:1,mode:'raid',skillBonus:0,trial:false,signatureEnabled:false,burnCrit:false,unmodeledCards:selected.filter(c=>c.catalogId!==4430).map(c=>'synthetic-'+c.catalogId),duration:6,gap:.5,targetCount:3,targetsHit:2,radius:1,hurtGap:0,crit:100,critMultiplier:2,dotBonus:0,hpBonus:0,burnMultiplier:1,incomingDamage:0,playerHp:80,primaryHp:1,primaryBoss:true,playerMaxHp:500,rawGearCardFlee:0,catalogIds:selected.map(c=>c.catalogId%1e6),abilities:ifrit.map(c=>({effect:'ifrit',hero:false,level:c.level,params:cardAbilities[c.catalogId].levels[c.level-1]})),direct:{basis:'measured-input-estimate',measuredCrit:200,overflow:0},...extra};
 const controls={trialId:'',hurtGap:'0',incomingDamage:'0',playerHp:String(scene.playerHp),primaryHp:String(scene.primaryHp),measured:scene.direct.basis==='measured-input-estimate'?String(scene.direct.measuredCrit):'',jerrySignature:'1'};
 const traced=traceDummyV2(scene,controls);
 const input=(model='jerry')=>({run:traced.pair[model],ledger:traced[model],cards:selected,binding:'same-current-capture-selection'});
 return {traced,input};
}
const rows=(r,id,kind)=>r.rows.filter(x=>x.card.canonicalId===id&&x.detail.kind===kind);

test('validated actual V2 positive direct stream, source IDs and both models; all reference effects non-damage',()=>{
 const {traced,input}=fixture();
 const frozen=canonicalJson(traced);
 for(const model of ['jerry','reference']){
  const result=automaticEffectReference(input(model));
  assert.equal(result.model,model);assert.equal(result.directStream.status,'complete');
  assert.equal(result.directStream.expectedTargetHitEvaluations,24);assert.equal(result.directStream.capturedPositiveHitCount,24);
  assert.equal(result.addedDamage,null);
  assert.deepEqual(result.v2Totals,{allDps:traced.pair[model].allDps,primaryDps:traced.pair[model].primaryDps});
  assert.equal(rows(result,4988,'opening-immunity')[0].status,'conditional-reference');
  assert.deepEqual(rows(result,4988,'opening-immunity')[0].detail,{kind:'opening-immunity',duration:10,from:0,modelWindowEnd:6,openingConfirmed:false,modeConfirmed:false,conditional:true,nonDps:true});
  assert.equal(rows(result,4134,'passive-rate')[0].detail.rate,.02);assert.equal(rows(result,4134,'passive-rate')[0].detail.alreadyInCardPanel,true);
  const direct=traced[model].events.filter(e=>e.effectId===null);
  const boss=direct.filter(e=>e.targetId==='target:0');
  assert.deepEqual(rows(result,4357,'boss-exclusion').map(x=>x.sourceEventId),boss.map(x=>x.id));
  assert.ok(rows(result,4357,'note').some(x=>x.status==='unknown'));
  const shock=rows(result,4472,'counter-threshold');
  assert.deepEqual(shock.map(x=>x.detail.directCount),[10]);assert.deepEqual(shock.map(x=>x.sourceEventId),[direct[9].id]);
  assert.ok(shock.every(x=>x.status==='conditional-reference'));
  const rock=rows(result,4458,'counter-threshold'),next=rows(result,4458,'counter-next-hit');
  assert.equal(rock.length,1);assert.equal(rock[0].sourceEventId,direct[9].id);
  assert.equal(next[0].sourceEventId,direct[10].id);assert.equal(next[0].detail.armedBy,direct[9].id);
  assert.ok(traced[model].events.some(e=>e.effectId==='ifrit'));
  assert.ok(result.rows.every(x=>!['damage','kill','cast','basic-hit','heal'].includes(x.detail.kind)));
  assert.ok(Object.isFrozen(result)&&Object.isFrozen(result.rows));
 }
 assert.equal(canonicalJson(traced),frozen);
});

test('zero direct evaluations omit contribution; no inferred counters even when effect is equipped',()=>{
 const {input}=fixture([c(4472),c(4458),c(4988)],{job:'guillotine_cross',primaryBoss:false,direct:{basis:'model-input-estimate',baseBeforeSignature:0,bossFactor:1,overflow:0}});
 const r=automaticEffectReference(input());
 assert.equal(r.directStream.status,'incomplete');assert.equal(r.directStream.capturedPositiveHitCount,0);assert.equal(r.directStream.expectedTargetHitEvaluations,24);
 assert.equal(rows(r,4472,'counter-threshold').length,0);assert.equal(rows(r,4458,'counter-next-hit').length,0);
 assert.equal(rows(r,4988,'opening-immunity').length,1);
 assert.ok(rows(r,4472,'note').every(x=>x.status==='unknown'));
});

test('secondary targets are not falsely typed normal, primary static HP not used to infer kills',()=>{
 const {input}=fixture([c(4357)],{primaryBoss:false,primaryHp:1});
 const r=automaticEffectReference(input());assert.equal(rows(r,4357,'boss-exclusion').length,0);
 assert.ok(rows(r,4357,'note').some(x=>x.status==='unknown'));
});

test('duplicate nonstacking immunity selects highest; ambiguous lifesteal/counter copies not summed',()=>{
 const selection=[c(4988,1,'a'),c(4988,12,'b'),c(4134,1,'c'),c(4134,6,'d'),c(4472,1,'e'),c(4472,12,'f')];
 const {input}=fixture(selection);
 const r=automaticEffectReference(input());
 assert.equal(rows(r,4988,'opening-immunity').length,1);assert.equal(rows(r,4988,'opening-immunity')[0].detail.duration,Math.max(cardAbilities[4988].levels[0].secs,cardAbilities[4988].levels[11].secs));
 assert.equal(rows(r,4988,'note').filter(x=>x.status==='excluded').length,1);
 assert.equal(rows(r,4134,'passive-rate').length,0);assert.equal(rows(r,4472,'counter-threshold').length,0);
});

test('mismatched source selection/version/ledger/positive direct provenance fail closed',()=>{
 const {traced,input}=fixture(),a=input();
 assert.throws(()=>automaticEffectReference({...a,binding:'historical-selection'}),/binding/);
 assert.throws(()=>automaticEffectReference({...a,cards:a.cards.slice().reverse()}),/binding/);
 assert.throws(()=>automaticEffectReference({...a,cards:a.cards.map(c=>c.catalogId===4430?{...c,level:2}:c)}),/level differs/);
 assert.throws(()=>automaticEffectReference({...a,ledger:traced.reference}),/identity/);
 assert.throws(()=>automaticEffectReference({...a,ledger:{...a.ledger,events:a.ledger.events.slice(0,-1)}}),/mismatch/);
 const first=a.ledger.events.findIndex(x=>x.effectId===null);
 const events=a.ledger.events.map((x,i)=>i===first?{...x,formula:null}:x);
 assert.throws(()=>automaticEffectReference({...a,ledger:{...a.ledger,events}}),/provenance/);
 assert.throws(()=>automaticEffectReference({...a,cards:a.cards.map(c=>c.catalogId===4988?{...c,catalogId:6004988,level:7}:c)}),/binding/);
});

test('all existing card registrations get explicit classification, V2 sources are not duplicated',()=>{
 const all=classifyAllAutomaticEffects();
 assert.equal(all.length,Object.keys(cardAbilityDetails).length);
 assert.ok(all.every(x=>x.reason.length&&x.required.length));
 assert.equal(classifyAutomaticEffect(4430).status,'already-v2');
 assert.equal(classifyAutomaticEffect(4978).status,'already-v2');
 assert.equal(classifyAutomaticEffect(4988).status,'automatic-partial');
 assert.equal(classifyAutomaticEffect(300009).status,'unsupported');
 assert.equal(classifyAutomaticEffect(4131).status,'manual-required');
 assert.ok(classifyAutomaticEffect(4131).required.some(x=>x.includes('cast')));
 assert.equal(classifyAutomaticEffect(300195).status,'manual-required');
 assert.ok(classifyAutomaticEffect(300195).required.some(x=>x.includes('timer')));
});

test('raid and expedition V2 model labels prove neither real opening nor game-mode eligibility',()=>{
 for(const mode of ['raid','expedition']){
  const {input}=fixture([c(4988)],{mode});
  const row=rows(automaticEffectReference(input()),4988,'opening-immunity')[0];
  assert.equal(row.status,'conditional-reference');
  assert.equal(row.detail.openingConfirmed,false);
  assert.equal(row.detail.modeConfirmed,false);
 }
});
