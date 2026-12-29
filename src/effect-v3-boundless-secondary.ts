/** Explicit Boundless reference events. Text-only DPS ratios are not damage
 * ticks; displayed rounded coefficients stay distinct from registry values. */
import {EFFECT_V3_SCHEMA,resolveEffectV3Card,type EffectV3CardInput,type EffectV3Card,type EffectV3Mode,type EffectV3Target} from './effect-v3-event-contract.ts';
import {HERO_BASE_CARD} from './card-abilities.ts';
import type {TimedEffectRow,TimedFormula} from './effect-v3-timed.ts';
export const EFFECT_V3_BOUNDLESS_SECONDARY_IDS=[27304,27308,27310,27328,27329] as const;
type Id=typeof EFFECT_V3_BOUNDLESS_SECONDARY_IDS[number];
type Common={id:string;time:number;evidence:'observed'|'scenario'};
export type BoundlessSecondaryEvent=Common&(
 {kind:'start'}|
 {kind:'guardian-key';previousHitConfirmed?:boolean;target?:EffectV3Target;dps?:number;penetrationRatio?:number;keyEffectActive?:boolean}|
 {kind:'last-grace-hurt';hpBefore?:number;damageBeforeEffect?:number;sharedCooldownRemaining?:number;graceSelected?:boolean}|
 {kind:'prayer-light';target?:EffectV3Target;dps?:number;hpBefore?:number;maxHp?:number;keyEffectActive?:boolean}|
 {kind:'army-dead';target?:EffectV3Target;nearestConfirmed?:boolean;dps?:number;hasteRatio?:number;keyEffectActive?:boolean}|
 {kind:'valkyrie-window'}|
 {kind:'valkyrie-hit';windowEventId:string;target?:EffectV3Target;damageBeforeEffect?:number;splashBase?:number;splashTargets?:readonly EffectV3Target[]}
);
export type BoundlessSecondaryScenario={schema:typeof EFFECT_V3_SCHEMA;mode:EffectV3Mode;cards:readonly EffectV3CardInput[];events:readonly BoundlessSecondaryEvent[];cardStep?:number};
type DPSReference={kind:'dps-reference';mechanic:string;targetId:string;rate:number;baseDps:number;multiplier:number;displayRounded:boolean};
type BoundlessDetail=TimedEffectRow['detail']|DPSReference|
 {kind:'survival';mechanic:'fatal-protection';retainedHp:number;candidatePreventedDamage:number;cooldownUntil:number;sharedWith:4996}|
 {kind:'modifier';mechanic:'valkyrie window'|'valkyrie hit';factor:number;duration?:number;until?:number;targetId?:string;incrementDamage?:number;resultDamage?:number};
type BoundlessFormula=Omit<TimedFormula,'unit'>&{unit:TimedFormula['unit']|'dps-reference'};
export type BoundlessSecondaryRow=Omit<TimedEffectRow,'detail'|'formula'>&{detail:BoundlessDetail;formula?:BoundlessFormula;
 parameterSource:'registry'|'display-rounded-description'};
export type BoundlessSecondaryResult={schema:typeof EFFECT_V3_SCHEMA;mode:EffectV3Mode;referenceOnly:true;cards:readonly EffectV3Card[];
 unresolved:readonly {card:EffectV3CardInput;reason:string}[];rows:readonly BoundlessSecondaryRow[];limitations:readonly string[]};
