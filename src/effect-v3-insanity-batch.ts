/** Insanity / S8 isolated event replay. Costs and conditional modifiers are
 * not DPS, and never mutate the actor or the owner. No generated kills, RNG,
 * rage, transform, summon, trail, cooldown or hit events. */
import {resolveEffectV3Card,type EffectV3CardInput,type EffectV3Card,type EffectV3Mode,
 type EffectV3Target,type EffectV3Detail,type EffectV3TraceRow} from './effect-v3-event-contract.ts';
import {chapterSets} from './card-abilities.ts';
export const EFFECT_V3_INSANITY_SCHEMA='jerry-effect-events-insanity-batch-v3.1' as const;
export const EFFECT_V3_INSANITY_IMPLEMENTED=[4683,4684,4685,4686,4687,4688] as const;
type Actor='player'|'mercenary';
type SpawnSource=4685|4686|4687;
type TargetKind='normal'|'elite'|'boss';
export type InsanityCardInput=EffectV3CardInput&{equippedBy?:Actor};
type InsanityCard=EffectV3Card&{equippedBy:Actor};
type EventBase={id:string;time:number;evidence:'observed'|'scenario';actor?:Actor};
type DamageContext={averageHit?:number;targets?:readonly EffectV3Target[]};
type KillCause='ordinary'|'servant4685'|'chest4686'|'fox4687'|'unknown';
export type InsanityEvent=EventBase&(
 {kind:'start'}|
 {kind:'hurt';confirmedHit?:boolean;attackerId?:string;attackerKind?:TargetKind;reflectBasisDamage?:number}|
 {kind:'kill';targetId:string;targetKind:TargetKind;cause:KillCause;rolls?:Readonly<Partial<Record<4685|4686,number>>>;bullCounterBefore?:number}|
 {kind:'transform';parentKillId:string}|
 {kind:'basic-hit';hitDamage?:number;splashTargets?:readonly EffectV3Target[]}|
 {kind:'spawn';source:SpawnSource;entityId:string;parentEventId:string;ownerHpBefore?:number}|
 {kind:'despawn';source:SpawnSource;entityId:string}|
 ({kind:'tick';source:4685|4687;entityId:string;selectedTarget?:EffectV3Target;moveSpeedBonus?:number;effectiveSpeedFactor?:number}&DamageContext)|
 ({kind:'explode';entityId:string}&DamageContext)|
 {kind:'move';distanceSinceLastTrail?:number}|
 {kind:'movement-state';ownerStationary?:boolean;stationaryCostApplies?:boolean}|
 {kind:'cast';skillId:string;cooldownBeforePenalty?:number}|
 {kind:'hit';countsForDrain?:boolean;drainCounterBefore?:number;actorMaxHp?:number;actorHpBefore?:number}|
 {kind:'regen';source:'natural'|'movement'|'other';amountBeforePenalty?:number}|
 {kind:'rage-start';ragePoints?:number;confirmed?:boolean}
);
export type InsanityScenario={schema:typeof EFFECT_V3_INSANITY_SCHEMA;mode:EffectV3Mode;cards:readonly InsanityCardInput[];
 events:readonly InsanityEvent[];cardStep?:number;setPolicy?:'external'|'local-reference'};
type PenaltyStat='incoming-damage'|'move-speed'|'damage'|'current-hp-loss'|'skill-cooldown'|'natural-movement-regen'|'max-hp';
type InsanityDetail=EffectV3Detail|
 {kind:'penalty';mechanic:string;stat:PenaltyStat;owner:'player';baseFraction:number;effectiveFraction:number|null;
  factor:number|null;baseAmount?:number;effectiveAmount?:number;from?:number;until?:number;skillId?:string;setId?:'S8'}|
 {kind:'target-damage';mechanic:string;targetId:string;base:number;multiplier:number;amount:number;range:null}|
 {kind:'counter';mechanic:string;before:number;after:number;required:number;thresholdMet:boolean}|
 {kind:'spawn-opportunity';mechanic:string;parentEventId:string;chance:number|null;count:number;cap?:number;lifetime?:number}|
 {kind:'entity';entityId:string;state:'spawned'|'removed'|'exploded';parentEventId:string;until?:number;explodesAt?:number}|
 {kind:'shield';recipient:'player';rate:number;requestedHp:number}|
 {kind:'rage';duration:number;until:number;setId:'S8';chanceFactor:number|null;counterFactor:number|null};
