/** Independent current fixed-observed-hit adapter. The original observed
 * computation and its ledger are created together here; no historical result
 * or externally supplied ledger can be converted to a current capture. */
import type {CardOption} from './card-loadout.ts';
import {cardVersionKey} from './card-loadout.ts';
import type {SkillCatalog} from './skills.ts';
import {runObservedSkill,runObservedSkillRun,type ObservedScene,type ObservedComparison} from './observed-skill-dummy.ts';
import {resolveEffectV3Card,type EffectV3Card,type EffectV3CardInput} from './effect-v3-event-contract.ts';
import {classifyAutomaticEffect,EFFECT_V3_AUTO_IDS,type AutomaticReferenceResult} from './effect-v3-automatic-reference.ts';
import {cardAbilityLevel,RAID_DIFFICULTIES} from './raid-difficulties.ts';
import {plusLimit,RAID_GS_RULES} from './card-gs-rules.ts';
import {RAID_FUSION_PREVIEW} from './raid-fusion-preview.ts';
import {createDamageLedger,type DamageEvent} from './damage-event-ledger.ts';
import {immutableJson,assertKey} from './version-core.ts';

export const OBSERVED_EFFECT_REFERENCE_SCHEMA='jerry-observed-effect-automatic-v3.1' as const;
type Side='jerry'|'reference';
export type ObservedAutomaticInput=Readonly<{
 binding:'same-current-capture-selection';
 catalog:SkillCatalog;job:string;skillId:string;scene:ObservedScene;
 slots:readonly {slotId:string;card:CardOption}[];
 selected:Readonly<Record<string,string>>;cardStep:number;confirmed:boolean;
 comparison?:ObservedComparison;
}>;
type Detail=Exclude<AutomaticReferenceResult['rows'][number]['detail'],{kind:'counter-threshold'|'first-counter-candidate'|'roll-required-candidate'|'target-count-candidate'|'static-turret-reference'|'static-penalty-reference'}>|
 {kind:'counter-threshold';mechanic:'Bradium shock'|'rock slam';directCount:number;threshold:number;conditional:true;
 scope:'one modeled fixed-observed target-hit evaluation';candidateEffectOnly:true};
type Row=Omit<AutomaticReferenceResult['rows'][number],'detail'>&{detail:Detail};
export type ObservedAutomaticReference=Readonly<{
 schema:typeof OBSERVED_EFFECT_REFERENCE_SCHEMA;referenceOnly:true;sourceVersionId:string;duration:number;model:Side;
 skillId:string;job:string;comparison:ObservedComparison;
 rows:readonly Row[];classification:AutomaticReferenceResult['classification'];
 sourceScope:readonly string[];directStream:AutomaticReferenceResult['directStream'];v2Totals:AutomaticReferenceResult['v2Totals'];addedDamage:null;
}>;

function validateSelection(input:ObservedAutomaticInput):EffectV3CardInput[]{
 const {slots,selected,cardStep}=input;
 if(input.binding!=='same-current-capture-selection'||input.confirmed!==true||cardStep!==1_000_000||
    !Array.isArray(slots)||slots.length>100||!selected||Object.keys(selected).length!==slots.length||
    new Set(slots.map(s=>s.slotId)).size!==slots.length)throw Error('Exact current observed capture selection required');
 return slots.map(({slotId,card})=>{
  assertKey(slotId);
  const id=card.card.id,base=id%cardStep,raid=!!card.card.raidVariant,plus=card.plus,lap=card.lap,difficulty=card.card.raidDifficulty;
  const legalId=Number.isSafeInteger(id)&&id>0;
  const legalRank=Number.isInteger(plus)&&plus>=0&&(raid?
   (()=>{const d=RAID_DIFFICULTIES.find(x=>x.id===difficulty),rank=RAID_GS_RULES[base]?.rank;
    return !!d&&!!rank&&id===d.idOffset*cardStep+base&&lap===null&&(plus===0||d.id===0&&plus<=RAID_FUSION_PREVIEW[rank].levels.length);})():
   id===base&&!difficulty&&(plus===0?Number.isInteger(lap)&&lap!==null&&lap>=1&&lap<=6:lap===null&&plus<=plusLimit(id)));
  if(!legalId||!legalRank||!Object.hasOwn(selected,slotId)||selected[slotId]!==card.key||
    card.key!==cardVersionKey(card.card,lap??6,plus))throw Error('Exact observed slot version mismatch');
  return {slotId,catalogId:id,level:cardAbilityLevel(raid?7:lap??6,difficulty,plus,raid)};
 });
}

