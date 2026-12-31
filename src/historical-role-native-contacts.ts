import {exactOldSkillFact} from './old-client-skill-facts.ts';
import conditions from './data/skill-condition-classification.json' with {type:'json'};
import {exactOldMeleeDefinition} from './exact-old-melee-scheduler.ts';
import {hasMeleeScheduledSkill} from './old-melee-dummy-projection.ts';
import {hasMerchantScheduledSkill} from './old-merchant-dummy-projection.ts';
import {hasPriestMonkScheduledSkill} from './old-priest-monk-dummy-projection.ts';
import {hasRogueStarScheduledSkill} from './old-rogue-star-dummy-projection.ts';
import {hasSpecialScheduledSkill} from './old-special-dummy-projection.ts';
import {exactOldRangedDefinition} from './exact-old-ranged-scheduler.ts';
import {estimateExactOldClientHit} from './exact-old-hit.ts';
import {currentDummySkills,type SkillLinkRow} from './current-dummy-skill.ts';
import {loadoutTalentEffects} from './loadout-talents.ts';
import type {SkillCatalog} from './skills.ts';
import type {TalentCatalog} from './talents.ts';
import type {GearSkillBonus} from './job-skill-bonuses.ts';
import type {SharedNativeV2Event} from './dummy-v2-engine.ts';
import {HISTORICAL_NATIVE_ROLE_SOURCE} from './historical-native-source.ts';
export {HISTORICAL_NATIVE_ROLE_SOURCE} from './historical-native-source.ts';
import {jobSkillReference} from './job-skill-reference.ts';
import {historicalBasicAttackReference} from './historical-native-timing.ts';
import {applyHistoricalNativeCriticalBranch,type HistoricalNativeCriticalContext} from './historical-native-critical-branch.ts';
const adHocContactSkills=new Set(['rolling_cutter','venom_knife','envenom','throw_stone']);
const conditionBySkill=new Map(conditions.rows.map(row=>[row.skillId,row]));
function schedulerReference(job:string,skill:string){
 if(hasMeleeScheduledSkill(job,skill)||hasMerchantScheduledSkill(job,skill)||hasPriestMonkScheduledSkill(job,skill)||hasRogueStarScheduledSkill(job,skill)||hasSpecialScheduledSkill(job,skill))return true;
 if(['mage','wizard','sage','warlock','sorcerer'].includes(job)&&['lightning','firebolt','coldbolt','soul_strike','napalm','frost_diver','thunderstorm','fire_wall','sight'].includes(skill))return true;
 if((['call_homunculus','summon_flora'].includes(skill)&&['alchemist','genetic'].includes(job))||skill==='silver_sniper'&&job==='mechanic'||skill==='shadow_warrior'&&job==='kagerou_rank3'||skill==='warg_strike'&&job==='ranger'||skill==='hells_plant'&&job==='genetic')return true;
 const q=exactOldRangedDefinition(skill);
 return !!q&&['archer','hunter','ranger','bard','minstrel'].includes(job)&&(q.owner==='archer'||q.owner==='hunter'&&['hunter','ranger'].includes(job)||q.owner==='ranger'&&job==='ranger');
}
type Capability='explicit-native-contact'|'scheduled-reference-only'|'base-reference-only'|'non-damage-reference'|'missing';
function classifySkill(catalog:SkillCatalog,job:string,skill:string):{capability:Capability;effectiveCd:number|null;base:number|null;reason:string}{
 const fact=exactOldSkillFact(catalog,job,skill),condition=conditionBySkill.get(skill),q=exactOldMeleeDefinition(skill);
 const hasContact=adHocContactSkills.has(skill)||hasMeleeScheduledSkill(job,skill)&&(q?.splash===undefined||skill==='cross_ripper_slasher');
 const capability:Capability=fact?.descriptor&&hasContact?'explicit-native-contact':schedulerReference(job,skill)?'scheduled-reference-only':
  condition?.damageDeclaration==='none-described-not-runtime-zero'?'non-damage-reference':fact?.descriptor?'base-reference-only':'missing';
 return {capability,effectiveCd:fact?.effectiveCD??null,base:fact?.descriptor?.prePowerComponent??null,reason:condition?.unknownReason??'Same-version execution not confirmed'};
}
/** All catalog owners, counted once per exact skill ID, independent of role. */
export function auditHistoricalSkillCatalog(catalog:SkillCatalog){
 if(catalog.source.version!==HISTORICAL_NATIVE_ROLE_SOURCE.version||catalog.source.sha256!==HISTORICAL_NATIVE_ROLE_SOURCE.soulSha)return null;
 const rows=catalog.jobs.flatMap(job=>job.skills.map(skillId=>({job:job.id,skillId,...classifySkill(catalog,job.id,skillId)})));
 if(new Set(rows.map(r=>r.skillId)).size!==rows.length||rows.length!==catalog.skills.length)return null;
 const counts=Object.fromEntries((['explicit-native-contact','scheduled-reference-only','base-reference-only','non-damage-reference','missing'] as const).map(k=>[k,rows.filter(r=>r.capability===k).length]));
 return {source:HISTORICAL_NATIVE_ROLE_SOURCE,jobs:catalog.jobs.length,rows,counts,completeRuntime:false as const};
}
export type VerifiedRoleSkillLinkage=Readonly<{
 job:string;sourceVersion:string;sourceSha:string;
 linkage:ReturnType<typeof currentDummySkills>;
}>;
type ScanInput={job:string;catalog:SkillCatalog;talentCatalog:TalentCatalog|null;packedTalent:string;gearSkillDamage:readonly GearSkillBonus[];observedLearnedSkillIds:readonly string[];
 /** Already computed by the one-way role-state controller. Do not recompute
  * learned paths or role bonuses in the dummy when this is provided. */
 skillLinkage?:VerifiedRoleSkillLinkage;modelBasicSkillIds?:readonly string[]};