export type InsanityTraceRow=Omit<EffectV3TraceRow,'detail'>&{detail:InsanityDetail;actor:Actor;equippedBy:Actor};
export type InsanityResult={schema:typeof EFFECT_V3_INSANITY_SCHEMA;mode:EffectV3Mode;referenceOnly:true;
 setPolicy:'external'|'local-reference';setContext:{distinctMembers:number;localResolved:boolean;costScale:number|null};
 cards:readonly InsanityCard[];unresolved:readonly {card:InsanityCardInput;reason:string}[];rows:readonly InsanityTraceRow[];limitations:readonly string[]};
const supported=(id:number)=>(EFFECT_V3_INSANITY_IMPLEMENTED as readonly number[]).includes(id);
const modes:readonly EffectV3Mode[]=['ordinary','pvp','guild-war','battlefield','world-boss'];
const actors:readonly Actor[]=['player','mercenary'];
const finite=(x:unknown):x is number=>typeof x==='number'&&Number.isFinite(x)&&x>=0&&x<=1e30;
const EPS=1e-8;
const S8=chapterSets.find(x=>x.id==='S8')!;
const validTarget=(t:EffectV3Target)=>typeof t.id==='string'&&!!t.id&&finite(t.distance)&&['normal','elite','boss'].includes(t.kind)&&typeof t.alive==='boolean';
function validate(s:InsanityScenario){
 if(s.schema!==EFFECT_V3_INSANITY_SCHEMA||!modes.includes(s.mode)||!Array.isArray(s.cards)||s.cards.length>100||
  !Array.isArray(s.events)||!s.events.length||s.events.length>10000||s.events[0].kind!=='start'||s.events[0].time!==0||
  new Set(s.cards.map(c=>c.slotId)).size!==s.cards.length||s.setPolicy!==undefined&&!['external','local-reference'].includes(s.setPolicy))throw Error('Invalid insanity scenario');
 if(s.cards.some(c=>c.equippedBy!==undefined&&!actors.includes(c.equippedBy)))throw Error('Invalid card actor');
 let time=-1;const ids=new Set<string>();
 for(const e of s.events){
  if(!e.id||typeof e.id!=='string'||ids.has(e.id)||!finite(e.time)||e.time<time||e.time>7200||
   !['observed','scenario'].includes(e.evidence)||e.actor!==undefined&&!actors.includes(e.actor)||e.kind==='start'&&time>=0)throw Error('Invalid insanity event order');
  ids.add(e.id);time=e.time;
  for(const field of ['reflectBasisDamage','bullCounterBefore','hitDamage','ownerHpBefore','averageHit','moveSpeedBonus','effectiveSpeedFactor',
   'distanceSinceLastTrail','cooldownBeforePenalty','drainCounterBefore','actorMaxHp','actorHpBefore','amountBeforePenalty','ragePoints'] as const){
   const value=(e as unknown as Record<string,unknown>)[field];if(value!==undefined&&!finite(value))throw Error('Invalid insanity operand: '+field);
  }
  for(const field of ['confirmedHit','ownerStationary','stationaryCostApplies','countsForDrain','confirmed'] as const){
   const value=(e as unknown as Record<string,unknown>)[field];if(value!==undefined&&typeof value!=='boolean')throw Error('Invalid insanity evidence');
  }
  if(e.kind==='hit'&&(e.actorMaxHp===0||e.actorMaxHp!==undefined&&e.actorHpBefore!==undefined&&e.actorHpBefore>e.actorMaxHp||
   e.drainCounterBefore!==undefined&&!Number.isInteger(e.drainCounterBefore)))throw Error('Invalid HP/counter');
  if(e.kind==='kill'&&(!e.targetId||!['normal','elite','boss'].includes(e.targetKind)||
   !['ordinary','servant4685','chest4686','fox4687','unknown'].includes(e.cause)||e.bullCounterBefore!==undefined&&!Number.isInteger(e.bullCounterBefore)||
   e.rolls!==undefined&&Object.entries(e.rolls).some(([id,r])=>!['4685','4686'].includes(id)||!finite(r)||r>=1)))throw Error('Invalid kill event');
  if(e.kind==='hurt'&&e.attackerKind!==undefined&&!['normal','elite','boss'].includes(e.attackerKind))throw Error('Invalid attacker');
  if(e.kind==='transform'&&!e.parentKillId)throw Error('Missing transform parent');
  if('entityId' in e&&(typeof e.entityId!=='string'||!e.entityId))throw Error('Invalid entity ID');
  if(e.kind==='spawn'&&(![4685,4686,4687].includes(e.source)||!e.parentEventId)||e.kind==='despawn'&&![4685,4686,4687].includes(e.source)||
   e.kind==='tick'&&![4685,4687].includes(e.source))throw Error('Invalid insanity entity source');
  for(const field of ['targets','splashTargets'] as const){
   const value=(e as unknown as Record<string,unknown>)[field];
   if(value!==undefined&&(!Array.isArray(value)||value.length>200||new Set(value.map((t:EffectV3Target)=>t.id)).size!==value.length||!value.every(validTarget)))throw Error('Invalid insanity targets');
  }
  if(e.kind==='tick'&&(e.selectedTarget!==undefined&&!validTarget(e.selectedTarget)||e.effectiveSpeedFactor!==undefined&&e.effectiveSpeedFactor<1))throw Error('Invalid tick context');
  if(e.kind==='cast'&&!e.skillId||e.kind==='regen'&&!['natural','movement','other'].includes(e.source))throw Error('Invalid cast/regen context');
  if(!['start','hurt','kill','transform','basic-hit','spawn','despawn','tick','explode','move','movement-state','cast','hit','regen','rage-start'].includes(e.kind))throw Error('Unknown insanity event');
 }
}
type Opportunity={time:number;actor:Actor;count:number;status:'eligible'|'unknown';big?:boolean};
type Entity={parent:string;source:SpawnSource;actor:Actor;start:number;until:number|null;explodesAt:number|null;big?:boolean;removed:boolean;lastTick:number|null};
type Counter={value:number;unknown:boolean;required:number|null};
const limitations=[
 'Exact project registry and existing source text, not current runtime proof. Each row is a reference; no V2 DPS or actual HP/cooldown mutation.',
 'Events identify actor; card placement defaults to player. Insanity costs always belong to the player/owner even when the card is on a mercenary. Mercenary recipient semantics for 4688 heal/shield unresolved.',
 'S8 default external: if 3+ distinct members/ambiguous placement, effective cost is unknown here; base cost reference remains visible. Local ordinary/reference set policy only exact single player members; no group override applied twice.',
 '3/5 piece S8 cost scale 1/2 or 0; 5-piece max HP penalty is a separate set row. 7-piece rage requires explicit confirmed 100-point start; kills never increment rage automatically. Restricted-mode rage numeric buff not asserted and frequency/chance/count increase disabled; guild-war linkage scope unknown.',
 '4683 reflection basis and attacker explicitly supplied. 4684 kill count starts at scenario zero or caller rebase; active transformation kill/counter reset and overlapping transformations unresolved.',
 '4685/4686/4687 produce only spawn opportunities, not automatic entities/ticks/explosions. Caller explicitly supplies target, parent event and time. Self-effect/unknown kill attribution and capacity replacement unresolved.',
 '4687 movement threshold is documented base distance; speed linkage factor and mode-adjusted formula must be explicit; no inferred position/path or stationary state.',
 '4688 explicit counted-hit context and reference counter reset; shield duration/refresh not invented. Natural/movement regeneration penalty excludes other heals.',
] as const;

