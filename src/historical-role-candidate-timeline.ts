import {HISTORICAL_NATIVE_ROLE_SOURCE,scanHistoricalNativeRole} from './historical-role-native-contacts.ts';
import {validateHistoricalResolvedSkillTiming,type HistoricalResolvedSkillTiming} from './historical-native-timing.ts';
import {exactOldSkillFact} from './old-client-skill-facts.ts';
import {estimateExactOldClientHit,historicalNativeOperand} from './exact-old-hit.ts';
import {nominalOldMeleeReleaseTimes} from './exact-old-melee-scheduler.ts';
import {projectOldMeleeDummy} from './old-melee-dummy-projection.ts';
import {projectOldMageDummy} from './old-mage-dummy-projection.ts';
import {projectOldRangedDummy} from './old-ranged-dummy-projection.ts';
import {projectOldMerchantDummy} from './old-merchant-dummy-projection.ts';
import {projectOldPriestMonkDummy} from './old-priest-monk-dummy-projection.ts';
import {projectOldRogueStarDummy} from './old-rogue-star-dummy-projection.ts';
import {OLD_SUMMON_SOURCE,scheduleExactOldMerchantSummon} from './exact-old-merchant-summons.ts';
import {projectOldSpecialDummy} from './old-special-dummy-projection.ts';
import type {NativePreCardOperand,SharedNativeV2Event} from './dummy-v2-engine.ts';
import type {SharedDummyScene} from './dummy-preferences.ts';
type SkillInput=Parameters<typeof scanHistoricalNativeRole>[0];
type NativePanel=Omit<Parameters<typeof estimateExactOldClientHit>[1],'skillBonusPct'>;
type Timing={hastePct:number;dex:number;castHasteRatio:number;projectileSpeedMultiplier:number};
type Input=SkillInput&{
 scene:SharedDummyScene;panel:NativePanel;timing:Timing;advanced:boolean;
 /** Explicit hypothetical initial stacks, not inferred from game screenshot. */
 initialRollingStacks:number|null;
 /** Required to settle simultaneous nominal spin/ripper; not game priority. */
 crossSkillTieOrder:'rolling-first'|'ripper-first'|null;
 /** Candidate ignores unverified timing-changing card or buff hooks by design. */
 timingEffects:'not-verified'|'explicit-no-active-change-in-candidate'|'explicit-resolved-static-effects';
 resolvedSkillTiming?:readonly HistoricalResolvedSkillTiming[];
};
type NativeSchedule={source:{version:string;mainSha:string;soulSha:string};nominalCasts:readonly {cast:number;release:number;begin?:number}[];
 ledger:readonly {id:string;src:string;cast:number;time:number;target:string|null;damage:number|null;status:string;operand?:NativePreCardOperand}[];
};
type Projection={schedule:NativeSchedule;spatialUnknown:boolean};
type SkillStatus={skillId:string;status:'candidate-native-schedule'|'candidate-direct-only'|'learning-unconfirmed'|'not-selected'|'non-damage-reference'|'unsupported-or-dynamic'|'candidate-incomplete';reason:string;castCandidates:number;nativeContactCandidates:number};
type Issue={skillId:string;reason:string;eventId?:string};
const source=HISTORICAL_NATIVE_ROLE_SOURCE;
const finite=(n:unknown):n is number=>typeof n==='number'&&Number.isFinite(n)&&n>=0;
const eps=1e-8;
const rankOf=(i:Input)=>i.catalog.jobs.find(j=>j.id===i.job)?.rank;
const targetIndex=(t:string|null)=>t&&/^target:\d+$/.test(t)?Number(t.slice(7)):null;
const castId=(skill:string,n:number)=>'candidate:'+skill+':cast:'+n;
function timing(i:Input,skillId:string){
 const row=i.resolvedSkillTiming?.find(r=>r.skillId===skillId);
 return {...i.timing,skillCooldownHastePct:row?.skillCooldownHastePct??0,buffHastePct:row?.buffHastePct??0,skillCastHasteRatio:row?.skillCastHasteRatio??0,buffCastHasteRatio:row?.buffCastHasteRatio??0,endlessMultiplier:row?.endlessMultiplier??1,firstReadySeconds:.4,skillProjectileSpeedRatio:row?.skillProjectileSpeedRatio??0};
}
/** The historical nominal schedules are existing independent cooldown candidates,
 * not verified simultaneous releases. This merges only native events (one
 * common clock, casts and contacts), not complete skill/card reports.
 * Global cast arbitration, actual crit/cooldown effects and current source
 * parity are unresolved. The caller may replay this explicitly hypothetical
 * stream in the model exactly once; never as a complete character report. */
