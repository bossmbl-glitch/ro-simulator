/** Event replay for four additional ordinary cards. Neither a V2 snapshot nor
 * runtime combat simulation. By contract, no inferred count feedback/reset,
 * effect damage basis, center, first cooldown phase, target HP or repeat. */
import {cardAbilities} from './card-combat-score.ts';
import {HERO_BASE_CARD,cardAbilityText} from './card-abilities.ts';
import descriptions from './data/hans-mvp-descriptions.json' with {type:'json'};
import reference from './data/hans-20261229-v1-card-params.json' with {type:'json'};
import expansion from './data/hans-card-sets.json' with {type:'json'};

export const EFFECT_HIT_EXTRA_SCHEMA='jerry-effect-hit-extra-v3.1' as const;
export const EFFECT_HIT_EXTRA_IDS=[4526,4529,4582,4592] as const;
export type HitExtraCardId=typeof EFFECT_HIT_EXTRA_IDS[number];
type Mode='ordinary'|'pvp'|'guild-war'|'battlefield'|'world-boss';
export type HitExtraCardInput={slotId:string;catalogId:number;level:number};
type Common={id:string;time:number;evidence:'observed'|'scenario'};
type Basis={amount:number;kind:'average-hit'|'triggering-hit'|'independent-observed-base'};
type Target={id:string;kind:'normal'|'elite'|'boss';alive:boolean;distance:number};
type Area={centerId:string;targets:readonly Target[];basis?:Basis};
export type HitExtraEvent=Common&(
 {kind:'start'}|
 {kind:'hit';targetId:string;eligible:boolean;
  /** Exact count immediately before this eligible hit; no default initial count or reset. */
  countsBefore?:Partial<Record<4526|4582|4592,number>>;
  readyBefore?:Partial<Record<4529|4592,boolean>>;
  rolls?:Partial<Record<4529,number>>;
  s11Roll?:number;areas?:Partial<Record<4526|4529|4582,Area>>}|
 {kind:'bite';triggerEventId:string;ordinal:number;targetId:string;targetAlive?:boolean;basis?:Basis}
);
export type HitExtraScenario={schema:typeof EFFECT_HIT_EXTRA_SCHEMA;mode:Mode;cards:readonly HitExtraCardInput[];events:readonly HitExtraEvent[]};
type Resolved=HitExtraCardInput&{registryId:number;canonicalId:HitExtraCardId;parameters:Readonly<Record<string,number>>;description:string;
 provenance:{numericReference:string;descriptionVersion:string;descriptionSourceSha:string;runtimeVerified:false}};
type Detail=
 {kind:'eligibility';mechanic:string;reason:string;operands?:Readonly<Record<string,number>>;relatedReference?:Readonly<{source:string;version:string;sha256:string}>}|
 {kind:'count';mechanic:string;before:number;after:number;threshold:number}|
 {kind:'damage';mechanic:string;targetId:string;amount:number;base:number;baseKind:Basis['kind'];multiplier:number;radius?:number;centerId?:string;biteOrdinal?:number;triggerEventId?:string;observedGap?:number;registeredGap?:number}|
 {kind:'control';mechanic:'stun';targetId:string;duration:number;until:number;centerId:string}|
 {kind:'modifier';mechanic:'attack haste';additiveRate:number;duration:number;until:number};
