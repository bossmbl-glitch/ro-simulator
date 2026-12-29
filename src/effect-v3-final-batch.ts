/** Final catalogue reference batch. Structured effects, reviewed display-rate
 * formulas, and fixed non-DPS opening picks are deliberately separate.
 * No V2 snapshot/damage or actual skill selection is mutated. */
import {resolveEffectV3Card,type EffectV3CardInput,type EffectV3Card,type EffectV3Mode,type EffectV3Target,
 type EffectV3Detail,type EffectV3TraceRow} from './effect-v3-event-contract.ts';
import displaySource from './data/hans-mvp-descriptions.json' with {type:'json'};
import {OPENING_SKILL,PORING_ABILITY_TEXT,OPENING_SKILL_LIMIT_TEXT,openingSkillPicks,V0220,V0221} from './v0220.ts';
import modeSource from '../docs/HANS_V0221_SOURCE.json' with {type:'json'};
import {jobSkillReference} from './job-skill-reference.ts';
import type {SkillCatalog} from './skills.ts';
export const EFFECT_V3_FINAL_SCHEMA='jerry-effect-events-final-batch-v3.1' as const;
export const EFFECT_V3_FINAL_IMPLEMENTED=[300199,300244,300249,300272,4001] as const;
type TargetKind='normal'|'elite'|'boss';
type OpeningMode='expedition'|'raid'|'world-boss'|'tower'|'pvp'|'guild-war'|'battlefield'|'unknown';
type EventBase={id:string;time:number;evidence:'observed'|'scenario'};
type DisplayFormula={precision:'reviewed-display-rounded';sourceText:string;sourceVersion:string;sourceSha:string;
 baseRate:number;coefficient:number;operand:'move-speed'|'hp-percent';targetCap?:number;bossFactor?:number};
type FinalCard=EffectV3Card&{parameterKind:'structured'|'reviewed-display-rounded'|'fixed-opening';displayFormula?:DisplayFormula};
export type FinalBatchEvent=EventBase&(
 {kind:'start'}|
 {kind:'interval';source:300199;targets?:readonly EffectV3Target[]}|
 {kind:'move';confirmedTrap?:boolean;targetId?:string;targetKind?:TargetKind;referenceDpsBasis?:number;formulaMoveSpeedOperand?:number}|
 {kind:'hurt';confirmedHurt?:boolean;targetIds?:readonly string[];referenceDpsBasis?:number;formulaHpOperand?:number}|
 {kind:'hit';targetId:string;countsForJudgment?:boolean;judgmentCounterBefore?:number;judgmentDamageBasis?:number;
  splashDamageBasis?:number;splashTargets?:readonly EffectV3Target[]}|
 {kind:'entry';openingMode:OpeningMode;entryKind:'first'|'reconnect'|'tower-continuation'|'unknown';roleJobId?:string;rebirth?:number}|
 {kind:'opening-choice';extraPick?:boolean;selectedSkillId?:string;offeredSkillIds?:readonly string[];confirmedSelection?:boolean;extraPicksAlreadyConsumed?:number}
);
export type FinalBatchScenario={schema:typeof EFFECT_V3_FINAL_SCHEMA;mode:EffectV3Mode;cards:readonly EffectV3CardInput[];
 events:readonly FinalBatchEvent[];cardStep?:number;skillCatalog?:SkillCatalog};
type FinalDetail=EffectV3Detail|
 {kind:'target-control';targetId:string;mechanic:'slow';rate:number;duration:number;until:number}|
 {kind:'target-modifier';targetId:string;mechanic:'damage-taken';factor:number;duration:number;until:number}|
 {kind:'counter';mechanic:'judgment';before:number;after:number;required:number;thresholdMet:boolean}|
 {kind:'target-damage';targetId:string;mechanic:string;base:number;multiplier:number;amount:number;range:null}|
 {kind:'display-rate';mechanic:string;precision:'reviewed-display-rounded';formula:DisplayFormula;
  targetIds:readonly string[];aggregation:'single-target-context'|'unresolved';inputOperand?:number;referenceDpsBasis?:number;referenceRate?:number}|
 {kind:'opening-picks';mode:OpeningMode;roleJobId?:string;cardAdditionalPicks:number;rebirthAdditionalPicks:number|null;totalAdditionalPicks:number|null;skillPoolKnown:false;roleRegistryVerified:boolean}|
 {kind:'opening-choice';jobId:string;skillId:string;skillName:string;confirmedSelection:true;offered:true;roleRegistered:true;extraPickOrdinal:number;skillCatalogSha:string};