const ids=new Set<number>(EFFECT_V3_BOUNDLESS_SECONDARY_IDS);
const finite=(n:unknown):n is number=>typeof n==='number'&&Number.isFinite(n)&&n>=0&&n<=1e30;
const validTarget=(t:EffectV3Target)=>!!t&&typeof t.id==='string'&&!!t.id&&finite(t.distance)&&['normal','elite','boss'].includes(t.kind)&&typeof t.alive==='boolean';
const EPS=1e-8;
function validate(s:BoundlessSecondaryScenario){
 if(s.schema!==EFFECT_V3_SCHEMA||!['ordinary','pvp','guild-war','battlefield','world-boss'].includes(s.mode)||!Array.isArray(s.cards)||s.cards.length>100||new Set(s.cards.map(c=>c.slotId)).size!==s.cards.length||
  !Array.isArray(s.events)||!s.events.length||s.events.length>10000||s.events[0].kind!=='start'||s.events[0].time!==0)throw Error('Invalid Boundless secondary scenario');
 let time=-1;const seen=new Set<string>();
 for(const e of s.events){
  if(typeof e.id!=='string'||!e.id||seen.has(e.id)||!finite(e.time)||e.time>7200||e.time<time||!['observed','scenario'].includes(e.evidence)||e.kind==='start'&&time>=0||
  !['start','guardian-key','last-grace-hurt','prayer-light','army-dead','valkyrie-window','valkyrie-hit'].includes(e.kind))throw Error('Invalid Boundless secondary event');
  seen.add(e.id);time=e.time;
  for(const key of ['dps','penetrationRatio','hpBefore','maxHp','damageBeforeEffect','sharedCooldownRemaining','hasteRatio','splashBase'] as const){
   const n=(e as unknown as Record<string,unknown>)[key];if(n!==undefined&&!finite(n))throw Error('Invalid Boundless operand: '+key);
  }
  for(const key of ['previousHitConfirmed','graceSelected','nearestConfirmed','keyEffectActive'] as const){
   const n=(e as unknown as Record<string,unknown>)[key];if(n!==undefined&&typeof n!=='boolean')throw Error('Invalid Boundless confirmation: '+key);
  }
  if('target' in e&&e.target!==undefined&&!validTarget(e.target))throw Error('Invalid Boundless target');
  if(e.kind==='prayer-light'&&(e.maxHp===0||e.hpBefore!==undefined&&e.maxHp!==undefined&&e.hpBefore>e.maxHp))throw Error('Invalid prayer HP');
  if(e.kind==='valkyrie-hit'&&(!e.windowEventId||e.splashTargets!==undefined&&(!Array.isArray(e.splashTargets)||e.splashTargets.length>200||
   e.splashTargets.some((t:EffectV3Target)=>!validTarget(t))||new Set(e.splashTargets.map((t:EffectV3Target)=>t.id)).size!==e.splashTargets.length)))throw Error('Invalid Valkyrie hit targets');
 }
}
const textual=new Set<number>([27304,27310,27329]);
/** Parse exact frozen level text; do not interpolate or extrapolate. */
function textCoeff(id:number,description:string):number|null{
 const pattern=id===27304?/^【守護者之鑰】打過的敵人 \+10% DPS，×（1＋穿透×([\d.]+)）$/:
  id===27310?/^【祈願聖光】每 10 秒 2 倍 DPS，×（1＋HP%×([\d.]+)）$/:
  /^【亡者軍勢】最近 1 隻 10% DPS，×（1＋急速×([\d.]+)）$/;
 const m=description.match(pattern),n=m?Number(m[1]):NaN;return finite(n)?n:null;
}
const limitations=[
 'Explicit events/operands only. DPS-reference rows cannot be summed as hits or total DPS; no automatic damage, reset, roll or HP progression.',
 'Guardian/Prayer/Army coefficients are rounded display text (exact card/rank), not a full precision runtime parameter; key effects are not resolved.',
 'Guardian previous-hit and Army nearest-target confirmations must be supplied. Army cadence/initial phase and damage tick conversion not inferred.',
 'Grace requires actual lethal damage, explicit shared cooldown amount and selected protection; no priority against Undying Heart/gear, state reset, or HP=1 trigger is inferred.',
 'Valkyrie window begins only on a supplied event, no first activation assumed. Pair 300272 registered setMult scope unknown; no guessed bonus, overlap or splash base.',
 'Nonordinary mode coefficients and duplicate stacking unknown.'
] as const;
export function simulateBoundlessSecondaryV3(s:BoundlessSecondaryScenario):BoundlessSecondaryResult{
 validate(s);
 const cards:EffectV3Card[]=[],unresolved:BoundlessSecondaryResult['unresolved'][number][]=[],rows:BoundlessSecondaryRow[]=[];
 const groups=new Map<number,EffectV3Card[]>();
 for(const input of s.cards){
  const reg=input.catalogId%1_000_000,id=HERO_BASE_CARD[reg]??reg;if(!ids.has(id))continue;
  const resolved=resolveEffectV3Card(input,s.cardStep);
  if(!resolved){unresolved.push({card:{...input},reason:'Exact registered card/level/description absent.'});continue;}
  let params=resolved.params;
  if(textual.has(id)){
   const coefficient=textCoeff(id,resolved.description);
   if(coefficient===null){unresolved.push({card:{...input},reason:'Exact description coefficient unavailable.'});continue;}
   params=Object.freeze({...params,displayCoefficient:coefficient,dpsFactor:id===27310?2:.1,
    ...(id===27310?{interval:10,range:12}:id===27329?{range:8}:{})});
  }else if((id===27308?['cd']:['every','secs','dmg','splash','r','setMult']).some(k=>!finite(params[k]))){
   unresolved.push({card:{...input},reason:'Required registry coefficients unavailable.'});continue;
  }
  const card={...resolved,params,support:'implemented' as const};cards.push(card);groups.set(id,[...(groups.get(id)??[]),card]);
 }
 const formula=(expression:string,inputs:Record<string,number>,value:number,unit:BoundlessFormula['unit'],basis:string):BoundlessFormula=>{
  if(!finite(value))throw Error('Non-finite Boundless result');
  return {expression,substituted:expression.replace(/\{([^{}]+)\}/g,(token,key)=>Object.hasOwn(inputs,key)?String(inputs[key]):token),inputs,value,unit,basis};
 };
 const emit=(card:EffectV3Card,e:BoundlessSecondaryEvent,status:BoundlessSecondaryRow['status'],detail:BoundlessDetail,f?:BoundlessFormula)=>rows.push({
  ordinal:rows.length,eventId:e.id,time:e.time,evidence:e.evidence,canonicalId:card.canonicalId,registryId:card.registryId,catalogId:card.catalogId,slotId:card.slotId,
  level:card.level,status,detail,parameters:card.params,provenance:card.provenance,parameterSource:textual.has(card.canonicalId)?'display-rounded-description':'registry',...(f?{formula:f}:{})});
 const note=(card:EffectV3Card,e:BoundlessSecondaryEvent,status:BoundlessSecondaryRow['status'],reason:string)=>emit(card,e,status,{kind:'eligibility',mechanic:'Boundless secondary',reason});
 const active=new Map<number,EffectV3Card>();for(const [id,group] of groups){
  if(group.length===1)active.set(id,group[0]);else for(const c of group)note(c,s.events[0],'unknown','Duplicate stacking and priority not disclosed.');
 }
 const pair=s.cards.some(c=>{const reg=c.catalogId%1_000_000;return (HERO_BASE_CARD[reg]??reg)===300272;});
 let lastPrayer=-Infinity,lastGrace=-Infinity,lastWindow=-Infinity;
 const windows=new Map<string,number>();
 for(const e of s.events){
  if(e.kind==='start'){
   const valk=active.get(27328);if(valk)emit(valk,e,'modeled',{kind:'reward-modifier',mechanic:'treasure',ratio:.05},formula('{ratio}',{ratio:.05},.05,'ratio','Registered reward only.'));
   continue;
  }
  const id:Id=e.kind==='guardian-key'?27304:e.kind==='last-grace-hurt'?27308:e.kind==='prayer-light'?27310:e.kind==='army-dead'?27329:27328;
  const card=active.get(id);if(!card)continue;const p=card.params;
  if(s.mode!=='ordinary'){note(card,e,'unknown','Nonordinary coefficients not verified.');continue;}
  if(e.kind==='guardian-key'||e.kind==='prayer-light'||e.kind==='army-dead'){
   if(e.keyEffectActive!==false){note(card,e,'unknown','Key-effect state must explicitly be inactive; augmented coefficients/range unknown.');continue;}
   if(!e.target||e.dps===undefined){note(card,e,'unknown','Explicit live target and DPS operand required.');continue;}
   if(!e.target.alive||p.range!==undefined&&e.target.distance>p.range){note(card,e,'excluded','Dead or out-of-range target.');continue;}
   let ratio:number|undefined;
   if(e.kind==='guardian-key'){
    if(e.previousHitConfirmed!==true){note(card,e,e.previousHitConfirmed===false?'excluded':'unknown','Previously-hit target not confirmed.');continue;}
    ratio=e.penetrationRatio;
   }else if(e.kind==='army-dead'){
    if(e.nearestConfirmed!==true){note(card,e,e.nearestConfirmed===false?'excluded':'unknown','Nearest-target identity not confirmed.');continue;}
    ratio=e.hasteRatio;
   }else{
    if(e.time-lastPrayer+EPS<p.interval){note(card,e,'excluded','Prayer interval not elapsed.');continue;}
    if(e.maxHp!==undefined&&e.hpBefore!==undefined)ratio=e.hpBefore/e.maxHp;
   }
   if(ratio===undefined){note(card,e,'unknown','Missing penetration/haste/HP ratio operand.');continue;}
   const rate=e.dps*p.dpsFactor*(1+ratio*p.displayCoefficient);
   if(e.kind==='prayer-light')lastPrayer=e.time;
   emit(card,e,'modeled',{kind:'dps-reference',mechanic:e.kind,targetId:e.target.id,rate,baseDps:e.dps,multiplier:p.dpsFactor*(1+ratio*p.displayCoefficient),displayRounded:true},
    formula('{dps} * {baseFactor} * (1 + {ratio} * {displayCoefficient})',{dps:e.dps,baseFactor:p.dpsFactor,ratio,displayCoefficient:p.displayCoefficient},rate,'dps-reference','Exact level wiki display formula, rounded coefficient; not a damage tick.'));
   continue;
  }
  if(e.kind==='last-grace-hurt'){
   if(e.hpBefore===undefined||e.damageBeforeEffect===undefined||e.sharedCooldownRemaining===undefined||e.graceSelected===undefined){note(card,e,'unknown','Explicit HP, damage, shared cooldown and selected protection required.');continue;}
   if(e.hpBefore<=1){note(card,e,'unknown','HP=1 trigger not established (zero HP invalid living state).');continue;}
   if(e.damageBeforeEffect<e.hpBefore||e.sharedCooldownRemaining>0||e.time-lastGrace+EPS<p.cd||!e.graceSelected){note(card,e,'excluded','Not lethal, protection not selected or shared cooldown active.');continue;}
   const prevented=e.damageBeforeEffect-(e.hpBefore-1);lastGrace=e.time;
   emit(card,e,'modeled',{kind:'survival',mechanic:'fatal-protection',retainedHp:1,candidatePreventedDamage:prevented,cooldownUntil:e.time+p.cd,sharedWith:4996},
    formula('{damage} - ({hp} - 1)',{damage:e.damageBeforeEffect,hp:e.hpBefore},prevented,'hp','Explicit selected shared fatal protection; no damage output.'));
   continue;
  }
  if(e.kind==='valkyrie-window'){
   if(e.time-lastWindow+EPS<p.every){note(card,e,'excluded','Window interval not elapsed.');continue;}
   lastWindow=e.time;windows.set(e.id,e.time+p.secs);
   if(pair){note(card,e,'unknown','Pair 300272 active in input; setMult scope not established.');continue;}
   emit(card,e,'modeled',{kind:'modifier',mechanic:'valkyrie window',factor:1+p.dmg,duration:p.secs,until:e.time+p.secs},
    formula('1 + {increase}',{increase:p.dmg},1+p.dmg,'ratio','Registered damage modifier window; no hit assumed.'));
   continue;
  }
  const until=windows.get(e.windowEventId);
  if(until===undefined||e.time>=until){note(card,e,'excluded','No active linked window (endpoint not inferred).');continue;}
  if(pair){note(card,e,'unknown','Pair set multiplier scope unknown.');continue;}
  if(!e.target||!e.target.alive||e.damageBeforeEffect===undefined){note(card,e,'unknown','Explicit live primary and pre-effect damage required.');continue;}
  const result=e.damageBeforeEffect*(1+p.dmg);
  emit(card,e,'modeled',{kind:'modifier',mechanic:'valkyrie hit',factor:1+p.dmg,targetId:e.target.id,incrementDamage:e.damageBeforeEffect*p.dmg,resultDamage:result},
   formula('{base} * (1 + {increase})',{base:e.damageBeforeEffect,increase:p.dmg},result,'damage','Modified parent damage, not separate damage row.'));
  if(e.splashBase===undefined||e.splashTargets===undefined){note(card,e,'unknown','Explicit splash damage operand and actual center-relative targets required.');continue;}
  for(const t of e.splashTargets){
   if(!t.alive||t.id===e.target.id||t.distance>p.r)continue;
   const amount=e.splashBase*p.splash;
   emit(card,e,'modeled',{kind:'damage',mechanic:'valkyrie splash',targetId:t.id,amount,base:e.splashBase,multiplier:p.splash,radius:p.r},
    formula('{splashBase} * {ratio}',{splashBase:e.splashBase,ratio:p.splash},amount,'damage','Explicit caller supplied splash basis; primary excluded.'));
  }
 }
 return {schema:EFFECT_V3_SCHEMA,mode:s.mode,referenceOnly:true,cards,rows,unresolved,limitations};
}
