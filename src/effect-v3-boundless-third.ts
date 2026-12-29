/** Standalone reference contracts for five boundless cards. Model-only, no
 * generated combat, passive DPS totals, V2 changes or inferred game state. */
import {resolveEffectV3Card,type EffectV3Card,type EffectV3CardInput,type EffectV3Mode,type EffectV3Target,type EffectV3TraceRow,type EffectV3Detail} from './effect-v3-event-contract.ts';
import raw from './data/hans-card-abilities.json' with {type:'json'};
import {immutableJson} from './version-core.ts';

export const EFFECT_V3_BOUNDLESS_THIRD_SCHEMA='jerry-effect-events-boundless-third-v3.1' as const;
export const EFFECT_V3_BOUNDLESS_THIRD_IMPLEMENTED=[27360,300019,300148,300195] as const;
export const EFFECT_V3_BOUNDLESS_THIRD_KNOWN_UNSUPPORTED=[300009] as const;
type Id=typeof EFFECT_V3_BOUNDLESS_THIRD_IMPLEMENTED[number]|typeof EFFECT_V3_BOUNDLESS_THIRD_KNOWN_UNSUPPORTED[number];
type Common={id:string;time:number;evidence:'observed'|'scenario'};
type Basis=Readonly<{amount:number;kind:'average-hit'|'triggering-hit'|'independent-observed-base';confirmed:boolean}>;
type Target=EffectV3Target&{forwardConfirmed?:boolean};
type DamageContext={basis?:Basis;targets?:readonly Target[];originConfirmed?:boolean};
export type BoundlessThirdEvent=Common&(
 {kind:'start'}|
 ({kind:'scythe-hit';confirmedHit?:boolean;readyBefore?:boolean;roll?:number;pairBonusConfirmed?:boolean}&DamageContext)|
 ({kind:'dragon-opportunity';observedOpportunity?:boolean;lastOpportunityAt?:number;pairBonusConfirmed?:boolean}&DamageContext)|
 {kind:'serpent-opportunity';observedOpportunity?:boolean;lastOpportunityAt?:number;cycleId?:string}|
 ({kind:'serpent-tick';activationEventId:string;cycleId:string;confirmedTick?:boolean;tickIndex?:number;firstTickAt?:number}&DamageContext)|
 ({kind:'tidal-hit';confirmedHit?:boolean;counterBefore?:number;rangeStat?:number;rangeStatUnitConfirmed?:boolean;keyEffectState?:'inactive'|'active'|'unknown'}&DamageContext)|
 {kind:'time-cast';skillId:string;confirmedCast?:boolean;target?:Target;keyEffectState?:'inactive'|'active'|'unknown'}
);
export type BoundlessThirdScenario={schema:typeof EFFECT_V3_BOUNDLESS_THIRD_SCHEMA;mode:EffectV3Mode;cards:readonly EffectV3CardInput[];events:readonly BoundlessThirdEvent[];cardStep?:number};
type Detail=Exclude<EffectV3Detail,{kind:'damage'}>|
 (Omit<Extract<EffectV3Detail,{kind:'damage'}>,'radius'>&{radius:number|null;basisKind:string})|
 {kind:'cycle';mechanic:string;cycleId:string;activationEventId:string;tickCount:number;intervalSeconds:number;cycleSeconds:number}|
 {kind:'tick';mechanic:string;cycleId:string;index:number;count:number;firstTickAt:number}|
 {kind:'counter';mechanic:string;before:number;after:number;required:number;triggers:boolean}|
 {kind:'discovery';mechanic:string;fraction:number;alreadyInCardPanel:true}|
 {kind:'displayed-rule';mechanic:string;skillId?:string;targetId?:string;coefficient:number;baseRate:number;targetCap:number;range:number};