type Status='modeled'|'eligible'|'unknown'|'excluded';
export type HitExtraTrace={ordinal:number;eventId:string;time:number;evidence:Common['evidence'];slotId:string;catalogId:number;registryId:number;canonicalId:HitExtraCardId;level:number;status:Status;detail:Detail;parameters:Resolved['parameters'];provenance:Resolved['provenance']};
export type HitExtraResult={schema:typeof EFFECT_HIT_EXTRA_SCHEMA;mode:Mode;referenceOnly:true;cards:readonly Resolved[];unresolved:readonly {card:HitExtraCardInput;reason:string}[];rows:readonly HitExtraTrace[];limitations:readonly string[]};
const IDS=EFFECT_HIT_EXTRA_IDS as readonly number[],EPS=1e-8;
const finite=(v:unknown):v is number=>typeof v==='number'&&Number.isFinite(v)&&v>=0&&v<=1e30;
const integer=(v:unknown):v is number=>finite(v)&&Number.isInteger(v);
const canonical=(id:number)=>HERO_BASE_CARD[id%1_000_000]??id%1_000_000;
const fields:Record<HitExtraCardId,readonly string[]>={4526:['n','r','mult','setMult'],4529:['chance','cd','r','mult'],4582:['n','r','mult','stun','secs','haste'],4592:['n','bites','gap','mult','cd']};
function resolve(c:HitExtraCardInput):Resolved|null{
 const registryId=c.catalogId%1_000_000,id=canonical(c.catalogId) as HitExtraCardId;
 // Catalog shows all four as ordinary monster-drop cards; no constructed raid ID.
 if(!IDS.includes(id)||registryId!==id||c.catalogId!==registryId)return null;
 const p=cardAbilities[id]?.levels[c.level-1],description=cardAbilityText(id,c.level);
 if(!p||!description||!fields[id].every(k=>finite(p[k]))||'n'in p&&(!integer(p.n)||p.n<1)||'bites'in p&&(!integer(p.bites)||p.bites<1)||'chance'in p&&p.chance>1)return null;
 return Object.freeze({...c,registryId,canonicalId:id,parameters:Object.freeze({...p}),description,provenance:Object.freeze({numericReference:reference.baselineSha256,descriptionVersion:descriptions.version,descriptionSourceSha:descriptions.soulSha256,runtimeVerified:false as const})});
}
function validBasis(b:Basis|undefined){return b===undefined||!!b&&finite(b.amount)&&['average-hit','triggering-hit','independent-observed-base'].includes(b.kind);}
function validArea(a:Area|undefined){return a===undefined||!!a&&typeof a.centerId==='string'&&!!a.centerId&&Array.isArray(a.targets)&&a.targets.length<=200&&new Set(a.targets.map(t=>t.id)).size===a.targets.length&&a.targets.every(t=>
 typeof t.id==='string'&&!!t.id&&finite(t.distance)&&['normal','elite','boss'].includes(t.kind)&&typeof t.alive==='boolean')&&validBasis(a.basis);}