function validateUpstreamLinkage(i:ScanInput,l:VerifiedRoleSkillLinkage){
 if(l.job!==i.job||l.sourceVersion!==HISTORICAL_NATIVE_ROLE_SOURCE.version||l.sourceSha!==HISTORICAL_NATIVE_ROLE_SOURCE.soulSha||
  i.catalog.source.version!==l.sourceVersion||i.catalog.source.sha256!==l.sourceSha||!Array.isArray(l.linkage?.rows))return false;
 const groups=jobSkillReference(i.catalog,i.job);if(!groups)return false;
 const expected=new Map(groups.flatMap(g=>g.entries.map(e=>[e.id,g.job.id] as const)));
 const seen=new Set<string>();
 for(const row of l.linkage.rows){
  if(!row||expected.get(row.id)!==row.jobId||seen.has(row.id)||row.skill?.id!==row.id||typeof row.blocked!=='boolean'||!['selected','not-selected','unrecorded','unknown','conflict'].includes(row.learning)||
   row.bonus!==undefined&&!Number.isFinite(row.bonus?.value))return false;
  seen.add(row.id);
 }
 return seen.size===expected.size;
}
export type NativeCoverageRow={skillId:string;learning:'selected'|'observed'|'model-basic'|'not-selected'|'unknown';status:'explicit-native-contact'|'unknown'|'not-selected'|'non-damage-reference';reason:string;effectiveCd:number|null;base:number|null;skillBonus:number|null;capability:Capability};
export function scanHistoricalNativeRole(i:ScanInput){
 const sourceMatching=i.catalog.source?.version===HISTORICAL_NATIVE_ROLE_SOURCE.version&&i.catalog.source.sha256===HISTORICAL_NATIVE_ROLE_SOURCE.soulSha;
 if(i.skillLinkage&&!validateUpstreamLinkage(i,i.skillLinkage))return null;
 const {rows,problem}=i.skillLinkage?.linkage??currentDummySkills(i.catalog,i.job,i.talentCatalog,i.packedTalent,{},i.gearSkillDamage,loadoutTalentEffects(i.talentCatalog,i.job,i.packedTalent));
 const observed=new Set(i.observedLearnedSkillIds),bySkill=new Map(rows.map(r=>[r.id,r]));
 const modelBasic=new Set(i.modelBasicSkillIds??[]);
 if(modelBasic.size!==(i.modelBasicSkillIds?.length??0)||[...modelBasic].some(id=>{const r=bySkill.get(id);return !r?.skill||r.blocked||r.skill.sourceType!=='basic'||i.catalog.jobs.find(j=>j.id===r.jobId)?.rank!==1}))return null;
 if(observed.size!==i.observedLearnedSkillIds.length||[...observed].some(id=>id!=='basic_attack'&&!bySkill.has(id)))return null;
 const scan=(r:SkillLinkRow):NativeCoverageRow=>{
  const classification=sourceMatching?classifySkill(i.catalog,i.job,r.id):{capability:'missing' as const,effectiveCd:null,base:null,reason:'Archive version mismatch'};
  const confirmed=r.learning==='selected'||observed.has(r.id)&&!r.blocked;
  const learning=r.blocked?'not-selected':r.learning==='selected'?'selected':observed.has(r.id)?'observed':modelBasic.has(r.id)?'model-basic':'unknown';
  const status=r.blocked?'not-selected':classification.capability==='non-damage-reference'?'non-damage-reference':confirmed&&classification.capability==='explicit-native-contact'?'explicit-native-contact':'unknown';
  const reason=r.blocked?'Exact skill selection blocks it':classification.capability==='non-damage-reference'?'No direct damage in archived description; support/trigger interactions still need own source':!confirmed?'Learned state not independently established':status==='explicit-native-contact'?'Historical ordinary direct calculation only; caller must supply release/contact receipts':classification.reason;
  return {skillId:r.id,learning,status,reason,effectiveCd:classification.effectiveCd,base:classification.base,capability:classification.capability,skillBonus:r.bonus?.value??0};
 };
 const coverage=rows.map(scan);
 coverage.push({skillId:'basic_attack',learning:observed.has('basic_attack')?'observed':'unknown',status:'unknown',reason:'No same-version weapon-specific attack/component/dual-wield timing and critical hooks bound here.',effectiveCd:null,base:null,skillBonus:null,capability:'missing'});
 return {source:HISTORICAL_NATIVE_ROLE_SOURCE,coverage,problem,basicAttackReference:sourceMatching?historicalBasicAttackReference(i.job):null,learningSource:i.skillLinkage?'upstream-role-state' as const:'legacy-local-linkage' as const,completeConfiguration:false as const};
}