export function buildHistoricalRoleCandidateTimeline(i:Input){
 if(i.catalog.source.version!==source.version||i.catalog.source.sha256!==source.soulSha||!finite(i.scene.duration)||i.scene.duration<1||i.scene.duration>120||
  !Number.isInteger(i.scene.targetCount)||i.scene.targetCount<1||i.scene.targetCount>12||!Number.isInteger(i.scene.targetsHit)||i.scene.targetsHit<1||i.scene.targetsHit>i.scene.targetCount||
  !['raid','expedition'].includes(i.scene.mode)||!Object.values(i.timing).every(finite)||i.timing.projectileSpeedMultiplier<=0||
  !['not-verified','explicit-no-active-change-in-candidate','explicit-resolved-static-effects'].includes(i.timingEffects)||typeof i.advanced!=='boolean'||
  !(i.initialRollingStacks===null||Number.isInteger(i.initialRollingStacks)&&i.initialRollingStacks>=0&&i.initialRollingStacks<=5)||
  !(i.crossSkillTieOrder===null||['rolling-first','ripper-first'].includes(i.crossSkillTieOrder)))return null;
 const scan=scanHistoricalNativeRole(i),rank=rankOf(i);if(!scan||!rank||![1,2,3].includes(rank))return null;
 if(i.resolvedSkillTiming){
  const ids=new Set(scan.coverage.map(r=>r.skillId));
  if(!Array.isArray(i.resolvedSkillTiming)||new Set(i.resolvedSkillTiming.map(r=>r.skillId)).size!==i.resolvedSkillTiming.length||i.resolvedSkillTiming.some(r=>!validateHistoricalResolvedSkillTiming(r,i.job,ids)))return null;
 }
 const issues:Issue[]=[],skills:SkillStatus[]=[],events:SharedNativeV2Event[]=[],blocks=new Set<string>([
  'historical-0.28.31-not-current-server','global-cast-arbitration-unverified','critical-doublecast-overflow-unverified',
  'weapon-basic-attack-timing-unverified','dynamic-target-and-state-unverified','talent-set-card-interaction-unverified',
 ]);
 if(i.timingEffects==='not-verified')blocks.add('card-buff-cooldown-cast-effects-unverified');
 const baseInput=(skill:string,skillBonusPct:number)=>({skill,job:i.job,scene:i.scene,panel:{...i.panel,skillBonusPct},timing:timing(i,skill),advanced:i.advanced,includeOperands:true});
 const selected=scan.coverage.filter(row=>['selected','observed','model-basic'].includes(row.learning));
 const chosen=new Set(selected.map(r=>r.skillId));
 if(selected.some(r=>r.learning==='model-basic'))blocks.add('promoted-basic-availability-model-not-observed');
 if(scan.problem)blocks.add('role-learning-or-skill-bonus-source-unverified');
 const roll=chosen.has('rolling_cutter')?exactOldSkillFact(i.catalog,i.job,'rolling_cutter'):null;
 // Rolling release times from its archived CD; target contact is one static modeled spin.
 const rollTime:number[]=[];
 if(roll?.descriptor&&roll.effectiveCD&&i.job==='guillotine_cross'){
  const rt=timing(i,'rolling_cutter'),gap=roll.effectiveCD/(1+(rt.hastePct+rt.skillCooldownHastePct+rt.buffHastePct)/100)*rt.endlessMultiplier;
  if(gap<.05)return null;
  for(let n=0,at=.4;at<i.scene.duration-eps;n++,at=.4+n*gap){if(n>=2000)return null;rollTime.push(at);}
 }
 function pushRow(skillId:string,status:SkillStatus['status'],reason:string,castCandidates=0,nativeContactCandidates=0){skills.push({skillId,status,reason,castCandidates,nativeContactCandidates});}
 function accept(skillId:string,p:Projection,cardHitHookEligibility?:'unknown'){
  const q=p.schedule;
  if(q.source.version!==source.version||q.source.mainSha!==source.mainSha||q.source.soulSha!==source.soulSha)return false;
  if(p.spatialUnknown){pushRow(skillId,'unsupported-or-dynamic','Existing historical model requires dynamic contacts or state. No guessed events.');return true;}
  const validCast=new Map<number,string>(),idx=new Set<string>(),staged:SharedNativeV2Event[]=[],pendingIssues:Issue[]=[];let contacts=0,unknown=0;
  for(const c of q.nominalCasts){
   if(!Number.isInteger(c.cast)||!finite(c.release)||validCast.has(c.cast))return false;
   if(c.release>=i.scene.duration)continue;
   const id=castId(skillId,c.cast);
   validCast.set(c.cast,id);staged.push({kind:'cast',id,skillId,time:c.release});
  }
  for(const row of q.ledger){
   if(row.src!==skillId||typeof row.id!=='string'||!row.id||idx.has(row.id)||!finite(row.time))return false;
   idx.add(row.id);if(row.time>=i.scene.duration)continue;
   if(row.status==='explicit-miss'&&row.damage===0)continue;
   const parent=validCast.get(row.cast),target=targetIndex(row.target);
   if(row.status!=='hit-estimate'||!finite(row.damage)||row.damage<=0||target===null||target<0||target>=i.scene.targetCount||!parent||!row.operand){
    unknown++;pendingIssues.push({skillId,eventId:'candidate:'+skillId+':'+row.id,reason:'Unknown or unresolved original nominal contact/operand.'});continue;
   }
   staged.push({kind:'contact',id:'candidate:'+skillId+':'+row.id,castId:parent,skillId,time:row.time,target,preCardDamage:row.damage,critical:false,operand:row.operand,...(cardHitHookEligibility?{cardHitHookEligibility}:{})});contacts++;
  }
  events.push(...staged);issues.push(...pendingIssues);
  if(cardHitHookEligibility){blocks.add('summon-card-hit-hook-eligibility-unverified');blocks.add('summon-count-duration-and-target-state-unverified');}
  pushRow(skillId,unknown?'candidate-incomplete':cardHitHookEligibility?'candidate-direct-only':'candidate-native-schedule',unknown?'Some native contacts unresolved; no zero substitution.':cardHitHookEligibility?'Historical single-static target summon direct-only reference; no card hook, extra count, duration or targeting inference.':'Historical ordinary fixed target native event candidate; no current game claim.',validCast.size,contacts);
  return true;
 }
 for(const row of scan.coverage){
  const skillId=row.skillId;
  if(row.learning==='not-selected'){pushRow(skillId,'not-selected','Not selected in this role.');continue;}
  if(!chosen.has(skillId)){pushRow(skillId,'learning-unconfirmed','Actual learning state not confirmed; no candidate added.');continue;}
  if(row.status==='non-damage-reference'){pushRow(skillId,'non-damage-reference','Support or trigger described; actual dynamic state not applied.');continue;}
  if(skillId==='basic_attack'){pushRow(skillId,'unsupported-or-dynamic','Weapon-specific basic attack source, timing and actual contact not confirmed.');continue;}
  const input=baseInput(skillId,row.skillBonus??0);
  if(skillId==='rolling_cutter'){
   if(!roll?.descriptor){pushRow(skillId,'unsupported-or-dynamic','Historical spin base or class unresolved.');continue;}
   let count=0,missing=0;
   for(const [n,time] of rollTime.entries()){
    const id=castId(skillId,n+1);events.push({kind:'cast',id,skillId,time});
    for(let target=0;target<i.scene.targetsHit;target++){
     const hit=estimateExactOldClientHit(roll.descriptor,input.panel,{version:'0.28.31',mainSha:source.mainSha,job:i.job,rank:rank as 1|2|3,mode:i.scene.mode,target:target===0&&i.scene.primaryBoss?'boss':'normal',undead:false,scenario:'unmodified-direct-midpoint',cb:1,advanced:i.advanced,skillConditionMultiplier:1},true);
     const eid=id+':target:'+target;
     if(!hit){missing++;issues.push({skillId,eventId:eid,reason:'Historical spin native operand unresolved.'});continue;}
     events.push({kind:'contact',id:eid,castId:id,skillId,time,target,preCardDamage:hit.normal,critical:false,operand:historicalNativeOperand(hit)});count++;
    }
   }
   pushRow(skillId,missing?'candidate-incomplete':'candidate-native-schedule','Historical ordinary spin candidate; no critical or talent/card damage assumed.',rollTime.length,count);continue;
  }
  if(skillId==='cross_ripper_slasher'){
   const nominal=nominalOldMeleeReleaseTimes(skillId,input.timing,i.scene.duration);
   if(!nominal||i.initialRollingStacks===null){pushRow(skillId,'unsupported-or-dynamic','Rolling initial stacks or historical nominal cast data unresolved.');continue;}
   let stacks=i.initialRollingStacks,spin=0,unresolvedTie=false;
   const before=nominal.nominal.map(c=>{
    while(spin<rollTime.length&&rollTime[spin]<c.release-eps){stacks=Math.min(5,stacks+1);spin++;}
    if(spin<rollTime.length&&Math.abs(rollTime[spin]-c.release)<=eps){
     if(i.crossSkillTieOrder===null)unresolvedTie=true;
     else if(i.crossSkillTieOrder==='rolling-first'){stacks=Math.min(5,stacks+1);spin++;}
    }
    const v=stacks;stacks=0;return v;
   });
   if(unresolvedTie){pushRow(skillId,'unsupported-or-dynamic','Simultaneous nominal spin/ripper order unresolved; no guessed stack value.');continue;}
   const p=projectOldMeleeDummy({...input,rollingStacksByCast:before});
   if(!p||!accept(skillId,p)){pushRow(skillId,'unsupported-or-dynamic','Historical Ripper candidate unavailable.');continue;}
   continue;
  }
  const summonSkills=['call_homunculus','summon_flora','silver_sniper','shadow_warrior','warg_strike','hells_plant'];
  if(summonSkills.includes(skillId)){
   if(i.scene.targetCount!==1||i.scene.targetsHit!==1){pushRow(skillId,'unsupported-or-dynamic','Summon needs explicit multi-target selection/contact receipts; no guessed targets.');continue;}
   type SummonInput=Parameters<typeof scheduleExactOldMerchantSummon>[0];
   const schedule=scheduleExactOldMerchantSummon({version:'0.28.31',mainSha:OLD_SUMMON_SOURCE.mainSha,soulSha:OLD_SUMMON_SOURCE.soulSha,job:i.job as SummonInput['job'],skill:skillId as SummonInput['skill'],level:1,mode:i.scene.mode,duration:i.scene.duration,timing:input.timing,panel:input.panel,modifiers:{countBonus:0,durationRatio:0,homunHasteRatio:0},targets:[{id:'target:0',category:i.scene.primaryBoss?'boss':'normal',undead:false,primary:true}],casts:[],checks:[],contactMode:'hypothetical-single-static-dummy',scenario:'unmodified-direct-midpoint',cb:1,advanced:i.advanced,includeOperands:true});
   if(!schedule||!accept(skillId,{schedule,spatialUnknown:false},'unknown'))pushRow(skillId,'unsupported-or-dynamic','Historical single-target summon reference unavailable.');
   continue;
  }
  const p=projectOldMeleeDummy(input)??projectOldMageDummy(input)??projectOldRangedDummy(input)??projectOldMerchantDummy(input)??projectOldPriestMonkDummy(input)??projectOldRogueStarDummy(input)??projectOldSpecialDummy(input);
  if(!p||!accept(skillId,p)){pushRow(skillId,'unsupported-or-dynamic','No matching historical fixed native contact projection; no guessed events.');continue;}
 }
 // A deterministic *candidate* ordering only. At same time, cast events are
 // queued before contact events; the user-supplied spin/ripper tie policy is
 // applied consistently. Real engine cast arbitration remains open.
 const tiePriority=(skill:string)=>i.crossSkillTieOrder==='rolling-first'?(skill==='rolling_cutter'?0:skill==='cross_ripper_slasher'?1:2):
  i.crossSkillTieOrder==='ripper-first'?(skill==='cross_ripper_slasher'?0:skill==='rolling_cutter'?1:2):2;
 const order=(a:SharedNativeV2Event,b:SharedNativeV2Event)=>a.time-b.time||
  Number(a.kind==='contact')-Number(b.kind==='contact')||tiePriority(a.skillId)-tiePriority(b.skillId)||
  a.id.localeCompare(b.id,'en',{numeric:true});
 events.sort(order);
 if(events.length>20000||new Set(events.map(e=>e.id)).size!==events.length)return null;
 const simultaneousCastCandidates:{time:number;skillIds:string[]}[]=[];
 const castByTime=new Map<number,Set<string>>();
 for(const e of events)if(e.kind==='cast'){const group=castByTime.get(e.time)??new Set<string>();group.add(e.skillId);castByTime.set(e.time,group);}
 for(const [time,group] of castByTime)if(group.size>1)simultaneousCastCandidates.push({time,skillIds:[...group]});
 return {source,basis:'pre-card-model' as const,modelVersion:'hans-history:0.28.31:rc41-native-candidate' as const,scope:'historical-fixed-ordinary-native-candidates' as const,learningSource:scan.learningSource,basicAttackReference:scan.basicAttackReference,duration:i.scene.duration,windowStart:0,windowEnd:i.scene.duration,events,skills,activeSkillIds:[...chosen],resolvedSkillTiming:(i.resolvedSkillTiming??[]).filter(r=>chosen.has(r.skillId)),simultaneousCastCandidates,issues,blockers:[...blocks],completeConfiguration:false as const,canReplayAsCandidate:events.some(e=>e.kind==='contact'),canReplayAsCompleteGame:false as const};
}
