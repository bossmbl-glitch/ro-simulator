/** JERRY extension replay v3.1. Separate from the frozen v2 dummy snapshot.
 * All rows are reference calculations, never proof of runtime parity or total DPS.
 * Caller supplies events and pre-effect operands; this module does not invent
 * a kill, revival, cast, luck result, HP progression or skill cooldown state. */
import {cardAbilities} from './card-combat-score.ts';
import {HERO_BASE_CARD,cardAbilityDetails,cardAbilityText} from './card-abilities.ts';
import mvpDescriptions from './data/hans-mvp-descriptions.json' with {type:'json'};
import reference from './data/hans-20261229-v1-card-params.json' with {type:'json'};

export const EFFECT_V3_SCHEMA='jerry-effect-events-v3.1' as const;
export const EFFECT_V3_IMPLEMENTED=[4144,4145,4363,4403,4988,4994,4995,4996,4357,4991] as const;
export type EffectV3Canonical=typeof EFFECT_V3_IMPLEMENTED[number];
export type EffectV3Mode='ordinary'|'pvp'|'guild-war'|'battlefield'|'world-boss';
export type EffectV3CardInput={slotId:string;catalogId:number;level:number};
export type EffectV3Card=Readonly<EffectV3CardInput&{
 registryId:number;canonicalId:number;params:Readonly<Record<string,number>>;
 provenance:Readonly<{numericReference:string;descriptionVersion:string;descriptionSourceSha:string;runtimeVerified:false}>;
 description:string;support:'implemented'|'known-unsupported';
}>;
/** Exact ID and rank lookup. Raid identity survives in catalogId. Hero values
 * are never replaced by their ordinary-card counterpart. */
export function resolveEffectV3Card(input:EffectV3CardInput,cardStep=1_000_000):EffectV3Card|null{
 if(!input.slotId||!Number.isSafeInteger(input.catalogId)||input.catalogId<=0||!Number.isInteger(input.level)||input.level<1||
  cardStep!==1_000_000)return null;
 const registryId=input.catalogId%cardStep,canonicalId=HERO_BASE_CARD[registryId]??registryId;
 const params=cardAbilities[registryId]?.levels[input.level-1];
 const description=cardAbilityText(registryId,input.level);
 if(!params||!cardAbilityDetails[registryId]||!description||Object.values(params).some(x=>!Number.isFinite(x)))return null;
 // Source is the frozen project registry, not the newer partial 39-effect audit.
 return Object.freeze({...input,registryId,canonicalId,params:Object.freeze({...params}),
  description,support:(EFFECT_V3_IMPLEMENTED as readonly number[]).includes(canonicalId)?'implemented':'known-unsupported',
  provenance:Object.freeze({numericReference:reference.baselineSha256,descriptionVersion:mvpDescriptions.version,
   descriptionSourceSha:mvpDescriptions.soulSha256,runtimeVerified:false as const})});
}

type Common={id:string;time:number;evidence:'observed'|'scenario'};
type TargetKind='normal'|'elite'|'boss';
export type EffectV3Target={id:string;distance:number;kind:TargetKind;alive:boolean};
type DamageContext={averageHit?:number;targets?:readonly EffectV3Target[]};
/** Distances in 'targets' are explicitly measured from the effect origin:
 * player for revive/frost, defeated enemy for firecracker. chainTargets
 * are ordered actual candidates with distance to the previous hop. */
