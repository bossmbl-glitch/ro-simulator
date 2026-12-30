import {THIEF_AMBUSH_02831 as source,readThiefAmbushSelection} from './hans-private-v02831-ambush-reference.ts';
import type {TalentCatalog} from './talents.ts';
import {immutableJson} from './version-core.ts';
type Role=Readonly<{
 // Effective old runtime stats at child-dispatch time, not modern UI panel.
 classBalance:number;advancedSkillFactor:number;damageMult:number;damageBuff:number;moraleBuff:number;blessingBuff:number;
 lowHp:boolean;lowHpDamage:number;critChance:number;critBuff:number;critMult:number;trueSight:number;
 bossUndeadMult:number;bossEliteMult:number;poisonVuln:number;petrifyVuln:number;stillTime:number;stillDmg:number;
 wallRage:number;lastBreath:number;areaSkillDmgExt:number;jobDmgExt:number;ambushBuff:number;
 overflow:Readonly<{ordinaryCutterFlagsConfirmed:true;enabled:boolean;doubleChance:number;doubleWeight:number;capPercent:number}>;
}>;
type Target=Readonly<{id:string;distanceMeters:number;alive:boolean;removed:boolean;hidden:boolean;ordinaryUnmerged:true;
 boss:boolean;elite:boolean;undead:boolean;guardFraction:number|null;markBonus:number|null;poisonActive:boolean;
 zenyMarkActive:boolean;frozenActive:boolean;petrified:boolean;
 damageRoll:number;critRoll:number;
 // Other talent/status/raid hooks (including hooks registered by active
 // subsystem contexts) must be explicitly resolved neutral for this narrow implementation.
 otherNonCardHooksNeutralConfirmed:true;
 // The exact aggregate of remaining card damage hook at the child's event.
 // 4678 itself is gated by no part; child card factor must exclude it.
 otherCardDamageFactor:number;otherCardDamageFactorConfirmed:true;card4678AppliedToChild:false;
}>;
export type HistoricalCutterAmbushInput=Readonly<{
 version:'0.28.31';mainSha:string;soulSha:string;sampleKind:'synthetic-historical-model'|'explicit-historical-receipt-model';
 catalog:TalentCatalog|null;job:'guillotine_cross';packedTalent:string;mode:'raid'|'expedition';
 // No actual server/current JERRY receipt is inferred. Parent is already
 // resolved complete integer, including any applicable card/skill modifiers.
 parent:Readonly<{id:string;targetId:string;time:number;skillId:'rolling_cutter';handler:'damageEnemy';part:string|null;critical:boolean;
 resolvedDamage:number;completeParentOperandConfirmed:true}>;
 role:Role;target:Target;
}>;
const validNumber=(v:unknown):v is number=>typeof v==='number'&&Number.isFinite(v)&&v>=0;
const bool=(v:unknown):v is boolean=>typeof v==='boolean';
const token=(v:unknown):v is string=>typeof v==='string'&&v.length>0&&v===v.trim();
const inRange=(v:unknown,lo:number,hi:number)=>validNumber(v)&&v>=lo&&v<=hi;
const roll=(v:unknown)=>validNumber(v)&&v<1;
const roleFields=['classBalance','advancedSkillFactor','damageMult','damageBuff','moraleBuff','blessingBuff','lowHpDamage','critChance','critBuff','critMult','trueSight',
 'bossUndeadMult','bossEliteMult','poisonVuln','petrifyVuln','stillTime','stillDmg','wallRage','lastBreath','areaSkillDmgExt','jobDmgExt','ambushBuff'] as const;
const targetFlags=['alive','removed','hidden','boss','elite','undead','poisonActive','zenyMarkActive','frozenActive','petrified'] as const;
/** Exact old narrow child arithmetic. No previous/modern coefficients. Fresh
 * random and critical rolls are explicit scenario values. All other hooks must
 * be resolved in the isolated scene; this is not a live calculator. */
