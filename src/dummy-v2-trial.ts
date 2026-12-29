import type {CardOption} from './card-loadout.ts';
import type {projectedPanel} from './loadout-attributes.ts';
import {cardVersionKey} from './card-loadout.ts';
import {cutterDirect} from './rolling-cutter.ts';
import {CURRENT_MODEL} from './equipment-comparison.ts';
import {dummyCardAbility,previewDummyV2,previewDummyV2Run} from './dummy-v2-engine.ts';
import type {DummyModelMode} from './dummy-v2-adapter.ts';
import type {DummyEffect} from './dummy-v2-engine.ts';
import type {V2Scene,V2Run} from './dummy-v2-scene.ts';
import {excludedEffects} from './dummy-v2-status.ts';
import {immutableJson} from './version-core.ts';

type Panel=ReturnType<typeof projectedPanel>;
export type TrialBase=Pick<V2Scene,'level'|'mode'|'skillBonus'|'signatureEnabled'|'burnCrit'|'duration'|'gap'|'targetCount'|'targetsHit'|'radius'|'primaryBoss'>;
export type TrialConfiguration={cards:CardOption[];panel:Panel};
export type TrialSelection={key:string;name:string;replacement?:{slotId:string;cardKey:string}};
export type TrialConditions={
 playerHp:string;primaryHp:string;hurtGap:string;incomingDamage:string;jerrySignature:string;
 currentMaxHp:string;trialMaxHp:string;currentRawFlee:string;trialRawFlee:string;
};
export type TrialResult=ReturnType<typeof runDummyV2Trial>;

function exactNumber(input:string){
 if(!input.trim()||!Number.isFinite(Number(input)))throw Error('Missing trial conditions');
 return Number(input);
}
const trialModelId=CURRENT_MODEL+':transient-v2-trial';
function verifiedCardKeys(cards:CardOption[],cardStep:number) {
 if(!Number.isSafeInteger(cardStep)||cardStep<1||!cards.every(c=>Number.isSafeInteger(c.card.id)&&c.card.id>0&&
   c.key===cardVersionKey(c.card,c.lap??6,c.plus)))throw Error('Unverified trial card version');
 return cards.map(c=>c.key);
}
function runSide(base:TrialBase,config:TrialConfiguration,cardStep:number,values:TrialConditions,side:'current'|'trial',modelMode:DummyModelMode){
 const stats=config.panel;
 // Explicit MODEL-ONLY path. Unlike historical captures, a trial may never
 // borrow a measured hit from the original loadout or produce a saveable pair.
 const {baseBeforeSignature,overflow,bossFactor}=cutterDirect({modelId:CURRENT_MODEL,job:'guillotine_cross',skill:'rolling_cutter',
  level:base.level,mode:base.mode,stats,bonus:base.skillBonus,signature:1,boss:base.primaryBoss,measuredHit:0});
 const resolved=config.cards.map(card=>({card,ability:dummyCardAbility(card,cardStep)}));
 const abilities=resolved.flatMap(({ability})=>ability&&typeof ability.hero==='boolean'?[{...ability,hero:ability.hero}]:[]);
 const excluded=resolved.filter(({card,ability})=>card.special.length&&!ability)
  .map(({card})=>({name:card.name,...excludedEffects(card.card.id%cardStep,card.special)}));
 const unknown=excluded.filter(c=>c.unknown).map(c=>c.name);
 const support=excluded.filter(c=>c.support).map(c=>c.name);
 // The capture adapter's contract is unchanged. This is a private execution
 // snapshot under a distinct non-current rules ID; only summarized metrics
 // (never the V2 pair, scene, or historical role payload) escape this function.
 const scene:V2Scene={
  ...base,modelId:trialModelId,job:'guillotine_cross',skill:'rolling_cutter',trial:false,
  crit:stats.crit,critMultiplier:stats.critMult,dotBonus:stats.dot,hpBonus:Math.max(0,stats.hpBonus-stats.vitHpBonus),
  burnMultiplier:base.burnCrit?stats.critMult:1,
  playerHp:exactNumber(values.playerHp),primaryHp:exactNumber(values.primaryHp),hurtGap:exactNumber(values.hurtGap),incomingDamage:exactNumber(values.incomingDamage),
  playerMaxHp:exactNumber(side==='current'?values.currentMaxHp:values.trialMaxHp),
  rawGearCardFlee:exactNumber(side==='current'?values.currentRawFlee:values.trialRawFlee),
  catalogIds:config.cards.map(c=>c.card.id%cardStep),abilities,unmodeledCards:excluded.map(c=>c.name),
  direct:{basis:'model-input-estimate',baseBeforeSignature,overflow,bossFactor},
 };
 const controls={trialId:'',measured:'',hurtGap:values.hurtGap,incomingDamage:values.incomingDamage,playerHp:values.playerHp,
  primaryHp:values.primaryHp,jerrySignature:values.jerrySignature};
 function summarize(run:V2Run){
  return {report:run.report,allDps:run.allDps,primaryDps:run.primaryDps};
 }
 const models:Partial<Record<'jerry'|'reference',ReturnType<typeof summarize>>>={};
 if(modelMode==='compare'){const pair=previewDummyV2(scene,controls);models.jerry=summarize(pair.jerry);models.reference=summarize(pair.reference);}
 else models[modelMode]=summarize(previewDummyV2Run(scene,controls,modelMode));
 return {keys:config.cards.map(c=>c.key),activeEffects:abilities.map(a=>a.effect) as DummyEffect[],unknown,support,...models};
}
export function runDummyV2Trial(base:TrialBase,current:TrialConfiguration,candidate:TrialConfiguration,
 selection:TrialSelection,cardStep:number,values:TrialConditions,modelMode:DummyModelMode='compare'){
 // One exact selected version is added, and replacement removes exactly one
 // occurrence of the exact replaced version. Additional same-ID copies and
 // Hero/raid/lap variants remain distinguishable via the existing card key.
 const currentKeys=verifiedCardKeys(current.cards,cardStep),candidateKeys=verifiedCardKeys(candidate.cards,cardStep);
 const expected=[...currentKeys];
 if(selection.replacement){
  const index=expected.indexOf(selection.replacement.cardKey);
  if(index<0||!selection.replacement.slotId.trim())throw Error('Missing replacement card');
  expected.splice(index,1);
 }
 expected.push(selection.key);
 if(JSON.stringify([...expected].sort())!==JSON.stringify([...candidateKeys].sort()))throw Error('Unverified trial configuration');
 const first=runSide(base,current,cardStep,values,'current',modelMode);
 const second=runSide(base,candidate,cardStep,values,'trial',modelMode);
 // A transient-only result cannot satisfy isDummyV2Pair or wrapDummyV2.
 return immutableJson({status:'transient-v2-trial' as const,selection,current:first,candidate:second});
}
