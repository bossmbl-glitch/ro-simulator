/** Further explicit interval reference handlers. In particular a delayed
 * damage budget is not a damage hit until the caller supplies a payment. */
import {EFFECT_V3_SCHEMA,resolveEffectV3Card,type EffectV3CardInput,type EffectV3Card,type EffectV3Mode,type EffectV3Target} from './effect-v3-event-contract.ts';
import {HERO_BASE_CARD} from './card-abilities.ts';
import type {TimedEffectRow,TimedFormula} from './effect-v3-timed.ts';
export const EFFECT_V3_EXTRA_TIMED_IDS=[27225,27306,300145] as const;
type ExtraId=typeof EFFECT_V3_EXTRA_TIMED_IDS[number];
type Common={id:string;time:number;evidence:'observed'|'scenario'};
type FacingTarget=EffectV3Target&{angleFromFacing:number};
export type ExtraTimedEvent=Common&(
 {kind:'start'}|
 {kind:'time-rift-cast';damageBase?:number;targets?:readonly FacingTarget[]}|
 {kind:'holy-ray';recent3SecDamage?:number;target?:EffectV3Target;strongestConfirmed?:boolean}|
 {kind:'hex-apply';recent3SecDamage?:number;target?:EffectV3Target}|
 {kind:'hex-payment';applicationEventId:string;target?:EffectV3Target;explicitDamage?:number}
);
export type ExtraTimedScenario={schema:typeof EFFECT_V3_SCHEMA;mode:EffectV3Mode;cards:readonly EffectV3CardInput[];events:readonly ExtraTimedEvent[];cardStep?:number};
export type ExtraTimedRow=Omit<TimedEffectRow,'detail'>&{detail:TimedEffectRow['detail']|{
 kind:'periodic-budget';mechanic:'hex bolt';applicationEventId:string;targetId:string;amount:number;duration:number;until:number
}};
export type ExtraTimedResult={schema:typeof EFFECT_V3_SCHEMA;mode:EffectV3Mode;referenceOnly:true;cards:readonly EffectV3Card[];
 unresolved:readonly {card:EffectV3CardInput;reason:string}[];rows:readonly ExtraTimedRow[];limitations:readonly string[]};