type Run=ReturnType<typeof runObservedSkill>['old'];
function reference(input:ObservedAutomaticInput,cards:EffectV3CardInput[],model:Side,run:Run):ObservedAutomaticReference{
 const {scene,job,skillId}=input,ledger=run.ledger;
 if(ledger.versionId!==run.versionId||ledger.duration!==scene.duration||ledger.mainTargetId!=='target:0'||
    ledger.events.length>20000)throw Error('Mismatched observed ledger');
 createDamageLedger(ledger.versionId,ledger.duration,ledger.mainTargetId,ledger.events,ledger.effects);
 const direct:DamageEvent[]=[];
 for(const [i,e] of ledger.events.entries()){
  if(e.id!=='event:'+i||e.skillId!==skillId||e.versionId!==ledger.versionId||e.role!=='damage'||e.amount===null||e.amount<=0||
     e.evidence.sourceVersion!==ledger.versionId||e.evidence.reference!=='Explicit observed direct inputs / existing v2 card effect model')throw Error('Invalid observed event provenance');
  const match=e.targetId.match(/^target:(\d+)$/),target=match?Number(match[1]):-1;
  if(!Number.isSafeInteger(target)||target<0||target>=scene.targetCount||e.targetId!=='target:'+target)throw Error('Invalid observed target');
  if(e.effectId!==null)continue;
  const f=e.formula,t=f?.trace,critical=t?.inputs.critical,field=target===0?(critical?'primaryCritical':'primaryNormal'):(critical?'otherCritical':'otherNormal');
  if(e.parentId!==undefined||f?.status!=='known'||f.formulaKey!=='observed-skill-v2:direct-selected-input'||f.versionId!==ledger.versionId||
     typeof critical!=='boolean'||t?.inputs.target!==target||t.inputs.selectedInput!==field||t.inputs.selectedValue!==scene[field]||
     f.value!==scene[field]||e.amount!==scene[field])throw Error('Invalid explicit observed direct-input provenance');
  direct.push(e);
 }
 const expected:{time:number;targetId:string}[]=[];
 for(let wave=0;wave*scene.gap<scene.duration-1e-8;wave++)for(let t=0;t<scene.targetsHit;t++)expected.push({time:wave*scene.gap,targetId:'target:'+t});
 if(run.report.direct.activations!==expected.length||run.report.direct.hits!==direct.length||direct.length>expected.length)throw Error('Observed evaluation count mismatch');
 const complete=expected.length===direct.length&&direct.every((e,i)=>e.time===expected[i].time&&e.targetId===expected[i].targetId);
 const rows:Row[]=[],classification=cards.map(c=>classifyAutomaticEffect(c.catalogId,input.cardStep,'fixed-observed'));
 const groups=new Map<number,EffectV3Card[]>();
 for(const c of cards){
  if(classifyAutomaticEffect(c.catalogId,input.cardStep,'fixed-observed').status!=='automatic-partial')continue;
  const card=resolveEffectV3Card(c,input.cardStep);
  if(!card)throw Error('Missing exact automatic observed card parameters');
  groups.set(card.canonicalId,[...(groups.get(card.canonicalId)??[]),card]);
 }
 const emit=(card:EffectV3Card,time:number,sourceEventId:string|null,status:Row['status'],detail:Detail)=>rows.push({card,time,sourceEventId,status,detail});
 for(const id of EFFECT_V3_AUTO_IDS){
  const group=groups.get(id)??[];
  if(!group.length)continue;
  if(group.length>1&&(id!==4988||new Set(group.map(c=>c.params.secs)).size!==1)){
   for(const c of group)emit(c,0,null,'unknown',{kind:'note',reason:'Duplicate source stacking or priority unresolved.'});continue;
  }
  const c=group.slice().sort((a,b)=>b.level-a.level||a.slotId.localeCompare(b.slotId))[0];
  if(id===4988){
   for(const other of group)if(other!==c)emit(other,0,null,'excluded',{kind:'note',reason:'Non-stacking identical opening-immunity duration.'});
   emit(c,0,null,'conditional-reference',{kind:'opening-immunity',duration:c.params.secs,from:0,modelWindowEnd:Math.min(scene.duration,c.params.secs),openingConfirmed:false,modeConfirmed:false,conditional:true,nonDps:true});
  }else if(id===4134){
   emit(c,0,null,'modeled',{kind:'passive-rate',mechanic:'lifesteal',rate:c.params.ls,capRatePerSecond:.03,alreadyInCardPanel:true,nonDps:true});
  }else if(id===4357){
   if(scene.primaryBoss)for(const e of direct)if(e.targetId===ledger.mainTargetId)emit(c,e.time,e.id,'excluded',{kind:'boss-exclusion',targetId:e.targetId,executions:0,eligible:false});
   emit(c,0,null,'unknown',{kind:'note',reason:'Per-hit HP and secondary target type missing; no execute, kill or stack inferred.'});
  }else {
   const n=c.params.n;
   if(!complete||!Number.isSafeInteger(n)||n<=0){emit(c,0,null,'unknown',{kind:'note',reason:'Incomplete positive target-hit stream or threshold unknown; no counters.'});continue;}
   const threshold=(i:number)=>{const e=direct[i];if(e)emit(c,e.time,e.id,'conditional-reference',{kind:'counter-threshold',mechanic:id===4472?'Bradium shock':'rock slam',directCount:i+1,threshold:n,conditional:true,scope:'one modeled fixed-observed target-hit evaluation',candidateEffectOnly:true});};
   if(id===4472){threshold(n-1);}
   else {
    threshold(n-1);
    const e=direct[n-1],next=direct[n];
    if(e&&next)emit(c,next.time,next.id,'conditional-reference',{kind:'counter-next-hit',mechanic:'rock slam',directCount:n+1,threshold:n,armedBy:e.id,conditional:true,candidateEffectOnly:true});
   }
   emit(c,0,null,'unknown',{kind:'note',reason:'Conditional direct-only points from model start zero; real skill hit eligibility, extra-hit inclusion, reset, effect damage/armor and target geometry unverified.'});
  }
 }
 return immutableJson({schema:OBSERVED_EFFECT_REFERENCE_SCHEMA,referenceOnly:true,sourceVersionId:ledger.versionId,duration:scene.duration,model,skillId,job,
  comparison:input.comparison??'rules',rows,classification,sourceScope:[
   'Generated atomically from one confirmed current slot selection and fixed measured-input scene; historical snapshots are not accepted.',
   'Fixed hit values are user-confirmed inputs; this ledger is modeled cadence and critical selection, not an actual game hit log, basic attacks or casts.',
   'Opening immunity is conditional on a real eligible encounter start and game mode, neither confirmed by fixed observed inputs. Passive lifesteal references baseline registry values; no HP progression or healing calculated. No newer V3 parameters inferred on either side of V2 comparisons.',
   'Only explicitly boss-labelled primary can be excluded. Normal/elite type, per-hit HP, kills and all other trigger operands are unknown.',
   'Conditional counters count only complete direct target-hit evaluations from zero. Extra effects, basic attack, actual skill eligibility, reset priority and real trigger semantics are not inferred.',
   'No damage added. Existing fixed-observed model totals and snapshots unchanged.',
  ],directStream:{status:complete?'complete':'incomplete',capturedPositiveHitCount:direct.length,expectedTargetHitEvaluations:expected.length,
   reason:complete?'All ordered direct target-hit evaluations match explicit values.':'Missing direct evaluations; conditional count unavailable.'},
  v2Totals:{allDps:run.allDps,primaryDps:run.primaryDps},addedDamage:null});
}

