/** Independent timed-effect reference handlers. No V2 mutation, assumed hit
 * cadence, random branch, target placement, HP progression or game execution. */
import {EFFECT_V3_SCHEMA,resolveEffectV3Card,type EffectV3Card,type EffectV3CardInput,type EffectV3Mode,type EffectV3Target,type EffectV3TraceRow} from './effect-v3-event-contract.ts';
import {HERO_BASE_CARD} from './card-abilities.ts';

export const EFFECT_V3_TIMED_IDS=[4392,4419,4508,4591] as const;
type TimedId=typeof EFFECT_V3_TIMED_IDS[number];
type Common={id:string;time:number;evidence:'observed'|'scenario'};
type ConeTarget=EffectV3Target&{angleFromFacing:number};
export type TimedEffectEvent=Common&(
 {kind:'start'}|
 {kind:'turret-shot';turretIndex:number;basicHit?:number;haste?:number;primaryTargetId?:string;playerTargets?:readonly EffectV3Target[];blastTargets?:readonly EffectV3Target[]}|
 {kind:'shield-grant';maxHp?:number}|
 {kind:'shield-break';grantEventId:string;averageHit?:number;targets?:readonly EffectV3Target[]}|
 {kind:'shield-end';grantEventId:string}|
 {kind:'bee-spawn'}|
 {kind:'bee-sting';spawnEventId:string;damageBase?:number;target?:EffectV3Target}|
 {kind:'cone-cast';canonicalId:4591;damageBase?:number;targets?:readonly ConeTarget[]}
);
export type TimedEffectScenario={schema:typeof EFFECT_V3_SCHEMA;mode:EffectV3Mode;cards:readonly EffectV3CardInput[];events:readonly TimedEffectEvent[];cardStep?:number};
export type TimedFormula={expression:string;substituted:string;inputs:Readonly<Record<string,number>>;value:number;unit:'damage'|'hp'|'count'|'ratio';basis:string};
export type TimedDetail=
 {kind:'damage';mechanic:string;targetId:string;amount:number;base:number;multiplier:number;radius?:number}|
 {kind:'shield';mechanic:'grant'|'break'|'end';grantEventId:string;capacity?:number}|
 {kind:'deployment';mechanic:'turret'|'bee';count:number;maximum:number;spawnEventId?:string;until?:number;visualLimitPerSecond?:number}|
 {kind:'reward-modifier';mechanic:'treasure';ratio:number}|
 {kind:'eligibility';mechanic:string;reason:string};
export type TimedEffectRow=Omit<EffectV3TraceRow,'detail'>&{detail:TimedDetail;formula?:TimedFormula};
export type TimedEffectResult={schema:typeof EFFECT_V3_SCHEMA;referenceOnly:true;mode:EffectV3Mode;cards:readonly EffectV3Card[];
 unresolved:readonly {card:EffectV3CardInput;reason:string}[];rows:readonly TimedEffectRow[];limitations:readonly string[]};
const finite=(n:unknown):n is number=>typeof n==='number'&&Number.isFinite(n)&&n>=0&&n<=1e30;
const EPS=1e-8;
const ids=new Set<number>(EFFECT_V3_TIMED_IDS),modes:readonly EffectV3Mode[]=['ordinary','pvp','guild-war','battlefield','world-boss'];
const requirements:Readonly<Record<TimedId,readonly string[]>>={4392:['maxN','kB','hK','range','rT','vMax','cK','vis'],4419:['every','shield','r','mult'],
 4508:['every','life','maxN','iv','mult'],4591:['every','angle','range','mult']};
