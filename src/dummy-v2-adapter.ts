import {cardAbilities} from './card-combat-score.ts';
import signatures from './data/hans-v0370-advanced-signatures.json' with {type:'json'};
import {canonicalJson,immutableJson} from './version-core.ts';
import {dummyV2Engine,dummyV2Sources} from './dummy-v2-report.ts';
import {freezeDummyV2Pair,freezeDummyV2Run,isV2EffectCard,validV2Scene,v2Hit,type V2Scene,type V2Report,type V2Run} from './dummy-v2-scene.ts';

type Scenario=Omit<V2Scene,'modelId'|'job'|'skill'|'level'|'mode'|'skillBonus'|'trial'|'signatureEnabled'|'burnCrit'|'unmodeledCards'|'direct'>&{
 newer:boolean;direct:(target:number,critical:boolean)=>number;
};
type Engine={
 dummySources:readonly string[];
 simulateTrainingDummy:(scenario:Scenario)=>V2Report;
};
type Controls={
 trialId:string;hurtGap:string;incomingDamage:string;playerHp:string;primaryHp:string;measured:string;jerrySignature:string;
};
const signature=signatures.jobs.find(j=>j.id==='guillotine_cross')?.options.flatMap(o=>o.skills).find(s=>s.id==='rolling_cutter');

function explicit(text:string):number{
 if(typeof text!=='string'||!text.trim()||!Number.isFinite(Number(text)))throw Error('Missing v2 input');
 return Number(text);
}

export function assertHurtBudget(scene:Pick<V2Scene,'duration'|'hurtGap'|'incomingDamage'>){
 // WIP advances one timer tick per incoming event. Bound new captures by the maximum
 // direct target evaluations per model (120 s / 0.1 s × 12 targets), not a gameplay rule.
 // Include the engine's epsilon in the horizon. No timer is registered at hurtGap=0.
 if(scene.hurtGap>0){
  if(scene.incomingDamage===0)throw Error('Unresolved zero-damage hurt event');
  if(Math.floor((scene.duration+1e-8)/scene.hurtGap)>14400)throw Error('Too many v2 hurt events');
 }
}

// Opt-in capture only. Feed the original controls before WIP numberIn applies fallback values.
function prepareDummyV2(engine:Engine,input:V2Scene,controls:Controls){
 const scene=immutableJson(input);
 if(!validV2Scene(scene)||controls.trialId!==''||canonicalJson(engine.dummySources)!==canonicalJson(dummyV2Sources))
  throw Error('Incompatible v2 scene or engine');
 for(const key of ['hurtGap','incomingDamage','playerHp','primaryHp'] as const){
  if(explicit(controls[key])!==scene[key])throw Error('Unresolved v2 condition');
 }
 assertHurtBudget(scene);
 if(scene.direct.basis==='measured-input-estimate'?explicit(controls.measured)!==scene.direct.measuredCrit:
  typeof controls.measured!=='string'||controls.measured.trim()!=='')throw Error('Ambiguous v2 direct input');
 const jerry=explicit(controls.jerrySignature);
 const reference=scene.signatureEnabled?signature?.[scene.mode]:1;
 if(jerry<1||jerry>100||reference===undefined||!Number.isFinite(reference)||reference<=0)throw Error('Invalid v2 signature');

 // Verify live coefficients only at capture. Frozen history must never consult a newer registry.
 let index=0;
 for(const id of scene.catalogIds){
  if(!isV2EffectCard(id))continue;
  const ability=scene.abilities[index++];
  const params=cardAbilities[id]?.levels[ability.level-1];
  if(!params||canonicalJson(params)!==canonicalJson(ability.params))throw Error('Unverified v2 ability');
 }
 const {modelId:_,job:_job,skill:_skill,level:_level,mode:_mode,skillBonus:_bonus,trial:_trial,
  signatureEnabled:_enabled,burnCrit:_burn,unmodeledCards:_cards,direct:_direct,...resolved}=scene;
 function run(newer:boolean,coefficient:number):V2Run{
  const hits=Array.from({length:scene.targetCount},(_,i):[number,number]=>[v2Hit(scene,coefficient,i,false),v2Hit(scene,coefficient,i,true)]);
  if(hits.some(pair=>pair.some(n=>!Number.isFinite(n)||n<0)))throw Error('Invalid v2 hit');
  const report=immutableJson(engine.simulateTrainingDummy(Object.freeze({...resolved,newer,
   direct:(target:number,critical:boolean)=>hits[target][critical?1:0]})));
  const total=(field:'damage'|'primary')=>dummyV2Sources.reduce((sum,key)=>sum+report[key][field],0)/scene.duration;
  return {engine:dummyV2Engine,newer,signature:coefficient,scene,hits,report,allDps:total('damage'),primaryDps:total('primary')};
 }
 return {run,jerry,reference};
}
export type DummyModelMode='jerry'|'reference'|'compare';
export function captureDummyV2Run(engine:Engine,input:V2Scene,controls:Controls,model:Exclude<DummyModelMode,'compare'>){
 const prepared=prepareDummyV2(engine,input,controls);
 return freezeDummyV2Run(prepared.run(model==='reference',prepared[model]));
}
export function captureDummyV2(engine:Engine,input:V2Scene,controls:Controls){
 const {run,jerry,reference}=prepareDummyV2(engine,input,controls);
 return freezeDummyV2Pair(run(false,jerry),run(true,reference));
}
