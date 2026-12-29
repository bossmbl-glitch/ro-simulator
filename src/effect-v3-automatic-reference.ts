/** Automatic read-only reference adapter for an explicitly bound current V2
 * capture. It never changes the V2 ledger or computes combined V3 damage. */
import {cardAbilityDetails,HERO_BASE_CARD} from './card-abilities.ts';
import {resolveEffectV3Card,type EffectV3Card,type EffectV3CardInput} from './effect-v3-event-contract.ts';
import {createDamageLedger,type DamageLedger,type DamageEvent} from './damage-event-ledger.ts';
import {freezeDummyV2Run,isV2EffectCard,type V2Run} from './dummy-v2-scene.ts';
import {dummyV2Engine,dummyV2Sources} from './dummy-v2-report.ts';
import {plusLimit,RAID_GS_RULES} from './card-gs-rules.ts';
import {RAID_DIFFICULTIES} from './raid-difficulties.ts';
import {RAID_FUSION_PREVIEW} from './raid-fusion-preview.ts';
import {immutableJson} from './version-core.ts';
import {EFFECT_V3_AUTO_MORE_IDS,automaticMoreReference,type AutomaticMoreDetail} from './effect-v3-automatic-more.ts';
import {EFFECT_V3_AUTO_EXTRA_IDS,automaticExtraReference,type AutomaticExtraDetail} from './effect-v3-automatic-threshold-extra.ts';
import {EFFECT_V3_AUTO_STATIC_EXTRA_IDS,EFFECT_V3_AUTO_STATIC_COST_IDS,automaticStaticExtraReference,exactTurretCopies,type AutomaticStaticExtraDetail} from './effect-v3-automatic-static-extra.ts';

export const EFFECT_V3_AUTO_SCHEMA='jerry-effect-automatic-reference-v3.1' as const;
export const EFFECT_V3_AUTO_IDS=[4988,4134,4357,4472,4458] as const;
export const EFFECT_V3_CURRENT_AUTO_IDS=[...EFFECT_V3_AUTO_IDS,...EFFECT_V3_AUTO_MORE_IDS,...EFFECT_V3_AUTO_EXTRA_IDS,...EFFECT_V3_AUTO_STATIC_EXTRA_IDS,...EFFECT_V3_AUTO_STATIC_COST_IDS] as const;
const autoIds=EFFECT_V3_CURRENT_AUTO_IDS as readonly number[];
/** The frozen V2 scene retains only modulo registration IDs for unmodeled cards,
 * not their exact versions. Caller must bind the original live capture's exact
 * selected slots/levels. This cannot be inferred for an arbitrary old record. */
export type AutomaticReferenceInput=Readonly<{
 run:V2Run;ledger:DamageLedger;cards:readonly EffectV3CardInput[];
 binding:'same-current-capture-selection';cardStep?:number;
}>;
type Classification=Readonly<{
 catalogId:number;canonicalId:number;status:'automatic-partial'|'manual-required'|'already-v2'|'unsupported';
 reason:string;required:readonly string[];
}>;
type Detail=
 | {kind:'opening-immunity';duration:number;from:0;modelWindowEnd:number;openingConfirmed:false;modeConfirmed:false;conditional:true;nonDps:true}
 | {kind:'passive-rate';mechanic:'lifesteal';rate:number;capRatePerSecond:number;alreadyInCardPanel:true;nonDps:true}
 | {kind:'boss-exclusion';targetId:string;executions:0;eligible:false}
 | {kind:'counter-threshold';mechanic:'Bradium shock'|'rock slam';directCount:number;threshold:number;conditional:true;scope:'one modeled direct contribution per actual V2 target-hit evaluation';candidateEffectOnly:true}
 | {kind:'counter-next-hit';mechanic:'rock slam';directCount:number;threshold:number;armedBy:string;conditional:true;candidateEffectOnly:true}
 | AutomaticMoreDetail
 | AutomaticExtraDetail
 | AutomaticStaticExtraDetail;