export function calculateHistoricalCutterAmbush(input:HistoricalCutterAmbushInput){
 const common={source,skillId:'rolling_cutter' as const,effectId:source.sourceId,part:source.part,actualDamage:null,actualDps:null,countsTowardDps:false as const,
  scope:'0.28.31 explicit-context single historical model child; not live JERRY/HANS',canTriggerSameTalent:false as const,cardHitHookEligible:false as const};
 const no=(status:'unknown'|'excluded',reason:string)=>immutableJson({...common,status,reason,modelDamage:null,rawOperand:null,childCritical:null,trace:null});
 try{
  if(input.version!==source.version||input.mainSha!==source.mainSha||input.soulSha!==source.soulSha||
   !['synthetic-historical-model','explicit-historical-receipt-model'].includes(input.sampleKind)||input.job!=='guillotine_cross'||!['raid','expedition'].includes(input.mode))
   return no('unknown','Exact historical context required');
  const selected=readThiefAmbushSelection(input.catalog,input.job,input.packedTalent);
  if(selected==='unknown')return no('unknown','Talent selection not confirmed');
  if(selected!=='selected')return no('excluded','Talent not selected');
  const {parent:p,role:r,target:t}=input;
  if(!p||!token(p.id)||!token(p.targetId)||!validNumber(p.time)||p.skillId!=='rolling_cutter'||p.handler!=='damageEnemy'||
   !(p.part===null||token(p.part))||!bool(p.critical)||!Number.isSafeInteger(p.resolvedDamage)||p.resolvedDamage<0||p.completeParentOperandConfirmed!==true)
   return no('unknown','Complete old parent damage required, not V2 direct contribution');
  if(!p.critical||p.resolvedDamage===0||p.part===source.part)return no('excluded','Noncritical / zero / same-talent parent');
  if(!t||!token(t.id)||!validNumber(t.distanceMeters)||t.ordinaryUnmerged!==true||!targetFlags.every(k=>bool(t[k])))
   return no('unknown','Missing ordinary target geometry or flags');
  if(t.id===p.targetId||t.distanceMeters>2||!t.alive||t.removed||t.hidden)return no('excluded','Not an eligible other target');
  if(!r||!roleFields.every(k=>validNumber(r[k]))||!bool(r.lowHp)||!inRange(r.classBalance,1,2.5)||r.advancedSkillFactor<1||
    !r.overflow||r.overflow.ordinaryCutterFlagsConfirmed!==true||!bool(r.overflow.enabled)||!validNumber(r.overflow.doubleChance)||
    !inRange(r.overflow.doubleWeight,0,10)||!validNumber(r.overflow.capPercent)||
    !(t.guardFraction===null||inRange(t.guardFraction,0,1))||!(t.markBonus===null||validNumber(t.markBonus))||
    !roll(t.damageRoll)||!roll(t.critRoll)||t.otherNonCardHooksNeutralConfirmed!==true||!validNumber(t.otherCardDamageFactor)||
    t.otherCardDamageFactorConfirmed!==true||t.card4678AppliedToChild!==false)return no('unknown','Missing historical stats, rolls, flags, or complete hook context');
  // Frozen GX class fallback and skill table independent of current values.
  const classBase=1.34,skillTable=input.mode==='raid'?1.09:1.07,bossEliteSkill=t.boss||t.elite?3.92:1;
  const globalDamage=classBase*r.classBalance*r.damageMult*(1+r.damageBuff)*(1+r.moraleBuff)*(1+r.blessingBuff)*(r.lowHp&&r.lowHpDamage>0?1+r.lowHpDamage:1);
  const skillDamage=skillTable*r.advancedSkillFactor*bossEliteSkill;
  const randomFactor=.9+t.damageRoll*.2;
  const targetFactors=[t.guardFraction===null?1:1-t.guardFraction,t.markBonus===null?1:1+t.markBonus,t.poisonActive?1+r.poisonVuln:1,
   t.boss&&t.zenyMarkActive?1.3:1,t.boss||t.undead?r.bossUndeadMult:1,t.boss||t.elite?r.bossEliteMult:1,
   1,t.petrified&&t.frozenActive?1+r.petrifyVuln:1,1]; // Child payload has no skill undeadMult/frozenBonus.
  const critChance=r.critChance+r.critBuff; // Parent skill-only critBonus/critDmg not copied to child.
  const childCritical=t.critRoll<critChance;
  const critOverflow=5*Math.max(0,critChance-1);
  const ov=r.overflow;
  let otherOverflow=ov.enabled?5*ov.doubleWeight*Math.max(0,ov.doubleChance-1):0;
  if(ov.enabled&&ov.capPercent>0)otherOverflow=Math.min(otherOverflow,5*ov.capPercent/100);
  const criticalFactor=childCritical?r.critMult+r.trueSight+critOverflow+otherOverflow:1+otherOverflow;
  const stillFactor=r.stillDmg>0&&r.stillTime>.5?1+r.stillDmg:1;
  // Verified skill hooks in source order; the remaining hooks are explicitly
  // neutral, except the independently resolved card hook. Card 4678 does not
  // count as a child modifier, as its damage hook requires no part tag.
  const hooks={wallRageLastBreath:(1+r.wallRage)*(1+r.lastBreath),thiefAreaBoss:t.boss?1.4:1,
   areaSkillDmg:1+r.areaSkillDmgExt,jobDmg:r.jobDmgExt,ambushBuff:1+r.ambushBuff,otherCardDamage:t.otherCardDamageFactor};
  const rawOperand=p.resolvedDamage*.3;
  let resolvedFactor=globalDamage*skillDamage*randomFactor;
  for(const factor of targetFactors)resolvedFactor*=factor;
  resolvedFactor*=criticalFactor;resolvedFactor*=stillFactor;
  for(const factor of Object.values(hooks))resolvedFactor*=factor;
  const modelDamage=Math.max(1,Math.round(rawOperand*resolvedFactor));
  if(!Number.isSafeInteger(modelDamage)||!Number.isFinite(resolvedFactor))return no('unknown','Overflow or unresolved arithmetic');
  return immutableJson({...common,status:'calculated-model' as const,reason:'Exact historical formula in explicit isolated context; actual damage remains unverified',
   sampleKind:input.sampleKind,parentId:p.id,targetId:t.id,time:p.time,rawOperand,childCritical,modelDamage,trace:{classBase,skillTable,bossEliteSkill,globalDamage,skillDamage,
    randomFactor,targetFactors,critChance,critOverflow,otherOverflow,criticalFactor,stillFactor,hooks,resolvedFactor}});
 }catch{return no('unknown','Invalid or incomplete historical context');}
}