function validTarget(t:EffectV3Target){return !!t&&typeof t.id==='string'&&!!t.id&&finite(t.distance)&&['normal','elite','boss'].includes(t.kind)&&typeof t.alive==='boolean';}
function validTargets(list:readonly EffectV3Target[]|undefined){return list===undefined||Array.isArray(list)&&list.length<=200&&list.every(validTarget)&&new Set(list.map(t=>t.id)).size===list.length;}
function validate(s:TimedEffectScenario){
 if(s.schema!==EFFECT_V3_SCHEMA||!modes.includes(s.mode)||!Array.isArray(s.cards)||s.cards.length>100||new Set(s.cards.map(c=>c.slotId)).size!==s.cards.length||
  !Array.isArray(s.events)||!s.events.length||s.events.length>10000||s.events[0].kind!=='start'||s.events[0].time!==0)throw Error('Invalid timed effect scenario');
 let time=-1;const seen=new Set<string>();
 for(const e of s.events){
  if(typeof e.id!=='string'||!e.id||seen.has(e.id)||!finite(e.time)||e.time>7200||e.time<time||!['observed','scenario'].includes(e.evidence)||e.kind==='start'&&time>=0)throw Error('Invalid timed effect order');
  seen.add(e.id);time=e.time;
  for(const key of ['basicHit','haste','maxHp','averageHit','damageBase'] as const){
   const operand=(e as unknown as Record<string,unknown>)[key];
   if(operand!==undefined&&!finite(operand))throw Error('Invalid timed operand: '+key);
  }
  if(e.kind==='shield-grant'&&e.maxHp===0)throw Error('Maximum HP must be positive');
  if('targets' in e&&!validTargets(e.targets)||e.kind==='turret-shot'&&(!validTargets(e.playerTargets)||!validTargets(e.blastTargets)||
   !Number.isSafeInteger(e.turretIndex)||e.turretIndex<0||e.primaryTargetId!==undefined&&(typeof e.primaryTargetId!=='string'||!e.primaryTargetId)))throw Error('Invalid timed targets/turret');
  if(e.kind==='cone-cast'&&(e.canonicalId!==4591||e.targets?.some((t:ConeTarget)=>!Number.isFinite(t.angleFromFacing)||Math.abs(t.angleFromFacing)>180)))throw Error('Invalid cone angle/canonical ID');
  if((e.kind==='shield-end'||e.kind==='shield-break')&&!e.grantEventId||e.kind==='bee-sting'&&(!e.spawnEventId||e.target!==undefined&&!validTarget(e.target)))throw Error('Invalid referenced effect instance');
  if(!['start','turret-shot','shield-grant','shield-break','shield-end','bee-spawn','bee-sting','cone-cast'].includes(e.kind))throw Error('Unknown timed event');
 }
}
const limitations=[
 'Caller-supplied isolated events and operands only; model is not verified gameplay or additive DPS.',
 'DamageBase is supplied by the caller where the description does not disclose a damage basis; no inferred average/skill coefficient.',
 'No first event at time zero guessed. Timers use documented minimum spacing; no generated attacks or target positions.',
 'Turret visual shot cap is a display limit, not an inferred damage-rate cap. Duplicate mixed ranks/hero variants are unresolved.',
 'Shield refresh/stacking/expiry is not inferred. Honeybee first tick/duration endpoint and target selection are conservative explicit references.',
 'Cone full-angle interpretation is a labelled geometric reference; actual game facing/hitbox rules and nonordinary coefficients remain unverified.',
] as const;