export type FinalTraceRow=Omit<EffectV3TraceRow,'detail'>&{detail:FinalDetail;parameterKind:FinalCard['parameterKind']};
export type FinalBatchResult={schema:typeof EFFECT_V3_FINAL_SCHEMA;mode:EffectV3Mode;referenceOnly:true;
 cards:readonly FinalCard[];unresolved:readonly {card:EffectV3CardInput;reason:string}[];rows:readonly FinalTraceRow[];limitations:readonly string[]};

const supported=(id:number)=>(EFFECT_V3_FINAL_IMPLEMENTED as readonly number[]).includes(id);
const modes:readonly EffectV3Mode[]=['ordinary','pvp','guild-war','battlefield','world-boss'];
const openingModes:readonly OpeningMode[]=['expedition','raid','world-boss','tower','pvp','guild-war','battlefield','unknown'];
const finite=(x:unknown):x is number=>typeof x==='number'&&Number.isFinite(x)&&x>=0&&x<=1e30;
const EPS=1e-8;
const skillSourceSha='111e988304356175eb7f1e45e7903b2ff90e9162b23f264e687796612e77178c';
const validTarget=(t:EffectV3Target)=>typeof t.id==='string'&&!!t.id&&finite(t.distance)&&['normal','elite','boss'].includes(t.kind)&&typeof t.alive==='boolean';
const uniqueIds=(value:readonly string[])=>Array.isArray(value)&&value.length<=200&&new Set(value).size===value.length&&value.every((x:unknown)=>typeof x==='string'&&!!x);
/** Read exactly the reviewed description for the selected registration rank.
 * The rounded display coefficients are not silently converted into a machine
 * registry row or used as an exact runtime-derived coefficient. */