/** Direct lightweight route for the verified one-way role-state skill linkage. */
export function scanHistoricalNativeRoleFromLinkage(i:Pick<ScanInput,'job'|'catalog'|'observedLearnedSkillIds'>&{skillLinkage:VerifiedRoleSkillLinkage}){
 return scanHistoricalNativeRole({...i,talentCatalog:null,packedTalent:'',gearSkillDamage:[]});
}

type Panel=Omit<Parameters<typeof estimateExactOldClientHit>[1],'skillBonusPct'>;
type Target={id:string;kind:'normal'|'elite'|'boss';undead:boolean};
type Cast={kind:'cast';id:string;skillId:string;time:number;released:true};
type Hit={kind:'contact';id:string;castId:string;skillId:string;time:number;target:number;slot:number;outcome:'normal-hit'|'miss'|'critical-hit'|'unknown';anchorTarget?:number;criticalContext?:HistoricalNativeCriticalContext};
type Receipt=Cast|Hit;
type Input=ScanInput&{duration:number;mode:'raid'|'expedition';panel:Panel;advanced:boolean;cb:number;initialRollingStacks:number|null;targets:readonly Target[];receipts:readonly Receipt[];completeNativeStream:boolean};
/** No invented cast/contact/proc times. This is an explicit old-source direct
 * scenario only, not a full learned-skill scheduler. Critical settlement,
 * poison, weapon basic attack and current server ordering remain unresolved.
 * Incomplete source means STOP before shared-card downstream arithmetic. */