export function simulateEffectV3InsanityBatch(s:InsanityScenario):InsanityResult{
 validate(s);
 const setPolicy=s.setPolicy??'external',cards:InsanityCard[]=[],unresolved:InsanityResult['unresolved'][number][]=[],rows:InsanityTraceRow[]=[];
 for(const input of s.cards){
  const exact=resolveEffectV3Card(input,s.cardStep);
  if(!exact){unresolved.push({card:{...input},reason:'Exact registry or description unavailable'});continue;}
  cards.push({...exact,equippedBy:input.equippedBy??'player',support:supported(exact.canonicalId)?'implemented':'known-unsupported'});
 }
 const groups=new Map<number,InsanityCard[]>();
 for(const card of cards)groups.set(card.canonicalId,[...(groups.get(card.canonicalId)??[]),card]);
 const s8Cards=cards.filter(card=>(S8.members as readonly number[]).includes(card.canonicalId));
 const distinctMembers=new Set(s8Cards.map(card=>card.canonicalId)).size;
 const unresolvedS8=unresolved.filter(({card})=>(S8.members as readonly number[]).includes(card.catalogId%1_000_000)).length;
 const exactPlacement=unresolvedS8===0&&s8Cards.every(card=>card.equippedBy==='player')&&s8Cards.length===distinctMembers;
 const localResolved=setPolicy==='local-reference'&&exactPlacement&&s.mode!=='guild-war';
 const costScale=s8Cards.length+unresolvedS8<3?1:localResolved?(distinctMembers>=5?0:distinctMembers>=3?.5:1):null;
 const setContext={distinctMembers,localResolved,costScale};
 const emit=(card:InsanityCard,e:InsanityEvent,status:InsanityTraceRow['status'],detail:InsanityDetail)=>{
  rows.push({ordinal:rows.length,eventId:e.id,time:e.time,evidence:e.evidence,canonicalId:card.canonicalId,registryId:card.registryId,
   catalogId:card.catalogId,level:card.level,slotId:card.slotId,status,detail,parameters:card.params,provenance:card.provenance,
   actor:e.actor??'player',equippedBy:card.equippedBy,...(distinctMembers>=3?{relatedSources:[...s8Cards.filter(x=>x!==card)]}:{})});
 };
 const note=(card:InsanityCard,e:InsanityEvent,status:InsanityTraceRow['status'],mechanic:string,reason:string)=>
  emit(card,e,status,{kind:'eligibility',mechanic,reason});
 const active=new Map<number,InsanityCard>();
 for(const [id,group] of groups){
  if(!supported(id)){if(id!==4689)for(const card of group)note(card,s.events[0],'unknown','unsupported',card.description);}
  else if(group.length!==1)for(const card of group)note(card,s.events[0],'unknown','duplicate','Multiple copies; trigger/cost stacking unknown.');
  else active.set(id,group[0]);
 }
 const c=(id:number)=>active.get(id),matches=(card:InsanityCard,e:InsanityEvent)=>card.equippedBy===(e.actor??'player');
 const penalty=(card:InsanityCard,e:InsanityEvent,mechanic:string,stat:PenaltyStat,baseFraction:number,
  direction:'increase'|'decrease'|'loss',extra:{from?:number;until?:number;amountBefore?:number;nonfatal?:boolean;skillId?:string;scaleOverride?:number;setId?:'S8'}={})=>{
  const scale=extra.scaleOverride??costScale,effectiveFraction=scale===null?null:baseFraction*scale;
  const factor=effectiveFraction===null||direction==='loss'?null:1+(direction==='increase'?1:-1)*effectiveFraction;
  const amount=(fraction:number)=>extra.amountBefore===undefined?undefined:extra.nonfatal?
   Math.min(extra.amountBefore*fraction,Math.max(0,extra.amountBefore-1)):extra.amountBefore*fraction;
  emit(card,e,effectiveFraction===null?'unknown':direction==='loss'&&extra.amountBefore===undefined?'eligible':'modeled',{kind:'penalty',mechanic,stat,owner:'player',baseFraction,effectiveFraction,factor,
   ...(extra.amountBefore===undefined?{}:{baseAmount:amount(baseFraction),...(effectiveFraction===null?{}:{effectiveAmount:amount(effectiveFraction)})}),
   ...(extra.from===undefined?{}:{from:extra.from}),...(extra.until===undefined?{}:{until:extra.until}),
   ...(extra.skillId===undefined?{}:{skillId:extra.skillId}),...(extra.setId===undefined?{}:{setId:extra.setId})});
 };
 const start=s.events[0],representative=s8Cards[0];
 if(representative&&(distinctMembers>=3||costScale===null)){
  if(!localResolved)note(representative,start,'unknown','S8 cost ownership','External or ambiguous set context. Do not apply base penalties as effective or double-count set overrides.');
  else if(distinctMembers>=5)penalty(representative,start,'S8 five-piece max HP replacement','max-hp',.15,'decrease',{scaleOverride:1,setId:'S8'});
  else note(representative,start,'modeled','S8 three-piece cost','Card penalty scale 0.5, owner remains player.');
 }
 for(const [id,stat,field,direction] of [[4683,'incoming-damage','cHurt','increase'],[4686,'skill-cooldown','cCd','increase'],[4688,'natural-movement-regen','cRegen','decrease']] as const){
  const card=c(id);if(card)penalty(card,start,'registered ongoing cost',stat,card.params[field],direction);
 }
 let rageUntil=-Infinity;
 const restrictedSet=s.mode==='pvp'||s.mode==='battlefield'||s.mode==='world-boss';
 const rageOrdinary=(time:number)=>localResolved&&distinctMembers>=7&&s.mode==='ordinary'&&time<rageUntil-EPS;
 const required=(base:number,time:number)=>rageOrdinary(time)?Math.max(1,Math.ceil(base/2)):base;
 const chance=(base:number,time:number)=>rageOrdinary(time)?Math.min(1,base*2):base;
 const bull:Counter={value:0,unknown:false,required:null},drain:Counter={value:0,unknown:false,required:null};
 function progress(card:InsanityCard,e:InsanityEvent,state:Counter,need:number,counterBefore:number|undefined,mechanic:string){
  if(counterBefore!==undefined){
   if(counterBefore>=need){state.unknown=true;note(card,e,'unknown',mechanic,'Explicit counter outside active threshold.');return false;}
   state.value=counterBefore;state.unknown=false;
  }else if(state.required!==null&&state.required!==need)state.unknown=true;
  state.required=need;
  if(state.unknown){note(card,e,'unknown',mechanic,'Counter phase/threshold changed; explicit rebase needed.');return false;}
  const before=state.value,thresholdMet=before+1>=need;state.value=thresholdMet?0:before+1;
  emit(card,e,'modeled',{kind:'counter',mechanic,before,after:state.value,required:need,thresholdMet});
  return thresholdMet;
 }
 const dead=new Set<string>(),opps=new Map<string,Opportunity>(),entities=new Map<string,Entity>();
 let transformOpportunity:string|null=null,transformOpportunityTime=-Infinity,transformUntil=-Infinity;
 const key=(source:SpawnSource,id:string)=>source+':'+id;
 const countLive=(source:SpawnSource,time:number)=>Array.from(entities.values()).filter(ent=>ent.source===source&&!ent.removed&&(ent.until===null||time<ent.until)).length;
 const pending=(source:SpawnSource,time:number,lifetime:number)=>[...opps].filter(([k,o])=>k.startsWith(source+':')&&o.count>0&&time-o.time<lifetime).reduce((sum,[,o])=>sum+o.count,0);
 const opportunity=(card:InsanityCard,e:InsanityEvent,source:SpawnSource,probability:number|null,count:number,cap?:number,lifetime?:number,big?:boolean,explicitRoll?:number,uncertain=false)=>{
  if(explicitRoll!==undefined&&probability!==null&&explicitRoll>=probability){note(card,e,'excluded','spawn RNG','Supplied roll failed chance '+probability+'.');return;}
  const uncertainty=uncertain||probability!==null&&probability<1&&explicitRoll===undefined||
   cap!==undefined&&(countLive(source,e.time)>=cap||countLive(source,e.time)+pending(source,e.time,lifetime??0)>=cap);
  opps.set(key(source,e.id),{time:e.time,actor:e.actor??'player',count,status:uncertainty?'unknown':'eligible',big});
  emit(card,e,uncertainty?'unknown':'eligible',{kind:'spawn-opportunity',mechanic:source===4685?'servant':source===4686?'fake chest':'fox fire trail',
   parentEventId:e.id,chance:probability,count,...(cap===undefined?{}:{cap}),...(lifetime===undefined?{}:{lifetime})});
 };
 const regionDamage=(card:InsanityCard,e:InsanityEvent,ctx:DamageContext,multiplier:number,radius:number,mechanic:string)=>{
  if(ctx.averageHit===undefined||ctx.targets===undefined){note(card,e,'unknown',mechanic,'Explicit average-hit basis and radius targets required.');return;}
  for(const target of ctx.targets)if(target.alive&&!dead.has(target.id)&&target.distance<=radius+EPS)
   emit(card,e,'modeled',{kind:'damage',targetId:target.id,base:ctx.averageHit,multiplier,amount:ctx.averageHit*multiplier,radius,mechanic});
 };
 for(const e of s.events){
  if(e.kind==='rage-start'){
   if(!representative)continue;
   if(!localResolved||distinctMembers<7){note(representative,e,'unknown','S8 rage','Exact local 7-piece context required; external set owns rage otherwise.');continue;}
   if(e.confirmed!==true||e.ragePoints!==100){note(representative,e,'unknown','S8 rage','Explicit confirmed 100-point threshold required; no kill-based rage accumulation inferred.');continue;}
   if(e.time<rageUntil-EPS){note(representative,e,'unknown','S8 rage','Overlapping rage refresh not verified.');continue;}
   rageUntil=e.time+8;
   emit(representative,e,'modeled',{kind:'rage',setId:'S8',duration:8,until:rageUntil,chanceFactor:restrictedSet?1:2,counterFactor:restrictedSet?1:.5});
   if(s.mode==='ordinary'){
    emit(representative,e,'modeled',{kind:'modifier',mechanic:'S8 rage damage factor',factor:1.5,duration:8,until:rageUntil});
    // Weakness is a source-described future reference window after this explicit rage start.
    penalty(representative,e,'S8 rage following weakness','damage',.3,'decrease',{from:rageUntil,until:rageUntil+3,scaleOverride:1,setId:'S8'});
    penalty(representative,e,'S8 rage following weakness','move-speed',.3,'decrease',{from:rageUntil,until:rageUntil+3,scaleOverride:1,setId:'S8'});
   }else note(representative,e,'unknown','S8 rage modifiers','Restricted mode disables frequency/chance/count gains; exact damage/weakness linkage not modeled.');
  }else if(e.kind==='hurt'){
   const card=c(4683);if(!card||!matches(card,e))continue;
   if(e.confirmedHit===false){note(card,e,'excluded','snake reflection','Not a confirmed incoming hit.');continue;}
   if(e.confirmedHit!==true||!e.attackerId||e.attackerKind===undefined||e.reflectBasisDamage===undefined){
    note(card,e,'unknown','snake reflection','Confirmed incoming hit, attacker identity/kind and exact caller-supplied reflect basis required.');continue;
   }
   emit(card,e,'modeled',{kind:'target-damage',mechanic:'snake reflection (caller-supplied reference basis)',targetId:e.attackerId,base:e.reflectBasisDamage,
    multiplier:card.params.refl,amount:e.reflectBasisDamage*card.params.refl,range:null});
  }else if(e.kind==='kill'){
   if(dead.has(e.targetId)){for(const card of active.values())if(matches(card,e))note(card,e,'excluded','kill','Duplicate target-instance death.');continue;}
   dead.add(e.targetId);
   const bullCard=c(4684);
   if(bullCard&&matches(bullCard,e)){
    if(e.time<transformUntil-EPS||transformOpportunity!==null){
     bull.unknown=true;note(bullCard,e,'unknown','bull kill counter','Active/pending transformation; counter progression not verified.');
     if(e.bullCounterBefore!==undefined&&e.time>=transformUntil-EPS){transformOpportunity=null;if(progress(bullCard,e,bull,required(bullCard.params.kills,e.time),e.bullCounterBefore,'bull kill counter')){transformOpportunity=e.id;transformOpportunityTime=e.time;}}
    }else if(progress(bullCard,e,bull,required(bullCard.params.kills,e.time),e.bullCounterBefore,'bull kill counter')){
     transformOpportunity=e.id;transformOpportunityTime=e.time;note(bullCard,e,'eligible','bull transform','Threshold met; explicit linked transformation start required.');
    }
   }
   const servant=c(4685);if(servant&&matches(servant,e)){
    const p=servant.params;
    opportunity(servant,e,4685,chance(p.chance,e.time),1,p.maxN,p.secs,undefined,e.rolls?.[4685],e.cause==='servant4685'||e.cause==='unknown');
   }
   const chest=c(4686);if(chest&&matches(chest,e)){
    const big=e.targetKind!=='normal';
    opportunity(chest,e,4686,big?1:chance(chest.params.chance,e.time),1,undefined,undefined,big,big?undefined:e.rolls?.[4686],e.cause==='chest4686'||e.cause==='unknown');
   }
  }else if(e.kind==='transform'){
   const card=c(4684);if(!card||!matches(card,e))continue;
   if(transformOpportunity!==e.parentKillId||e.time<transformUntil-EPS||e.time<transformOpportunityTime||e.evidence==='scenario'&&Math.abs(e.time-transformOpportunityTime)>EPS){note(card,e,'unknown','bull transform','Valid unconsumed threshold kill and nonoverlap required.');continue;}
   transformOpportunity=null;transformUntil=e.time+card.params.secs;
   emit(card,e,'modeled',{kind:'modifier',mechanic:'bull transformation damage factor',factor:1+card.params.dmg,duration:card.params.secs,until:transformUntil});
   penalty(card,e,'bull active transformation','move-speed',card.params.cSpd,'decrease',{from:e.time,until:transformUntil});
   penalty(card,e,'bull after transformation','damage',card.params.cDmg,'decrease',{from:transformUntil,until:transformUntil+card.params.cAfter});
  }else if(e.kind==='basic-hit'){
   const card=c(4684);if(!card||!matches(card,e))continue;
   if(e.time>=transformUntil-EPS){note(card,e,'excluded','bull splash','No active explicit transformation.');continue;}
   if(e.hitDamage===undefined||e.splashTargets===undefined){note(card,e,'unknown','bull splash','Explicit hit basis and eligible splash targets required; radius undocumented.');continue;}
   for(const target of e.splashTargets)if(target.alive&&!dead.has(target.id))
    emit(card,e,'modeled',{kind:'target-damage',mechanic:'bull splash',targetId:target.id,base:e.hitDamage,multiplier:card.params.splash,
     amount:e.hitDamage*card.params.splash,range:null});
  }else if(e.kind==='move'){
   const card=c(4687);if(!card||!matches(card,e))continue;
   if(e.distanceSinceLastTrail===undefined){note(card,e,'unknown','fox trail movement','Explicit path distance since last trail required.');continue;}
   const n=Math.floor((e.distanceSinceLastTrail+EPS)/card.params.step);
   if(!Number.isSafeInteger(n)){note(card,e,'unknown','fox trail movement','Path distance outside exact counter range.');continue;}
   if(n===0){note(card,e,'excluded','fox trail movement','Below registered base distance threshold.');continue;}
   // Movement distance is not a count stack: no S8 count-halving assumption.
   opportunity(card,e,4687,null,n,card.params.maxN,card.params.secs,undefined,undefined,pending(4687,e.time,card.params.secs)>0);
  }else if(e.kind==='spawn'){
   const card=c(e.source);if(!card||!matches(card,e))continue;
   const ek=key(e.source,e.entityId),opp=opps.get(key(e.source,e.parentEventId)),p=card.params;
   if(entities.has(ek)){note(card,e,'excluded','spawn','Entity ID already registered.');continue;}
   if(!opp||opp.count<=0||opp.actor!==(e.actor??'player')||e.time<opp.time||
    opp.status==='unknown'&&e.evidence!=='observed'){note(card,e,'unknown','spawn','Explicit unconsumed eligible parent required; unknown outcome needs observed spawn.');continue;}
   if(e.source!==4686&&(e.time-opp.time>=p.secs||countLive(e.source,e.time)>=p.maxN)){
    note(card,e,'unknown','spawn','Lifetime/cap or replacement policy unresolved.');continue;
   }
   opp.count--;
   const until=e.source===4686?null:e.time+p.secs,explodesAt=e.source===4686?e.time+p.delay:null;
   entities.set(ek,{parent:e.parentEventId,source:e.source,actor:e.actor??'player',start:e.time,until,explodesAt,big:opp.big,removed:false,lastTick:null});
   emit(card,e,'modeled',{kind:'entity',entityId:e.entityId,state:'spawned',parentEventId:e.parentEventId,
    ...(until===null?{}:{until}),...(explodesAt===null?{}:{explodesAt})});
   if(e.source===4685)penalty(card,e,'servant spawn current HP cost (nonfatal)','current-hp-loss',p.cSelf,'loss',
    {amountBefore:e.ownerHpBefore,nonfatal:true});
  }else if(e.kind==='despawn'){
   const card=c(e.source);if(!card||!matches(card,e))continue;
   const ent=entities.get(key(e.source,e.entityId));
   if(!ent||ent.removed||ent.actor!==(e.actor??'player')){note(card,e,'excluded','despawn','Known entity required.');continue;}
   ent.removed=true;emit(card,e,'modeled',{kind:'entity',entityId:e.entityId,state:'removed',parentEventId:ent.parent});
  }else if(e.kind==='explode'){
   const card=c(4686);if(!card||!matches(card,e))continue;
   const ent=entities.get(key(4686,e.entityId));
   if(!ent||ent.removed||ent.explodesAt===null||ent.actor!==(e.actor??'player')){note(card,e,'excluded','chest explosion','Explicit unconsumed chest spawn required.');continue;}
   if(Math.abs(e.time-ent.explodesAt)>EPS){note(card,e,e.time<ent.explodesAt?'excluded':'unknown','chest explosion','Explosion timestamp differs from documented delay; no inferred scheduling.');continue;}
   ent.removed=true;emit(card,e,'modeled',{kind:'entity',entityId:e.entityId,state:'exploded',parentEventId:ent.parent});
   regionDamage(card,e,e,ent.big?card.params.big:card.params.small,card.params.r,'fake chest explosion');
  }else if(e.kind==='tick'){
   const card=c(e.source);if(!card||!matches(card,e))continue;
   const ent=entities.get(key(e.source,e.entityId)),p=card.params;
   if(!ent||ent.removed||ent.until===null||e.time>ent.until+EPS||ent.actor!==(e.actor??'player')){note(card,e,'excluded','entity tick','Explicit active entity required.');continue;}
   if(Math.abs(e.time-ent.until)<=EPS){note(card,e,'unknown','entity tick','Exact expiration boundary ordering unresolved.');continue;}
   const interval=e.source===4685?p.every:p.tick;
   if(e.time-(ent.lastTick??ent.start)+EPS<interval){
    const first=ent.lastTick===null;if(first)ent.lastTick=e.time;
    note(card,e,first?'unknown':'excluded','entity tick',first?'Early first tick phase unresolved.':'Earlier than registered interval.');continue;
   }
   ent.lastTick=e.time;
   if(e.source===4685){
    if(e.averageHit===undefined||!e.selectedTarget||!e.selectedTarget.alive||dead.has(e.selectedTarget.id)){note(card,e,'unknown','servant attack','Explicit average hit and selected live target required.');continue;}
    emit(card,e,'modeled',{kind:'target-damage',mechanic:'servant attack',targetId:e.selectedTarget.id,base:e.averageHit,
     multiplier:p.mult,amount:e.averageHit*p.mult,range:null});
   }else{
    const factor=e.effectiveSpeedFactor??(e.moveSpeedBonus===0?1:undefined);
    if(factor===undefined){note(card,e,'unknown','fox fire speed linkage','Mode-adjusted speed multiplier not verified; explicit caller factor or zero bonus required.');continue;}
    regionDamage(card,e,e,p.mult*factor,p.r,'fox fire tick (explicit speed factor)');
   }
  }else if(e.kind==='movement-state'){
   const card=c(4687);if(!card)continue;
   const stationary=card.equippedBy==='mercenary'?e.stationaryCostApplies:e.ownerStationary;
   if(stationary===true)penalty(card,e,'fox fire stationary owner','damage',card.params.cStill,'decrease');
   else note(card,e,stationary===false?'excluded':'unknown','stationary cost',stationary===false?'Caller explicitly marked stationary cost inactive.':'Explicit owner stationary state or confirmed mercenary cost eligibility required.');
  }else if(e.kind==='cast'){
   const card=c(4686);if(!card||(e.actor??'player')!=='player')continue;
   penalty(card,e,'fake chest owner cooldown cost','skill-cooldown',card.params.cCd,'increase',{amountBefore:e.cooldownBeforePenalty,skillId:e.skillId});
  }else if(e.kind==='regen'){
   const card=c(4688);if(!card||(e.actor??'player')!=='player')continue;
   if(e.source==='other'){note(card,e,'excluded','regen penalty','Natural/movement recovery only, not other healing.');continue;}
   penalty(card,e,'bandage owner regen cost','natural-movement-regen',card.params.cRegen,'decrease',{amountBefore:e.amountBeforePenalty});
  }else if(e.kind==='hit'){
   const card=c(4688);if(!card||!matches(card,e))continue;
   if(e.countsForDrain===false){note(card,e,'excluded','drain count','Explicitly uncounted hit.');continue;}
   if(e.countsForDrain===undefined){drain.unknown=true;note(card,e,'unknown','drain count','Explicit hit eligibility required.');continue;}
   if(!progress(card,e,drain,required(card.params.stacks,e.time),e.drainCounterBefore,'drain count'))continue;
   if((e.actor??'player')==='mercenary'){note(card,e,'unknown','drain recipient','Mercenary heal/shield recipient and HP basis not verified.');continue;}
   if(e.actorMaxHp===undefined){note(card,e,'eligible','drain heal and shield','Maximum HP required; no guessed amounts.');continue;}
   const requestedHp=e.actorMaxHp*card.params.heal;
   emit(card,e,'modeled',{kind:'survival',mechanic:'heal',rate:card.params.heal,requestedHp,
    ...(e.actorHpBefore===undefined?{}:{appliedHp:Math.min(requestedHp,e.actorMaxHp-e.actorHpBefore)})});
   emit(card,e,'modeled',{kind:'shield',recipient:'player',rate:card.params.shield,requestedHp:e.actorMaxHp*card.params.shield});
  }
 }
 return {schema:EFFECT_V3_INSANITY_SCHEMA,mode:s.mode,referenceOnly:true,setPolicy,setContext,cards,unresolved,rows,limitations};
}
