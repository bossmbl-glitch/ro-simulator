/** Reference-only event replay for reactive/counter cards. No inferred damage,
 * state reset, hero priority, set activation or aggregate combat simulation. */
import {cardAbilities} from './card-combat-score.ts';
import {cardAbilityText,HERO_BASE_CARD} from './card-abilities.ts';
import descriptions from './data/hans-mvp-descriptions.json' with {type:'json'};
import reference from './data/hans-20261229-v1-card-params.json' with {type:'json'};
import expansion from './data/hans-card-sets.json' with {type:'json'};
import latest from './data/hans-v02840.json' with {type:'json'};

export const EFFECT_REACTIVE_SCHEMA='jerry-effect-reactive-replay-v3.1' as const;
export const EFFECT_REACTIVE_IDS=[4242,4342,4354,4407,4698] as const;
export type ReactiveId=typeof EFFECT_REACTIVE_IDS[number];
type Mode='ordinary'|'pvp'|'guild-war'|'battlefield'|'world-boss';
export type ReactiveCardInput={slotId:string;catalogId:number;level:number};
type Common={id:string;time:number;evidence:'observed'|'scenario'};
type Target={id:string;kind:'normal'|'elite'|'boss';alive:boolean;distance:number};
type Area={centerId:string;targets:readonly Target[]};
type Basis={amount:number;kind:'triggering-hit'|'average-hit'|'independent-observed-base'};
export type ReactiveEvent=Common&(
 {kind:'start'}|
 {kind:'hurt';eligible:boolean;countBefore4242?:number;armor?:number;averageHit?:number;recoilArea?:Area;
  maxHp?:number;energyBefore?:number;energyDamageBasis?:{amount:number;kind:'actual-hp-loss'|'damage-before-effect'|'independent-observed-base'};
  dischargeConfirmed?:boolean;chargeArea?:Area}|
 {kind:'dodge';eligible:boolean;syncReadyBefore?:boolean}|
 {kind:'hit';eligible:boolean;targetId:string;damageBeforeEffect?:number;countBefore4354?:number;syncReadyBefore?:boolean;countBefore4698?:number;
  drillPath?:{originId:string;confirmedOrderedForwardPath:boolean;targets:readonly (Target&{inForwardPath:boolean})[];basis?:Basis}}|
 {kind:'sync-copy';triggerEventId:string;priorHitEventId:string;targetId:string;eligible:boolean;targetAlive?:boolean;hitBefore?:number;fleeFraction?:number;
  /** Independent scenario convention. Source describes increasing copy + cap,
   * but not how the registered flee factor composes with rank base copy. */
  fleeComposition?:'multiplicative'|'additive-fraction';copyMode?:'damage-fraction'}|
 {kind:'kill';eligible:boolean;targetId:string;killCountBefore?:number;averageHit?:number;judgmentArea?:Area;markedBy4485?:boolean}
);
export type ReactiveScenario={schema:typeof EFFECT_REACTIVE_SCHEMA;mode:Mode;cards:readonly ReactiveCardInput[];events:readonly ReactiveEvent[]};
type Provenance={numericReference:string;descriptionVersion:string;descriptionSourceSha:string;descriptionSource:string;runtimeVerified:false;relatedReference?:Readonly<{version:string;sha256:string;source:string}>};
type Resolved=ReactiveCardInput&{registryId:number;canonicalId:ReactiveId;parameters:Readonly<Record<string,number>>;description:string;provenance:Provenance};
type Detail=
 {kind:'eligibility';mechanic:string;reason:string;operands?:Readonly<Record<string,number>>}|
 {kind:'count';mechanic:string;before:number;after:number;threshold:number}|
 {kind:'energy';mechanic:string;before:number;damageBasis:number;basisKind:string;storedFraction:number;candidateAdded:number;capacity:number;candidateAfter:number;overflow:number}|
 {kind:'state';mechanic:string;duration:number;until:number;triggerEventId:string}|
 {kind:'modifier';mechanic:string;factor:number;duration:number;until:number}|
 {kind:'damage';mechanic:string;targetId:string;amount:number;base:number;baseKind:string;multiplier:number;radius?:number;forwardRange?:number;pathOrdinal?:number;centerId?:string;armor?:number;armorFactor?:number;copyFraction?:number;fleeBonus?:number;triggerEventId?:string;priorHitEventId?:string};