export type EffectV3Event=Common&(
 {kind:'start'}|
 ({kind:'revive'}&DamageContext)|
 ({kind:'hurt';hpBefore?:number;maxHp?:number;damageBeforeEffect?:number;confirmedHpLoss?:number;
   chainTargets?:readonly EffectV3Target[]}&DamageContext)|
 {kind:'cast';skillId:string;cooldownBeforeEffect?:number}|
 ({kind:'kill';targetId:string;targetKind:TargetKind;cause:'ordinary'|'firecracker4994'|'execute4357'|'unknown';
   roll?:number;cooldowns?:Readonly<Record<string,number>>}&DamageContext)|
 {kind:'interval';canonicalId:4145|4363|4995;choice?:'damage'|'heal'|'next-main';maxHp?:number;hpBefore?:number}|
 {kind:'hit';targetId:string;targetKind:TargetKind;hpAtExecuteCheck?:number;maxTargetHp?:number}|
 {kind:'main-attack';damageBeforeEffect?:number}|
 {kind:'basic-hit';roll?:number;learnedSkillIds?:readonly string[];selectedSkillId?:string;skillDamageBeforeEffect?:number;
   chainBaseDamage?:number;chainTargets?:readonly EffectV3Target[];hpBefore?:number;maxHp?:number}
);
export type EffectV3Scenario={schema:typeof EFFECT_V3_SCHEMA;mode:EffectV3Mode;cards:readonly EffectV3CardInput[];
 events:readonly EffectV3Event[];cardStep?:number};
export type EffectV3Detail=
 {kind:'damage';targetId:string;amount:number;base:number;multiplier:number;radius:number;mechanic:string}|
 {kind:'cooldown';skillId:string|null;requestedSeconds:number|null;appliedSeconds:number|null;factor?:number;remainingBefore?:number}|
 {kind:'survival';mechanic:'immunity'|'mitigation'|'heal'|'fatal-protection';duration?:number;until?:number;rate?:number;requestedHp?:number;appliedHp?:number;retainedHp?:number;candidatePreventedDamage?:number}|
 {kind:'modifier';mechanic:string;factor:number;skillId?:string;duration?:number;until?:number;stacks?:number;incrementDamage?:number;resultDamage?:number}|
 {kind:'control';targetId:string;mechanic:'freeze';duration:number}|
 {kind:'eligibility';mechanic:string;reason:string;alternatives?:readonly string[]};
export type EffectV3TraceRow={
 ordinal:number;eventId:string;time:number;evidence:EffectV3Event['evidence'];canonicalId:number;registryId:number;catalogId:number;level:number;slotId:string;
 status:'modeled'|'eligible'|'unknown'|'excluded';detail:EffectV3Detail;parameters:EffectV3Card['params'];provenance:EffectV3Card['provenance'];
 relatedSources?:readonly EffectV3Card[];
};
export type EffectV3Result={schema:typeof EFFECT_V3_SCHEMA;mode:EffectV3Mode;referenceOnly:true;cards:readonly EffectV3Card[];
 unresolved:readonly {card:EffectV3CardInput;reason:string}[];rows:readonly EffectV3TraceRow[];
 limitations:readonly string[]};