export function finalDisplayFormula(registryId:number,level:number):DisplayFormula|null{
 const raw=(displaySource.descriptions as Record<number,string[]>)[registryId]?.[level-1];
 if(!raw||!Number.isInteger(level)||level<1)return null;
 const move=registryId===300244&&/^【蛛網陷阱】移動留網 (\d+(?:\.\d+)?)% DPS，×（1＋移速×(\d+(?:\.\d+)?)）；頭目減半$/.exec(raw);
 const hp=registryId===300249&&/^【熔岩外殼】受傷 (\d+) 隻 (\d+(?:\.\d+)?)% DPS，×（1＋HP%×(\d+(?:\.\d+)?)）$/.exec(raw);
 const common={precision:'reviewed-display-rounded' as const,sourceText:raw,sourceVersion:displaySource.version,sourceSha:displaySource.soulSha256};
 if(move)return {...common,baseRate:Number(move[1])/100,coefficient:Number(move[2]),operand:'move-speed',bossFactor:.5};
 if(hp)return {...common,baseRate:Number(hp[2])/100,coefficient:Number(hp[3]),operand:'hp-percent',targetCap:Number(hp[1])};
 return null;
}
export function resolveFinalBatchCard(input:EffectV3CardInput,cardStep=1_000_000):FinalCard|null{
 // The fixed Poring ability has no normal numeric registry row. Only the
 // exact registered 4001 catalog identity is accepted; no nonexistent raid alias.
 if(input.catalogId===OPENING_SKILL.cardId&&cardStep===1_000_000&&typeof input.slotId==='string'&&!!input.slotId&&Number.isInteger(input.level)&&input.level>=1&&input.level<=22){
  return {...input,registryId:4001,canonicalId:4001,parameterKind:'fixed-opening',support:'implemented',
   params:{cardPicks:OPENING_SKILL.cardPicks,rebirthPicks:OPENING_SKILL.rebirthPicks,minRebirth:OPENING_SKILL.minRebirth,maxPicks:OPENING_SKILL.maxPicks},
   provenance:{numericReference:V0220.source.main.sha256,descriptionVersion:V0221.version,descriptionSourceSha:modeSource.main.sha256,runtimeVerified:false},
   description:PORING_ABILITY_TEXT+' '+OPENING_SKILL_LIMIT_TEXT};
 }
 const source=resolveEffectV3Card(input,cardStep);if(!source)return null;
 // The current pinned catalogue has only the base identity for these four
 // high-ID cards. A numerical suffix alone is not proof of a raid registration.
 if([300199,300244,300249,300272].includes(source.registryId)&&input.catalogId!==source.registryId)return null;
 if(source.registryId===300244||source.registryId===300249){
  const displayFormula=finalDisplayFormula(source.registryId,source.level);
  return {...source,parameterKind:'reviewed-display-rounded',support:displayFormula?'implemented':'known-unsupported',...(displayFormula?{displayFormula}:{})};
 }
 return {...source,parameterKind:'structured',support:supported(source.canonicalId)?'implemented':'known-unsupported'};
}
function validate(s:FinalBatchScenario){
 if(s.schema!==EFFECT_V3_FINAL_SCHEMA||!modes.includes(s.mode)||!Array.isArray(s.cards)||s.cards.length>100||
  !Array.isArray(s.events)||!s.events.length||s.events.length>10000||s.events[0].kind!=='start'||s.events[0].time!==0||
  new Set(s.cards.map(c=>c.slotId)).size!==s.cards.length)throw Error('Invalid final batch scenario');
 let time=-1;const ids=new Set<string>();
 for(const e of s.events){
  if(typeof e.id!=='string'||!e.id||ids.has(e.id)||!finite(e.time)||e.time<time||e.time>7200||
   !['observed','scenario'].includes(e.evidence)||e.kind==='start'&&time>=0)throw Error('Invalid final batch event order');
  ids.add(e.id);time=e.time;
  for(const field of ['referenceDpsBasis','formulaMoveSpeedOperand','formulaHpOperand','judgmentCounterBefore','judgmentDamageBasis','splashDamageBasis','rebirth','extraPicksAlreadyConsumed'] as const){
   const value=(e as unknown as Record<string,unknown>)[field];if(value!==undefined&&!finite(value))throw Error('Invalid final batch operand: '+field);
  }
  for(const field of ['confirmedTrap','confirmedHurt','countsForJudgment','extraPick','confirmedSelection'] as const){
   const value=(e as unknown as Record<string,unknown>)[field];if(value!==undefined&&typeof value!=='boolean')throw Error('Invalid final batch event evidence');
  }
  if(e.kind==='move'&&e.targetKind!==undefined&&!['normal','elite','boss'].includes(e.targetKind))throw Error('Invalid target kind');
  if(e.kind==='hurt'&&e.targetIds!==undefined&&!uniqueIds(e.targetIds))throw Error('Invalid target identities');
  if(e.kind==='hit'&&(!e.targetId||e.judgmentCounterBefore!==undefined&&!Number.isInteger(e.judgmentCounterBefore)))throw Error('Invalid judgment context');
  for(const field of ['targets','splashTargets'] as const){
   const value=(e as unknown as Record<string,unknown>)[field];
   if(value!==undefined&&(!Array.isArray(value)||value.length>200||new Set(value.map((t:EffectV3Target)=>t.id)).size!==value.length||!value.every(validTarget)))throw Error('Invalid targets');
  }
  if(e.kind==='interval'&&e.source!==300199)throw Error('Invalid timer source');
  if(e.kind==='entry'&&(!openingModes.includes(e.openingMode)||!['first','reconnect','tower-continuation','unknown'].includes(e.entryKind)||
   e.rebirth!==undefined&&!Number.isSafeInteger(e.rebirth)))throw Error('Invalid opening entry');
  if(e.kind==='opening-choice'&&(e.offeredSkillIds!==undefined&&!uniqueIds(e.offeredSkillIds)||e.extraPicksAlreadyConsumed!==undefined&&(!Number.isInteger(e.extraPicksAlreadyConsumed)||e.extraPicksAlreadyConsumed>OPENING_SKILL.maxPicks)))throw Error('Invalid offered skills');
  if(!['start','interval','move','hurt','hit','entry','opening-choice'].includes(e.kind))throw Error('Unknown final batch event');
 }
}
const limits=[
 'Reference model only, not verified current server or actual DPS/selection. Explicit events and operands are caller-supplied; no generated hits, selections, trap placement, damage ticks or target choice.',
 '300199 explicit interval and supplied radius targets; first timer phase and boss damage-taken applicability not inferred.',
 '300244/300249 use exact level reviewed display coefficients (rounded), not absent structured fields. Formula operand is the caller-provided input as written, not inferred from raw movement speed or max/current HP. No cadence, duration, total damage or stacking assumed.',
 '300249 display says five targets but damage distribution/per-target vs total is unresolved; output only algebraic rate reference and explicit listed target count. 300244 boss factor from text, no trap timing.',
 '300272 explicit counted hit and exact counter rebase if eligibility unknown. Main and splash damage bases must be supplied independently; no assumed direct-hit/average-hit basis.',
 '4001 fixed special is non-DPS, uses V0.22.1 updated eligibility rather than V0.22.0 old exclusions; no repeat for reconnect/tower continuation. Card and rebirth grant sources distinguished, no skill choice or damage inferred.',
 'Opening choice requires exact audited role ancestry registry, selected ID in caller-supplied actual offered pool and explicit confirmed extra pick. Registry membership is not proof of game eligibility/learned status.',
 'Duplicate effect copies unknown except explicitly nonstacking Poring. Do not sum display-rate, target modifier, controls, counters, or opening picks into frozen V2 DPS.',
] as const;
function exactRole(catalog:SkillCatalog|undefined,jobId:string|undefined){
 if(!catalog||!jobId||catalog.server!=='hans'||catalog.schemaVersion!==1||catalog.source?.sha256!==skillSourceSha||!Array.isArray(catalog.jobs)||!Array.isArray(catalog.skills)||!catalog.jobs.some(job=>job.id===jobId))return null;
 return jobSkillReference(catalog,jobId);
}
function modeCompatible(mode:EffectV3Mode,openingMode:OpeningMode){
 if(openingMode==='unknown')return false;
 if(mode==='ordinary')return ['expedition','raid','tower'].includes(openingMode);
 return mode===openingMode;
}
const eligibleOpening=(mode:OpeningMode)=>['expedition','raid','world-boss','tower'].includes(mode);