type Status='modeled'|'eligible'|'unknown'|'excluded';
export type ReactiveTrace={ordinal:number;eventId:string;time:number;evidence:Common['evidence'];slotId:string;catalogId:number;registryId:number;canonicalId:ReactiveId;level:number;status:Status;detail:Detail;parameters:Resolved['parameters'];provenance:Provenance};
export type ReactiveResult={schema:typeof EFFECT_REACTIVE_SCHEMA;mode:Mode;referenceOnly:true;cards:readonly Resolved[];unresolved:readonly {card:ReactiveCardInput;reason:string}[];rows:readonly ReactiveTrace[];limitations:readonly string[]};
const IDs=EFFECT_REACTIVE_IDS as readonly number[],EPS=1e-8;
const finite=(x:unknown):x is number=>typeof x==='number'&&Number.isFinite(x)&&x>=0&&x<=1e30;
const integer=(x:unknown):x is number=>finite(x)&&Number.isInteger(x);
const canonical=(id:number)=>HERO_BASE_CARD[id%1_000_000]??id%1_000_000;
const expansionSha='82ee032e87dc72c597f3dd1a362a559803fbb5fa12e4e63b039bc2028447c39f';
const keys:Record<ReactiveId,readonly string[]>={4242:['n','r','mult','armK'],4342:['absorb','cap','mult','r'],4354:['n','secs','copy','cd','fleeK','fleeMax'],4407:['kills','r','mult','secs','dmg'],4698:['n','mult','tg','range']};
function resolve(c:ReactiveCardInput):Resolved|null{
 const registryId=c.catalogId%1_000_000,id=canonical(c.catalogId) as ReactiveId;
 // All five have ordinary catalog entries; hero and arbitrary raid offset are not equivalent.
 if(!IDs.includes(id)||registryId!==id||c.catalogId!==registryId)return null;
 const p=cardAbilities[id]?.levels[c.level-1],description=cardAbilityText(id,c.level);
 if(!p||!description||!keys[id].every(k=>finite(p[k])))return null;
 const parameters=id===4354?{...p,copyCap:latest.lkCap}:{...p};
 const descriptionEvidence=id===4698?{descriptionVersion:descriptions.version,descriptionSourceSha:descriptions.soulSha256,descriptionSource:'HANS registered descriptions'}:
 id===4407?{descriptionVersion:'project registry template',descriptionSourceSha:'9dc61193bcbe165c3f0ba989dc184dd9fa80ddc3d421087d47d2dd042838ff71',descriptionSource:'local card-abilities.ts'}:
 {descriptionVersion:expansion.version,descriptionSourceSha:expansionSha,descriptionSource:'local audited hans-card-sets.json'};
 return Object.freeze({...c,registryId,canonicalId:id,parameters:Object.freeze(parameters),description,provenance:Object.freeze({numericReference:reference.baselineSha256,...descriptionEvidence,runtimeVerified:false as const,...(id===4354?{relatedReference:{source:'local hans-v02840.json link copy cap',version:latest.version,sha256:'e1cc9298a26fb81678b99bb6b5da6bbb539185340084dc5adab8625e3f2116d0'}}:{})})});
}
const targetList=(ts:readonly Target[])=>Array.isArray(ts)&&ts.length<=200&&new Set(ts.map(t=>t.id)).size===ts.length&&ts.every(t=>typeof t.id==='string'&&!!t.id&&typeof t.alive==='boolean'&&finite(t.distance)&&['normal','elite','boss'].includes(t.kind));
const validArea=(a:Area|undefined)=>a===undefined||!!a&&typeof a.centerId==='string'&&!!a.centerId&&targetList(a.targets);
const validBasis=(b:Basis|undefined)=>b===undefined||!!b&&finite(b.amount)&&['triggering-hit','average-hit','independent-observed-base'].includes(b.kind);
const validNumber=(v:unknown)=>v===undefined||finite(v);
const validCount=(v:unknown)=>v===undefined||integer(v);
const validBool=(v:unknown)=>v===undefined||typeof v==='boolean';
function validate(s:ReactiveScenario){
 if(s.schema!==EFFECT_REACTIVE_SCHEMA||!['ordinary','pvp','guild-war','battlefield','world-boss'].includes(s.mode)||!Array.isArray(s.cards)||s.cards.length>100||
  !Array.isArray(s.events)||!s.events.length||s.events.length>10000||s.events[0].kind!=='start'||s.events[0].time!==0||
  new Set(s.cards.map(c=>c.slotId)).size!==s.cards.length||s.cards.some(c=>!c.slotId||!Number.isSafeInteger(c.catalogId)||c.catalogId<=0||!Number.isInteger(c.level)||c.level<1||c.level>22))throw Error('Invalid reactive scenario');
 let time=-1;const ids=new Set<string>();
 for(const e of s.events){
  if(!e.id||ids.has(e.id)||!finite(e.time)||e.time<time||e.time>7200||!['observed','scenario'].includes(e.evidence)||e.kind==='start'&&time>=0||
   !['start','hurt','dodge','hit','sync-copy','kill'].includes(e.kind))throw Error('Invalid reactive event order');
  ids.add(e.id);time=e.time;
  if(e.kind==='start')continue;
  if(typeof e.eligible!=='boolean')throw Error('Invalid reactive eligibility');
  if(e.kind==='hurt'&&(!validCount(e.countBefore4242)||![e.armor,e.averageHit,e.maxHp,e.energyBefore].every(validNumber)||e.maxHp===0||!validArea(e.recoilArea)||!validArea(e.chargeArea)||
   !validBool(e.dischargeConfirmed)||e.energyDamageBasis!==undefined&&(!e.energyDamageBasis||!finite(e.energyDamageBasis.amount)||!['actual-hp-loss','damage-before-effect','independent-observed-base'].includes(e.energyDamageBasis.kind))))throw Error('Invalid hurt operands');
  if(e.kind==='dodge'&&!validBool(e.syncReadyBefore))throw Error('Invalid dodge phase');
  if(e.kind==='hit'&&(!e.targetId||!validNumber(e.damageBeforeEffect)||!validCount(e.countBefore4354)||!validCount(e.countBefore4698)||!validBool(e.syncReadyBefore)||e.drillPath!==undefined&&(!e.drillPath||!e.drillPath.originId||typeof e.drillPath.confirmedOrderedForwardPath!=='boolean'||
   !targetList(e.drillPath.targets)||!e.drillPath.targets.every((t:Target&{inForwardPath:boolean})=>typeof t.inForwardPath==='boolean')||!validBasis(e.drillPath.basis))))throw Error('Invalid hit operands');
  if(e.kind==='sync-copy'&&(!e.targetId||!e.triggerEventId||!e.priorHitEventId||!validBool(e.targetAlive)||!validNumber(e.hitBefore)||!validNumber(e.fleeFraction)||
   e.copyMode!==undefined&&e.copyMode!=='damage-fraction'||e.fleeComposition!==undefined&&!['multiplicative','additive-fraction'].includes(e.fleeComposition)))throw Error('Invalid sync copy operands');
  if(e.kind==='kill'&&(!e.targetId||!validCount(e.killCountBefore)||!validNumber(e.averageHit)||!validArea(e.judgmentArea)||!validBool(e.markedBy4485)))throw Error('Invalid kill operands');
 }
}
const limitations=[
 'Frozen project ordinary-card registration and local text; not confirmed same-version Jerry runtime.',
 'Eligible hits, damage basis, actual energy prior state, armor, maximum HP, prior counters, kills, target paths and timer readiness are caller-supplied; no generated state or hit feedback.',
 'Energy storage is not incoming-damage mitigation; no overflow/reset inferred.',
 'Twin copy uses an explicitly confirmed independent copy basis/composition and registered 60% cap, not RNG, additional hit count or critical generation.',
 'Set S2/S7 and paired Nightmare effect are independently unresolved; no hero priority, duplicate stacking, restricted mode or unverified timer assumptions.',
 'Damage, buff, energy and eligibility are separate reference traces, not aggregate DPS or V2/history mutations.'
] as const;
export function replayReactiveBatch(s:ReactiveScenario):ReactiveResult{
 validate(s);
 const cards:Resolved[]=[],unresolved:ReactiveResult['unresolved'][number][]=[],rows:ReactiveTrace[]=[],groups=new Map<number,ReactiveCardInput[]>(),selected=new Map<ReactiveId,Resolved>();
 for(const input of s.cards){const id=canonical(input.catalogId);groups.set(id,[...(groups.get(id)??[]),input]);}
 for(const [id,inputs] of groups){if(!IDs.includes(id))continue;for(const input of inputs){const c=resolve(input);if(!c){unresolved.push({card:input,reason:'Exact ordinary catalog/rank not established; no hero/raid fallback.'});continue;}cards.push(c);
  if(inputs.length!==1){unresolved.push({card:input,reason:'Duplicate or mixed hero/base priority unresolved.'});continue;}selected.set(c.canonicalId,c);}}
 const emit=(c:Resolved,e:ReactiveEvent,status:Status,detail:Detail)=>rows.push({ordinal:rows.length+1,eventId:e.id,time:e.time,evidence:e.evidence,slotId:c.slotId,catalogId:c.catalogId,registryId:c.registryId,canonicalId:c.canonicalId,level:c.level,status,detail,parameters:c.parameters,provenance:c.provenance});
 const note=(c:Resolved,e:ReactiveEvent,status:Status,mechanic:string,reason:string,operands?:Readonly<Record<string,number>>)=>emit(c,e,status,{kind:'eligibility',mechanic,reason,...(operands?{operands}:{})});
 function count(c:Resolved,e:ReactiveEvent,before:number|undefined,threshold:number,mechanic:string){
  if(before===undefined){note(c,e,'unknown',mechanic,'Exact count immediately before this eligible event required; no inferred reset or feedback.');return false;}
  if(before>=threshold){note(c,e,'unknown',mechanic,'Pre-count at or above threshold; pending/reset state unknown.',{before,threshold});return false;}
  emit(c,e,'modeled',{kind:'count',mechanic,before,after:before+1,threshold});return before+1===threshold;
 }
 function area(c:Resolved,e:ReactiveEvent,mechanic:string,base:number|undefined,baseKind:string,mult:number,a:Area|undefined,armor?:number,armorFactor?:number){
  if(!a){note(c,e,'unknown',mechanic,'Explicit effect center and live target distances required.');return;}
  const targets=a.targets.filter(t=>t.alive&&t.distance<=c.parameters.r+EPS);
  if(!targets.length){note(c,e,'excluded',mechanic,'No live target in supplied radius.');return;}
  if(base===undefined){note(c,e,'eligible',mechanic,'Explicit pre-effect damage operand required.');return;}
  for(const t of targets)emit(c,e,'modeled',{kind:'damage',mechanic,targetId:t.id,amount:base*mult,base,baseKind,multiplier:mult,radius:c.parameters.r,centerId:a.centerId,...(armor===undefined?{}:{armor,armorFactor})});
 }
 const setInfo=(id:string)=>{
  const set=expansion.sets.find(s=>s.id===id)!;
  const found=set.members.filter(mid=>groups.has(mid));
  const mixed=found.some(mid=>groups.get(mid)!.length!==1||groups.get(mid)![0].catalogId!==mid);
  return {possiblyActive:found.length>=set.tiers[0]||mixed,exact:found.length,threshold:set.tiers[0]};
 };
 const factory=setInfo('S2'),beast=setInfo('S7');
 const syncState:{window:{triggerEventId:string;start:number;until:number}|null;last:number|null}={window:null,last:null};let judgmentUntil=-Infinity;
 const priorHits=new Map<string,{time:number;targetId:string;damageBeforeEffect?:number}>(),copiedHits=new Set<string>();
 function sync(c:Resolved,e:ReactiveEvent,ready:boolean|undefined){
  if(factory.possiblyActive){note(c,e,'unknown','factory set','S2 summon limits/counter/CD interaction not established; activation must be separately resolved.');return;}
  const p=c.parameters;
  if(syncState.last!==null&&e.time-syncState.last<p.cd-EPS){note(c,e,'excluded','sync cooldown','Registered minimum CD has not elapsed.');return;}
  if(ready!==true){note(c,e,ready===false?'excluded':'unknown','sync cooldown','Exact readiness required; first phase/countdown policy unknown.');return;}
  if(syncState.window&&e.time<syncState.window.until-EPS){note(c,e,'unknown','sync window','Overlapping summon window; replacement/stacking unknown.');return;}
  syncState.last=e.time;syncState.window={triggerEventId:e.id,start:e.time,until:e.time+p.secs};
  emit(c,e,'modeled',{kind:'state',mechanic:'twin sync window',duration:p.secs,until:syncState.window.until,triggerEventId:e.id});
 }
 for(const e of s.events){
  if(e.kind==='start')continue;
  if(s.mode!=='ordinary'){for(const c of selected.values())note(c,e,'unknown','scene restrictions','Mode-specific behavior not independently established.');continue;}
  if(!e.eligible){for(const c of selected.values())note(c,e,'excluded','event eligibility','Caller excluded this event; no inferred state/counter advance.');continue;}
  if(e.kind==='hurt'){
   const recoil=selected.get(4242),charge=selected.get(4342);
   if(recoil){
    const p=recoil.parameters;
    if(factory.possiblyActive)note(recoil,e,'unknown','factory set','S2 counter/CD interaction unresolved; no base-counter substitution.');
    else if(count(recoil,e,e.countBefore4242,p.n,'mech recoil counter')){
     if(e.armor===undefined)note(recoil,e,'unknown','mech recoil','Explicit armor and average-hit operand required.',{armK:p.armK,mult:p.mult});
     else area(recoil,e,'mech recoil',e.averageHit,'average hit',p.mult*(1+e.armor*p.armK),e.recoilArea,e.armor,1+e.armor*p.armK);
     if(beast.possiblyActive)note(recoil,e,'eligible','S7 beast blood','Related survival/aftershock stack effect not integrated; no additional mitigation, heal or damage.');
    }
   }
   if(charge){
    const p=charge.parameters;
    if(factory.possiblyActive){note(charge,e,'unknown','factory set','S2 effect-state interaction unresolved.');continue;}
    if(e.maxHp===undefined||e.energyBefore===undefined||e.energyDamageBasis===undefined){note(charge,e,'unknown','energy storage','Explicit max HP, exact prior energy and independently confirmed incoming damage basis required.');continue;}
    const capacity=p.cap*e.maxHp;
    if(e.energyBefore>=capacity-EPS){note(charge,e,'unknown','energy storage','Prior slot full or above capacity; previous discharge/reset not established.',{capacity,before:e.energyBefore});continue;}
    const added=e.energyDamageBasis.amount*p.absorb,candidate=Math.min(capacity,e.energyBefore+added);
    emit(charge,e,'modeled',{kind:'energy',mechanic:'energy storage (not damage mitigation)',before:e.energyBefore,damageBasis:e.energyDamageBasis.amount,basisKind:e.energyDamageBasis.kind,storedFraction:p.absorb,candidateAdded:added,capacity,candidateAfter:candidate,overflow:Math.max(0,e.energyBefore+added-capacity)});
    if(candidate>=capacity-EPS){
     if(e.dischargeConfirmed===true)area(charge,e,'armor charge discharge',capacity,'confirmed capped energy',p.mult,e.chargeArea);
     else note(charge,e,'eligible','armor charge discharge','Capacity reached; explicit discharge/target confirmation required. No overflow or reset assumed.',{capacity,mult:p.mult});
    }else if(e.dischargeConfirmed===true)note(charge,e,'unknown','armor charge discharge','Supplied discharge conflicts with known capacity calculation.');
   }
   continue;
  }
  if(e.kind==='dodge'){const twin=selected.get(4354);if(twin)sync(twin,e,e.syncReadyBefore);continue;}
  if(e.kind==='hit'){
   priorHits.set(e.id,{time:e.time,targetId:e.targetId,damageBeforeEffect:e.damageBeforeEffect});
   const twin=selected.get(4354),drill=selected.get(4698);
   if(twin){
    if(factory.possiblyActive)note(twin,e,'unknown','factory set','S2 summon/counter/CD interaction unresolved.');
    else if(count(twin,e,e.countBefore4354,twin.parameters.n,'twin sync hit counter'))sync(twin,e,e.syncReadyBefore);
   }
   if(drill&&count(drill,e,e.countBefore4698,drill.parameters.n,'drill hit counter')){
    const p=drill.parameters,path=e.drillPath;
    if(!path?.confirmedOrderedForwardPath){note(drill,e,'unknown','drill','Explicit ordered forward piercing path and origin required; no circular AoE assumed.');continue;}
    const targets=path.targets.filter(t=>t.alive&&t.inForwardPath&&t.distance<=p.range+EPS).slice(0,p.tg);
    if(!targets.length){note(drill,e,'excluded','drill','No eligible live forward target in supplied path.');continue;}
    if(!path.basis){note(drill,e,'eligible','drill','Damage basis not specified in description; provide independent operand.',{mult:p.mult,range:p.range,tg:p.tg});continue;}
    targets.forEach((target,index)=>emit(drill,e,'modeled',{kind:'damage',mechanic:'drill pierce',targetId:target.id,amount:path.basis!.amount*p.mult,base:path.basis!.amount,baseKind:path.basis!.kind,multiplier:p.mult,forwardRange:p.range,pathOrdinal:index+1,centerId:path.originId}));
   }
   continue;
  }
  if(e.kind==='sync-copy'){
   const c=selected.get(4354);if(!c)continue;const p=c.parameters;
   if(factory.possiblyActive||!syncState.window||syncState.window.triggerEventId!==e.triggerEventId||e.time>=syncState.window.until-EPS){note(c,e,'unknown','twin copy','No unambiguous matching active synchronization window.');continue;}
   const prior=priorHits.get(e.priorHitEventId);
   if(!prior||prior.targetId!==e.targetId||prior.time<syncState.window.start-EPS||prior.time>=syncState.window.until-EPS||e.priorHitEventId===syncState.window.triggerEventId){note(c,e,'unknown','twin copy','Explicit matching eligible prior hit inside active window required; trigger-hit copy order not established.');continue;}
   if(copiedHits.has(e.priorHitEventId)){note(c,e,'unknown','twin copy','A prior hit was already supplied for copy; no duplicate feedback assumed.');continue;}
   if(e.targetAlive===false){note(c,e,'excluded','twin copy','Caller confirms target dead.');continue;}
   if(e.targetAlive!==true||e.hitBefore===undefined||prior.damageBeforeEffect===undefined||Math.abs(e.hitBefore-prior.damageBeforeEffect)>EPS||e.fleeFraction===undefined||e.copyMode!=='damage-fraction'){note(c,e,'eligible','twin copy','Explicit alive target, pre-effect hit, flee stat and independently confirmed damage-fraction copy semantics required.',{copy:p.copy,cap:p.copyCap});continue;}
   const fleeBonus=Math.min(p.fleeMax,e.fleeFraction*p.fleeK);
   if(fleeBonus!==0&&!e.fleeComposition){note(c,e,'eligible','twin copy','Flee composition is not specified; supply independent scenario convention.',{copy:p.copy,cap:p.copyCap,fleeBonus});continue;}
   const raw=e.fleeComposition==='additive-fraction'?p.copy+fleeBonus:p.copy*(1+fleeBonus),fraction=Math.min(p.copyCap,raw);
   copiedHits.add(e.priorHitEventId);emit(c,e,'modeled',{kind:'damage',mechanic:'explicit twin copy fraction scenario',targetId:e.targetId,amount:e.hitBefore*fraction,base:e.hitBefore,baseKind:'triggering hit',multiplier:fraction,copyFraction:fraction,fleeBonus,triggerEventId:e.triggerEventId,priorHitEventId:e.priorHitEventId});continue;
  }
  const judgment=selected.get(4407);
  if(judgment&&e.kind==='kill'){
   const p=judgment.parameters;
   if(count(judgment,e,e.killCountBefore,p.kills,'judgment kill counter')){
    area(judgment,e,'valkyrie judgment',e.averageHit,'average hit',p.mult,e.judgmentArea);
    if(e.time<judgmentUntil-EPS)note(judgment,e,'unknown','judgment damage buff','Overlapping buff; stacking/refresh policy not established.',{dmg:p.dmg,secs:p.secs});
    else emit(judgment,e,'modeled',{kind:'modifier',mechanic:'judgment damage buff',factor:1+p.dmg,duration:p.secs,until:e.time+p.secs});
    judgmentUntil=Math.max(judgmentUntil,e.time+p.secs);
    if(groups.has(4485))note(judgment,e,'eligible','nightmare pair','Related 4485 mark extension/damage modifier is separate; no mark, combined damage or repeat presumed.',e.markedBy4485===undefined?undefined:{markedBefore:e.markedBy4485?1:0});
   }
  }
 }
 return {schema:EFFECT_REACTIVE_SCHEMA,mode:s.mode,referenceOnly:true,cards,unresolved,rows,limitations};
}