export function simulateTimedEffectsV3(s:TimedEffectScenario):TimedEffectResult{
 validate(s);
 const cards:EffectV3Card[]=[],unresolved:TimedEffectResult['unresolved'][number][]=[],rows:TimedEffectRow[]=[];
 const groups=new Map<number,EffectV3Card[]>();
 for(const input of s.cards){
  const reg=input.catalogId%1_000_000,canonical=HERO_BASE_CARD[reg]??reg;
  if(!ids.has(canonical))continue;
  const resolved=resolveEffectV3Card(input,s.cardStep);
  if(!resolved||requirements[canonical as TimedId].some(key=>!finite(resolved.params[key]))){
   unresolved.push({card:{...input},reason:'Exact card registration or required finite coefficient missing.'});continue;
  }
  const card={...resolved,support:'implemented' as const};cards.push(card);
  groups.set(canonical,[...(groups.get(canonical)??[]),card]);
 }
 const start=s.events[0];
 const emit=(c:EffectV3Card,e:TimedEffectEvent,status:TimedEffectRow['status'],detail:TimedDetail,formula?:TimedFormula)=>{
  const siblings=groups.get(c.canonicalId);
  rows.push({ordinal:rows.length,eventId:e.id,time:e.time,evidence:e.evidence,canonicalId:c.canonicalId,registryId:c.registryId,catalogId:c.catalogId,
   slotId:c.slotId,level:c.level,status,detail,parameters:c.params,provenance:c.provenance,
   ...(formula?{formula}:{}),...(siblings&&siblings.length>1?{relatedSources:[...siblings]}:{})});
 };
 const note=(c:EffectV3Card,e:TimedEffectEvent,status:TimedEffectRow['status'],mechanic:string,reason:string)=>
  emit(c,e,status,{kind:'eligibility',mechanic,reason});
 const active=new Map<number,EffectV3Card>();
 for(const [id,group] of groups){
  if(group.length===1||id===4392&&group.every(c=>c.registryId===group[0].registryId&&c.level===group[0].level&&JSON.stringify(c.params)===JSON.stringify(group[0].params)))
   active.set(id,group[0]);
  else for(const c of group)note(c,start,'unknown','duplicate copies','Combination/priority between these copies is not disclosed.');
 }
 const c=(id:number)=>active.get(id);
 const restricted=s.mode!=='ordinary';
 const formula=(expression:string,inputs:Record<string,number>,value:number,unit:TimedFormula['unit'],basis:string):TimedFormula=>{
  if(!finite(value))throw Error('Non-finite timed formula result');
  return {expression,substituted:expression.replace(/\{([^{}]+)\}/g,(token,key)=>Object.hasOwn(inputs,key)?String(inputs[key]):token),inputs,value,unit,basis};
 };
 const damage=(card:EffectV3Card,e:TimedEffectEvent,target:EffectV3Target,base:number,multiplier:number,mechanic:string,radius?:number,basis='Caller-supplied damage operand; game basis unverified.')=>{
  const amount=base*multiplier;
  emit(card,e,'modeled',{kind:'damage',mechanic,targetId:target.id,amount,base,multiplier,...(radius===undefined?{}:{radius})},
   formula('{base} * {multiplier}',{base,multiplier},amount,'damage',basis));
 };
 let lastShield=0,lastBee=0,lastCone=0;
 const shields=new Map<string,boolean>(); // true: unambiguous live grant; false: overlap unresolved.
 const bees=new Map<string,{spawn:number;until:number;last:number}>();
 const turret=c(4392),turretCopies=groups.get(4392)?.length??0,turretCap=restricted?6:15;
 const turretCount=turret?Math.min(turretCap,turret.params.maxN*turretCopies):0;
 for(const e of s.events){
  if(e.kind==='start'){
   if(turret)emit(turret,e,'modeled',{kind:'deployment',mechanic:'turret',count:turretCount,maximum:turretCap,visualLimitPerSecond:turret.params.vis},
    formula('min({cap}, {perCard} * {copies})',{cap:turretCap,perCard:turret.params.maxN,copies:turretCopies},turretCount,'count','Same exact rank copies; described deployment cap, not generated shots.'));
   const cone=c(4591);if(cone)emit(cone,e,'modeled',{kind:'reward-modifier',mechanic:'treasure',ratio:.03},
    formula('{ratio}',{ratio:.03},.03,'ratio','Registered description: treasure rate +3%, not damage.'));
   continue;
  }
  if(e.kind==='turret-shot'){
   if(!turret)continue;
   const p=turret.params;
   if(e.turretIndex>=turretCount){note(turret,e,'excluded','turret shot','Turret index exceeds the modeled deployment count.');continue;}
   if(e.basicHit===undefined||e.haste===undefined||!e.primaryTargetId||!e.playerTargets||!e.blastTargets){
    note(turret,e,'unknown','turret shot','Explicit normal-attack damage, haste ratio, nearest primary and actual blast hit set required.');continue;
   }
   const nearby=e.playerTargets.filter(t=>t.alive&&t.distance<=p.range+EPS),primary=nearby.find(t=>t.id===e.primaryTargetId);
   if(!primary||nearby.some(t=>t.distance<primary.distance-EPS)){
    note(turret,e,'excluded','turret aim','Supplied primary is not an eligible nearest target in the stated range.');continue;
   }
   const center=e.blastTargets.find(t=>t.id===primary.id);
   if(!center||!center.alive||center.kind!==primary.kind||center.distance>EPS||e.blastTargets.length>p.vMax||
    e.blastTargets.some(t=>!t.alive||t.distance>p.rT+EPS)){
    note(turret,e,'unknown','turret blast','Actual hit set must contain its origin and satisfy the described range/target cap. No target selection inferred.');continue;
   }
   const modeFactor=restricted?.5:1;
   for(const target of e.blastTargets){
    const extras=target.kind==='boss'?0:Math.max(0,e.blastTargets.length-1);
    const multiplier=p.kB*(1+e.haste*p.hK)*(1+extras*p.cK)*modeFactor;
    const amount=e.basicHit*multiplier;
    emit(turret,e,'modeled',{kind:'damage',mechanic:'turret blast',targetId:target.id,amount,base:e.basicHit,multiplier,radius:p.rT},
     formula('{basicHit} * ({baseFactor} * (1 + {haste} * {hasteFactor}) * (1 + {extraTargets} * {extraFactor}) * {modeFactor})',
      {basicHit:e.basicHit,baseFactor:p.kB,haste:e.haste,hasteFactor:p.hK,extraTargets:extras,extraFactor:p.cK,modeFactor},amount,'damage',
      'Actual supplied turret shot; additional hit targets increase nonboss damage only; no attack cadence invented.'));
   }
  }else if(e.kind==='shield-grant'){
   const card=c(4419);if(!card)continue;
   if(restricted){note(card,e,'unknown','shield grant','Nonordinary mode coefficient not verified.');continue;}
   if(e.time-lastShield+EPS<card.params.every){note(card,e,'excluded','shield grant','Earlier than documented grant interval.');continue;}
   lastShield=e.time;
   if(shields.size){for(const id of shields.keys())shields.set(id,false);shields.set(e.id,false);note(card,e,'unknown','shield overlap','Stack/refresh policy not disclosed; explicit end/break required before a clean grant.');continue;}
   shields.set(e.id,true);
   if(e.maxHp===undefined){note(card,e,'eligible','shield grant','Explicit grant exists, but maximum HP is missing.');continue;}
   const capacity=e.maxHp*card.params.shield;
   emit(card,e,'modeled',{kind:'shield',mechanic:'grant',grantEventId:e.id,capacity},
    formula('{maxHp} * {shieldRate}',{maxHp:e.maxHp,shieldRate:card.params.shield},capacity,'hp','Registered shield amount; no damage or HP mutation.'));
  }else if(e.kind==='shield-end'||e.kind==='shield-break'){
   const card=c(4419);if(!card)continue;
   if(!shields.has(e.grantEventId)){note(card,e,'excluded','shield end','No live supplied grant matches this event.');continue;}
   const clear=shields.get(e.grantEventId);shields.delete(e.grantEventId);
   if(e.kind==='shield-end'){emit(card,e,'modeled',{kind:'shield',mechanic:'end',grantEventId:e.grantEventId});continue;}
   if(!clear){note(card,e,'unknown','shield break','Overlapping grant identity unresolved; no burst assumed.');continue;}
   emit(card,e,'modeled',{kind:'shield',mechanic:'break',grantEventId:e.grantEventId});
   if(e.averageHit===undefined||!e.targets){note(card,e,'unknown','shield break burst','Explicit average hit and target distances required.');continue;}
   const targets=e.targets.filter(t=>t.alive&&t.distance<=card.params.r+EPS);
   if(!targets.length)note(card,e,'excluded','shield break burst','No supplied live target within the registered radius.');
   for(const target of targets)damage(card,e,target,e.averageHit,card.params.mult,'shield break burst',card.params.r,'Description uses the average single-hit damage supplied at the explicit break.');
  }else if(e.kind==='bee-spawn'){
   const card=c(4508);if(!card)continue;
   if(restricted){note(card,e,'unknown','bee spawn','Nonordinary mode behavior not verified.');continue;}
   const p=card.params;
   if(e.time-lastBee+EPS<p.every){note(card,e,'excluded','bee spawn','Earlier than documented spawn interval.');continue;}
   const count=[...bees.values()].filter(b=>e.time<b.until-EPS).length;
   if(count>=p.maxN){note(card,e,'excluded','bee spawn','Documented simultaneous bee cap already reached.');continue;}
   lastBee=e.time;bees.set(e.id,{spawn:e.time,until:e.time+p.life,last:e.time});
   emit(card,e,'modeled',{kind:'deployment',mechanic:'bee',spawnEventId:e.id,count:count+1,maximum:p.maxN,until:e.time+p.life});
  }else if(e.kind==='bee-sting'){
   const card=c(4508);if(!card)continue;
   const b=bees.get(e.spawnEventId);
   if(!b||e.time>b.until+EPS||e.time-b.last+EPS<card.params.iv){note(card,e,'excluded','bee sting','Unknown/expired bee or earlier than documented sting interval.');continue;}
   if(Math.abs(e.time-b.until)<=EPS){note(card,e,'unknown','bee expiry endpoint','Whether an exactly-expiring bee ticks first is not disclosed.');continue;}
   b.last=e.time;
   if(e.damageBase===undefined||!e.target){note(card,e,'unknown','bee sting','Explicit target and damage basis required; no enemy or attack invented.');continue;}
   if(!e.target.alive){note(card,e,'excluded','bee sting','Supplied target is not alive.');continue;}
   damage(card,e,e.target,e.damageBase,card.params.mult,'bee sting');
  }else if(e.kind==='cone-cast'){
   const card=c(e.canonicalId);if(!card)continue;
   if(restricted){note(card,e,'unknown','cone cast','Nonordinary mode coefficient not verified.');continue;}
   const p=card.params;
   if(e.time-lastCone+EPS<p.every){note(card,e,'excluded','cone cast','Earlier than documented interval.');continue;}
   lastCone=e.time;
   if(e.damageBase===undefined||!e.targets){note(card,e,'unknown','cone cast','Explicit damage basis and targets relative to facing required.');continue;}
   const targets=e.targets.filter(t=>t.alive&&t.distance<=p.range+EPS&&Math.abs(t.angleFromFacing)<=p.angle/2+EPS);
   if(!targets.length)note(card,e,'excluded','cone cast','No supplied live target in modeled cone.');
   for(const target of targets)damage(card,e,target,e.damageBase,p.mult,'forward cone',p.range,'Caller-supplied basis; registered total cone angle interpreted symmetrically as reference geometry.');
  }
 }
 return {schema:EFFECT_V3_SCHEMA,referenceOnly:true,mode:s.mode,cards,unresolved,rows,limitations};
}
