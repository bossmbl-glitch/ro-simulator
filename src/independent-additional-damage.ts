/** A deliberately narrow *reference-only* subtotal over one explicit,
 * no-feedback event manifest. Never accepts independent replay totals,
 * predicts game combat, adds V2 DPS, writes a profile, or creates events. */
import {canonicalJson,immutableJson} from './version-core.ts';
import {cardAbilityLevel} from './raid-difficulties.ts';
import {resolveJerrySets} from './jerry-set-model.ts';
import {EFFECT_V3_SCHEMA,simulateEffectV3,type EffectV3CardInput,type EffectV3Event,type EffectV3Target,type EffectV3TraceRow} from './effect-v3-event-contract.ts';
import {EFFECT_HIT_SCHEMA,replayEffectHitBatch,type EffectHitEvent,type EffectHitTraceRow} from './effect-v3-hit-batch.ts';
import {EFFECT_V3_SURVIVAL_SCHEMA,simulateEffectV3SurvivalBatch,type SurvivalBatchEvent,type SurvivalBatchTrace} from './effect-v3-survival-batch.ts';

export const INDEPENDENT_ADDITIONS_SCHEMA='jerry-independent-additions-v1' as const;
// Keep the original v1 interface and UI allowlist unchanged.
export const INDEPENDENT_ADDITIONS_IDS=[4144,4318,4994] as const;
export const INDEPENDENT_ADDITIONS_EXTENDED_SCHEMA='jerry-independent-additions-v2' as const;
export const INDEPENDENT_ADDITIONS_EXTENDED_IDS=[...INDEPENDENT_ADDITIONS_IDS,4372] as const;
type LegacyCardId=typeof INDEPENDENT_ADDITIONS_IDS[number];
type CardId=typeof INDEPENDENT_ADDITIONS_EXTENDED_IDS[number];
type AdditionSchema=typeof INDEPENDENT_ADDITIONS_SCHEMA|typeof INDEPENDENT_ADDITIONS_EXTENDED_SCHEMA;
type SourceSchema=typeof EFFECT_V3_SCHEMA|typeof EFFECT_HIT_SCHEMA|typeof EFFECT_V3_SURVIVAL_SCHEMA;
type SourceSchemaFor<I extends CardId>=I extends LegacyCardId?typeof EFFECT_V3_SCHEMA|typeof EFFECT_HIT_SCHEMA:typeof EFFECT_V3_SURVIVAL_SCHEMA;
type Card=Readonly<{slotId:string;catalogId:number;key:string;lap:number|null;plus:number}>;
type Identity=Readonly<{captureId:string;roleId:string;schemeId:string;actorId:string;mode:'ordinary';cards:readonly Card[]}>;
type Basis=Readonly<{id:string;configurationKey:string;amount:number;kind:'average-hit';unit:'damage';confirmedPreEffects:true}>;
type Evidence='scenario'|'observed';
type Checks=Readonly<{'4144'?:{firstRevivalConfirmed:true};'4318'?:{frozenAtDeath:boolean};'4994'?:{roll:number}}>;
type Common<C=Checks>=Readonly<{id:string;time:number;evidence:Evidence;confirmed:true;originId:string;basisId:string;targetListConfirmed:true;targets:readonly EffectV3Target[];checks:C}>;
type AdditionEvent=Common&({kind:'kill';targetId:string;targetKind:'normal'|'elite'|'boss';cause:'ordinary'}|{kind:'revive'});
type ShieldCheck=Readonly<{'4372':{confirmedCheck:true;hpAtCheck:number;maxHp:number;readyBefore:boolean;independentBurstRuleConfirmed:true;protectionResolved:true}}>;
type ExtendedAdditionEvent=AdditionEvent|(Common<ShieldCheck>&{kind:'health-check'});
type ManifestBase=Identity&Readonly<{
 duration:number;evidence:Evidence;completeSpecialRosterConfirmed:true;explicitRelevantEventStreamConfirmed:true;noFeedbackConfirmed:true;basis:Basis;
}>;
export type IndependentAdditionManifest=ManifestBase&Readonly<{schema:typeof INDEPENDENT_ADDITIONS_SCHEMA;events:readonly AdditionEvent[]}>;
export type ExtendedIndependentAdditionManifest=ManifestBase&Readonly<{schema:typeof INDEPENDENT_ADDITIONS_EXTENDED_SCHEMA;events:readonly ExtendedAdditionEvent[]}>;
type Source<I extends CardId=LegacyCardId>=Readonly<{slotId:string;catalogId:I;key:string;level:number}>;
type AcceptedRow<I extends CardId=LegacyCardId>=Readonly<{
 sourceSchema:SourceSchemaFor<I>;sourceOrdinal:number;
 eventId:string;time:number;evidence:Evidence;originId:string;targetId:string;
 card:Source<I>;basisId:string;base:number;multiplier:number;amount:number;radius:number;mechanic:string;
 provenance:{numericReference:string;descriptionVersion:string;descriptionSourceSha:string;runtimeVerified:false};
}>;
type ExcludedRow<I extends CardId=LegacyCardId>=Readonly<{sourceSchema:SourceSchemaFor<I>;sourceOrdinal:number;eventId:string;cardId:number;status:'modeled'|'excluded';kind:string;mechanic:string;reason:string}>;
type AdditionResult<S extends AdditionSchema,I extends CardId>=Readonly<{
 schema:S;referenceOnly:true;
 status:'subtotal'|'no-positive'|'rejected';reason:string;subtotal:number|null;v2Dps:null;fullDamage:null;
 configurationKey:string|null;basis:Basis|null;duration:number|null;rows:readonly AcceptedRow<I>[];notCounted:readonly ExcludedRow<I>[];
}>;
export type IndependentAdditionResult=AdditionResult<typeof INDEPENDENT_ADDITIONS_SCHEMA,LegacyCardId>;
export type ExtendedIndependentAdditionResult=AdditionResult<typeof INDEPENDENT_ADDITIONS_EXTENDED_SCHEMA,CardId>&Readonly<{manifestEvidence:ExtendedIndependentAdditionManifest|null}>;
type InternalResult=AdditionResult<AdditionSchema,CardId>&Readonly<{manifestEvidence?:ExtendedIndependentAdditionManifest|null}>;
const mechanics:Record<CardId,string>={4144:'revival burst',4318:'freeze shatter',4994:'firecracker',4372:'shield burst'};
const expectedSource=(id:CardId):SourceSchema=>id===4318?EFFECT_HIT_SCHEMA:id===4372?EFFECT_V3_SURVIVAL_SCHEMA:EFFECT_V3_SCHEMA;
const fail=(reason:string):never=>{throw Error(reason)};
const finite=(v:unknown):v is number=>typeof v==='number'&&Number.isFinite(v)&&v>=0&&v<=1e30;
const integer=(v:unknown):v is number=>finite(v)&&Number.isSafeInteger(v);
const validId=(v:unknown):v is string=>typeof v==='string'&&v.length>0&&v.length<=160&&v.trim()===v&&!['__proto__','constructor','prototype'].includes(v);
const plain=(v:unknown):v is object=>!!v&&typeof v==='object'&&!Array.isArray(v)&&[Object.prototype,null].includes(Object.getPrototypeOf(v));
const exact=(v:unknown,keys:readonly string[]):boolean=>plain(v)&&Object.keys(v).length===keys.length&&keys.every(k=>Object.hasOwn(v,k));
const same=(a:number,b:number)=>a===b;
const cardStep=1_000_000;
const kinds=['normal','elite','boss'];
function resolveIdentity(input:Identity,schema:AdditionSchema){
 const allowed:readonly number[]=schema===INDEPENDENT_ADDITIONS_EXTENDED_SCHEMA?INDEPENDENT_ADDITIONS_EXTENDED_IDS:INDEPENDENT_ADDITIONS_IDS;
 if(![input.captureId,input.roleId,input.schemeId,input.actorId].every(validId)||input.mode!=='ordinary')fail('Invalid identity or non-ordinary mode');
 if(!Array.isArray(input.cards)||!input.cards.length||input.cards.length>allowed.length)fail('Empty, unknown or duplicate special roster');
 const ids=new Set<number>(),slots=new Set<string>(),sources:Source<CardId>[]=[];
 for(const card of input.cards){
  if(!exact(card,['slotId','catalogId','key','lap','plus'])||!validId(card.slotId)||!validId(card.key)||!allowed.includes(card.catalogId)||ids.has(card.catalogId)||slots.has(card.slotId))fail('Unregistered, alias, duplicate or ambiguous card identity');
  if(!integer(card.plus)||card.plus>5||(card.plus===0?!(integer(card.lap)&&card.lap>=1&&card.lap<=6):card.lap!==null))fail('Illegal ordinary rank');
  ids.add(card.catalogId);slots.add(card.slotId);
  sources.push({slotId:card.slotId,catalogId:card.catalogId as CardId,key:card.key,level:cardAbilityLevel(card.lap??6,0,card.plus,false)});
 }
 const membership=resolveJerrySets(input.cards.map(c=>({key:c.key,card:{id:c.catalogId},lap:c.lap,plus:c.plus})),cardStep);
 if(membership.some(m=>m.activatedTiers.length))fail('An active set may interact with reference additions');
 sources.sort((a,b)=>a.slotId.localeCompare(b.slotId));
 const configurationKey=canonicalJson({captureId:input.captureId,roleId:input.roleId,schemeId:input.schemeId,actorId:input.actorId,mode:input.mode,sources,...(schema===INDEPENDENT_ADDITIONS_EXTENDED_SCHEMA?{schema}:{})});
 return {configurationKey,sources,ids};
}
/** Obtain the exact scope identity before confirming the measured average-hit
 * basis. Changing capture, role, mode, scheme, card slot or rank changes key. */