/** Existing observed model call, with exact source slot selection and V3
 * separately returned. UI must invoke only from current confirmed Calculate. */
export function runObservedSkillWithAutomaticReference(input:ObservedAutomaticInput,mode:'compare'):Readonly<{mode:'compare';value:ReturnType<typeof runObservedSkill>;references:readonly ObservedAutomaticReference[]}>;
export function runObservedSkillWithAutomaticReference(input:ObservedAutomaticInput,mode:Side):Readonly<{mode:Side;value:ReturnType<typeof runObservedSkillRun>;references:readonly ObservedAutomaticReference[]}>;
export function runObservedSkillWithAutomaticReference(input:ObservedAutomaticInput,mode:'compare'|Side){
 const cards=validateSelection(input);
 const args=[input.catalog,input.job,input.skillId,input.scene,input.slots.map(s=>s.card),input.cardStep,input.confirmed,input.comparison] as const;
 if(mode==='compare'){
  const value=runObservedSkill(...args);
  return {mode,value,references:Object.freeze([reference(input,cards,'jerry',value.old),reference(input,cards,'reference',value.reference)])};
 }
 if(mode!=='jerry'&&mode!=='reference')throw Error('Invalid observed reference mode');
 const value=runObservedSkillRun(mode,...args);
 return {mode,value,references:Object.freeze([reference(input,cards,mode,value.result)])};
}