export function buildHistoricalRoleNativeContacts(i:Input){
 const scan=scanHistoricalNativeRole(i),rank=i.catalog.jobs.find(job=>job.id===i.job)?.rank;
 if(!scan||!rank||![1,2,3].includes(rank)||!Number.isFinite(i.duration)||i.duration<=0||i.duration>120||!i.targets.length||i.targets.length>12||new Set(i.targets.map(t=>t.id)).size!==i.targets.length||i.receipts.length>20000||typeof i.completeNativeStream!=='boolean'||
  !(i.initialRollingStacks===null||Number.isInteger(i.initialRollingStacks)&&i.initialRollingStacks>=0&&i.initialRollingStacks<=5))return null;
 const known=new Map(scan.coverage.map(r=>[r.skillId,r])),casts=new Map<string,{receipt:Cast;stacks:number|null}>(),ids=new Set<string>(),contacts=new Set<string>(),slotTargets=new Map<string,Set<number>>(),bladeAnchors=new Map<string,Map<number,number>>();
 const events:SharedNativeV2Event[]=[],issues:{id:string;skillId:string;reason:string}[]=[];
 let last=-1,stacks=i.initialRollingStacks;
 for(const r of i.receipts){
  if(!r.id||ids.has(r.id)||!Number.isFinite(r.time)||r.time<last||r.time<0||r.time>=i.duration)return null;
  last=r.time;ids.add(r.id);
  const row=known.get(r.skillId);
  if(!row||row.status!=='explicit-native-contact'){issues.push({id:r.id,skillId:r.skillId,reason:row?.reason??'Unknown skill'});continue;}
  if(r.kind==='cast'){
   if(r.released!==true)return null;
   casts.set(r.id,{receipt:r,stacks:r.skillId==='cross_ripper_slasher'?stacks:null});
   // Each explicitly released historical spin increments once; each released
   // Ripper consumes its pre-cast stacks. No per-target stack multiplication.
   if(r.skillId==='rolling_cutter'&&stacks!==null)stacks=Math.min(5,stacks+1);
   if(r.skillId==='cross_ripper_slasher')stacks=0;
   events.push({kind:'cast',id:r.id,skillId:r.skillId,time:r.time});continue;
  }
  const c=casts.get(r.castId),target=i.targets[r.target],key=JSON.stringify([r.castId,r.slot,r.target]),q=exactOldMeleeDefinition(r.skillId);
  if(!c||c.receipt.skillId!==r.skillId||!target||!Number.isInteger(r.slot)||r.slot<1||contacts.has(key)||r.time<c.receipt.time)return null;
  contacts.add(key);
  const slotKey=JSON.stringify([r.castId,r.slot]),seenTargets=slotTargets.get(slotKey)??new Set<number>();
  seenTargets.add(r.target);slotTargets.set(slotKey,seenTargets);
  if(q?.contact==='single'&&seenTargets.size>1)return null;
  if(['envenom','throw_stone'].includes(r.skillId)&&(r.slot!==1||seenTargets.size>1))return null;
  if(r.skillId==='rolling_cutter'&&r.slot!==1)return null;
  if(r.skillId==='venom_knife'&&(r.slot>2||seenTargets.size>1))return null;
  if(r.skillId==='cross_ripper_slasher'&&r.anchorTarget!==undefined){
   const anchors=bladeAnchors.get(r.castId)??new Map<number,number>();
   if(anchors.has(r.slot)&&anchors.get(r.slot)!==r.anchorTarget||[...anchors].some(([slot,anchor])=>slot!==r.slot&&anchor===r.anchorTarget))return null;
   anchors.set(r.slot,r.anchorTarget);bladeAnchors.set(r.castId,anchors);
  }
  // Historical native timing is only verified for these scheduler rows;
  // projectile travel/range is always supplied by explicit receipt.
  if(q&&(r.slot>q.slots||Math.abs(r.time-c.receipt.time-q.delay-(r.slot-1)*q.gap)>1e-6))return null;
  if(r.outcome==='miss')continue;
  if(r.outcome==='unknown'||r.outcome==='critical-hit'&&!r.criticalContext){issues.push({id:r.id,skillId:r.skillId,reason:'Critical or contact settlement unresolved'});continue;}
  const fact=exactOldSkillFact(i.catalog,i.job,r.skillId);
  if(!fact?.descriptor)return null;
  let mult=1;
  if(r.skillId==='cross_ripper_slasher'){
   if(c.stacks===null||r.anchorTarget===undefined||!i.targets[r.anchorTarget]){issues.push({id:r.id,skillId:r.skillId,reason:'Ripper rolling stack/actual blade anchor unresolved'});continue;}
   mult=(1+.12*c.stacks)*(r.target===r.anchorTarget?1:.6);
  }else if(q?.splash!==undefined){issues.push({id:r.id,skillId:r.skillId,reason:'Native splash condition unresolved'});continue;}
  const hit=estimateExactOldClientHit(fact.descriptor,{...i.panel,skillBonusPct:row.skillBonus??0},{version:'0.28.31',mainSha:HISTORICAL_NATIVE_ROLE_SOURCE.mainSha,job:i.job,rank:rank as 1|2|3,mode:i.mode,target:target.kind,undead:target.undead,scenario:'unmodified-direct-midpoint',cb:i.cb,advanced:i.advanced,skillConditionMultiplier:mult},true);
  if(!hit){issues.push({id:r.id,skillId:r.skillId,reason:'Direct operand unresolved'});continue;}
  const operand={sourceVersion:hit.sourceVersion,sourceSha:hit.mainSha,baseComponent:hit.prePowerComponent,factors:hit.factors,unrounded:hit.unrounded,rounding:'nearest-min-one' as const};
  const branch=r.criticalContext?applyHistoricalNativeCriticalBranch(operand,r.criticalContext):null;
  if(r.criticalContext&&(!branch||r.criticalContext.job!==i.job||r.criticalContext.skillId!==r.skillId||branch.critical!==(r.outcome==='critical-hit'))){
   issues.push({id:r.id,skillId:r.skillId,reason:'Explicit critical branch does not match this native contact'});continue;
  }
  events.push({kind:'contact',id:r.id,castId:r.castId,skillId:r.skillId,time:r.time,target:r.target,preCardDamage:branch?.amount??hit.normal,critical:branch?.critical??false,operand:branch?.operand??operand});
  if(['venom_knife','envenom'].includes(r.skillId))issues.push({id:r.id+':poison',skillId:r.skillId,reason:'Poison effect settlement unresolved'});
 }
 return {source:HISTORICAL_NATIVE_ROLE_SOURCE,events,coverage:scan.coverage,issues,remainingRollingStacks:stacks,completeConfiguration:false as const,canReplayCardModel:i.completeNativeStream&&issues.length===0};
}