const MODE_LIST:readonly EffectV3Mode[]=['ordinary','pvp','guild-war','battlefield','world-boss'];
const NONSTACKING=new Set([4144,4988]);
const RELATED_PAIR:Readonly<Record<number,number>>={4994:4995,4995:4994,4991:4989,4996:4462};
const finite=(x:unknown):x is number=>typeof x==='number'&&Number.isFinite(x)&&x>=0&&x<=1e30;
const EPS=1e-8;
function validTargets(list:readonly EffectV3Target[]|undefined){
 return list===undefined||Array.isArray(list)&&list.length<=200&&new Set(list.map(t=>t.id)).size===list.length&&list.every(t=>
  typeof t.id==='string'&&!!t.id&&finite(t.distance)&&['normal','elite','boss'].includes(t.kind)&&typeof t.alive==='boolean');
}
function validate(s:EffectV3Scenario){
 if(s.schema!==EFFECT_V3_SCHEMA||!MODE_LIST.includes(s.mode)||!Array.isArray(s.cards)||s.cards.length>100||!Array.isArray(s.events)||!s.events.length||
  s.events.length>10000||s.events[0].kind!=='start'||s.events[0].time!==0||
  new Set(s.cards.map(c=>c.slotId)).size!==s.cards.length)throw Error('Invalid effect v3 scenario');
 const ids=new Set<string>();
 let time=-1;
 for(const e of s.events){
  if(!e.id||ids.has(e.id)||!finite(e.time)||e.time<time||e.time>7200||!['observed','scenario'].includes(e.evidence)||
   e.kind==='start'&&time>=0)throw Error('Invalid effect v3 event order');
  ids.add(e.id);time=e.time;
  for(const field of ['averageHit','hpBefore','maxHp','damageBeforeEffect','confirmedHpLoss','cooldownBeforeEffect','hpAtExecuteCheck','maxTargetHp','skillDamageBeforeEffect','chainBaseDamage'] as const){
   const value=(e as unknown as Record<string,unknown>)[field];
   if(value!==undefined&&!finite(value))throw Error('Invalid effect v3 operand: '+field);
  }
  if(e.kind==='hurt'&&e.hpBefore!==undefined&&e.confirmedHpLoss!==undefined&&e.confirmedHpLoss>e.hpBefore)throw Error('Confirmed loss exceeds HP before hit');
  if('hpBefore' in e&&e.hpBefore!==undefined&&e.maxHp!==undefined&&e.hpBefore>e.maxHp)throw Error('HP exceeds maximum');
  if('maxHp' in e&&e.maxHp===0||e.kind==='hit'&&e.maxTargetHp===0)throw Error('Maximum HP must be positive');
  if(e.kind==='hit'&&e.hpAtExecuteCheck!==undefined&&e.maxTargetHp!==undefined&&e.hpAtExecuteCheck>e.maxTargetHp)throw Error('Target HP exceeds maximum');
  if(e.kind==='cast'&&!e.skillId)throw Error('Invalid skill event');
  if(e.kind==='kill'&&(!e.targetId||!['normal','elite','boss'].includes(e.targetKind)||!['ordinary','firecracker4994','execute4357','unknown'].includes(e.cause)||
   e.roll!==undefined&&(!finite(e.roll)||e.roll>=1)||e.cooldowns!==undefined&&Object.entries(e.cooldowns).some(([id,x])=>!id||!finite(x))))throw Error('Invalid kill event');
  if(e.kind==='hit'&&(!e.targetId||!['normal','elite','boss'].includes(e.targetKind)))throw Error('Invalid hit event');
  if(e.kind==='basic-hit'&&(e.roll!==undefined&&(!finite(e.roll)||e.roll>=1)||
   e.learnedSkillIds!==undefined&&(!Array.isArray(e.learnedSkillIds)||new Set(e.learnedSkillIds).size!==e.learnedSkillIds.length||e.learnedSkillIds.some((id:unknown)=>typeof id!=='string'||!id))))throw Error('Invalid basic-hit event');
  if(e.kind==='interval'&&(![4145,4363,4995].includes(e.canonicalId)||e.choice!==undefined&&!['damage','heal','next-main'].includes(e.choice)))throw Error('Invalid interval event');
  if('targets' in e&&!validTargets(e.targets)||'chainTargets' in e&&!validTargets(e.chainTargets))throw Error('Invalid effect v3 targets');
  if(!['start','revive','hurt','cast','kill','interval','hit','main-attack','basic-hit'].includes(e.kind))throw Error('Unknown event');
 }
}
const limitations=[
 'Project numeric baseline and local HANS descriptions; not verified current server runtime.',
 'Events, target distances, average hit, HP and cooldown operands are supplied by the caller. No generated death, cast, kill, revival or actual HP/cooldown mutation.',
 'Each trace is an isolated reference effect; do not add modifiers, survival or cooldown reduction to direct damage or frozen v2 DPS.',
 'Explicit timer opportunities: no assumed first-ready at time zero or reset-after-use cadence. Interval events must obey the documented minimum spacing.',
 'Ambiguous duplicate stacking, undisclosed random branch probabilities, trigger ordering and missing operands remain unknown.',
 '4403 ordinary limit uses an explicitly labelled rolling one-second reference window; undocumented short-interval interactions are unresolved.',
 'Catalog ID and registration level are caller-supplied, using the fixed HANS cardStep. This lookup is not an equipment legality check.',
 'Only the implemented portion of the equipped registered effects is included; other abilities and set mechanisms remain unsupported.',
] as const;