type Exact=EffectV3Card&{precision:'registry'|'display-rounded'};
export type BoundlessThirdTrace=Omit<EffectV3TraceRow,'detail'>&{detail:Detail;precision:Exact['precision']};
export type BoundlessThirdResult={schema:typeof EFFECT_V3_BOUNDLESS_THIRD_SCHEMA;mode:EffectV3Mode;referenceOnly:true;cards:readonly Exact[];unresolved:readonly {card:EffectV3CardInput;reason:string}[];rows:readonly BoundlessThirdTrace[];limitations:readonly string[]};
const ids=[...EFFECT_V3_BOUNDLESS_THIRD_IMPLEMENTED,...EFFECT_V3_BOUNDLESS_THIRD_KNOWN_UNSUPPORTED] as readonly number[];
const modes=['ordinary','pvp','guild-war','battlefield','world-boss'];
const nn=(x:unknown):x is number=>typeof x==='number'&&Number.isFinite(x)&&x>=0&&x<=1e30;
const integer=(x:unknown):x is number=>nn(x)&&Number.isSafeInteger(x);
const before=(x:unknown,t:number):x is number=>nn(x)&&x<=t;
const EPS=1e-8;
const keys:Readonly<Record<Id,readonly string[]>>={27360:['chance','cd','r','mult','setMult'],300019:['every','range','tg','mult','setMult'],300195:['every','ticks','tick','mult','r'],300148:['n','r','max','mult','rangeCoefficient'],300009:['n','baseRate','doubleCastCoefficient','range','registryWindow']};
const limits=[
 'Exact HANS boundless card registrations, local numeric baseline and display descriptions. All results are reference-only; no runtime parity assertion.',
 'Only ordinary mode calculations; competitive/world-boss scaling not established. Symbolic registry pvp codes are not interpreted.',
 'Explicit confirmed events, readiness, rolls, previous opportunity phase, target identity/origin/forward geometry, multiplier bases and stat units. No auto-casts, hits, RNG or accumulated DPS.',
 '27360/300019 registry pairCard/setMult exact source references; apply only with unique exact equipped partner and separately confirmed scenario applicability. No inferred pairing of arbitrary cards.',
 '27360/300019/300195 description does not identify damage bases. Caller-confirmed hypothetical/observed base only.',
 '300148 exact displayed coefficient (structured levels empty); explicit range stat operand/unit, exact 8th hit, key effect inactive and actual supplied selected targets. Active/unknown key modifier is not interpreted.',
 '300009 displayed text only, parsed coefficient/base rate/target cap plus registry range/window. No DPS or total because exact stat/DPS basis, units, cadence, duration and key interaction unresolved. Do not duplicate earlier cast-batch unsupported rows.',
 '300195 explicit four tick indices/first phase/source and half-second cadence; no synthetic ticks or zone duration estimate.',
 'Discovery separate, already in panel; no direct damage. Duplicate exact copies/variants unknown.',
] as const;
function exact(input:EffectV3CardInput,step=1_000_000):Exact|null{
 const c=resolveEffectV3Card(input,step);
 if(!c||![...ids,27225].includes(c.canonicalId)||c.catalogId!==c.registryId||c.registryId!==c.canonicalId||c.level===7||c.level>12)return null;
 let params={...c.params},precision:Exact['precision']='registry',id=c.canonicalId as Id;
 if(id===300148){
  const match=c.description.match(/每 ([0-9]+) 擊 ([0-9]+) 隻各 ([0-9.]+) 倍，×（1＋範圍×([0-9.]+)）/);
  const meta=raw['300148'].mechanic.trigger;
  if(!match||meta.mode!=='hit'||Number(match[1])!==meta.n||Number(match[2])!==meta.max)return null;
  params={n:meta.n,r:meta.r,max:meta.max,mult:Number(match[3]),rangeCoefficient:Number(match[4])};precision='display-rounded';
 }else if(id===300009){
  const match=c.description.match(/施放後 ([0-9]+) 隻 ([0-9.]+)% DPS，×（1＋雙重施放×([0-9.]+)）/);
  const meta=raw['300009'].mechanic.trigger;
  if(!match||meta.mode!=='cast'||Number(match[1])!==meta.max)return null;
  params={n:meta.max,baseRate:Number(match[2])/100,doubleCastCoefficient:Number(match[3]),range:meta.range,registryWindow:meta.win};precision='display-rounded';
 }
 if(ids.includes(id)&&!keys[id].every(k=>nn(params[k]))||'chance' in params&&params.chance>1)return null;
 return Object.freeze({...c,params:Object.freeze(params),precision,support:(EFFECT_V3_BOUNDLESS_THIRD_IMPLEMENTED as readonly number[]).includes(id)?'implemented':'known-unsupported'});
}
function validTargets(list:readonly Target[]|undefined){
 return list===undefined||Array.isArray(list)&&list.length<=200&&new Set(list.map(t=>t.id)).size===list.length&&list.every(t=>typeof t.id==='string'&&!!t.id&&nn(t.distance)&&['normal','elite','boss'].includes(t.kind)&&typeof t.alive==='boolean'&&(t.forwardConfirmed===undefined||typeof t.forwardConfirmed==='boolean'));
}
function validate(s:BoundlessThirdScenario){
 if(s.schema!==EFFECT_V3_BOUNDLESS_THIRD_SCHEMA||!modes.includes(s.mode)||!Array.isArray(s.cards)||s.cards.length>100||new Set(s.cards.map(c=>c.slotId)).size!==s.cards.length||!Array.isArray(s.events)||!s.events.length||s.events.length>10000||s.events[0].kind!=='start'||s.events[0].time!==0)throw Error('Invalid boundless third scenario');
 let previous=-1;const seen=new Set<string>();
 for(const e of s.events){
  if(typeof e.id!=='string'||!e.id||seen.has(e.id)||!nn(e.time)||e.time>7200||e.time<previous||!['observed','scenario'].includes(e.evidence)||e.kind==='start'&&previous>=0||!['start','scythe-hit','dragon-opportunity','serpent-opportunity','serpent-tick','tidal-hit','time-cast'].includes(e.kind))throw Error('Invalid boundless third event order');
  seen.add(e.id);previous=e.time;
  const x=e as unknown as Record<string,unknown>;
  for(const k of ['roll','lastOpportunityAt','tickIndex','firstTickAt','counterBefore','rangeStat'])if(x[k]!==undefined&&!nn(x[k]))throw Error('Invalid third operand: '+k);
  for(const k of ['confirmedHit','readyBefore','pairBonusConfirmed','originConfirmed','observedOpportunity','confirmedTick','rangeStatUnitConfirmed','confirmedCast'])if(x[k]!==undefined&&typeof x[k]!=='boolean')throw Error('Invalid third context: '+k);
  for(const k of ['cycleId','activationEventId','skillId'])if(x[k]!==undefined&&(typeof x[k]!=='string'||!x[k]))throw Error('Invalid third identity: '+k);
  if('roll' in e&&e.roll!==undefined&&e.roll>=1||'tickIndex' in e&&e.tickIndex!==undefined&&!integer(e.tickIndex)||'counterBefore' in e&&e.counterBefore!==undefined&&!integer(e.counterBefore)||'activationEventId' in e&&e.activationEventId===e.id)throw Error('Invalid third roll/counter');
  if('basis' in e&&e.basis!==undefined&&(!nn(e.basis.amount)||!['average-hit','triggering-hit','independent-observed-base'].includes(e.basis.kind)||typeof e.basis.confirmed!=='boolean'))throw Error('Invalid third damage basis');
  if('targets' in e&&!validTargets(e.targets)||e.kind==='time-cast'&&e.target!==undefined&&!validTargets([e.target]))throw Error('Invalid third target list');
  if('keyEffectState' in e&&e.keyEffectState!==undefined&&!['inactive','active','unknown'].includes(e.keyEffectState))throw Error('Invalid key effect state');
 }
}
type Cycle={activationEventId:string;started:number;firstTickAt?:number;seen:Set<number>};
export function simulateEffectV3BoundlessThird(s:BoundlessThirdScenario):BoundlessThirdResult{
 validate(s);
 const cards:Exact[]=[],unresolved:BoundlessThirdResult['unresolved'][number][]=[],rows:BoundlessThirdTrace[]=[];
 for(const input of s.cards){const c=exact(input,s.cardStep);if(c)cards.push(c);else unresolved.push({card:{...input},reason:'Exact ordinary boundless card registration or level description unavailable'});}
 const groups=new Map<number,Exact[]>();
 for(const c of cards)groups.set(c.canonicalId,[...(groups.get(c.canonicalId)??[]),c]);
 const active=new Map<Id,Exact>();
 const pairCard=(id:number)=>id===27360?raw['27360'].mechanic.pairCard:id===300019?raw['300019'].mechanic.pairCard:undefined;
 const partners=(id:number)=>groups.get(pairCard(id)??-1)??[];
 const emit=(c:Exact,e:BoundlessThirdEvent,status:BoundlessThirdTrace['status'],detail:Detail)=>{
  const related=partners(c.canonicalId);
  rows.push({ordinal:rows.length,eventId:e.id,time:e.time,evidence:e.evidence,canonicalId:c.canonicalId,registryId:c.registryId,catalogId:c.catalogId,level:c.level,slotId:c.slotId,status,detail,parameters:c.params,provenance:c.provenance,precision:c.precision,...(related.length===1?{relatedSources:related}:{})});
 };
 const note=(c:Exact,e:BoundlessThirdEvent,status:BoundlessThirdTrace['status'],mechanic:string,reason:string)=>emit(c,e,status,{kind:'eligibility',mechanic,reason});
 for(const id of ids as readonly Id[]){
  const g=groups.get(id)??[];
  if(g.length!==1){for(const c of g)note(c,s.events[0],'unknown','duplicate','Multiple copies or version priorities unresolved.');continue;}
  const c=g[0];
  if(s.mode!=='ordinary')note(c,s.events[0],'unknown','mode','Competitive/world-boss scaling not established.');
  else{
   active.set(id,c);
   if([27360,300019,300195].includes(id))emit(c,s.events[0],'modeled',{kind:'discovery',mechanic:'尋寶率',fraction:id===300195?.03:.05,alreadyInCardPanel:true});
   if(id===300009)note(c,s.events[0],'unknown','時間支配','Displayed formula only; DPS base, duration, cadence and stat units unresolved.');
  }
 }
 const last=new Map<number,number>(),cycles=new Map<string,Cycle>();
 function pairMultiplier(c:Exact,e:BoundlessThirdEvent,confirmed:boolean|undefined){
  const related=partners(c.canonicalId);
  if(related.length>1||related.length===1&&confirmed===undefined||related.length===0&&confirmed===true){note(c,e,'unknown','pair','Exact pair applicability/duplicate priority unresolved.');return undefined;}
  return related.length===1&&confirmed===true?c.params.setMult:1;
 }
 function opportunity(c:Exact,e:BoundlessThirdEvent,prior:number|undefined,observed:boolean|undefined){
  const p=c.params,known=last.get(c.canonicalId);
  if(observed!==true||!before(prior,e.time)){note(c,e,'unknown','opportunity','First/previous opportunity not confirmed.');return false;}
  if(e.time-prior+EPS<p.every||known!==undefined&&e.time-known+EPS<p.every){note(c,e,'excluded','opportunity','Documented interval not reached.');return false;}
  if(known!==undefined&&prior<known){note(c,e,'unknown','opportunity','Supplied prior opportunity contradicts known later event.');return false;}
  last.set(c.canonicalId,e.time);return true;
 }
 function area(c:Exact,e:BoundlessThirdEvent,ctx:DamageContext,mult:number,radius:number,mechanic:string,cap?:number,forward=false){
  if(!ctx.basis?.confirmed||ctx.targets===undefined||ctx.originConfirmed!==true){note(c,e,'unknown',mechanic,'Explicit confirmed damage basis, effect origin and target list required.');return;}
  const candidates=ctx.targets.filter(t=>t.alive&&t.distance<=radius+EPS);
  if(forward&&candidates.some(t=>t.forwardConfirmed===undefined)){note(c,e,'unknown',mechanic,'Forward geometry not confirmed.');return;}
  const selected=candidates.filter(t=>!forward||t.forwardConfirmed===true);
  if(cap!==undefined&&selected.length>cap){note(c,e,'unknown',mechanic,'Supplied selected targets exceed registered cap; target selection not inferred.');return;}
  if(!selected.length){note(c,e,'modeled',mechanic,'No eligible live supplied target.');return;}
  if(!nn(mult)||!Number.isFinite(ctx.basis.amount*mult)){note(c,e,'unknown',mechanic,'Invalid model result.');return;}
  for(const t of selected)emit(c,e,'modeled',{kind:'damage',mechanic,targetId:t.id,amount:ctx.basis.amount*mult,base:ctx.basis.amount,multiplier:mult,radius,basisKind:ctx.basis.kind});
 }
 for(const e of s.events){
  if(e.kind==='scythe-hit'){
   const c=active.get(27360);if(!c)continue;const p=c.params,prior=last.get(27360);
   if(e.confirmedHit===false||e.readyBefore===false){note(c,e,'excluded','scythe','Not eligible hit or not ready.');continue;}
   if(e.confirmedHit!==true||e.readyBefore!==true||e.roll===undefined){note(c,e,'unknown','scythe','Explicit hit, readiness and RNG needed.');continue;}
   if(prior!==undefined&&e.time-prior+EPS<p.cd){note(c,e,'unknown','scythe','Ready assertion contradicts documented interval.');continue;}
   if(e.roll>=p.chance){note(c,e,'excluded','scythe','Supplied RNG failed.');continue;}
   last.set(27360,e.time);
   const pair=pairMultiplier(c,e,e.pairBonusConfirmed);
   if(pair!==undefined)area(c,e,e,p.mult*pair,p.r,'煉獄鐮刃');
  }else if(e.kind==='dragon-opportunity'){
   const c=active.get(300019);if(!c||!opportunity(c,e,e.lastOpportunityAt,e.observedOpportunity))continue;
   const p=c.params,pair=pairMultiplier(c,e,e.pairBonusConfirmed);
   if(pair!==undefined)area(c,e,e,p.mult*pair,p.range,'龍息',p.tg,true);
  }else if(e.kind==='serpent-opportunity'){
   const c=active.get(300195);if(!c||!opportunity(c,e,e.lastOpportunityAt,e.observedOpportunity))continue;const p=c.params;
   if(!e.cycleId||cycles.has(e.cycleId)){note(c,e,'unknown','serpent','Unique explicit cycle identity required.');continue;}
   cycles.set(e.cycleId,{activationEventId:e.id,started:e.time,seen:new Set()});
   emit(c,e,'modeled',{kind:'cycle',mechanic:'火蛇纏繞',cycleId:e.cycleId,activationEventId:e.id,tickCount:p.ticks,intervalSeconds:p.tick,cycleSeconds:p.every});
  }else if(e.kind==='serpent-tick'){
   const c=active.get(300195);if(!c)continue;const p=c.params,a=cycles.get(e.cycleId);
   if(e.confirmedTick===false){note(c,e,'excluded','serpent tick','Not confirmed tick.');continue;}
   if(!a||a.activationEventId!==e.activationEventId||e.confirmedTick!==true||!integer(e.tickIndex)||e.tickIndex<1||e.tickIndex>p.ticks||!before(e.firstTickAt,e.time)||e.firstTickAt<a.started){note(c,e,'unknown','serpent tick','Exact cycle/source, confirmed tick index and first tick phase required.');continue;}
   if(a.seen.has(e.tickIndex)){note(c,e,'excluded','serpent tick','Tick already processed.');continue;}
   if(e.time>=a.started+p.every||e.firstTickAt+(p.ticks-1)*p.tick>=a.started+p.every||a.firstTickAt!==undefined&&Math.abs(a.firstTickAt-e.firstTickAt)>EPS||Math.abs(e.time-(e.firstTickAt+(e.tickIndex-1)*p.tick))>EPS){note(c,e,'unknown','serpent tick','Phase/half-second spacing contradicts source cycle; overlap not inferred.');continue;}
   a.firstTickAt=e.firstTickAt;a.seen.add(e.tickIndex);
   emit(c,e,'modeled',{kind:'tick',mechanic:'火蛇纏繞',cycleId:e.cycleId,index:e.tickIndex,count:p.ticks,firstTickAt:e.firstTickAt});
   area(c,e,e,p.mult,p.r,'火蛇纏繞');
  }else if(e.kind==='tidal-hit'){
   const c=active.get(300148);if(!c)continue;const p=c.params;
   if(e.confirmedHit===false){note(c,e,'excluded','tidal','Not a confirmed eligible hit.');continue;}
   if(e.confirmedHit!==true||!integer(e.counterBefore)||e.counterBefore>=p.n){note(c,e,'unknown','tidal','Exact eligible hit and pre-counter required.');continue;}
   const triggers=e.counterBefore+1===p.n;
   emit(c,e,'modeled',{kind:'counter',mechanic:'潮汐召喚',before:e.counterBefore,after:triggers?0:e.counterBefore+1,required:p.n,triggers});
   if(!triggers)continue;
   if(e.keyEffectState!=='inactive'||e.rangeStatUnitConfirmed!==true||e.rangeStat===undefined){note(c,e,'unknown','tidal','Exact range-stat operand/unit and inactive key effect needed; key modifier unresolved.');continue;}
   area(c,e,e,p.mult*(1+e.rangeStat*p.rangeCoefficient),p.r,'潮汐召喚 display-rounded formula',p.max);
  }else if(e.kind==='time-cast'){
   const c=active.get(300009);if(!c)continue;const p=c.params;
   if(e.confirmedCast===false){note(c,e,'excluded','時間支配','Not confirmed cast.');continue;}
   if(e.confirmedCast!==true||!e.skillId||!e.target){note(c,e,'unknown','時間支配','Exact cast and target eligibility not confirmed.');continue;}
   if(!e.target.alive||e.target.distance>p.range+EPS){note(c,e,'excluded','時間支配','Supplied target not live/in registry range.');continue;}
   emit(c,e,'eligible',{kind:'displayed-rule',mechanic:'時間支配 displayed coefficient only',skillId:e.skillId,targetId:e.target.id,coefficient:p.doubleCastCoefficient,baseRate:p.baseRate,targetCap:p.n,range:p.range});
   note(c,e,'unknown','時間支配','No verified DPS basis, stat unit, duration/cadence or key effect; no numerical damage emitted.');
  }
 }
 return immutableJson({schema:EFFECT_V3_BOUNDLESS_THIRD_SCHEMA,mode:s.mode,referenceOnly:true,cards,unresolved,rows,limitations:limits});
}
