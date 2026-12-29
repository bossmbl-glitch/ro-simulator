import {canonicalJson} from './version-core.ts';
import {CURRENT_MODEL} from './equipment-comparison.ts';
import type {CardOption,FitSlot} from './card-loadout.ts';
import type {projectedPanel} from './loadout-attributes.ts';
import {cutterDirect} from './rolling-cutter.ts';
import {dummyCardAbility,previewDummyV2} from './dummy-v2-engine.ts';
import type {ascensionEfficiency} from './ascension-efficiency.ts';
import {isDummyV2Pair} from './dummy-v2-scene.ts';

type Panel=ReturnType<typeof projectedPanel>;
export type V2Pair=ReturnType<typeof previewDummyV2>;
export type V2Candidate={cards:(CardOption|null)[];panel:Panel;skillBonus:number;active?:boolean};
export type V2CompareConfig={
 identity:string;cardStep:number;slots:FitSlot[];skillBonus:number;
 compareWeapons:()=> (V2Candidate|null)[];
 panelFor:(cards:(CardOption|null)[])=>Panel;
 ascensionPlan?:()=>{cards:(CardOption|null)[];cost:ReturnType<typeof ascensionEfficiency>};
};
export type V2CandidateConditions={playerMaxHp?:string;rawGearCardFlee?:string};

export function v2ComparisonAllowed(pair:V2Pair){
 const s=pair.jerry.scene;
 return s.modelId===CURRENT_MODEL&&s.job==='guillotine_cross'&&s.trial===false&&s.direct.basis==='model-input-estimate';
}

export function v2CandidateNeeds(candidate:V2Candidate,cardStep:number,pair:V2Pair){
 if(candidate.active)return {playerMaxHp:false,rawGearCardFlee:false};
 const effects=candidate.cards.flatMap(c=>{const ability=c&&dummyCardAbility(c,cardStep);return ability?[ability.effect]:[];});
 // Max HP only affects guard reflect in the current v2 engine; without
 // incoming hits the guard cannot activate. The phantom window uses gear/card
 // flee rather than projected total flee (which includes stats).
 return {playerMaxHp:pair.jerry.scene.hurtGap>0&&effects.includes('guardReflect'),rawGearCardFlee:effects.includes('phantom')};
}

function requiredNumber(text:string|undefined,positive:boolean){
 if(typeof text!=='string'||!text.trim()||!Number.isFinite(Number(text))||(positive&&Number(text)<=0))
  throw Error('Candidate condition unavailable');
 return Number(text);
}

/** Read-only counterfactual; no history capture or inventory operations. The
 * confirmed original encounter is kept, but every loadout-dependent input
 * and registered card ability is reconstructed from the candidate itself. */
export function evaluateV2Candidate(pair:V2Pair,candidate:V2Candidate,cardStep:number,conditions:V2CandidateConditions={}):V2Pair{
 if(!isDummyV2Pair(pair)||!v2ComparisonAllowed(pair)||!Number.isSafeInteger(cardStep)||cardStep<1)
  throw Error('Unsupported comparison input');
 const source=pair.jerry.scene;
 const {panel,skillBonus}=candidate;
 const cards=candidate.cards.filter((c):c is CardOption=>!!c);
 const resolved=cards.map(card=>({card,ability:dummyCardAbility(card,cardStep)}));
 const abilities=resolved.flatMap(({ability})=>ability&&typeof ability.hero==='boolean'?[{...ability,hero:ability.hero}]:[]);
 const unmodeledCards=resolved.filter(({card,ability})=>card.special.length&&!ability).map(({card})=>card.name);
 const needs=v2CandidateNeeds(candidate,cardStep,pair);
 const playerMaxHp=needs.playerMaxHp?requiredNumber(conditions.playerMaxHp,true):source.playerMaxHp;
 const rawGearCardFlee=needs.rawGearCardFlee?requiredNumber(conditions.rawGearCardFlee,false):source.rawGearCardFlee;
 const {baseBeforeSignature,overflow,bossFactor}=cutterDirect({modelId:source.modelId,job:source.job,skill:source.skill,
  level:source.level,mode:source.mode,stats:panel,bonus:skillBonus,signature:pair.jerry.signature,boss:source.primaryBoss,measuredHit:0});
 const result=previewDummyV2({...source,skillBonus,crit:panel.crit,critMultiplier:panel.critMult,dotBonus:panel.dot,
  hpBonus:Math.max(0,panel.hpBonus-panel.vitHpBonus),burnMultiplier:source.burnCrit?panel.critMult:1,
  direct:{basis:'model-input-estimate',baseBeforeSignature,overflow,bossFactor},abilities,unmodeledCards,
  catalogIds:cards.map(c=>c.card.id%cardStep),playerMaxHp,rawGearCardFlee},
  {trialId:'',measured:'',hurtGap:String(source.hurtGap),incomingDamage:String(source.incomingDamage),
   playerHp:String(source.playerHp),primaryHp:String(source.primaryHp),jerrySignature:String(pair.jerry.signature)});
 if(candidate.active&&canonicalJson(result)!==canonicalJson(pair))throw Error('Active candidate differs from confirmed preview');
 return result;
}

export function v2ComparisonPartial(pair:V2Pair){return pair.jerry.scene.unmodeledCards.length>0;}

/** Re-use the existing exact-slot ascension plan and its valuation. This
 * helper never saves a candidate, consumes stock or expands recipes. */
export function prepareV2Ascension(config:V2CompareConfig){
 if(!config.ascensionPlan)throw Error('Ascension plan unavailable');
 const {cards,cost}=config.ascensionPlan();
 if(cards.length!==config.slots.length||
  config.slots.filter((slot,i)=>(slot.current?.key??null)!==(cards[i]?.key??null)).length!==cost.changed)
  throw Error('Ascension slot mismatch');
 return {candidate:cost.changed?{cards,panel:config.panelFor(cards),skillBonus:config.skillBonus}:null,cost};
}
