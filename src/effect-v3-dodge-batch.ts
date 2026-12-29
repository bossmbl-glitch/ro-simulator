/** Standalone HANS reference event replay; never legal-loadout, V2 history,
 * proc generation or aggregate DPS. All temporal phases and ambiguous
 * operands must be explicitly supplied by the caller. */
import {cardAbilities} from './card-combat-score.ts';
import {cardAbilityText,HERO_BASE_CARD} from './card-abilities.ts';
import abilities from './data/hans-card-abilities.json' with {type:'json'};
import expansion from './data/hans-card-sets.json' with {type:'json'};
import descriptions from './data/hans-mvp-descriptions.json' with {type:'json'};
import reference from './data/hans-20261229-v1-card-params.json' with {type:'json'};

export const EFFECT_DODGE_SCHEMA='jerry-effect-dodge-replay-v3.1' as const;
export const EFFECT_DODGE_IDS=[4457,4509,4510,4516,4525,4672] as const;
export type DodgeEffectId=typeof EFFECT_DODGE_IDS[number];
type Mode='ordinary'|'pvp'|'guild-war'|'battlefield'|'world-boss';
export type DodgeEffectCardInput={slotId:string;catalogId:number;level:number};
type Target={id:string;distance:number;kind:'normal'|'elite'|'boss';alive:boolean};
type Common={id:string;time:number;evidence:'observed'|'scenario'};
type Ready=Partial<Record<4510|4516|4525|4672,boolean>>;
type Base={amount:number;basis:'average-hit'|'triggering-hit'|'independent-observed-base'};
export type DodgeEffectEvent=Common&(
 {kind:'start'}|
 {kind:'hurt';eligible:boolean;confirmedHpLoss?:number;hpBefore?:number;maxHp?:number;
  eclipseStacks?:number;readyBefore?:Ready;rolls?:Partial<Record<4525,number>>;inkTargets?:readonly Target[]}|
 {kind:'dodge';eligible:boolean;activeBeeCount?:number;newBeeObserved?:boolean;
  readyBefore?:Ready;rolls?:Partial<Record<4516,number>>;bananaBase?:Base;bananaTargets?:readonly Target[]}|
 {kind:'hit';eligible:boolean;targetId:string;damageBeforeEffect?:number;diveArmedBefore?:boolean;
  decoyPresent?:boolean;copyMode?:'damage-fraction'}|
 /** The caller confirms the same active count, DPS basis and stat throughout
  * the window. Rate is a model reference, not per-target damage. */
 {kind:'rate-window';cardId:4457|4509;duration:number;activeCount:number;dpsBase?:number;statFraction?:number;confirmedThroughout:boolean}|
 {kind:'decoy-expire';averageHit?:number;fleeFraction?:number;fleeComposition?:'multiplicative'|'additive-multiplier';targets?:readonly Target[]}
);
export type DodgeEffectScenario={schema:typeof EFFECT_DODGE_SCHEMA;mode:Mode;cards:readonly DodgeEffectCardInput[];events:readonly DodgeEffectEvent[];activeKeys?:readonly string[]};
type Resolved=DodgeEffectCardInput&{registryId:number;canonicalId:DodgeEffectId;parameters:Readonly<Record<string,number>>;description:string;
 provenance:{numericReference:string;descriptionVersion:string;descriptionSourceSha:string;descriptionSource:string;precision:'registry'|'display-rounded';runtimeVerified:false}};
type Detail=
 {kind:'eligibility';mechanic:string;reason:string;operands?:Readonly<Record<string,number>>}|
 {kind:'state';mechanic:string;count?:number;duration?:number;until?:number;factor?:number}|
 {kind:'rate';mechanic:string;dpsBase:number;activeCount:number;unitRate:number;statFraction:number;coefficient:number;duration:number;referenceRate:number;referenceAmount:number}|
 {kind:'modifier';mechanic:string;factor:number;base?:number;resultDamage?:number;incrementDamage?:number}|
 {kind:'damage';mechanic:string;targetId:string;amount:number;base:number;multiplier:number;radius:number;baseKind:string;extra?:number}|
 {kind:'control';mechanic:'stun';targetId:string;duration:number;until:number};