export function simulateEffectV3FinalBatch(s:FinalBatchScenario):FinalBatchResult{
 validate(s);
 const cards:FinalCard[]=[],unresolved:FinalBatchResult['unresolved'][number][]=[],rows:FinalTraceRow[]=[];
 for(const input of s.cards){
  const exact=resolveFinalBatchCard(input,s.cardStep);
  if(exact)cards.push(exact);else unresolved.push({card:{...input},reason:'Exact registration, fixed identity or description unavailable'});
 }
 const groups=new Map<number,FinalCard[]>();
 for(const card of cards)groups.set(card.canonicalId,[...(groups.get(card.canonicalId)??[]),card]);
 const emit=(card:FinalCard,e:FinalBatchEvent,status:FinalTraceRow['status'],detail:FinalDetail)=>{
  rows.push({ordinal:rows.length,eventId:e.id,time:e.time,evidence:e.evidence,canonicalId:card.canonicalId,registryId:card.registryId,
   catalogId:card.catalogId,level:card.level,slotId:card.slotId,status,detail,parameters:card.params,provenance:card.provenance,parameterKind:card.parameterKind});
 };
 const note=(card:FinalCard,e:FinalBatchEvent,status:FinalTraceRow['status'],mechanic:string,reason:string)=>
  emit(card,e,status,{kind:'eligibility',mechanic,reason});
 const active=new Map<number,FinalCard>();
 for(const [id,group] of groups){
  if(group[0].support!=='implemented')for(const card of group)note(card,s.events[0],'unknown','unsupported',card.description);
  else if(group.length===1)active.set(id,group[0]);
  else if(id===4001){
   active.set(id,group[0]);
   for(const card of group.slice(1))note(card,s.events[0],'excluded','Poring duplicate','Fixed opening card grant is nonstacking and level invariant.');
  }else for(const card of group)note(card,s.events[0],'unknown','duplicate','Combination/priority of multiple copies unverified.');
 }
 const c=(id:number)=>active.get(id);
 let lastWeb:number|null=null,judgment=0,judgmentUnknown=false,entrySeen=false,openingRole:string|undefined,openingTotal:number|null=null,openingGranted=false,choicesUsed=0,choicesUnknown=false;
 const displayRate=(card:FinalCard,e:FinalBatchEvent,targetIds:readonly string[],basis:number|undefined,operand:number|undefined,targetKind?:TargetKind)=>{
  const formula=card.displayFormula;if(!formula){note(card,e,'unknown','display formula','No exact reviewed text coefficients.');return;}
  const referenceRate=basis===undefined||operand===undefined?undefined:basis*formula.baseRate*(1+operand*formula.coefficient)*(targetKind==='boss'?(formula.bossFactor??1):1);
  emit(card,e,referenceRate===undefined?'eligible':'modeled',{kind:'display-rate',mechanic:card.canonicalId===300244?'蛛網陷阱':'熔岩外殼',
   precision:'reviewed-display-rounded',formula,targetIds,aggregation:card.canonicalId===300244?'single-target-context':'unresolved',
   ...(basis===undefined?{}:{referenceDpsBasis:basis}),...(operand===undefined?{}:{inputOperand:operand}),...(referenceRate===undefined?{}:{referenceRate})});
 };
 for(const e of s.events){
  if(e.kind==='interval'){
   const card=c(300199);if(!card)continue;const p=card.params;
   if(e.time-(lastWeb??0)+EPS<p.every){
    note(card,e,lastWeb===null?'unknown':'excluded','web timer',lastWeb===null?'Early first timer phase unverified.':'Earlier than registered interval.');continue;
   }
   lastWeb=e.time;
   if(e.targets===undefined){note(card,e,'unknown','web targets','Explicit radius targets required.');continue;}
   for(const target of e.targets){
    if(!target.alive||target.distance>p.r+EPS)continue;
    if(target.kind==='boss'){
     note(card,e,'unknown','web boss applicability','Boss target '+target.id+': slow excluded by display; damage-taken amplification scope unresolved.');continue;
    }
    emit(card,e,'modeled',{kind:'target-control',targetId:target.id,mechanic:'slow',rate:p.slow,duration:p.secs,until:e.time+p.secs});
    emit(card,e,'modeled',{kind:'target-modifier',targetId:target.id,mechanic:'damage-taken',factor:1+p.amp,duration:p.secs,until:e.time+p.secs});
   }
  }else if(e.kind==='move'){
   const card=c(300244);if(!card)continue;
   if(e.confirmedTrap===false){note(card,e,'excluded','web trap','Caller confirms no trap activation.');continue;}
   if(e.confirmedTrap!==true||!e.targetId||e.targetKind===undefined){
    note(card,e,'unknown','web trap','Explicit active trap and target identity/kind required; placement/frequency not inferred.');continue;
   }
   displayRate(card,e,[e.targetId],e.referenceDpsBasis,e.formulaMoveSpeedOperand,e.targetKind);
  }else if(e.kind==='hurt'){
   const card=c(300249);if(!card)continue;
   if(e.confirmedHurt===false){note(card,e,'excluded','lava shell','No confirmed hurt event.');continue;}
   if(e.confirmedHurt!==true||!e.targetIds||!e.targetIds.length||e.targetIds.length>(card.displayFormula?.targetCap??0)){
    note(card,e,'unknown','lava shell','Confirmed hurt and explicit selected targets within reviewed count needed; selection/range not inferred.');continue;
   }
   // Display formula rate only: source does not establish per-target vs total.
   displayRate(card,e,e.targetIds,e.referenceDpsBasis,e.formulaHpOperand);
  }else if(e.kind==='hit'){
   const card=c(300272);if(!card)continue;const p=card.params;
   if(e.countsForJudgment===false){note(card,e,'excluded','judgment counter','Caller explicitly marked uncounted hit.');continue;}
   if(e.countsForJudgment===undefined){judgmentUnknown=true;note(card,e,'unknown','judgment counter','Explicit counted-hit eligibility needed.');continue;}
   if(e.judgmentCounterBefore!==undefined){
    if(e.judgmentCounterBefore>=p.n){judgmentUnknown=true;note(card,e,'unknown','judgment counter','Counter outside registry range.');continue;}
    judgment=e.judgmentCounterBefore;judgmentUnknown=false;
   }
   if(judgmentUnknown){note(card,e,'unknown','judgment counter','Prior unknown hit; explicit rebase needed.');continue;}
   const before=judgment,thresholdMet=before+1>=p.n;judgment=thresholdMet?0:before+1;
   emit(card,e,'modeled',{kind:'counter',mechanic:'judgment',before,after:judgment,required:p.n,thresholdMet});
   if(!thresholdMet)continue;
   if(e.judgmentDamageBasis===undefined)note(card,e,'eligible','judgment hit','Registered multiplier known; exact caller-supplied damage basis required.');
   else emit(card,e,'modeled',{kind:'target-damage',mechanic:'judgment main hit (caller basis)',targetId:e.targetId,base:e.judgmentDamageBasis,
    multiplier:p.mult,amount:e.judgmentDamageBasis*p.mult,range:null});
   if(e.splashDamageBasis===undefined||e.splashTargets===undefined)note(card,e,'unknown','judgment splash','Explicit splash basis and radius targets required.');
   else for(const target of e.splashTargets)if(target.alive&&target.id!==e.targetId&&target.distance<=p.r+EPS)
    emit(card,e,'modeled',{kind:'damage',targetId:target.id,base:e.splashDamageBasis,multiplier:p.splash,
     amount:e.splashDamageBasis*p.splash,radius:p.r,mechanic:'judgment splash (caller basis)'});
  }else if(e.kind==='entry'){
   const card=c(4001);if(!card)continue;
   if(entrySeen){note(card,e,'excluded','opening entry','One entry grant per scenario; reconnect or continuation cannot grant again.');continue;}
   entrySeen=true;
   if(e.entryKind==='reconnect'||e.entryKind==='tower-continuation'){
    note(card,e,'excluded','opening entry','V0.22.1 reconnect/tower continuation exclusion.');continue;
   }
   if(e.entryKind!=='first'||!modeCompatible(s.mode,e.openingMode)){
    note(card,e,'unknown','opening entry','Explicit first entry and consistent V0.22.1 mode required.');continue;
   }
   if(!eligibleOpening(e.openingMode)){
    note(card,e,'excluded','opening entry','V0.22.1 competitive mode exclusion.');continue;
   }
   openingRole=e.roleJobId;openingTotal=e.rebirth===undefined?null:openingSkillPicks(e.rebirth,1,true);openingGranted=true;
   emit(card,e,'modeled',{kind:'opening-picks',mode:e.openingMode,roleJobId:e.roleJobId,
    cardAdditionalPicks:OPENING_SKILL.cardPicks,rebirthAdditionalPicks:e.rebirth===undefined?null:Number(e.rebirth>=OPENING_SKILL.minRebirth)*OPENING_SKILL.rebirthPicks,
    totalAdditionalPicks:openingTotal,skillPoolKnown:false,roleRegistryVerified:!!exactRole(s.skillCatalog,e.roleJobId)});
  }else if(e.kind==='opening-choice'){
   const card=c(4001);if(!card)continue;
   if(!openingGranted||e.extraPick===false||e.confirmedSelection===false){
    note(card,e,'excluded','opening choice','Eligible prior entry and confirmed extra pick required.');continue;
   }
   if(e.extraPicksAlreadyConsumed!==undefined){
    if(e.extraPicksAlreadyConsumed<choicesUsed){note(card,e,'unknown','opening choice','Consumed-pick rebase contradicts already recorded selections.');choicesUnknown=true;continue;}
    choicesUsed=e.extraPicksAlreadyConsumed;choicesUnknown=false;
   }
   if(e.extraPick!==true||e.confirmedSelection!==true||!e.selectedSkillId||!e.offeredSkillIds||!openingRole){
    choicesUnknown=true;
    note(card,e,'unknown','opening choice','Explicit extra pick, selected ID, actual offered pool and exact role needed.');continue;
   }
   const maximum=openingTotal??OPENING_SKILL.cardPicks;
   if(choicesUnknown){note(card,e,'unknown','opening choice','Prior unresolved extra-pick consumption; explicit consumed-pick count required.');continue;}
   if(choicesUsed>=maximum){
    note(card,e,openingTotal===null?'unknown':'excluded','opening choice',openingTotal===null?
     'Rebirth count missing; extra rebirth pick not inferred.':'Explicit additional pick capacity exhausted.');continue;
   }
   const role=exactRole(s.skillCatalog,openingRole);
   const selected=role?.flatMap(group=>group.entries).find(item=>item.id===e.selectedSkillId)?.skill;
   if(!selected||!e.offeredSkillIds.includes(e.selectedSkillId)){
    choicesUnknown=true;
    note(card,e,'unknown','opening choice','Selected skill not corroborated by exact role registry and caller-supplied offered pool.');continue;
   }
   choicesUsed++;
   emit(card,e,'modeled',{kind:'opening-choice',jobId:openingRole,skillId:selected.id,skillName:selected.name,confirmedSelection:true,
    offered:true,roleRegistered:true,extraPickOrdinal:choicesUsed,skillCatalogSha:skillSourceSha});
  }
 }
 return {schema:EFFECT_V3_FINAL_SCHEMA,mode:s.mode,referenceOnly:true,cards,unresolved,rows,limitations:limits};
}
