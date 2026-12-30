import test from 'node:test';
import assert from 'node:assert/strict';
import talents from '../public/data/talents.json' with {type:'json'};
import {createCareer,encodeCareer} from '../src/talents.ts';
import {traceDummyV2Run} from '../src/dummy-v2-trace.ts';
import {cardAbilities} from '../src/card-combat-score.ts';
import {jerryV2AmbushCandidates as candidates} from '../src/jerry-v2-ambush-candidate-sidecar.ts';
const job='guillotine_cross',career=createCareer(talents,talents.jobs.find(j=>j.job===job));
career.builds.thief=Object.fromEntries(Object.entries({improve_dodge:5,stealth:5,hiding_cd:3,breath:2,hiding_dur:3,opportunist:3,caltrop_count:2,tough:3,instinct:3,ambush:1}).map(([k,v])=>['thief.2.'+k,v]));
const packedTalent=encodeCareer(talents,career);
const scene={modelId:'fixture',job,skill:'rolling_cutter',level:1,mode:'raid',skillBonus:0,trial:false,signatureEnabled:false,burnCrit:false,unmodeledCards:[],
 duration:3,gap:2,targetCount:3,targetsHit:2,radius:1.5,hurtGap:0,crit:100,critMultiplier:2,dotBonus:0,hpBonus:0,burnMultiplier:1,incomingDamage:0,
 playerHp:80,primaryHp:90,primaryBoss:false,playerMaxHp:500,rawGearCardFlee:0,catalogIds:[],abilities:[],direct:{basis:'measured-input-estimate',measuredCrit:200,overflow:0}};
const controls={trialId:'',hurtGap:'0',incomingDamage:'0',playerHp:'80',primaryHp:'90',measured:'200',jerrySignature:'1'};
const fixture=(overrides={},model='jerry')=>({...traceDummyV2Run({...scene,...overrides},controls,model),catalog:talents,job,packedTalent});
test('actual modeled critical parent IDs, ring geometry, raw direct-only sidecar; no recursive candidates',()=>{
 const f=fixture(),before=JSON.stringify(f),r=candidates(f);
 assert.equal(r.status,'model-candidate');assert.equal(r.candidateTriggers,4);assert.equal(r.candidateHits,6);assert.equal(r.rawTotal,360);assert.equal(r.firstCandidateTime,0);
 assert.deepEqual(r.events.map(e=>[e.parentTargetId,e.targetId]),[['target:0','target:1'],['target:0','target:2'],['target:1','target:0'],['target:0','target:1'],['target:0','target:2'],['target:1','target:0']]);
 for(const e of r.events){assert.equal(e.rawOperand,60);assert.equal(e.finalDamage,null);assert.equal(e.canTriggerSameTalent,false);assert.ok(f.ledger.events.some(x=>x.id===e.parentId));assert.equal(e.effectId,'talent:thief.2.ambush');}
 assert.equal(r.actualDamage,null);assert.equal(r.dps,null);assert.equal(r.percentOfTotal,null);assert.equal(r.historicalVerified,false);assert.equal(r.countsTowardDps,false);
 assert.equal(JSON.stringify(f),before);
});
test('no crit / single target / outside ring / reference model; only actual modeled flags',()=>{
 const non=candidates(fixture({crit:0}));assert.equal(non.candidateTriggers,0);assert.equal(non.candidateHits,0);
 const solo=candidates(fixture({targetCount:1,targetsHit:1}));assert.equal(solo.candidateTriggers,2);assert.equal(solo.candidateHits,0);
 const wide=candidates(fixture({radius:4}));assert.equal(wide.candidateHits,0);
 const ref=candidates(fixture({},'reference'));assert.equal(ref.candidateHits,6);assert.match(ref.modelVersion,/:reference$/);
});
test('card 4678 not talent and card modifiers do not become direct/recursive parents',()=>{
 const f=fixture({catalogIds:[4678],abilities:[{effect:'ambush',hero:false,level:1,params:cardAbilities[4678].levels[0]}]});
 assert.ok(f.ledger.events.some(e=>e.effectId==='ambush'));const r=candidates(f);assert.equal(r.rawTotal,360);
 assert.ok(r.events.every(e=>f.ledger.events.find(x=>x.id===e.parentId).effectId===null));
 const c=structuredClone(career);delete c.builds.thief['thief.2.ambush'];
 assert.equal(candidates({...f,packedTalent:encodeCareer(talents,c)}).status,'not-selected');
 assert.equal(candidates({...f,packedTalent:''}).status,'unknown');
});
test('missing, duplicated, mixed-version, tampered direct flags never emit partial candidates',()=>{
 const f=fixture();
 for(const events of [f.ledger.events.slice(1),[...f.ledger.events,f.ledger.events[0]],f.ledger.events.map((e,i)=>i?e:{...e,versionId:'other'}),
  f.ledger.events.map((e,i)=>i?e:{...e,formula:null}),f.ledger.events.map((e,i)=>i?e:{...e,formula:{...e.formula,trace:{...e.formula.trace,inputs:{...e.formula.trace.inputs,target:9}}}})]){
  const r=candidates({...f,ledger:{...f.ledger,events}});assert.equal(r.status,'unknown');assert.equal(r.rawTotal,null);assert.equal(r.events.length,0);
 }
});