type Status='modeled'|'eligible'|'unknown'|'excluded';
export type DodgeEffectTrace={ordinal:number;eventId:string;time:number;evidence:Common['evidence'];slotId:string;catalogId:number;registryId:number;canonicalId:DodgeEffectId;level:number;status:Status;detail:Detail;parameters:Resolved['parameters'];provenance:Resolved['provenance']};
export type DodgeEffectResult={schema:typeof EFFECT_DODGE_SCHEMA;mode:Mode;referenceOnly:true;cards:readonly Resolved[];unresolved:readonly {card:DodgeEffectCardInput;reason:string}[];rows:readonly DodgeEffectTrace[];limitations:readonly string[]};
const IDs=EFFECT_DODGE_IDS as readonly number[],EPS=1e-8;
const finite=(v:unknown):v is number=>typeof v==='number'&&Number.isFinite(v)&&v>=0&&v<=1e30;
const int=(v:unknown):v is number=>finite(v)&&Number.isInteger(v);
const keys:Readonly<Partial<Record<DodgeEffectId,readonly string[]>>>={4510:['secs','spd','mult','cd'],4516:['chance','cd','r','mult','setMult'],4525:['chance','cd','r','secs'],4672:['secs','copy','mult','r','cd','fleeK','fleeMax']};
const canonical=(id:number)=>HERO_BASE_CARD[id%1_000_000]??id%1_000_000;
function resolve(c:DodgeEffectCardInput):Resolved|null{
 const registryId=c.catalogId%1_000_000,id=canonical(c.catalogId) as DodgeEffectId;
 // Catalog audit: these six IDs are ordinary monster-drop cards without raid variants.
 if(!IDs.includes(id)||registryId!==id||c.catalogId!==registryId)return null;
 const description=cardAbilityText(id,c.level),raw=cardAbilities[id]?.levels[c.level-1];
 if(!description||!raw)return null;
 let params:Record<string,number>={...raw};let precision:Resolved['provenance']['precision']='registry';
 if(id===4457||id===4509){
  // Empty numeric levels: only the exact displayed decimal is defensible.
  const pattern=id===4457?/每層 ([0-9.]+)% DPS，×（1＋持續傷害×([0-9.]+)）/:/每隻 ([0-9.]+)% DPS，×（1＋閃避×([0-9.]+)）/;
  const match=description.match(pattern),meta=abilities[id].mechanic.trigger;
  if(!match)return null;
  const trigger=Object.fromEntries(Object.entries(meta).filter(([,v])=>typeof v==='number'));
  params={...trigger,unitRate:Number(match[1])/100,coefficient:Number(match[2])};precision='display-rounded';
 }else if(!keys[id]?.every(k=>finite(params[k])))return null;
 if(!Object.values(params).every(finite)||'chance'in params&&params.chance>1)return null;
 const source=id===4672?{descriptionVersion:expansion.version,descriptionSourceSha:'82ee032e87dc72c597f3dd1a362a559803fbb5fa12e4e63b039bc2028447c39f',descriptionSource:'local audited hans-card-sets.json'}:id===4525?{descriptionVersion:'project registry formula text',descriptionSourceSha:'9dc61193bcbe165c3f0ba989dc184dd9fa80ddc3d421087d47d2dd042838ff71',descriptionSource:'local card-abilities.ts template'}:{descriptionVersion:descriptions.version,descriptionSourceSha:descriptions.soulSha256,descriptionSource:'HANS registered display descriptions'};
 return Object.freeze({...c,registryId,canonicalId:id,parameters:Object.freeze(params),description,
  provenance:Object.freeze({numericReference:reference.baselineSha256,...source,precision,runtimeVerified:false as const})});
}
function validList(list:readonly Target[]|undefined){
 return list===undefined||Array.isArray(list)&&list.length<=200&&new Set(list.map(t=>t.id)).size===list.length&&list.every(t=>
 typeof t.id==='string'&&!!t.id&&finite(t.distance)&&['normal','elite','boss'].includes(t.kind)&&typeof t.alive==='boolean');
}
function validReady(r:Ready|undefined){return r===undefined||!!r&&Object.entries(r).every(([id,v])=>['4510','4516','4525','4672'].includes(id)&&typeof v==='boolean');}
function validRolls(r:Partial<Record<4516|4525,number>>|undefined,id:number){return r===undefined||!!r&&Object.entries(r).every(([key,v])=>key===String(id)&&finite(v)&&v<1);}
function validate(s:DodgeEffectScenario){
 if(s.schema!==EFFECT_DODGE_SCHEMA||!['ordinary','pvp','guild-war','battlefield','world-boss'].includes(s.mode)||!Array.isArray(s.cards)||s.cards.length>100||
  s.activeKeys!==undefined&&(!Array.isArray(s.activeKeys)||new Set(s.activeKeys).size!==s.activeKeys.length||s.activeKeys.some(k=>typeof k!=='string'||!k))||!Array.isArray(s.events)||!s.events.length||s.events.length>10000||s.events[0].kind!=='start'||s.events[0].time!==0||
  new Set(s.cards.map(c=>c.slotId)).size!==s.cards.length||s.cards.some(c=>!c.slotId||!Number.isSafeInteger(c.catalogId)||c.catalogId<=0||!Number.isInteger(c.level)||c.level<1||c.level>22))throw Error('Invalid dodge scenario');
 let time=-1;const ids=new Set<string>();
 for(const e of s.events){
  if(!e.id||ids.has(e.id)||!finite(e.time)||e.time<time||e.time>7200||!['observed','scenario'].includes(e.evidence)||e.kind==='start'&&time>=0||
   !['start','hurt','dodge','hit','rate-window','decoy-expire'].includes(e.kind))throw Error('Invalid dodge event order');
  ids.add(e.id);time=e.time;
  if(e.kind==='start')continue;
  if('eligible'in e&&typeof e.eligible!=='boolean')throw Error('Invalid eligibility');
  if(e.kind==='hurt'&&([e.confirmedHpLoss,e.hpBefore,e.maxHp].some(v=>v!==undefined&&!finite(v))||e.maxHp===0||
    e.hpBefore!==undefined&&e.maxHp!==undefined&&e.hpBefore>e.maxHp||e.hpBefore!==undefined&&e.confirmedHpLoss!==undefined&&e.confirmedHpLoss>e.hpBefore||
    e.eclipseStacks!==undefined&&!int(e.eclipseStacks)||!validReady(e.readyBefore)||!validRolls(e.rolls,4525)||!validList(e.inkTargets)))throw Error('Invalid hurt operands');
  if(e.kind==='dodge'&&(e.activeBeeCount!==undefined&&!int(e.activeBeeCount)||e.newBeeObserved!==undefined&&typeof e.newBeeObserved!=='boolean'||
   !validReady(e.readyBefore)||!validRolls(e.rolls,4516)||!validList(e.bananaTargets)||e.bananaBase!==undefined&&(!e.bananaBase||!finite(e.bananaBase.amount)||!['average-hit','triggering-hit','independent-observed-base'].includes(e.bananaBase.basis))))throw Error('Invalid dodge operands');
  if(e.kind==='hit'&&(!e.targetId||e.damageBeforeEffect!==undefined&&!finite(e.damageBeforeEffect)||
   e.diveArmedBefore!==undefined&&typeof e.diveArmedBefore!=='boolean'||e.decoyPresent!==undefined&&typeof e.decoyPresent!=='boolean'||e.copyMode!==undefined&&e.copyMode!=='damage-fraction'))throw Error('Invalid hit operands');
  if(e.kind==='rate-window'&&(![4457,4509].includes(e.cardId)||!finite(e.duration)||e.duration<=0||e.time+e.duration>7200||!int(e.activeCount)||typeof e.confirmedThroughout!=='boolean'||
   e.dpsBase!==undefined&&!finite(e.dpsBase)||e.statFraction!==undefined&&!finite(e.statFraction)))throw Error('Invalid rate operands');
  if(e.kind==='decoy-expire'&&([e.averageHit,e.fleeFraction].some(v=>v!==undefined&&!finite(v))||
   e.fleeComposition!==undefined&&!['multiplicative','additive-multiplier'].includes(e.fleeComposition)||!validList(e.targets)))throw Error('Invalid decoy expiry');
 }
}
const limitations=[
 'Project reference only; no verified runtime, no automatic damage aggregation or mutation.',
 'Initial cooldown phase must be explicitly supplied; observed/scenario dodge/hurt only, no generated RNG or critical hits.',
 '4457 and 4509 numeric level arrays are empty; coefficient read from the exact rounded description, mechanic metadata retained but ambiguous state transitions not guessed.',
 'DPS windows require confirmed active count, DPS basis and normalized stat for the entire window; rate is not per-target inferred damage.',
 'Unspecified damage basis, next-hit expiration/replacement, copy semantics, pair interaction, and PvP/world-boss regimes remain unknown.',
 'Ordinary IDs only; hero, duplicate, raid and unverified variants cannot borrow base parameters.'
] as const;
type Phase={knownReadyTime:number|null;uncertainUntil:number|null};
export function replayEffectDodgeBatch(s:DodgeEffectScenario):DodgeEffectResult{
 validate(s);
 const cards:Resolved[]=[],unresolved:DodgeEffectResult['unresolved'][number][]=[],rows:DodgeEffectTrace[]=[];
 const groups=new Map<number,DodgeEffectCardInput[]>(),selected=new Map<DodgeEffectId,Resolved>();
 for(const input of s.cards){const id=canonical(input.catalogId);groups.set(id,[...(groups.get(id)??[]),input]);}
 for(const [id,inputs] of groups){if(!IDs.includes(id))continue;
  for(const input of inputs){const c=resolve(input);if(!c){unresolved.push({card:input,reason:'Exact ordinary catalog ID / level not established; no hero or raid fallback.'});continue;}cards.push(c);
   if(inputs.length!==1){unresolved.push({card:input,reason:'Duplicate or mixed variant interaction unknown.'});continue;}selected.set(c.canonicalId,c);
  }
 }
 const emit=(c:Resolved,e:DodgeEffectEvent,status:Status,detail:Detail)=>rows.push({ordinal:rows.length+1,eventId:e.id,time:e.time,evidence:e.evidence,slotId:c.slotId,catalogId:c.catalogId,registryId:c.registryId,canonicalId:c.canonicalId,level:c.level,status,detail,parameters:c.parameters,provenance:c.provenance});
 const note=(c:Resolved,e:DodgeEffectEvent,status:Status,mechanic:string,reason:string,operands?:Readonly<Record<string,number>>)=>emit(c,e,status,{kind:'eligibility',mechanic,reason,...(operands?{operands}:{})});
 const keyClear=(c:Resolved,e:DodgeEffectEvent)=>{const key=c.canonicalId===4457?'b1k_spore':'b1k_hour';if(!s.activeKeys||s.activeKeys.includes(key)){note(c,e,'unknown','boundless key effect','Explicit active key list required; registered key interaction is not inferred.');return false;}return true;};
 const phases=new Map<number,Phase>();for(const id of [4510,4516,4525,4672])phases.set(id,{knownReadyTime:null,uncertainUntil:null});
 function ready(c:Resolved,e:Common,explicit:boolean|undefined){
  const phase=phases.get(c.canonicalId)!;
  if(phase.knownReadyTime!==null&&e.time<phase.knownReadyTime-EPS){note(c,e as DodgeEffectEvent,'excluded','cooldown','Documented minimum spacing has not elapsed.');return false;}
  if(explicit===false){phase.knownReadyTime=null;phase.uncertainUntil=null;note(c,e as DodgeEffectEvent,'excluded','cooldown','Caller confirms not ready; subsequent phase unknown.');return false;}
  if(phase.uncertainUntil!==null&&e.time<phase.uncertainUntil-EPS&&explicit!==true){note(c,e as DodgeEffectEvent,'unknown','cooldown','Earlier eligible proc outcome unresolved; confirm readiness.');return false;}
  if(phase.knownReadyTime===null&&phase.uncertainUntil===null&&explicit!==true){note(c,e as DodgeEffectEvent,'unknown','cooldown','Initial timer phase unknown; explicit ready confirmation required.');return false;}
  if(explicit===true){phase.knownReadyTime=e.time;phase.uncertainUntil=null;}
  return true;
 }
 const consume=(c:Resolved,e:Common)=>{const p=phases.get(c.canonicalId)!;p.knownReadyTime=e.time+c.parameters.cd;p.uncertainUntil=null;};
 const uncertain=(c:Resolved,e:Common)=>{phases.get(c.canonicalId)!.uncertainUntil=e.time+c.parameters.cd;};
 function chance(c:Resolved,e:DodgeEffectEvent,roll:number|undefined){if(roll===undefined){note(c,e,'eligible','chance','No RNG outcome supplied.',{chance:c.parameters.chance});uncertain(c,e);return false;}if(roll>=c.parameters.chance){note(c,e,'excluded','chance','Supplied roll outside trigger threshold.',{chance:c.parameters.chance});return false;}consume(c,e);return true;}
 let diveArmed:boolean|null=null,diveUntil=-Infinity,decoyUntil:number|null=null;
 function aoe(c:Resolved,e:DodgeEffectEvent,name:string,base:Base|undefined,mult:number,radius:number,targets:readonly Target[]|undefined,extra?:number){
  if(targets===undefined){note(c,e,'unknown',name,'Actual in-range target list required.');return;}
  const list=targets.filter(t=>t.alive&&t.distance<=radius+EPS);
  if(!list.length){note(c,e,'excluded',name,'No supplied live target in range.');return;}
  if(!base){note(c,e,'eligible',name,'Explicit damage basis required; no assumed average hit.',{mult,radius});return;}
  for(const target of list)emit(c,e,'modeled',{kind:'damage',mechanic:name,targetId:target.id,amount:base.amount*mult,base:base.amount,multiplier:mult,radius,baseKind:base.basis,...(extra===undefined?{}:{extra})});
 }
 for(const e of s.events){
  if(e.kind==='start')continue;
  if(s.mode!=='ordinary'){for(const c of selected.values())note(c,e,'unknown','scene','Mode-specific behavior not independently verified.');continue;}
  if(e.kind==='rate-window'){
   const c=selected.get(e.cardId);if(!c||!keyClear(c,e))continue;const p=c.parameters,cap=e.cardId===4457?p.stacks:p.maxN,window=e.cardId===4457?p.secs:p.life;
   if(e.activeCount>cap||e.duration>window+EPS){note(c,e,'excluded','rate window','Active count or uninterrupted window exceeds documented trigger metadata.');continue;}
   if(!e.confirmedThroughout||e.dpsBase===undefined||e.statFraction===undefined){note(c,e,'unknown','rate window','Explicit stable active count, normalized stat and independent DPS base for the entire window required.');continue;}
   const rate=e.dpsBase*e.activeCount*p.unitRate*(1+e.statFraction*p.coefficient);
   emit(c,e,'modeled',{kind:'rate',mechanic:e.cardId===4457?'eclipse nightmare rate':'bee swarm rate',dpsBase:e.dpsBase,activeCount:e.activeCount,unitRate:p.unitRate,statFraction:e.statFraction,coefficient:p.coefficient,duration:e.duration,referenceRate:rate,referenceAmount:rate*e.duration});
   continue;
  }
  if(e.kind==='hurt'){
   const eclipse=selected.get(4457),ink=selected.get(4525);
   if(eclipse&&keyClear(eclipse,e)){
    const p=eclipse.parameters;
    if(!e.eligible||e.confirmedHpLoss===0)note(eclipse,e,'excluded','eclipse stack','No confirmed eligible damage taken.');
    else if(e.confirmedHpLoss===undefined||e.eclipseStacks===undefined)note(eclipse,e,'eligible','eclipse stack','Actual HP loss and observed active stack count required; no inferred refresh/expiry.',{stacks:p.stacks,secs:p.secs});
    else if(e.eclipseStacks>p.stacks)note(eclipse,e,'excluded','eclipse stack','Supplied stack count exceeds registry stack metadata.');
    else emit(eclipse,e,'modeled',{kind:'state',mechanic:'caller-confirmed eclipse stacks',count:e.eclipseStacks,duration:p.secs});
   }
   if(ink&&e.eligible&&ready(ink,e,e.readyBefore?.[4525])&&chance(ink,e,e.rolls?.[4525])){
    if(!e.inkTargets){note(ink,e,'unknown','ink stun','Explicit target distances and type required.');continue;}
    const targets=e.inkTargets.filter(t=>t.alive&&t.kind!=='boss'&&t.distance<=ink.parameters.r+EPS);
    if(!targets.length)note(ink,e,'excluded','ink stun','No supplied nonboss in range.');
    for(const t of targets)emit(ink,e,'modeled',{kind:'control',mechanic:'stun',targetId:t.id,duration:ink.parameters.secs,until:e.time+ink.parameters.secs});
   }else if(ink&&!e.eligible)note(ink,e,'excluded','ink stun','Ineligible hit.');
   continue;
  }
  if(e.kind==='dodge'){
   const bee=selected.get(4509),dive=selected.get(4510),banana=selected.get(4516),decoy=selected.get(4672);
   if(!e.eligible){for(const c of [bee,dive,banana,decoy])if(c)note(c,e,'excluded','dodge eligibility','Caller excluded this dodge.');continue;}
   if(bee&&keyClear(bee,e)){
    const p=bee.parameters;
    if(e.activeBeeCount===undefined||e.newBeeObserved===undefined)note(bee,e,'eligible','bee summon','Explicit active bee count and observed summon required; every=2 phase/operation unclear.',{life:p.life,maxN:p.maxN,every:p.every});
    else if(e.activeBeeCount>p.maxN||e.newBeeObserved&&e.activeBeeCount===0)note(bee,e,'excluded','bee summon','Supplied active count conflicts with summon/cap.');
    else emit(bee,e,'modeled',{kind:'state',mechanic:e.newBeeObserved?'caller-confirmed bee summon':'caller-confirmed current bee count',count:e.activeBeeCount,duration:p.life});
   }
   if(dive&&ready(dive,e,e.readyBefore?.[4510])){
    consume(dive,e);const p=dive.parameters;
    if(diveArmed!==false&&diveUntil>-Infinity){diveArmed=null;note(dive,e,'unknown','gryphon next hit','Previous unconsumed empowerment; stacking/replacement unknown.');}
    else diveArmed=true;
    diveUntil=e.time+p.secs;emit(dive,e,'modeled',{kind:'state',mechanic:'gryphon movement only',factor:1+p.spd,duration:p.secs,until:diveUntil});
   }
   if(banana&&ready(banana,e,e.readyBefore?.[4516])&&chance(banana,e,e.rolls?.[4516])){
    if(groups.has(27209))note(banana,e,'unknown','banana rain paired effect','Queen sting pair present; setMult registered but composition/activation not independently confirmed.',{setMult:banana.parameters.setMult});
    else aoe(banana,e,'banana rain',e.bananaBase,banana.parameters.mult,banana.parameters.r,e.bananaTargets);
   }
   if(decoy&&ready(decoy,e,e.readyBefore?.[4672])){consume(decoy,e);decoyUntil=e.time+decoy.parameters.secs;emit(decoy,e,'modeled',{kind:'state',mechanic:'prototype decoy window',duration:decoy.parameters.secs,until:decoyUntil});}
   continue;
  }
  if(e.kind==='hit'){
   const dive=selected.get(4510),decoy=selected.get(4672);
   if(!e.eligible){if(dive)note(dive,e,'excluded','gryphon next hit','Ineligible hit; does not consume.');if(decoy)note(decoy,e,'excluded','decoy copy','Ineligible hit.');continue;}
   if(dive){
    if(e.diveArmedBefore!==undefined)diveArmed=e.diveArmedBefore;
    else if(diveArmed&&e.time>=diveUntil-EPS)diveArmed=null; // empowerment expiry not documented separately
    if(diveArmed===null)note(dive,e,'unknown','gryphon next hit','Exact armed state unknown; confirm explicitly.');
    else if(diveArmed){
     const p=dive.parameters;emit(dive,e,'modeled',{kind:'modifier',mechanic:'gryphon next hit',factor:p.mult,...(e.damageBeforeEffect===undefined?{}:{base:e.damageBeforeEffect,resultDamage:e.damageBeforeEffect*p.mult,incrementDamage:e.damageBeforeEffect*(p.mult-1)})});diveArmed=false;
    }else note(dive,e,'excluded','gryphon next hit','No armed dive.');
   }
   if(decoy){
    const p=decoy.parameters,active=e.decoyPresent??(decoyUntil===null?undefined:e.time<decoyUntil-EPS);
    if(active===undefined)note(decoy,e,'unknown','decoy copy','Initial decoy state unknown.');
    else if(!active)note(decoy,e,'excluded','decoy copy','No active decoy window.');
    else if(e.copyMode!=='damage-fraction'||e.damageBeforeEffect===undefined)note(decoy,e,'eligible','decoy copy','Exact copy semantics / damage basis not verified. Registry copy fraction is not treated as RNG.',{copy:p.copy});
    else emit(decoy,e,'modeled',{kind:'damage',mechanic:'explicit damage-fraction decoy scenario',targetId:e.targetId,base:e.damageBeforeEffect,baseKind:'triggering hit',multiplier:p.copy,amount:e.damageBeforeEffect*p.copy,radius:0});
   }
   continue;
  }
  if(e.kind==='decoy-expire'){
   const c=selected.get(4672);if(!c)continue;const p=c.parameters;
   if(decoyUntil===null||Math.abs(e.time-decoyUntil)>EPS){note(c,e,'unknown','decoy expiry','Explicit matching decoy expiration required; no synthesized explosion.');continue;}
   decoyUntil=null;
   if(e.fleeFraction===undefined){note(c,e,'unknown','decoy explosion','Flee stat input required.',{mult:p.mult,fleeK:p.fleeK,fleeMax:p.fleeMax});continue;}
   const extra=Math.min(p.fleeMax,e.fleeFraction*p.fleeK);
   if(extra!==0&&!e.fleeComposition){note(c,e,'eligible','decoy explosion','Base and flee extra known; composition must be confirmed as independent scenario.',{mult:p.mult,extra});continue;}
   const mult=e.fleeComposition==='additive-multiplier'?p.mult+extra:p.mult*(1+extra);
   aoe(c,e,'decoy explosion',e.averageHit===undefined?undefined:{amount:e.averageHit,basis:'average-hit'},mult,p.r,e.targets,extra);
  }
 }
 return {schema:EFFECT_DODGE_SCHEMA,mode:s.mode,referenceOnly:true,cards,unresolved,rows,limitations};
}
