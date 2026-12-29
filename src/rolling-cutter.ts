import {attackPower} from './damage-formula.ts';
import {computeOverflowDamage} from './overflow-damage.ts';
import {characterJobDamageFactor} from './loadout-damage.ts';
import {CURRENT_MODEL} from './equipment-comparison.ts';
import type {projectedPanel} from './loadout-attributes.ts';
import type {RecordedSkillLevels} from './recorded-skill-levels.ts';
import bossSkills from './data/hans-boss-skill-multipliers.json' with {type:'json'};
import balance from './data/hans-job-balance-layers.json' with {type:'json'};

type Identity={modelId:string|null;job:string;skill:string};
export function cutterRecord({modelId,job,skill}:Identity,records:RecordedSkillLevels){
 if(modelId!==CURRENT_MODEL)return {reason:'角色規則未接入'};
 if(job!=='guillotine_cross'||skill!=='rolling_cutter')return {reason:'職業或技能不適用'};
 const level=records[job]?.[skill];
 if(level===undefined)return {reason:'角色未記錄等級'};
 if(level===0)return {reason:'角色記錄為 0'};
 if(!Number.isInteger(level)||level<1||level>30)return {reason:'角色記錄超出模型 1–30 級'};
 return {level};
}

// Frozen legacy model. The skill bonus comes from dummyInputs for this exact panel.
export function cutterDirect({modelId,job,skill,level,mode,stats,bonus,signature,boss,measuredHit}:Identity&{
 level:number;mode:'raid'|'expedition';stats:ReturnType<typeof projectedPanel>;bonus:number;
 signature:number;boss:boolean;measuredHit:number;
}){
 if(modelId!==CURRENT_MODEL||skill!=='rolling_cutter'||(job!=='guillotine_cross'&&!(measuredHit>0))||
  !Number.isInteger(level)||level<1||level>30)throw Error('Unsupported rolling cutter input');
 const overflow=computeOverflowDamage({doubleChancePct:stats.doubleCast,canDouble:true,pierceChancePct:stats.rawPierce,
  canPierce:false,castHastePts:0,dex:stats.stats.dex,castKind:'none',pvp:false}).totalMult;
 const baseBeforeSignature=31*(1+.2*(level-1))*attackPower(stats.meleeAtk,2)*(1+stats.damageBonus/100)
  *characterJobDamageFactor('guillotine_cross')*balance.K.guillotine_cross.rolling_cutter[mode==='raid'?0:1]*(1+bonus/100);
 const hitBase=baseBeforeSignature*signature;
 const bossFactor=boss?bossSkills.jobs.guillotine_cross.rolling_cutter*(1+stats.bossElite/100)*(1+stats.bossUndead/100):1;
 function direct(target:number,critical:boolean){
  if(measuredHit>0)return critical?measuredHit:measuredHit*(1+overflow)/Math.max(1,stats.critMult+overflow);
  return hitBase*((critical?stats.critMult:1)+overflow)*(target===0?bossFactor:1);
 }
 return {direct,baseBeforeSignature,overflow,bossFactor};
}