const finite=(n:unknown):n is number=>typeof n==='number'&&Number.isFinite(n)&&n>=0&&n<=1e30;
const EPS=1e-8;
const ids=new Set<number>(EFFECT_V3_EXTRA_TIMED_IDS),modes:readonly EffectV3Mode[]=['ordinary','pvp','guild-war','battlefield','world-boss'];
const fields:Record<ExtraId,readonly string[]>={27225:['every','range','angle','mult'],27306:['every','mult'],300145:['every','mult','secs']};
const validTarget=(t:EffectV3Target)=>!!t&&typeof t.id==='string'&&!!t.id&&finite(t.distance)&&['normal','elite','boss'].includes(t.kind)&&typeof t.alive==='boolean';
function validate(s:ExtraTimedScenario){
 if(s.schema!==EFFECT_V3_SCHEMA||!modes.includes(s.mode)||!Array.isArray(s.cards)||s.cards.length>100||new Set(s.cards.map(c=>c.slotId)).size!==s.cards.length||
  !Array.isArray(s.events)||!s.events.length||s.events.length>10000||s.events[0].kind!=='start'||s.events[0].time!==0)throw Error('Invalid extra timed scenario');
 let time=-1;const seen=new Set<string>();
 for(const e of s.events){
  if(typeof e.id!=='string'||!e.id||seen.has(e.id)||!finite(e.time)||e.time>7200||e.time<time||!['observed','scenario'].includes(e.evidence)||e.kind==='start'&&time>=0)throw Error('Invalid extra timed order');
  seen.add(e.id);time=e.time;
  for(const key of ['damageBase','recent3SecDamage','explicitDamage'] as const){
   const n=(e as unknown as Record<string,unknown>)[key];if(n!==undefined&&!finite(n))throw Error('Invalid extra timed operand: '+key);
  }
  if(e.kind==='time-rift-cast'&&e.targets!==undefined&&(!Array.isArray(e.targets)||e.targets.length>200||
   new Set(e.targets.map((t:FacingTarget)=>t.id)).size!==e.targets.length||e.targets.some((t:FacingTarget)=>!validTarget(t)||!Number.isFinite(t.angleFromFacing)||Math.abs(t.angleFromFacing)>180)))throw Error('Invalid time-rift targets');
  if('target' in e&&e.target!==undefined&&!validTarget(e.target)||e.kind==='holy-ray'&&e.strongestConfirmed!==undefined&&typeof e.strongestConfirmed!=='boolean'||
   e.kind==='hex-payment'&&(typeof e.applicationEventId!=='string'||!e.applicationEventId))throw Error('Invalid extra timed target/confirmation');
  if(!['start','time-rift-cast','holy-ray','hex-apply','hex-payment'].includes(e.kind))throw Error('Unknown extra timed event');
 }
}
const limitations=[
 'All events/targets/operands supplied by caller; no automatic attack, RNG, target selection, tick cadence or DPS claim.',
 'Time rift cone full-angle interpretation is reference geometry; exact hitboxes unknown.',
 'Holy ray requires the caller to identify the strongest target; no ranking by assumed HP or level.',
 'Hex bolt total is a delayed budget using explicit prior three-second output, not immediate damage. Only explicit provided payments can consume it.',
 'No nonordinary coefficients or ambiguous duplicate stacking inferred.',
] as const;
export function simulateExtraTimedEffectsV3(s:ExtraTimedScenario):ExtraTimedResult{
 validate(s);
 const cards:EffectV3Card[]=[],unresolved:ExtraTimedResult['unresolved'][number][]=[],rows:ExtraTimedRow[]=[];
 const groups=new Map<number,EffectV3Card[]>();
 for(const input of s.cards){
  const reg=input.catalogId%1_000_000,id=HERO_BASE_CARD[reg]??reg;
  if(!ids.has(id))continue;
  const resolved=resolveEffectV3Card(input,s.cardStep);
  if(!resolved||fields[id as ExtraId].some(k=>!finite(resolved.params[k]))){unresolved.push({card:{...input},reason:'Exact card registration or required finite coefficient missing.'});continue;}
  const card={...resolved,support:'implemented' as const};cards.push(card);groups.set(id,[...(groups.get(id)??[]),card]);
 }
 const emit=(card:EffectV3Card,e:ExtraTimedEvent,status:ExtraTimedRow['status'],detail:ExtraTimedRow['detail'],formula?:TimedFormula)=>{
  rows.push({ordinal:rows.length,eventId:e.id,time:e.time,evidence:e.evidence,canonicalId:card.canonicalId,registryId:card.registryId,catalogId:card.catalogId,
   slotId:card.slotId,level:card.level,status,detail,parameters:card.params,provenance:card.provenance,...(formula?{formula}:{})});
 };
 const note=(card:EffectV3Card,e:ExtraTimedEvent,status:ExtraTimedRow['status'],mechanic:string,reason:string)=>emit(card,e,status,{kind:'eligibility',mechanic,reason});
 const active=new Map<number,EffectV3Card>();
 for(const [id,group] of groups){
  if(group.length===1)active.set(id,group[0]);else for(const card of group)note(card,s.events[0],'unknown','duplicate','Multiple-copy priority and stacking not disclosed.');
 }
 const formula=(expression:string,inputs:Record<string,number>,value:number,unit:TimedFormula['unit'],basis:string):TimedFormula=>{
  if(!finite(value))throw Error('Non-finite extra timed formula result');
  return {expression,substituted:expression.replace(/\{([^{}]+)\}/g,(token,key)=>Object.hasOwn(inputs,key)?String(inputs[key]):token),inputs,value,unit,basis};
 };
 const damage=(card:EffectV3Card,e:ExtraTimedEvent,target:EffectV3Target,base:number,multiplier:number,mechanic:string,basis:string,radius?:number)=>{
  const amount=base*multiplier;
  emit(card,e,'modeled',{kind:'damage',mechanic,targetId:target.id,amount,base,multiplier,...(radius===undefined?{}:{radius})},
   formula('{base} * {multiplier}',{base,multiplier},amount,'damage',basis));
 };
 const last=new Map<number,number>();
 const hexBudgets=new Map<string,{targetId:string;from:number;until:number;remaining:number}>();
 for(const e of s.events){
  if(e.kind==='start'){
   const timeRift=active.get(27225);
   if(timeRift)emit(timeRift,e,'modeled',{kind:'reward-modifier',mechanic:'treasure',ratio:.03},
    formula('{ratio}',{ratio:.03},.03,'ratio','Registered treasure-rate note only, no direct damage.'));
   continue;
  }
  const id=e.kind==='time-rift-cast'?27225:e.kind==='holy-ray'?27306:300145;
  const card=active.get(id);if(!card)continue;
  const p=card.params;
  if(s.mode!=='ordinary'){note(card,e,'unknown','interval effect','Nonordinary damage/trigger coefficient not verified.');continue;}
  if(e.kind==='hex-payment'){
   const budget=hexBudgets.get(e.applicationEventId);
   if(!budget||e.time<budget.from||e.time>budget.until+EPS){note(card,e,'excluded','hex payment','Unknown application or payment outside explicit budget window.');continue;}
   if(e.target===undefined||e.explicitDamage===undefined){note(card,e,'unknown','hex payment','Explicit paid damage and confirmed target are required.');continue;}
   if(!e.target.alive||e.target.id!==budget.targetId||e.explicitDamage>budget.remaining||budget.remaining<=0){note(card,e,'excluded','hex payment','Target mismatch, dead target or exhausted/exceeded remaining budget.');continue;}
   const amount=e.explicitDamage;
   budget.remaining=Math.max(0,budget.remaining-amount);
   emit(card,e,'modeled',{kind:'damage',mechanic:'hex bolt explicit payment',targetId:e.target.id,amount,base:amount,multiplier:1},
    formula('{explicitDamage}',{explicitDamage:amount},amount,'damage','Caller-supplied payment only; no inferred tick timing, count or division.'));
   continue;
  }
  if(e.time-(last.get(id)??0)+EPS<p.every){note(card,e,'excluded','interval effect','Earlier than documented minimum interval.');continue;}
  last.set(id,e.time);
  if(e.kind==='time-rift-cast'){
   if(e.damageBase===undefined||!e.targets){note(card,e,'unknown','time rift','Explicit damage basis/target geometry required.');continue;}
   const targets=e.targets.filter(t=>t.alive&&t.distance<=p.range+EPS&&Math.abs(t.angleFromFacing)<=p.angle/2+EPS);
   if(!targets.length)note(card,e,'excluded','time rift','No supplied live target in reference cone.');
   for(const target of targets)damage(card,e,target,e.damageBase,p.mult,'time rift slash','Caller-supplied damage basis; registered full cone angle used as reference geometry.',p.range);
  }else if(e.kind==='holy-ray'){
   if(e.strongestConfirmed===false||e.target?.alive===false){note(card,e,'excluded','holy ray','Supplied target is dead or not confirmed strongest.');continue;}
   if(e.recent3SecDamage===undefined||!e.target||e.strongestConfirmed!==true){note(card,e,'unknown','holy ray','Explicit strongest live target and prior three-second aggregate damage required.');continue;}
   damage(card,e,e.target,e.recent3SecDamage,p.mult,'holy ray','Registered fraction of caller-supplied preceding three-second output; target rank supplied explicitly.');
  }else if(e.kind==='hex-apply'){
   if(e.target?.alive===false){note(card,e,'excluded','hex apply','Supplied target is not alive.');continue;}
   if(e.recent3SecDamage===undefined||!e.target){note(card,e,'unknown','hex apply','Explicit selected target and prior three-second aggregate damage required.');continue;}
   const amount=e.recent3SecDamage*p.mult,until=e.time+p.secs;
   hexBudgets.set(e.id,{targetId:e.target.id,from:e.time,until,remaining:amount});
   emit(card,e,'modeled',{kind:'periodic-budget',mechanic:'hex bolt',applicationEventId:e.id,targetId:e.target.id,amount,duration:p.secs,until},
    formula('{recent3SecDamage} * {multiplier}',{recent3SecDamage:e.recent3SecDamage,multiplier:p.mult},amount,'damage',
     'Predicted total over the documented window; budget is not an actual hit or included in realized damage.'));
  }
 }
 return {schema:EFFECT_V3_SCHEMA,mode:s.mode,referenceOnly:true,cards,unresolved,rows,limitations};
}