export function independentAdditionConfigurationKey(input:Identity){return resolveIdentity(input,INDEPENDENT_ADDITIONS_SCHEMA).configurationKey;}
export function extendedIndependentAdditionConfigurationKey(input:Identity){return resolveIdentity(input,INDEPENDENT_ADDITIONS_EXTENDED_SCHEMA).configurationKey;}
const resultBase=(schema:AdditionSchema)=>({schema,referenceOnly:true as const,v2Dps:null,fullDamage:null});
function reject(schema:AdditionSchema,reason:string):InternalResult{
 return immutableJson({...resultBase(schema),status:'rejected',reason,subtotal:null,configurationKey:null,basis:null,duration:null,rows:[],notCounted:[],...(schema===INDEPENDENT_ADDITIONS_EXTENDED_SCHEMA?{manifestEvidence:null}:{})});
}
type Trace={sourceSchema:SourceSchema;row:EffectV3TraceRow|EffectHitTraceRow|SurvivalBatchTrace};
/** This is intentionally all-or-nothing. Unsupported, incomplete, conflicting
 * or overlapping additions produce no subtotal, not a misleading partial sum. */
export function independentAdditionalDamage(input:IndependentAdditionManifest):IndependentAdditionResult{
 return calculate(input,INDEPENDENT_ADDITIONS_SCHEMA) as IndependentAdditionResult;
}
export function extendedIndependentAdditionalDamage(input:ExtendedIndependentAdditionManifest):ExtendedIndependentAdditionResult{
 return calculate(input,INDEPENDENT_ADDITIONS_EXTENDED_SCHEMA) as ExtendedIndependentAdditionResult;
}
function calculate(input:IndependentAdditionManifest|ExtendedIndependentAdditionManifest,schema:AdditionSchema):InternalResult{
 try{
  if(!exact(input,['schema','captureId','roleId','schemeId','actorId','mode','cards','duration','evidence','completeSpecialRosterConfirmed','explicitRelevantEventStreamConfirmed','noFeedbackConfirmed','basis','events'])||
   input.schema!==schema||!finite(input.duration)||input.duration<=0||input.duration>7200||
   !['scenario','observed'].includes(input.evidence)||input.completeSpecialRosterConfirmed!==true||input.explicitRelevantEventStreamConfirmed!==true||
   input.noFeedbackConfirmed!==true)fail('Incomplete shared capture / scope attestation');
  const {configurationKey,sources,ids}=resolveIdentity(input,schema);
  const basis=input.basis;
  if(!exact(basis,['id','configurationKey','amount','kind','unit','confirmedPreEffects'])||!validId(basis.id)||basis.configurationKey!==configurationKey||!finite(basis.amount)||basis.amount<=0||
   basis.kind!=='average-hit'||basis.unit!=='damage'||basis.confirmedPreEffects!==true)fail('Missing or mismatched shared pre-effect average-hit basis');
  if(!Array.isArray(input.events)||!input.events.length||input.events.length>1000)fail('No bounded explicit event stream');
  const eventIds=new Set<string>(),defeated=new Set<string>(),byEvent=new Map<string,ExtendedAdditionEvent>(),eventOrder=new Map<string,number>();
  let previous=-1,revivalSeen=false;
  const expected= new Set<string>();
  const start={kind:'start' as const,id:'start',time:0,evidence:input.evidence};
  const coreEvents:EffectV3Event[]=[start],hitEvents:EffectHitEvent[]=[start],survivalEvents:SurvivalBatchEvent[]=[start];
  const manifestEvents:readonly ExtendedAdditionEvent[]=input.events;
  for(const e of manifestEvents){
   const common=['id','time','evidence','confirmed','originId','basisId','targetListConfirmed','targets','checks','kind'];
   if(!plain(e)||!(schema===INDEPENDENT_ADDITIONS_EXTENDED_SCHEMA?['kill','revive','health-check']:['kill','revive']).includes(e.kind)||!exact(e,e.kind==='kill'?[...common,'targetId','targetKind','cause']:common)||
    !validId(e.id)||e.id==='start'||eventIds.has(e.id)||!finite(e.time)||e.time<previous||e.time>=input.duration||e.evidence!==input.evidence||
    e.confirmed!==true||e.targetListConfirmed!==true||e.basisId!==basis.id||!validId(e.originId))fail('Invalid, duplicated, mixed or out-of-window event');
   eventIds.add(e.id);previous=e.time;byEvent.set(e.id,e);eventOrder.set(e.id,eventOrder.size);
   const relevant=(e.kind==='kill'?[4318,4994]:e.kind==='revive'?[4144]:[4372]).filter(id=>ids.has(id));
   if(!exact(e.checks,relevant.map(String))||!relevant.length)fail('Missing relevant condition or undeclared / unequipped card check');
   if(!Array.isArray(e.targets)||e.targets.length>200||new Set(e.targets.map(t=>t.id)).size!==e.targets.length||
    e.targets.some(t=>!exact(t,['id','kind','distance','alive'])||!validId(t.id)||!kinds.includes(t.kind)||!finite(t.distance)||typeof t.alive!=='boolean'||t.alive&&defeated.has(t.id)))fail('Missing, duplicate or inconsistent target geometry/state');
   for(const id of relevant)expected.add(canonicalJson([e.id,id]));
   if(e.kind==='kill'){
    if(!validId(e.targetId)||defeated.has(e.targetId)||!kinds.includes(e.targetKind)||e.cause!=='ordinary'||e.originId!==e.targetId||
     e.targets.some(t=>t.id===e.targetId&&t.alive))fail('Kill origin, identity or ordinary cause not confirmed');
    defeated.add(e.targetId);
    const freeze=e.checks['4318'],fire=e.checks['4994'];
    if(ids.has(4318)){
     if(!exact(freeze,['frozenAtDeath'])||typeof freeze!.frozenAtDeath!=='boolean')fail('Exact frozen-at-death state required');
     hitEvents.push({kind:'kill',id:e.id,time:e.time,evidence:e.evidence,targetId:e.targetId,targetKind:e.targetKind,frozenAtDeath:freeze!.frozenAtDeath,averageHit:basis.amount,shatterTargets:e.targets});
    }
    if(ids.has(4994)){
     if(e.targetKind!=='normal')fail('Large firecracker buff/interaction excluded from subtotal');
     if(!exact(fire,['roll'])||!finite(fire!.roll)||fire!.roll>=1)fail('Exact independent firecracker roll required');
     coreEvents.push({kind:'kill',id:e.id,time:e.time,evidence:e.evidence,targetId:e.targetId,targetKind:e.targetKind,cause:'ordinary',roll:fire!.roll,averageHit:basis.amount,targets:e.targets});
    }
   }else if(e.kind==='revive'){
    const revive=e.checks['4144'];
    if(revivalSeen||e.originId!==input.actorId||!exact(revive,['firstRevivalConfirmed'])||revive!.firstRevivalConfirmed!==true)fail('Explicit first revival and player origin required; no repeated revival inference');
    revivalSeen=true;
    coreEvents.push({kind:'revive',id:e.id,time:e.time,evidence:e.evidence,averageHit:basis.amount,targets:e.targets});
   }else{
    const shield=e.checks['4372'];
    if(schema!==INDEPENDENT_ADDITIONS_EXTENDED_SCHEMA||e.originId!==input.actorId||
     !exact(shield,['confirmedCheck','hpAtCheck','maxHp','readyBefore','independentBurstRuleConfirmed','protectionResolved'])||
     shield.confirmedCheck!==true||!finite(shield.maxHp)||shield.maxHp<=0||!finite(shield.hpAtCheck)||shield.hpAtCheck>shield.maxHp||
     typeof shield.readyBefore!=='boolean'||shield.independentBurstRuleConfirmed!==true||shield.protectionResolved!==true)
      fail('Explicit HP check, player origin, readiness, independent burst rule and protection resolution required');
    survivalEvents.push({kind:'health-check',id:e.id,time:e.time,evidence:e.evidence,confirmedCheck:true,hpAtCheck:shield.hpAtCheck,maxHp:shield.maxHp,readyBefore:{4372:shield.readyBefore},averageHit:basis.amount,targets:e.targets});
   }
  }
  const cardInput=(s:Source<CardId>):EffectV3CardInput=>({slotId:s.slotId,catalogId:s.catalogId,level:s.level});
  const coreCards=sources.filter(s=>expectedSource(s.catalogId)===EFFECT_V3_SCHEMA).map(cardInput),hitCards=sources.filter(s=>s.catalogId===4318).map(cardInput),
   survivalCards=sources.filter(s=>s.catalogId===4372).map(cardInput);
  const traces:Trace[]=[];
  const resolvedExactly=(actual:readonly (EffectV3CardInput&{registryId:number;canonicalId:number})[],requested:readonly EffectV3CardInput[])=>
   actual.length===requested.length&&requested.every(c=>actual.filter(a=>a.slotId===c.slotId&&a.catalogId===c.catalogId&&a.registryId===c.catalogId&&a.canonicalId===c.catalogId&&a.level===c.level).length===1);
  if(coreCards.length){
   const run=simulateEffectV3({schema:EFFECT_V3_SCHEMA,mode:'ordinary',cards:coreCards,events:coreEvents,cardStep});
   if(run.mode!=='ordinary'||!run.referenceOnly||!resolvedExactly(run.cards,coreCards)||run.unresolved.length)fail('Core registration or mode unresolved');
   traces.push(...run.rows.map(row=>({sourceSchema:run.schema,row})));
  }
  if(hitCards.length){
   const run=replayEffectHitBatch({schema:EFFECT_HIT_SCHEMA,mode:'ordinary',cards:hitCards,events:hitEvents});
   if(run.mode!=='ordinary'||!run.referenceOnly||!resolvedExactly(run.cards,hitCards)||run.unresolved.length)fail('Hit registration or mode unresolved');
   traces.push(...run.rows.map(row=>({sourceSchema:run.schema,row})));
  }
  if(survivalCards.length){
   const run=simulateEffectV3SurvivalBatch({schema:EFFECT_V3_SURVIVAL_SCHEMA,mode:'ordinary',cards:survivalCards,events:survivalEvents,cardStep});
   if(run.mode!=='ordinary'||!run.referenceOnly||!resolvedExactly(run.cards,survivalCards)||run.unresolved.length)fail('Survival registration or mode unresolved');
   traces.push(...run.rows.map(row=>({sourceSchema:run.schema,row})));
  }
  const rows:AcceptedRow<CardId>[]=[],notCounted:ExcludedRow<CardId>[]=[];
  const revivalWindows:{start:number;until:number}[]=[],shieldWindows:{start:number;until:number}[]=[];
  const localRows=new Set<string>(),sameTimeTarget=new Set<string>(),seenChecks=new Set<string>();
  for(const {sourceSchema,row} of traces){
   const e=byEvent.get(row.eventId),source=sources.find(s=>s.slotId===row.slotId);
   if(!e||!source||source.catalogId!==row.catalogId||source.catalogId!==row.canonicalId||source.catalogId!==row.registryId||source.level!==row.level||
    row.time!==e.time||row.evidence!==e.evidence||!expected.has(canonicalJson([e.id,source.catalogId]))||
    sourceSchema!==expectedSource(source.catalogId)||row.provenance.runtimeVerified!==false||![row.provenance.numericReference,row.provenance.descriptionVersion,row.provenance.descriptionSourceSha].every(validId)||
    ('relatedSources' in row&&!!row.relatedSources?.length))fail('Unbound handler source, event, rank, provenance or pair');
   const identity=canonicalJson([sourceSchema,row.ordinal]);
   if(localRows.has(identity))fail('Repeated handler trace identity');localRows.add(identity);
   seenChecks.add(canonicalJson([e!.id,source!.catalogId]));
   if(row.status==='unknown'||row.status==='eligible')fail('Required effect operation unresolved: '+('mechanic' in row.detail?row.detail.mechanic:row.detail.kind));
   const detail=row.detail;
   if(detail.kind!=='damage'){
    const immunity=source!.catalogId===4144&&detail.kind==='survival'&&detail.mechanic==='immunity';
    const shield=source!.catalogId===4372&&detail.kind==='shield'&&detail.mechanic==='low HP shield';
    if(detail.kind!=='eligibility'&&!immunity&&!shield)fail('Modifier, substitution or unsupported operation cannot be composed');
    if((immunity||shield)&&schema===INDEPENDENT_ADDITIONS_EXTENDED_SCHEMA){
     const until='until' in detail?detail.until:undefined;
     if(row.status!=='modeled'||!finite(until)||until<=row.time)fail('Unresolved protection window');
     (shield?shieldWindows:revivalWindows).push({start:row.time,until:until!});
    }
    notCounted.push({sourceSchema,sourceOrdinal:row.ordinal,eventId:row.eventId,cardId:row.catalogId,status:row.status==='modeled'?'modeled':'excluded',kind:detail.kind,mechanic:'mechanic' in detail?detail.mechanic:detail.kind,reason:detail.kind==='eligibility'?detail.reason:shield?'Non-damage shield capacity; actual absorption not computed':'Non-damage immunity window'});
    continue;
   }
   if(row.status!=='modeled'||detail.mechanic!==mechanics[source!.catalogId]||!finite(detail.radius)||!finite(detail.base)||!same(detail.base,basis.amount)||
    !finite(detail.multiplier)||detail.multiplier<=0||!finite(detail.amount)||detail.amount<=0||!same(detail.amount,detail.base*detail.multiplier))fail('Invalid additive damage trace or shared basis');
   if(source!.catalogId===4318&&(!('baseKind' in detail)||detail.baseKind!=='average hit'))fail('Unexpected damage basis kind');
   const target=e!.targets.find(t=>t.id===detail.targetId);
   if(!target||!target.alive||target.distance>detail.radius+1e-8||e!.kind==='kill'&&detail.targetId===e!.targetId)fail('Damage to undeclared, invalid or defeated target');
   // One positive addition per target/time across this narrow combined scope.
   // Same-event or simultaneous distinct-event interactions/priority unknown.
   const overlap=canonicalJson([e!.time,target!.id]);
   if(sameTimeTarget.has(overlap))fail('Overlapping positive additions on same event/time and target; combined order and feedback unknown');
   sameTimeTarget.add(overlap);
   rows.push({sourceSchema,sourceOrdinal:row.ordinal,eventId:row.eventId,time:row.time,evidence:row.evidence,originId:e!.originId,targetId:detail.targetId,
    card:source!,basisId:basis.id,base:detail.base,multiplier:detail.multiplier,amount:detail.amount,radius:detail.radius,mechanic:detail.mechanic,
    provenance:row.provenance});
  }
  // A granted shield may have broken early, or immunity may affect a
  // concurrent HP check. No evidence of combined priority/expiry is available.
  // Refuse either direction without inventing health, shield loss or death.
  if(schema===INDEPENDENT_ADDITIONS_EXTENDED_SCHEMA&&ids.has(4144)&&ids.has(4372)){
   const health=manifestEvents.filter(e=>e.kind==='health-check'),revivals=manifestEvents.filter(e=>e.kind==='revive');
   const inside=(time:number,w:{start:number;until:number})=>time>=w.start&&time<w.until;
   if(health.some(e=>revivalWindows.some(w=>inside(e.time,w)))||revivals.some(e=>shieldWindows.some(w=>inside(e.time,w)))||
    health.some(e=>revivals.some(r=>r.time===e.time)))fail('Overlapping revival immunity and low-HP shield / check; protection priority unresolved');
  }
  if(seenChecks.size!==expected.size||[...expected].some(id=>!seenChecks.has(id)))fail('Missing explicit handler decision for declared effect');
  rows.sort((a,b)=>a.time-b.time||eventOrder.get(a.eventId)!-eventOrder.get(b.eventId)!||a.card.slotId.localeCompare(b.card.slotId)||a.targetId.localeCompare(b.targetId));
  const subtotal=rows.reduce((sum,row)=>sum+row.amount,0);
  if(!Number.isFinite(subtotal))fail('Non-finite subtotal');
  return immutableJson({...resultBase(schema),configurationKey,basis,duration:input.duration,rows,notCounted,...(schema===INDEPENDENT_ADDITIONS_EXTENDED_SCHEMA?{manifestEvidence:input as ExtendedIndependentAdditionManifest}:{}),
   status:rows.length?'subtotal':'no-positive',subtotal:rows.length?subtotal:null,
   reason:rows.length?'Independent positive additions for one declared explicit reference scenario only':'No positive modeled addition in declared events; not a zero full-DPS assertion'});
 }catch(e){return reject(schema,e instanceof Error?e.message:'Unresolved evidence');}
}