function validate(s:HitExtraScenario){
 if(s.schema!==EFFECT_HIT_EXTRA_SCHEMA||!['ordinary','pvp','guild-war','battlefield','world-boss'].includes(s.mode)||!Array.isArray(s.cards)||s.cards.length>100||
  !Array.isArray(s.events)||!s.events.length||s.events.length>10000||s.events[0].kind!=='start'||s.events[0].time!==0||
  new Set(s.cards.map(c=>c.slotId)).size!==s.cards.length||s.cards.some(c=>!c.slotId||!Number.isSafeInteger(c.catalogId)||c.catalogId<=0||!Number.isInteger(c.level)||c.level<1||c.level>22))throw Error('Invalid hit-extra scenario');
 let time=-1;const eventIds=new Set<string>();
 for(const e of s.events){
  if(!e.id||eventIds.has(e.id)||!finite(e.time)||e.time<time||e.time>7200||!['observed','scenario'].includes(e.evidence)||e.kind==='start'&&time>=0||
   !['start','hit','bite'].includes(e.kind))throw Error('Invalid hit-extra event order');
  eventIds.add(e.id);time=e.time;
  if(e.kind==='start')continue;
  if(!e.targetId)throw Error('Invalid target');
  if(e.kind==='bite'){
   if(!e.triggerEventId||!integer(e.ordinal)||e.ordinal<1||e.ordinal>4||e.targetAlive!==undefined&&typeof e.targetAlive!=='boolean'||!validBasis(e.basis))throw Error('Invalid bite event');
  }else if(typeof e.eligible!=='boolean'||e.countsBefore!==undefined&&(!e.countsBefore||Object.entries(e.countsBefore).some(([id,v])=>!['4526','4582','4592'].includes(id)||!integer(v)))||
    e.readyBefore!==undefined&&(!e.readyBefore||Object.entries(e.readyBefore).some(([id,v])=>!['4529','4592'].includes(id)||typeof v!=='boolean'))||
    e.rolls!==undefined&&(!e.rolls||Object.entries(e.rolls).some(([id,v])=>id!=='4529'||!finite(v)||v>=1))||
    e.s11Roll!==undefined&&(!finite(e.s11Roll)||e.s11Roll>=1)||
    e.areas!==undefined&&(!e.areas||Object.entries(e.areas).some(([id,a])=>!['4526','4529','4582'].includes(id)||!validArea(a as Area|undefined))))throw Error('Invalid hit-extra operands');
 }
}
const limitations=[
 'Registry and documented descriptions only; no verified same-version Jerry runtime.',
 'Counts immediately before each eligible hit are required; no inferred reset, cooldown accumulation, secondary-hit feedback, or generated hits.',
 'Area center, distances, target eligibility and pre-effect damage bases are caller-supplied; no invented damage basis.',
 'Death roll emits only individually supplied bite events from the matching explicit trigger, with per-bite target/basis. No scheduled gap, CD phase or repeat guessed.',
 'S11 counts distinct exact member identities; repeat probability and 60% repeat power are registered, but whole four-bite sequence vs single bite remains unknown.',
 'Hero/duplicates/unknown variant and restricted scene rules remain unknown. Attack haste and control are not converted into DPS; no mutation or aggregation.'
] as const;
type PendingRoll={triggerId:string;targetId:string;nextOrdinal:number;lastBiteTime:number|null};
export function replayEffectHitExtra(s:HitExtraScenario):HitExtraResult{
 validate(s);
 const cards:Resolved[]=[],unresolved:HitExtraResult['unresolved'][number][]=[],rows:HitExtraTrace[]=[],groups=new Map<number,HitExtraCardInput[]>(),selected=new Map<HitExtraCardId,Resolved>();
 for(const input of s.cards){const id=canonical(input.catalogId);groups.set(id,[...(groups.get(id)??[]),input]);}
 for(const [id,inputs] of groups){
  if(!IDS.includes(id))continue;
  for(const input of inputs){const c=resolve(input);if(!c){unresolved.push({card:input,reason:'No ordinary exact registry identity or level; no hero/raid fallback.'});continue;}cards.push(c);
   if(inputs.length!==1){unresolved.push({card:input,reason:'Duplicate or mixed variant interaction unknown.'});continue;}selected.set(c.canonicalId,c);}
 }
 const emit=(c:Resolved,e:HitExtraEvent,status:Status,detail:Detail)=>rows.push({ordinal:rows.length+1,eventId:e.id,time:e.time,evidence:e.evidence,slotId:c.slotId,catalogId:c.catalogId,registryId:c.registryId,canonicalId:c.canonicalId,level:c.level,status,detail,parameters:c.parameters,provenance:c.provenance});
 const note=(c:Resolved,e:HitExtraEvent,status:Status,mechanic:string,reason:string,operands?:Readonly<Record<string,number>>)=>emit(c,e,status,{kind:'eligibility',mechanic,reason,...(operands?{operands}:{}),...(mechanic==='S11 repeat'?{relatedReference:{source:'local audited hans-card-sets.json S11',version:expansion.version,sha256:'82ee032e87dc72c597f3dd1a362a559803fbb5fa12e4e63b039bc2028447c39f'}}:{})});
 function area(c:Resolved,e:HitExtraEvent,mechanic:string,a:Area|undefined,damageAllowed=true,stun?:number){
  const p=c.parameters;if(!a){note(c,e,'unknown',mechanic,'Explicit effect center and live target distances required.');return;}
  const targets=a.targets.filter(t=>t.alive&&t.distance<=p.r+EPS);
  if(!targets.length){note(c,e,'excluded',mechanic,'No supplied live target in radius.');return;}
  for(const t of targets){
   if(damageAllowed&&a.basis)emit(c,e,'modeled',{kind:'damage',mechanic,targetId:t.id,amount:a.basis.amount*p.mult,base:a.basis.amount,baseKind:a.basis.kind,multiplier:p.mult,radius:p.r,centerId:a.centerId});
   else if(damageAllowed)note(c,e,'eligible',mechanic,'Explicit damage basis required; no assumed average or triggering hit.');
   if(stun!==undefined&&t.kind!=='boss')emit(c,e,'modeled',{kind:'control',mechanic:'stun',targetId:t.id,duration:stun,until:e.time+stun,centerId:a.centerId});
  }
 }
 function count(c:Resolved,e:Extract<HitExtraEvent,{kind:'hit'}>){
  const p=c.parameters,before=e.countsBefore?.[c.canonicalId as 4526|4582|4592];
  if(before===undefined){note(c,e,'unknown','counter','Exact count immediately before this eligible hit required; no inferred feedback/reset.');return false;}
  if(before>=p.n){note(c,e,'unknown','counter','Supplied pre-count at/above threshold; reset/pending behavior unknown.',{before,threshold:p.n});return false;}
  emit(c,e,'modeled',{kind:'count',mechanic:'explicit hit counter',before,after:before+1,threshold:p.n});
  return before+1===p.n;
 }
 const s11=expansion.sets.find(s=>s.id==='S11'),members=s11?.members??[4592,4590,4591];
 const again=s11?.params?.again,again3=s11?.params?.again3,repeatMult=s11?.params?.mult;
 const validRepeat=finite(again)&&again<=1&&finite(again3)&&again3<=1&&finite(repeatMult);
 const exactMembers=members.filter(id=>groups.get(id)?.length===1&&groups.get(id)![0].catalogId===id&&!!cardAbilities[id]?.levels[groups.get(id)![0].level-1]);
 const uncertainMembers=members.some(id=>groups.has(id)&&!exactMembers.includes(id));
 const repeatChance=validRepeat?(exactMembers.length===3?again3:exactMembers.length===2?again:null):null;
 let rampReadyTime:number|null=null,rampUncertainUntil:number|null=null,hasteUntil=-Infinity,lastRollTrigger:number|null=null;
 let pending:PendingRoll|null=null;
 for(const e of s.events){
  if(e.kind==='start')continue;
  if(s.mode!=='ordinary'){for(const c of selected.values())note(c,e,'unknown','scene restrictions','Mode-specific behavior is not independently established.');continue;}
  if(e.kind==='bite'){
   const c=selected.get(4592);if(!c)continue;const p=c.parameters;
   if(!pending||pending.triggerId!==e.triggerEventId){note(c,e,'unknown','death roll bite','No matching accepted trigger; extra/repeated sequence not inferred.');continue;}
   if(e.ordinal!==pending.nextOrdinal){note(c,e,'unknown','death roll bite','Bite missing, duplicate or out of order. Explicit ordinal sequence required.');continue;}
   const observedGap=pending.lastBiteTime===null?undefined:e.time-pending.lastBiteTime;
   pending.nextOrdinal++;pending.lastBiteTime=e.time;
   if(e.targetId!==pending.targetId)note(c,e,'unknown','death roll bite','Different target from triggering hit; redirection not verified.');
   else if(e.targetAlive===false)note(c,e,'excluded','death roll bite','Caller confirms target dead; no invented successor.');
   else if(e.targetAlive!==true||!e.basis)note(c,e,'eligible','death roll bite','Explicit live target and independent per-bite damage basis required.',{ordinal:e.ordinal,mult:p.mult,gap:p.gap});
   else if(observedGap!==undefined&&observedGap+EPS<p.gap)note(c,e,'unknown','death roll bite','Supplied spacing conflicts with registered gap; not counted as modeled damage.',{base:e.basis.amount,mult:p.mult,amountReference:e.basis.amount*p.mult});
   else emit(c,e,'modeled',{kind:'damage',mechanic:'death roll bite',targetId:e.targetId,amount:e.basis.amount*p.mult,base:e.basis.amount,baseKind:e.basis.kind,multiplier:p.mult,biteOrdinal:e.ordinal,triggerEventId:e.triggerEventId,...(observedGap===undefined?{}:{observedGap}),registeredGap:p.gap});
   if(observedGap!==undefined&&observedGap+EPS<p.gap)note(c,e,'unknown','death roll timing','Supplied spacing is below registered gap; exact runtime interpretation not established.',{observedGap,registeredGap:p.gap});
   if(pending.nextOrdinal>p.bites)pending=null;
   continue;
  }
  if(!e.eligible){for(const c of selected.values())note(c,e,'excluded','hit eligibility','Caller excluded this hit; no count or RNG opportunity.');continue;}
  const tide=selected.get(4526);
  if(tide&&count(tide,e)){
   if(groups.has(4591)){note(tide,e,'unknown','abyssal surge paired effect','Pair 4591 is present; registered setMult composition/activation not verified.',{setMult:tide.parameters.setMult});}
   else area(tide,e,'abyssal surge',e.areas?.[4526]);
  }
  const ramp=selected.get(4529);
  if(ramp){
   const p=ramp.parameters,explicit=e.readyBefore?.[4529],roll=e.rolls?.[4529];
   if(rampReadyTime!==null&&e.time<rampReadyTime-EPS)note(ramp,e,'excluded','rampage cooldown','Minimum registered CD has not elapsed.');
   else if(explicit===false){rampReadyTime=null;rampUncertainUntil=null;note(ramp,e,'excluded','rampage cooldown','Caller confirms not ready; next phase unknown.');}
   else if(explicit!==true&&(rampReadyTime===null&&rampUncertainUntil===null||rampUncertainUntil!==null&&e.time<rampUncertainUntil-EPS))note(ramp,e,'unknown','rampage cooldown','Initial or unresolved timer phase requires explicit readiness.');
   else{
    if(explicit===true){rampReadyTime=e.time;rampUncertainUntil=null;}
    if(roll===undefined){note(ramp,e,'eligible','rampage','Independent roll required.',{chance:p.chance});rampUncertainUntil=e.time+p.cd;}
    else if(roll>=p.chance)note(ramp,e,'excluded','rampage','Supplied roll failed trigger.',{chance:p.chance});
    else{rampReadyTime=e.time+p.cd;rampUncertainUntil=null;area(ramp,e,'rampage',e.areas?.[4529]);}
   }
  }
  const quake=selected.get(4582);
  if(quake&&count(quake,e)){
   const p=quake.parameters;area(quake,e,'laughing quake',e.areas?.[4582],true,p.stun);
   if(e.time<hasteUntil-EPS)note(quake,e,'unknown','attack haste','Overlapping attack haste activation; stacking/refresh policy not documented.',{haste:p.haste,secs:p.secs});
   else emit(quake,e,'modeled',{kind:'modifier',mechanic:'attack haste',additiveRate:p.haste,duration:p.secs,until:e.time+p.secs});
   hasteUntil=Math.max(hasteUntil,e.time+p.secs);
  }
  const roll=selected.get(4592);
  if(roll&&count(roll,e)){
   const p=roll.parameters;
   if(e.readyBefore?.[4592]!==true){note(roll,e,e.readyBefore?.[4592]===false?'excluded':'unknown','death roll readiness','Exact cooldown state required; registry CD does not establish first phase or reset.',{cd:p.cd});continue;}
   if(lastRollTrigger!==null&&e.time-lastRollTrigger<p.cd-EPS){note(roll,e,'unknown','death roll readiness','Supplied ready conflicts with registered CD spacing; no second trigger assumed.',{cd:p.cd,observedGap:e.time-lastRollTrigger});continue;}
   if(pending){note(roll,e,'unknown','death roll overlap','Previous bite sequence incomplete; overlap/reset/feedback not verified.');continue;}
   lastRollTrigger=e.time;pending={triggerId:e.id,targetId:e.targetId,nextOrdinal:1,lastBiteTime:null};
   note(roll,e,'eligible','death roll sequence','Explicit threshold/ready met; supply four matching individual bite events. No automatic damage or schedule.',{n:p.n,bites:p.bites,mult:p.mult,gap:p.gap,cd:p.cd});
   if(uncertainMembers||exactMembers.length>=2&&!validRepeat)note(roll,e,'unknown','S11 repeat','Exact distinct member/duplicate variant or registered repeat parameters unresolved.');
   else if(finite(repeatChance)&&finite(repeatMult)){
    const operands={chance:repeatChance,repeatMult};
    if(e.s11Roll===undefined)note(roll,e,'eligible','S11 repeat','Independent repeat RNG required; whole sequence vs individual bite not established.',operands);
    else if(e.s11Roll>=repeatChance)note(roll,e,'excluded','S11 repeat','Supplied roll outside repeat chance.',operands);
    else note(roll,e,'eligible','S11 repeat','Supplied roll meets repeat chance; whole sequence vs single bite and event feedback unresolved, no extra bite emitted.',operands);
   }
  }
 }
 return {schema:EFFECT_HIT_EXTRA_SCHEMA,mode:s.mode,referenceOnly:true,cards,unresolved,rows,limitations};
}