type ReferenceRow=Readonly<{
 card:EffectV3Card;time:number;sourceEventId:string|null;status:'modeled'|'conditional-reference'|'excluded'|'unknown';
 detail:Detail;
}>;
export type AutomaticReferenceResult=Readonly<{
 schema:typeof EFFECT_V3_AUTO_SCHEMA;referenceOnly:true;sourceVersionId:string;duration:number;model:'jerry'|'reference';
 rows:readonly ReferenceRow[];classification:readonly Classification[];sourceScope:readonly string[];
 directStream:Readonly<{status:'complete'|'incomplete';capturedPositiveHitCount:number;expectedTargetHitEvaluations:number;reason:string}>;
 v2Totals:Readonly<{allDps:number;primaryDps:number}>;addedDamage:null;
}>;
const limits=[
 'V2 history lacks exact unmodeled card versions. Only caller-bound current capture selection is accepted; source levels are not reconstructed from old scenes.',
 'Verified direct model evaluations only. Direct contributions are neither actual combat observations, basic attacks, nor cast events. Other leaf damage and rollups are not counted as direct hits.',
 'A complete positive direct stream is required for conditional direct-only counter checkpoints. Unknown/zero model hits, count mismatch, missing source details or event timing invalidate checkpoint generation.',
 'Count checkpoints assume zero at model encounter start and this card counts only the proven direct-hit stream. Game side-proc inclusion, reset and ordering are not verified.',
 'Opening immunity is a conditional reference only: neither encounter start nor applicable game mode is confirmed by raid/expedition model selection. Lifesteal is passive; boss exclusion applies only to the explicitly boss-labelled primary. No health evolution, kills, dodge, RNG, damage basis, armor or target geometry inferred.',
 'Additional first-threshold and roll-required candidates never advance an RNG, cooldown or later-cycle counter. Exact source/partner and displayed threshold provenance retained.',
 'No V3 damage is added; existing V2 totals, snapshots and history unchanged.',
] as const;
const specific:Readonly<Record<number,readonly string[]>>={
 4988:['actual eligible encounter start','actual game mode (not PvP/guild-war/battlefield/world-boss)','actual incoming event/immunity priority (no survival simulation)'],
 4134:['basic-hit identity','roll','ordered targets','triggering-hit basis','heal HP'],
 4357:['exact per-hit target HP','target kind','confirmed execute kill','buff/reset timing'],
 4472:['actual eligible-hit semantics','counter reset and later cycles','effect-specific damage basis','effect origin/targets','control eligibility'],
 4458:['actual eligible-hit semantics','armor points/composition','post-empowered hit counter reset'],
 4145:['explicit cast/skill','observed interval opportunity','remaining cooldown'],
 4144:['actual revival','average-hit basis','targets'],
 4363:['positive confirmed hurt','max HP','timed healing'],
 4403:['actual kill kind','per-skill cooldown','kill window ordering'],
 4994:['confirmed kill type','RNG','damage basis and targets','recursive kill attribution'],
 4995:['observed interval','random branch','HP or next main attack'],
 4996:['confirmed lethal hit','HP after preceding mitigation','shield/priority','targets'],
 4991:['actual basic hit','RNG and skill selection','chain damage / targets'],
 4131:['actual casts','eligible cast count/skill legality'],
 4980:['actual basic-hit','roll','learned skill and selection','damage base'],
 4638:['actual double cast','RNG','source skill damage'],
 4137:['confirmed elite/boss kill','buff window'],
 4146:['confirmed kill','RNG','prior cooldown','ordered targets and base'],
 4123:['movement state','qualified interval','next eligible hit','splash base/targets'],
 4305:['eligible hit','RNG','cooldown','center-relative targets','exact damage basis'],
 4318:['RNG','frozen state before hit','actual kill','targets/basis'],
 4367:['actual player-relative distance','live target current HP','tie-break','average-hit operand','set/overload ordering'],
 4526:['eligible hit counter before event','effect origin/targets','damage basis'],
 4529:['eligible hit','RNG/ready','effect origin/targets/basis'],
 4582:['eligible hit counter before event','effect origin/targets','damage basis','control/haste state'],
 4592:['eligible hit counter before event','ready state','actual bite events','repeat RNG / sequence attribution'],
 4457:['active stack count','observed rate-window','DPS base/stat units'],
 4509:['active bee count','observed rate-window','DPS base/stat units'],
 4510:['successful dodge','armed next-hit state','exact hit basis'],
 4516:['successful dodge','RNG','explicit targets and basis','set eligibility'],
 4525:['actual positive hurt','RNG/cooldown','nonboss targets'],
 4672:['confirmed dodge/decoy state','hit copy or expiry context','damage basis'],
 4392:['exact same-rank copies and S2 cap context','normal-attack/haste basis','actual turret shot, targets and phase'],
 4419:['explicit timed shield creation','confirmed shield break','targets / basis'],
 4508:['explicit timed summon','confirmed attack/cadence','targets / basis'],
 4591:['explicit timed opportunity','current target and damage base','repeat RNG'],
 27225:['observed timer opportunity','forward angle/geometry','exact base'],
 27306:['observed interval/tick sequence','actual target and basis'],
 300145:['observed trigger/cadence','targets and damage basis'],
 4376:['confirmed elite/boss kill','actual offering pickup','buff state'],
 4399:['confirmed marked target death','ordered chain targets/base'],
 4607:['confirmed kill','exact follow-up state and basis'],
 4669:['confirmed kill','RNG','actual zone spawn/ticks','base/targets'],
 4681:['confirmed kill','RNG','actual summon/attack','base/targets'],
 4242:['confirmed reactive hit','trigger count/cooldown','actual damage basis/targets'],
 4342:['confirmed reactive/cast condition','cooldown/proc eligibility','actual effect basis/targets'],
 4354:['successful dodge or actual qualifying hit','pre-hit count and readiness / cooldown state','S2 context, flee copy composition, actual effect basis and targets'],
 4407:['confirmed kills','actual threshold and target mark/overlap','damage base/targets'],
 4698:['actual eligible-hit counter/phase','ordered forward piercing path/origin','selected live targets and damage basis'],
 4683:['S8 effective owner cost','actual positive hurt and attacker kind','protection priority and reflection damage basis'],
 4684:['confirmed kills','transform/weakness state','actual basic hit and splash'],
 4685:['confirmed kill/RNG','actual summon and owner HP cost','linked tick / average hit'],
 4686:['S8 cost scope and actual skill cooldown/identity','confirmed kill/actual explosion','target and damage basis'],
 4687:['movement path/distance','effective stat coefficient','trail ticks/targets','owner cost'],
 4688:['S8 effective owner cost','actual counted-hit eligibility and pre-count','actor/recipient HP and shield state','actual natural/movement regeneration only'],
 4143:['confirmed low-HP check/positive loss','ready state','explicit heal ticks'],
 4197:['confirmed lethal damage after mitigation','ready state','HP/protection priority'],
 4372:['confirmed low-HP check','ready state','max HP','effect origin/targets/average hit'],
 4490:['successful dodge/ready','actual charged eligible hit','ordered chain targets/triggering hit'],
 4983:['successful dodge','ready state','actual HP for capped heal'],
 27025:['confirmed kill and RNG','live summon identities','actual attacks','damage base'],
 27125:['positive hurt and RNG','ready state','max HP ownership/target geometry'],
 27209:['actual target-specific active poison state/expiry and count eligibility','confirmed tick','damage basis'],
 27224:['confirmed hurt/ready/shield state','actual break source','damage base/targets'],
 27298:['actual eligible hit counter','armor points','confirmed hit basis'],
 27304:['confirmed active window/target','DPS basis/stat unit','key state'],
 27308:['confirmed fatal damage','HP and shared cooldown/protection priority'],
 27310:['actual timed window/target','DPS base/stat unit','key state'],
 27328:['actual window opportunity','target and exact before-effect basis'],
 27329:['actual timed window/target','DPS base/stat unit','key state'],
 4590:['actual target-specific nightmare prestate/expiry','living target and nonboss eligibility','S10/S11 interaction and amp/control state'],
 4674:['actual living/nonboss target and active charm capacity','S2 interaction','eligible hit and independent roll'],
 27360:['eligible hit, ready and RNG','effect origin/targets/base','pair applicability'],
 300009:['exact cast/target','DPS basis/stat unit','duration/cadence/key effect'],
 300019:['observed timer opportunity','forward geometry/target selection','basis/pair applicability'],
 300272:['actual counted-hit eligibility and phase/counter reset','independent main/splash basis','radius targets'],
 300148:['actual eligible hit counter','range stat unit/key state','targets/base'],
 300195:['actual timer opportunity/indexed ticks','first phase and origin','targets/base'],
};
const generic:Readonly<Record<string,readonly string[]>>={
 start:['actual opening skill/event','origin and target eligibility'],
 hit:['actual eligible-hit identity/count/ordering','exact before-effect damage/target state'],
 basic:['true basic attack identity','proc eligibility/roll'],
 critical:['actual qualifying critical event and source damage','target/proc/overflow state'],
 cast:['actual skill casting event/cooldown','exact skill effect context'],
 kill:['confirmed death/attribution','target kind and proc state'],
 hurt:['actual positive hurt event','HP and preceding prevention/status'],
 dodge:['successful dodge event','proc/cooldown context'],
 health:['actual per-event HP threshold state','target/owner identity'],
 interval:['confirmed timer phase/opportunity','actual effect event and basis/targets'],
 move:['confirmed movement path/distance/time','trigger state/target'],
 revive:['actual revival','target/HP context'],
};
export function classifyAutomaticEffect(catalogId:number,step=1_000_000,scope:'current-v2'|'fixed-observed'='current-v2'):Classification{
 if(step!==1_000_000||!Number.isSafeInteger(catalogId)||catalogId<=0)throw Error('Invalid automatic card identity');
 const registry=catalogId%step,canonical=HERO_BASE_CARD[registry]??registry;
 if(registry<=0||catalogId!==registry&&(!RAID_GS_RULES[registry]||!RAID_DIFFICULTIES.some(d=>d.idOffset*step+registry===catalogId)))return {catalogId,canonicalId:canonical,status:'unsupported',reason:'Unrecognized catalog version identity; no modulo substitution.',required:['exact catalog version']};
 if(isV2EffectCard(registry))return {catalogId,canonicalId:canonical,status:'already-v2',reason:'Frozen V2 already has this source; do not add a second reference contribution.',required:['unverified interactions require separate review']};
 if((scope==='fixed-observed'?(EFFECT_V3_AUTO_IDS as readonly number[]):autoIds).includes(canonical))return {catalogId,canonicalId:canonical,status:'automatic-partial',reason:'Only the explicitly documented partial reference derived by this adapter; remaining operands not present.',required:specific[canonical]};
 const trigger=cardAbilityDetails[registry]?.trigger;
 const unsupported=canonical===300009||!trigger;
 return {catalogId,canonicalId:canonical,status:unsupported?'unsupported':'manual-required',reason:unsupported?'No complete numeric or registered automatic reference available.':'The current V2 damage ledger does not carry these event/operand contracts.',required:specific[canonical]??generic[trigger??'']??['exact documented trigger and operands']};
}
export function classifyAllAutomaticEffects():readonly Classification[]{
 return immutableJson(Object.keys(cardAbilityDetails).map(Number).filter(id=>Number.isSafeInteger(id)&&id>0).sort((a,b)=>a-b).map(id=>classifyAutomaticEffect(id)));
}
function legalCard(c:EffectV3CardInput,step:number):boolean{
 if(typeof c.slotId!=='string'||!c.slotId||!Number.isSafeInteger(c.catalogId)||c.catalogId<=0||!Number.isInteger(c.level)||c.level<1||c.level>22)return false;
 const id=c.catalogId%step;
 if(c.catalogId===id)return c.level<=6||c.level>=8&&c.level<=7+plusLimit(id);
 const d=RAID_DIFFICULTIES.find(x=>x.idOffset*step+id===c.catalogId),rank=RAID_GS_RULES[id]?.rank;
 return !!d&&!!rank&&(d.id===0?c.level===7||c.level>=18&&c.level<=17+RAID_FUSION_PREVIEW[rank].levels.length:c.level===12+Math.min(d.id,5));
}
function verify(input:AutomaticReferenceInput){
 const {run,ledger,cards}=input,step=input.cardStep??1_000_000;
 if(input.binding!=='same-current-capture-selection'||step!==1_000_000||run.engine!==dummyV2Engine||cards.length!==run.scene.catalogIds.length||cards.length>100||
  new Set(cards.map(c=>c.slotId)).size!==cards.length||cards.some((c,i)=>!legalCard(c,step)||c.catalogId%step!==run.scene.catalogIds[i]))throw Error('Exact current capture selection binding required');
 freezeDummyV2Run(run);
 const model=run.newer?'reference':'jerry';
 const expectedVersion=dummyV2Engine+':'+run.scene.modelId+':'+model;
 if(ledger.versionId!==expectedVersion||ledger.duration!==run.scene.duration||ledger.mainTargetId!=='target:0'||ledger.events.length>20000)throw Error('Mismatched V2 ledger/run identity');
 createDamageLedger(ledger.versionId,ledger.duration,ledger.mainTargetId,ledger.events,ledger.effects);
 let index=0;
 for(const c of cards){
  if(!isV2EffectCard(c.catalogId%step))continue;
  if(run.scene.abilities[index++]?.level!==c.level)throw Error('Modeled card level differs from captured scene');
 }
 const sums=new Map(dummyV2Sources.map(id=>[id,{damage:0,primary:0,hits:0}]));
 const direct:DamageEvent[]=[];
 for(const [i,e] of ledger.events.entries()){
  const source=(e.effectId??'direct') as typeof dummyV2Sources[number],line=sums.get(source);
  if(!line||e.id!==model+':'+i||e.role!=='damage'||e.amount===null||e.amount<=0||e.skillId!=='rolling_cutter'||e.evidence.reference!=='dummy-v2-engine.ts:deal'||e.evidence.sourceVersion!==expectedVersion)throw Error('Not a complete frozen V2 contribution ledger');
  const match=e.targetId.match(/^target:(\d+)$/),target=match?Number(match[1]):-1;
  if(!Number.isInteger(target)||target<0||target>=run.scene.targetCount||e.targetId!=='target:'+target)throw Error('Invalid frozen V2 target');
  line.damage+=e.amount;line.hits++;if(target===0)line.primary+=e.amount;
  if(source==='direct'){
   const f=e.formula,trace=f?.trace,crit=trace?.inputs.critical;
   if(e.parentId!==undefined||!f||f.status!=='known'||f.value!==e.amount||!['dummy-v2:direct-measured-input','dummy-v2:direct-model-input'].includes(f.formulaKey)||trace?.inputs.target!==target||typeof crit!=='boolean'||run.hits[target][crit?1:0]!==e.amount)throw Error('Direct contribution provenance missing/mismatch');
   direct.push(e);
  }
 }
 for(const [source,line] of sums){
  const r=run.report[source];
  if(line.damage!==r.damage||line.primary!==r.primary||line.hits!==r.hits)throw Error('V2 trace/report mismatch');
 }
 const expected:{time:number;targetId:string}[]=[];
 for(let wave=0;wave*run.scene.gap<run.scene.duration-1e-8;wave++)for(let target=0;target<run.scene.targetsHit;target++)expected.push({time:wave*run.scene.gap,targetId:'target:'+target});
 if(run.report.direct.activations!==expected.length)throw Error('V2 direct evaluation contract mismatch');
 const complete=direct.length===expected.length&&direct.every((e,i)=>e.time===expected[i].time&&e.targetId===expected[i].targetId);
 if(direct.length>expected.length)throw Error('Direct stream exceeds modeled evaluations');
 return {direct,complete,expected:expected.length,step,model} as const;
}
export function automaticEffectReference(input:AutomaticReferenceInput):AutomaticReferenceResult{
 const {direct,complete,expected,step,model}=verify(input),{run,cards,ledger}=input;
 const rows:ReferenceRow[]=[],classification=cards.map(c=>classifyAutomaticEffect(c.catalogId,step));
 const groups=new Map<number,EffectV3Card[]>();
 for(const c of cards){
  if(!autoIds.includes(HERO_BASE_CARD[c.catalogId%step]??c.catalogId%step))continue;
  const source=resolveEffectV3Card(c,step);
  if(!source)throw Error('Exact automatic source registry/level unavailable');
  groups.set(source.canonicalId,[...(groups.get(source.canonicalId)??[]),source]);
 }
 const emit=(card:EffectV3Card,time:number,sourceEventId:string|null,status:ReferenceRow['status'],detail:Detail)=>rows.push({card,time,sourceEventId,status,detail});
 for(const id of EFFECT_V3_CURRENT_AUTO_IDS){
  const group=groups.get(id)??[];
  if(!group.length)continue;
  if(group.length>1&&!(id===4392&&exactTurretCopies(group))&&(id!==4988||new Set(group.map(c=>c.params.secs)).size!==1)){for(const c of group)emit(c,0,null,'unknown',{kind:'note',reason:'Duplicate source versions and stacking/priority unresolved.'});continue;}
  const c=group.slice().sort((a,b)=>(b.params.secs??0)-(a.params.secs??0)||b.level-a.level||a.slotId.localeCompare(b.slotId))[0];
  if([...EFFECT_V3_AUTO_STATIC_EXTRA_IDS,...EFFECT_V3_AUTO_STATIC_COST_IDS].some(x=>x===id)){
   for(const reference of automaticStaticExtraReference({source:c,group,cards,cardStep:step,direct,complete,mainTargetId:ledger.mainTargetId,primaryBoss:run.scene.primaryBoss}))emit(c,reference.time,reference.sourceEventId,reference.status,reference.detail);
   if(id===4392)for(const other of group)if(other!==c)emit(other,0,null,'modeled',{kind:'note',reason:'Same exact turret rank copy represented in the single grouped capacity declaration; no separate damage.'});
  }else if(EFFECT_V3_AUTO_EXTRA_IDS.some(x=>x===id)){
   for(const reference of automaticExtraReference({source:c,direct,complete,mainTargetId:ledger.mainTargetId,primaryBoss:run.scene.primaryBoss}))emit(c,reference.time,reference.sourceEventId,reference.status,reference.detail);
  }else if(EFFECT_V3_AUTO_MORE_IDS.some(x=>x===id)){
   for(const reference of automaticMoreReference({source:c,cards,cardStep:step,direct,complete,mainTargetId:ledger.mainTargetId,primaryBoss:run.scene.primaryBoss}))emit(c,reference.time,reference.sourceEventId,reference.status,reference.detail);
  }else if(id===4988){
   for(const other of group)if(other!==c)emit(other,0,null,'excluded',{kind:'note',reason:'Documented non-stacking opening immunity; identical registered durations, one reference selected.'});
   emit(c,0,null,'conditional-reference',{kind:'opening-immunity',duration:c.params.secs,from:0,modelWindowEnd:Math.min(run.scene.duration,c.params.secs),openingConfirmed:false,modeConfirmed:false,conditional:true,nonDps:true});
  }else if(id===4134){
   emit(c,0,null,'modeled',{kind:'passive-rate',mechanic:'lifesteal',rate:c.params.ls,capRatePerSecond:.03,alreadyInCardPanel:true,nonDps:true});
  }else if(id===4357){
   // Only the primary is explicitly typed by the scene; secondary kind and HP
   // at execution check are not in the ledger. No new kill is ever emitted.
   if(run.scene.primaryBoss){
    for(const e of direct)if(e.targetId===ledger.mainTargetId)emit(c,e.time,e.id,'excluded',{kind:'boss-exclusion',targetId:e.targetId,executions:0,eligible:false});
   }
   emit(c,0,null,'unknown',{kind:'note',reason:'No exact per-hit HP at execute check or secondary target type; no kill/stack inferred. Static scene primaryHp is not event HP.'});
  }else{
   if(!complete){emit(c,0,null,'unknown',{kind:'note',reason:'Incomplete positive direct stream; zero/missing evaluations cannot be treated as hit counts.'});continue;}
   const threshold=c.params.n;
   if(!Number.isSafeInteger(threshold)||threshold<=0){emit(c,0,null,'unknown',{kind:'note',reason:'Exact counter threshold unavailable.'});continue;}
   if(id===4472){
    const e=direct[threshold-1];if(e)emit(c,e.time,e.id,'conditional-reference',{kind:'counter-threshold',mechanic:'Bradium shock',directCount:threshold,threshold,conditional:true,scope:'one modeled direct contribution per actual V2 target-hit evaluation',candidateEffectOnly:true});
   }else{
    const e=direct[threshold-1],next=direct[threshold];
    if(e)emit(c,e.time,e.id,'conditional-reference',{kind:'counter-threshold',mechanic:'rock slam',directCount:threshold,threshold,conditional:true,scope:'one modeled direct contribution per actual V2 target-hit evaluation',candidateEffectOnly:true});
    if(e&&next){emit(c,next.time,next.id,'conditional-reference',{kind:'counter-next-hit',mechanic:'rock slam',directCount:threshold+1,threshold,armedBy:e.id,conditional:true,candidateEffectOnly:true});}
   }
   emit(c,0,null,'unknown',{kind:'note',reason:id===4472?'Direct-only start-zero first threshold candidate. No later cycles, actual reset or proc inferred. Exact damage basis, effect-center targets, control eligibility missing.':'Direct-only first threshold and next target-hit checkpoints. Armor/composition and following-cycle counting unknown; no damage calculated.'});
  }
 }
 return immutableJson({schema:EFFECT_V3_AUTO_SCHEMA,referenceOnly:true,sourceVersionId:ledger.versionId,duration:ledger.duration,model,rows,classification,sourceScope:limits,
  directStream:{status:complete?'complete':'incomplete',capturedPositiveHitCount:direct.length,expectedTargetHitEvaluations:expected,reason:complete?'All ordered direct target-hit evaluations have matching positive contributions.':'Some evaluations may have no positive contribution; counters cannot safely advance.'},
  v2Totals:{allDps:run.allDps,primaryDps:run.primaryDps},addedDamage:null});
}