export function simulateEffectV3(s:EffectV3Scenario):EffectV3Result{
 validate(s);
 const cards:EffectV3Card[]=[],unresolved:EffectV3Result['unresolved'][number][]=[],rows:EffectV3TraceRow[]=[];
 for(const input of s.cards){
  const card=resolveEffectV3Card(input,s.cardStep);
  if(card)cards.push(card);else unresolved.push({card:{...input},reason:'Exact registration, level or source description not available'});
 }
 const byCanonical=new Map<number,EffectV3Card[]>();
 for(const c of cards)byCanonical.set(c.canonicalId,[...(byCanonical.get(c.canonicalId)??[]),c]);
 const start=s.events[0];
 const emit=(c:EffectV3Card,e:EffectV3Event,status:EffectV3TraceRow['status'],detail:EffectV3Detail)=>{
  const related=byCanonical.get(RELATED_PAIR[c.canonicalId]);
  rows.push({ordinal:rows.length,eventId:e.id,time:e.time,evidence:e.evidence,canonicalId:c.canonicalId,registryId:c.registryId,catalogId:c.catalogId,
   slotId:c.slotId,level:c.level,status,detail,parameters:c.params,provenance:c.provenance,
   ...(related?.length?{relatedSources:[...related]}:{})});
 };
 const note=(c:EffectV3Card,e:EffectV3Event,status:EffectV3TraceRow['status'],mechanic:string,reason:string,alternatives?:readonly string[])=>
  emit(c,e,status,{kind:'eligibility',mechanic,reason,alternatives});
 const active=new Map<number,EffectV3Card>();
 for(const [id,group] of byCanonical){
  const representative=group[0];
  if(representative.support==='known-unsupported'){
   for(const c of group)note(c,start,'unknown','unsupported','Known registered effect; no extension calculation yet.');
  }else if(group.length===1)active.set(id,representative);
  else if(NONSTACKING.has(id)){
   // 4988 explicitly uses highest, 4144 explicitly triggers only once.
   // The 4144 audited rows share the same parameters; refuse differing copies.
   if(id===4144&&new Set(group.map(c=>JSON.stringify(c.params))).size!==1){
    for(const c of group)note(c,start,'unknown','duplicate','Once-per-run effect but differing copy parameters; selection rule not verified.');
   }else{
    const chosen=group.slice().sort((a,b)=>(b.params.secs??0)-(a.params.secs??0)||b.level-a.level)[0];
    active.set(id,chosen);
    for(const c of group)if(c!==chosen)note(c,start,'excluded','duplicate','Registered non-stacking effect; one copy selected.');
   }
  }else for(const c of group)note(c,start,'unknown','duplicate','Multiple base/hero copies; combination/priority not verified for this extension.');
 }
 const c=(id:number)=>active.get(id);
 const restricted=s.mode!=='ordinary';
 const setRedEnvelope=!!c(4994)&&!!c(4995);
 const frostSet=!!c(4996)&&byCanonical.has(4462);
 let openingUntil=0,reviveUsed=false,reviveUntil=0;
 let motherStart=-Infinity,motherUntil=-Infinity,motherReady=0,motherHealAt=-Infinity;
 let beelReady=false,lastBeelInterval:number|null=null,lastEnvelope:number|null=null;
 let fatalReady=0,pendingMain:{factor:number}|null=null,pendingMainUnknown=false;
 let lastKill=-Infinity,ordinaryBudgetUncertainUntil=-Infinity,ordinaryCuts:{time:number;value:number}[]=[];
 let demonReady=0,demonCooldownUncertain=false;
 let bloodlust=0,bloodlustUntil=-Infinity;
 const damage=(card:EffectV3Card,e:EffectV3Event,ctx:DamageContext,multiplier:number,radius:number,mechanic:string,excludedTarget?:string)=>{
  if(ctx.averageHit===undefined||ctx.targets===undefined){note(card,e,'unknown',mechanic,'Missing explicit average-hit or target-distance context.');return;}
  const targetList=ctx.targets.filter(t=>t.alive&&t.id!==excludedTarget&&t.distance<=radius+EPS);
  if(!targetList.length){note(card,e,'modeled',mechanic,'No eligible live target in supplied radius.');return;}
  for(const target of targetList)emit(card,e,'modeled',{kind:'damage',targetId:target.id,amount:ctx.averageHit*multiplier,base:ctx.averageHit,multiplier,radius,mechanic});
 };
 const healing=(card:EffectV3Card,e:EffectV3Event,rate:number,maxHp:number|undefined,hpBefore:number|undefined)=>{
  if(maxHp===undefined){note(card,e,'eligible','heal','Maximum HP missing; heal amount not calculated.');return;}
  const requestedHp=maxHp*rate;
  emit(card,e,'modeled',{kind:'survival',mechanic:'heal',rate,requestedHp,
   ...(hpBefore===undefined?{}:{appliedHp:Math.min(requestedHp,maxHp-hpBefore)})});
 };
 const buff=(card:EffectV3Card,e:EffectV3Event,mechanic:string,bonus:number,duration:number,stacks?:number)=>
  emit(card,e,'modeled',{kind:'modifier',mechanic,factor:1+bonus,duration,until:e.time+duration,...(stacks===undefined?{}:{stacks})});
 const setCard=c(4995);
 for(const e of s.events){
  if(e.kind==='start'){
   const card=c(4988);
   if(card){
    if(restricted)note(card,e,'excluded','opening immunity','Not active in this mode.');
    else {openingUntil=e.time+card.params.secs;emit(card,e,'modeled',{kind:'survival',mechanic:'immunity',duration:card.params.secs,until:openingUntil});}
   }
   if(setRedEnvelope&&setCard)note(setCard,e,'modeled','龍蛇賀歲','Qualified exact pair; interval and normal-kill chance use registered set fields.');
   if(frostSet&&c(4996))note(c(4996)!,e,'eligible','長夜寒冬','Pair present; separate v2 stomp radius is untouched, frost chain needs explicit ordered targets.');
  }else if(e.kind==='revive'){
   const card=c(4144);if(!card)continue;
   if(reviveUsed){note(card,e,'excluded','revival','First revival only.');continue;}
   reviveUsed=true;reviveUntil=e.time+card.params.inv;
   emit(card,e,'modeled',{kind:'survival',mechanic:'immunity',duration:card.params.inv,until:reviveUntil});
   damage(card,e,e,card.params.mult,card.params.r,'revival burst');
  }else if(e.kind==='hurt'){
   for(const [id,until] of [[4988,openingUntil],[4144,reviveUntil]] as const){
    const card=c(id);
    if(card&&e.time<until){
     emit(card,e,'modeled',{kind:'survival',mechanic:'immunity',until,
      ...(e.damageBeforeEffect===undefined?{}:{candidatePreventedDamage:e.damageBeforeEffect})});
    }
   }
   const mother=c(4363);
   if(mother){
    const p=mother.params;
    if(e.time<motherUntil){
     emit(mother,e,'modeled',{kind:'survival',mechanic:'mitigation',rate:p.red,until:motherUntil,
      ...(e.damageBeforeEffect===undefined?{}:{candidatePreventedDamage:e.damageBeforeEffect*p.red})});
    }
    // An incoming attempted hit is not necessarily actual hurt.
    if(e.time>=motherReady&&e.confirmedHpLoss===undefined)note(mother,e,'eligible','hurt activation','Actual positive HP loss is required.');
    if(e.time>=motherReady&&(e.confirmedHpLoss??0)>0){
     motherStart=e.time;motherReady=e.time+p.cd;motherUntil=e.time+p.secs;motherHealAt=e.time;
     emit(mother,e,'modeled',{kind:'survival',mechanic:'mitigation',rate:p.red,duration:p.secs,until:motherUntil});
     note(mother,e,'modeled','healing window','Recovery per second uses '+p.heal+' × maximum HP; each explicit heal tick only.');
    }
   }
   const fatal=c(4996);
   if(fatal){
    if(e.time<fatalReady){note(fatal,e,'excluded','fatal protection','Cooldown not ready.');continue;}
    if(e.hpBefore===undefined||e.damageBeforeEffect===undefined){note(fatal,e,'unknown','fatal protection','Missing HP before effect or incoming damage after other mitigation.');continue;}
    if(e.hpBefore<=1||e.damageBeforeEffect<e.hpBefore){note(fatal,e,'excluded','fatal protection','Needs HP > 1 and fatal incoming damage.');continue;}
    fatalReady=e.time+fatal.params.cd;
    emit(fatal,e,'modeled',{kind:'survival',mechanic:'fatal-protection',retainedHp:1});
    damage(fatal,e,e,fatal.params.mult*(restricted?.5:1),fatal.params.r,'frost nova');
    for(const target of e.targets??[])if(target.alive&&target.kind!=='boss'&&target.distance<=fatal.params.r+EPS)
     emit(fatal,e,'modeled',{kind:'control',targetId:target.id,mechanic:'freeze',duration:fatal.params.secs});
    if(frostSet){
     if(e.chainTargets===undefined||e.averageHit===undefined||restricted){note(fatal,e,'unknown','長夜寒冬','Chain order/average or restricted-mode chain coefficient not verified.');}
     else{
      for(const t of e.chainTargets.slice(0,fatal.params.setChain)){
       if(!t.alive||t.distance>fatal.params.chainR+EPS)break;
       emit(fatal,e,'modeled',{kind:'damage',targetId:t.id,amount:e.averageHit*fatal.params.setMult,base:e.averageHit,
        multiplier:fatal.params.setMult,radius:fatal.params.chainR,mechanic:'長夜寒冬 chain'});
      }
     }
    }
   }
  }else if(e.kind==='cast'){
   const card=c(4145);if(!card)continue;
   if(!beelReady){note(card,e,'eligible','next cast cooldown','No explicit ready interval since the last consumed cast.');continue;}
   beelReady=false;const before=e.cooldownBeforeEffect;
   emit(card,e,'modeled',{kind:'cooldown',skillId:e.skillId,requestedSeconds:before===undefined?null:before*card.params.cut,
    appliedSeconds:before===undefined?null:before*card.params.cut,factor:1-card.params.cut,...(before===undefined?{}:{remainingBefore:before})});
  }else if(e.kind==='kill'){
   const cut=c(4403);
   if(cut){
    const p=cut.params,shortGap=e.time-lastKill+EPS<p.cd;lastKill=e.time;
    if(shortGap){
     if(e.targetKind==='normal')ordinaryBudgetUncertainUntil=e.time+1;
     note(cut,e,'unknown','kill cooldown','Registry includes a short cooldown field; the exact ordinary/big ordering is unverified at this spacing.');
    }else if(e.targetKind==='normal'&&e.time<ordinaryBudgetUncertainUntil-EPS){
     ordinaryBudgetUncertainUntil=e.time+1;
     note(cut,e,'unknown','kill cooldown','Earlier unresolved normal kill may have consumed the rolling one-second budget.');
    }
    else{
     const big=e.targetKind!=='normal';
     ordinaryCuts=ordinaryCuts.filter(row=>e.time-row.time<1-EPS);
     const requested=big?p.big:Math.max(0,Math.min(p.per,p.max-ordinaryCuts.reduce((sum,row)=>sum+row.value,0)));
     if(!big&&requested>0)ordinaryCuts.push({time:e.time,value:requested});
     if(e.cooldowns===undefined)emit(cut,e,'modeled',{kind:'cooldown',skillId:null,requestedSeconds:requested,appliedSeconds:null});
     else for(const [skillId,remainingBefore] of Object.entries(e.cooldowns))emit(cut,e,'modeled',{
      kind:'cooldown',skillId,requestedSeconds:requested,appliedSeconds:Math.min(requested,remainingBefore),remainingBefore});
    }
   }
   const fire=c(4994);
   if(fire){
    const p=fire.params,big=e.targetKind!=='normal',chance=setRedEnvelope?Math.min(.75,p.chance+setCard!.params.setChance):p.chance;
    if(e.cause==='firecracker4994')note(fire,e,'excluded','firecracker','Firecracker kill cannot ignite another firecracker.');
    else if(e.cause==='unknown')note(fire,e,'unknown','firecracker','Kill cause is not supplied; recursive firecracker eligibility cannot be checked.');
    else if(!big&&e.roll===undefined)note(fire,e,'eligible','firecracker','Normal kill RNG branch not supplied; chance '+chance+'.');
    else if(!big&&e.roll!>=chance)note(fire,e,'excluded','firecracker','Supplied roll outside trigger chance '+chance+'.');
    else {
     damage(fire,e,e,big?p.big*(restricted?.5:1):p.mult,big?p.bigR:p.r,big?'large firecracker':'firecracker',e.targetId);
     if(big)buff(fire,e,'large firecracker damage buff',p.dmg,p.secs);
    }
   }
   const execute=c(4357);
   if(execute&&e.cause==='execute4357'){
    if(e.targetKind==='boss'){note(execute,e,'excluded','bloodlust','Boss cannot be executed by this effect.');continue;}
    if(e.time>=bloodlustUntil)bloodlust=0;
    bloodlust=Math.min(execute.params.stacks,bloodlust+(e.targetKind==='elite'?execute.params.elite:1));
    bloodlustUntil=e.time+execute.params.secs;
    buff(execute,e,'bloodlust',execute.params.per*bloodlust,execute.params.secs,bloodlust);
   }
  }else if(e.kind==='interval'){
   const card=c(e.canonicalId);if(!card)continue;
   if(e.canonicalId===4145){
    if(e.time-(lastBeelInterval??0)+EPS<card.params.every){
     note(card,e,lastBeelInterval===null?'unknown':'excluded','ready interval',lastBeelInterval===null?
      'Early first readiness phase not verified; no readiness assumed.':'Earlier than documented minimum timer spacing.');continue;
    }
    lastBeelInterval=e.time;beelReady=true;
    note(card,e,'modeled','ready interval','Next explicit skill cast can consume this ready effect.');
   }else if(e.canonicalId===4363){
    if(e.time<motherStart+1-EPS||e.time>motherUntil+EPS||e.time-motherHealAt<1-EPS){note(card,e,'excluded','healing tick','No active/eligible one-second heal tick.');continue;}
    motherHealAt=e.time;healing(card,e,card.params.heal,e.maxHp,e.hpBefore);
   }else{
    const every=setRedEnvelope?card.params.setEvery:card.params.every;
    if(e.time-(lastEnvelope??0)+EPS<every){
     note(card,e,lastEnvelope===null?'unknown':'excluded','red envelope',lastEnvelope===null?
      'Early first envelope phase not verified; no random result applied.':'Earlier than documented minimum timer spacing.');continue;
    }
    lastEnvelope=e.time;
    const p=card.params,crit=restricted?1+(p.crit-1)/2:p.crit;
    if(e.choice==='damage')buff(card,e,'red envelope temporary buff',p.dmg,p.secs);
    else if(e.choice==='heal')healing(card,e,p.heal,e.maxHp,e.hpBefore);
    else if(e.choice==='next-main'){
     if(pendingMain||pendingMainUnknown){pendingMain=null;pendingMainUnknown=true;note(card,e,'unknown','next main attack','Unconsumed overlapping red envelopes; stacking/replace policy unknown.');}
     else {pendingMain={factor:crit};note(card,e,'modeled','next main attack','One explicit next main attack may use factor '+crit+'.');}
    }else{
     pendingMain=null;pendingMainUnknown=true;
     note(card,e,'eligible','red envelope','Random branch probabilities unknown; no outcome chosen.',[
      'temporary damage factor '+(1+p.dmg)+' for '+p.secs+' seconds',
      'heal '+p.heal+' × maximum HP','next main attack factor '+crit,
     ]);
    }
   }
  }else if(e.kind==='main-attack'){
   const card=c(4995);if(!card)continue;
   if(pendingMainUnknown){note(card,e,'unknown','next main attack','Overlapping unconsumed random effects; no multiplier assumed.');pendingMainUnknown=false;}
   if(pendingMain){
    emit(card,e,'modeled',{kind:'modifier',mechanic:'red envelope next main attack',factor:pendingMain.factor,
     ...(e.damageBeforeEffect===undefined?{}:{incrementDamage:e.damageBeforeEffect*(pendingMain.factor-1)})});
    pendingMain=null;
   }
  }else if(e.kind==='basic-hit'){
   const card=c(4991);if(!card)continue;
   const p=card.params;
   if(e.time<demonReady-EPS){
    if(demonCooldownUncertain)demonReady=e.time+p.cd;
    note(card,e,demonCooldownUncertain?'unknown':'excluded','demon cast','Cooldown not ready or unresolved after earlier proc opportunity.');continue;
   }
   let chance=p.chance,bounces=p.bounce;
   const partner=byCanonical.get(4989);
   if(partner?.length){
    if(partner.length!==1||e.hpBefore===undefined||e.maxHp===undefined){
     note(card,e,'unknown','魔王之軀','Exact partner HP threshold or player HP is unresolved.');demonReady=e.time+p.cd;demonCooldownUncertain=true;continue;
    }
    if(e.hpBefore/e.maxHp<partner[0].params.hp){chance=p.setChance;bounces=p.setBounce;}
   }
   if(e.roll===undefined){
    note(card,e,'eligible','demon cast','Supplied basic hit may trigger at chance '+chance+'; RNG roll missing.');
    demonReady=e.time+p.cd;demonCooldownUncertain=true;continue;
   }
   if(e.roll>=chance){note(card,e,'excluded','demon cast','Supplied roll outside trigger chance '+chance+'.');continue;}
   if(!e.learnedSkillIds||!e.selectedSkillId||!e.learnedSkillIds.includes(e.selectedSkillId)){
    note(card,e,'unknown','demon cast','Successful roll, but selected skill must be explicitly identified in caller-supplied learned skills.');
    demonReady=e.time+p.cd;demonCooldownUncertain=true;continue;
   }
   demonReady=e.time+p.cd;demonCooldownUncertain=false;
   emit(card,e,'modeled',{kind:'modifier',mechanic:'demon selected-skill power',skillId:e.selectedSkillId,factor:p.cast,
    ...(e.skillDamageBeforeEffect===undefined?{}:{resultDamage:e.skillDamageBeforeEffect*p.cast})});
   if(e.chainBaseDamage===undefined||e.chainTargets===undefined){
    note(card,e,'unknown','demon cast chain','Exact damage basis and ordered chain targets required; no inferred bounce damage.');continue;
   }
   for(const target of e.chainTargets.slice(0,bounces)){
    if(!target.alive||target.distance>p.range+EPS)break;
    emit(card,e,'modeled',{kind:'damage',targetId:target.id,amount:e.chainBaseDamage*p.mult,base:e.chainBaseDamage,multiplier:p.mult,
     radius:p.range,mechanic:'demon chain (explicit caller-supplied damage basis)'});
   }
  }else if(e.kind==='hit'){
   const card=c(4357);if(!card)continue;
   if(e.targetKind==='boss'){note(card,e,'excluded','execute eligibility','Boss cannot be executed.');continue;}
   if(e.hpAtExecuteCheck===undefined||e.maxTargetHp===undefined){note(card,e,'unknown','execute eligibility','HP at exact execution check is required; no inferred kill.');continue;}
   if(e.hpAtExecuteCheck>0&&e.hpAtExecuteCheck/e.maxTargetHp<=card.params.hp+EPS)
    note(card,e,'eligible','execute eligibility','Threshold met; no kill inferred. Only an explicit execute kill earns stacks.');
   else note(card,e,'excluded','execute eligibility','Threshold not met or target already at zero HP.');
  }
 }
 return {schema:EFFECT_V3_SCHEMA,mode:s.mode,referenceOnly:true,cards,unresolved,rows,limitations};
}
