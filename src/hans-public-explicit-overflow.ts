import type {SkillCatalog} from './skills.ts';
import {hansPublicSkillConditionReference} from './hans-public-skill-condition-reference.ts';

/** Independently verified visible #jobs expanded rules and #damage controls.
 *  These projections are not an event scheduler or a live HANS/JERRY rule.
 *  Public calculator accepts a damage multiplier and panel critical multiplier
 *  that can already contain overflow; never apply this result to such a hit. */
export const HANS_PUBLIC_OVERFLOW_SOURCE=Object.freeze({
 url:'https://ro-hans-calculator.pages.dev/#jobs',
 calculator:'https://ro-hans-calculator.pages.dev/#damage',
 checkedDate:'2026-12-30',channel:'hans-preview' as const,
 versionNote:'頁首公告 V0.39.0；技能公開參數比較 V0.37.0',
 example:{critical128:1.4,double110:.5,pierce105:1.5,castDex100With30:.6,
  hunterBlitz:{base:33,normal:52.14,panelCriticalMultiplier:2.4,critical:125.14,
   actualMultiplier:1.5,scaledNormal:78.21,scaledCritical:187.70}}
});

type CritInput=
 | {chancePct:number;multiplierBasis:'addition-only'}
 | {chancePct:number;multiplierBasis:'without-overflow';baseCriticalMultiplier:number}
 | {chancePct:number;multiplierBasis:'panel-includes-overflow';panelCriticalMultiplier:number};
type PierceInput=
 | {basis:'all-in-total';chancePct:number}
 | {basis:'before-bow-and-buffs';chancePct:number;archerBow:boolean;buffPct:number};
export type HansPublicOverflowInput={
 job:string;skill:string;mode:'expedition';target:'normal';
 critical?:CritInput;
 doubleChancePct?:number;
 pierce?:PierceInput;
 cast?:{dex:number;castSpeedPoints:number};
};
const finite=(v:unknown):v is number=>typeof v==='number'&&Number.isFinite(v)&&v>=0;
const round=(v:number)=>Math.abs(v)<1e12?Math.round(v*1e12)/1e12:v;
function chance(flag:boolean|null,raw:number|undefined,threshold:number){
 if(flag!==true||!finite(raw))return {applicable:flag,rawPct:null,projectedCappedPct:null,overflowPct:null,overflowAddition:null};
 const overflowPct=Math.max(0,raw-threshold),overflowAddition=overflowPct*.05;
 if(!Number.isFinite(overflowAddition))return null;
 return {applicable:true,rawPct:raw,projectedCappedPct:Math.min(raw,threshold),overflowPct,overflowAddition:round(overflowAddition)};
}
/** Separate explicit preview components. No sum/product of the components, no
 * auto double casts or piercing events, no application to existing hit/DPS.
 * PvP, raid, boss, inherited conditions not independently numerically checked
 * here; only normal expedition direct skill declarations are accepted. */
export function hansPublicExplicitOverflow(catalog:SkillCatalog,input:HansPublicOverflowInput){
 if(input.mode!=='expedition'||input.target!=='normal')return null;
 const ref=hansPublicSkillConditionReference(catalog,input.job,input.skill);
 if(!ref)return null;
 const c=input.critical,d=input.doubleChancePct,p=input.pierce,s=input.cast;
 if(c&&(!finite(c.chancePct)||(c.multiplierBasis==='without-overflow'?!finite(c.baseCriticalMultiplier):
  c.multiplierBasis==='panel-includes-overflow'?!finite(c.panelCriticalMultiplier):c.multiplierBasis!=='addition-only')))return null;
 if(d!==undefined&&!finite(d))return null;
 if(p&&(!finite(p.chancePct)||(p.basis==='before-bow-and-buffs'?typeof p.archerBow!=='boolean'||!finite(p.buffPct):p.basis!=='all-in-total')))return null;
 if(s&&(!finite(s.dex)||!finite(s.castSpeedPoints)))return null;
 const pierceRaw=p?p.chancePct+(p.basis==='before-bow-and-buffs'?(p.archerBow?20:0)+p.buffPct:0):undefined;
 if(pierceRaw!==undefined&&!finite(pierceRaw))return null;
 const critical=chance(ref.critical,c?.chancePct,100);
 const double=chance(ref.double,d,100);
 const pierce=chance(ref.pierce,pierceRaw,75);
 if(!critical||!double||!pierce)return null;
 // In panel mode the displayed multiplier is already overflow-inclusive.
 const criticalMultiplier=critical.overflowAddition!==null&&c?
  c.multiplierBasis==='without-overflow'?c.baseCriticalMultiplier+critical.overflowAddition:c.multiplierBasis==='panel-includes-overflow'?c.panelCriticalMultiplier:null:null;
 if(criticalMultiplier!==null&&!Number.isFinite(criticalMultiplier))return null;
 const threshold='castDexThreshold' in ref?ref.castDexThreshold:'castDex' in ref?ref.castDex:null;
 const castThreshold=ref.cast===true&&(threshold===100||threshold===150)?threshold:null;
 const castActive=castThreshold!==null&&s!==undefined?s.dex>=castThreshold:null;
 const castAddition=castActive===null||!s?null:castActive?s.castSpeedPoints*.02:0;
 if(castAddition!==null&&!Number.isFinite(castAddition))return null;
 return {job:input.job,skill:input.skill,source:HANS_PUBLIC_OVERFLOW_SOURCE,
  critical:{...critical,criticalMultiplier,alreadyIncluded:c?.multiplierBasis==='panel-includes-overflow'},
  double,pierce,cast:{applicable:ref.cast,threshold:castThreshold,active:castActive,overflowAddition:castAddition===null?null:round(castAddition)},
  combinedHitMultiplier:null as null,damage:null as null,dps:null as null};
}
