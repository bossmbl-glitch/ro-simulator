import raw from './data/old-client-conditional-components.json' with {type:'json'};
import {conditionalSkillComponents} from './old-client-conditional-components.ts';
import {estimateExactOldClientHit,historicalNativeOperand} from './exact-old-hit.ts';
import {HISTORICAL_NATIVE_ROLE_SOURCE as source} from './historical-native-source.ts';
import {scanHistoricalNativeRole} from './historical-role-native-contacts.ts';
import {applyHistoricalNativeCriticalBranch,type HistoricalNativeCriticalContext} from './historical-native-critical-branch.ts';
import type {NativePreCardOperand,SharedNativeV2Event} from './dummy-v2-engine.ts';
import type {SkillCatalog} from './skills.ts';
type SkillInput=Parameters<typeof scanHistoricalNativeRole>[0];
type Target={id:string;kind:'normal'|'elite'|'boss';undead:boolean};
type Cast={kind:'cast';id:string;skillId:string;time:number;released:true;basis:'explicit-release';weaponEligibleConfirmed?:true};
type Contact={kind:'contact';id:string;skillId:string;castId:string;time:number;target:number;component:string;hitOrdinal:number;
 outcome:'normal-hit'|'critical-hit'|'miss'|'unknown';
 /** The registry gives the component coefficient, not dynamic conditional
  * multiplier or per-component area hook. Both must be explicitly verified. */
 area:boolean;componentAreaConfirmed:true;conditionMultiplier:number;conditionBasis:'additional-unapplied-conditions-only';conditionConfirmed:true;
 evidenceReference:string;criticalContext?:HistoricalNativeCriticalContext;
 cardHitHookEligibility:'unknown'|'native-contact';cardHitHookEvidence?:string};
type Receipt=Cast|Contact;
type Input=SkillInput&{
 duration:number;mode:'expedition'|'raid';panel:Omit<Parameters<typeof estimateExactOldClientHit>[1],'skillBonusPct'>;
 advanced:boolean;cb:number;targets:readonly Target[];receipts:readonly Receipt[];completeNativeStream:boolean;
};
export type HistoricalConditionalOperandEvidence=Readonly<{registry:'old-client-conditional-components';skillId:string;label:string;sourceSha:string;offset:number;area:boolean;componentAreaConfirmed:true;conditionBasis:'additional-unapplied-conditions-only';conditionConfirmed:true;evidenceReference:string}>;
const finite=(v:unknown):v is number=>typeof v==='number'&&Number.isFinite(v)&&v>=0;
const powers=['melee','ranged','magic','hybrid','max-melee-ranged','max-melee-magic','max-all'] as const;
const selectableComponent=(label:string)=>!label.includes('天賦'); // separately model talent selection/effect, not a native skill leaf
export function auditHistoricalConditionalNativeComponents(catalog:SkillCatalog){
 if(catalog.source.version!==source.version||catalog.source.sha256!==source.soulSha)return null;
 const rows=raw.rows.map(r=>{
  const skillId=String(r[0]),owner=String(r[1]),power=String(r[4]),components=r[5] as [string,number][];
  return {skillId,owner,power,components:components.map(([label,base])=>({label,base,nativeEligibleByReference:power!=='status'&&selectableComponent(label)})),
   scope:power==='status'?'status-only-no-native-damage':'explicit-contact-required',automaticSchedule:false as const};
 });
 return {source,rows,explicitDirectSkillCount:rows.filter(r=>r.scope==='explicit-contact-required').length,statusOnlySkillCount:rows.filter(r=>r.scope==='status-only-no-native-damage').length,completeRuntime:false as const};
}
/** Additional evidence route for dynamic/conditional skills. No contact, cast,
 * timing, condition, or crit branch is manufactured from description text. */
export function buildHistoricalConditionalComponentContacts(i:Input){
 const scan=scanHistoricalNativeRole(i),rank=i.catalog.jobs.find(j=>j.id===i.job)?.rank;
 if(!scan||i.catalog.source.version!==source.version||i.catalog.source.sha256!==source.soulSha||!rank||![1,2,3].includes(rank)||
  !finite(i.duration)||i.duration<1||i.duration>120||!['raid','expedition'].includes(i.mode)||typeof i.advanced!=='boolean'||typeof i.completeNativeStream!=='boolean'||
  !Array.isArray(i.targets)||!i.targets.length||i.targets.length>12||new Set(i.targets.map(t=>t.id)).size!==i.targets.length||!Array.isArray(i.receipts)||i.receipts.length>20000)return null;
 const learned=new Map(scan.coverage.filter(r=>['observed','selected'].includes(r.learning)).map(r=>[r.skillId,r]));
 const casts=new Map<string,Cast>(),rows=new Set<string>(),ids=new Set<string>(),counts=new Map<string,number>(),targetSets=new Map<string,Set<number>>();
 const events:SharedNativeV2Event[]=[],issues:{id:string;skillId:string;reason:string}[]=[];
 let last=-1;
 for(const r of i.receipts){
  if(!r||!r.id||ids.has(r.id)||!finite(r.time)||r.time<last||r.time>=i.duration)return null;
  ids.add(r.id);last=r.time;
  const skill=learned.get(r.skillId),componentRef=skill?conditionalSkillComponents(i.catalog,i.job,r.skillId):null;
  if(!skill||!componentRef||componentRef.power==='status'){issues.push({id:r.id,skillId:r.skillId,reason:!skill?'Skill not explicitly learned in this role':'No native direct component in exact registry'});continue;}
  if(r.kind==='cast'){
   if(r.released!==true||r.basis!=='explicit-release'||r.skillId==='shield_charge'&&r.weaponEligibleConfirmed!==true){issues.push({id:r.id,skillId:r.skillId,reason:'Release or required shield eligibility unresolved'});continue;}
   casts.set(r.id,r);events.push({kind:'cast',id:r.id,skillId:r.skillId,time:r.time});continue;
  }
  const c=casts.get(r.castId),target=i.targets[r.target],k=JSON.stringify([r.castId,r.component,r.target,r.hitOrdinal]);
  if(!c||c.skillId!==r.skillId||!target||!Number.isInteger(r.hitOrdinal)||r.hitOrdinal<1||rows.has(k)||r.time<c.time)return null;
  rows.add(k);
  const component=componentRef.components.find(x=>x.label===r.component);
  if(!component||!selectableComponent(component.label)){issues.push({id:r.id,skillId:r.skillId,reason:'Unknown or talent-only component; no native leaf added'});continue;}
  const targetKey=JSON.stringify([r.castId,r.component,r.target]),count=(counts.get(targetKey)??0)+1;counts.set(targetKey,count);
  const max=r.skillId==='bowling_bash'?(r.component==='主目標每擊'?2:1):r.skillId==='reverberation'?2:r.skillId==='flame_launcher'?3:['shield_charge','howling_of_lion','mandragora_howl','masquerade'].includes(r.skillId)?1:null;
  if(max!==null&&(count>max||r.hitOrdinal>max))return null;
  if(r.skillId==='masquerade'){
   const targets=targetSets.get(r.castId)??new Set<number>();targets.add(r.target);targetSets.set(r.castId,targets);if(targets.size>4)return null;
  }
  if(r.outcome==='miss')continue;
  if(r.outcome==='unknown'||typeof r.area!=='boolean'||r.componentAreaConfirmed!==true||r.conditionBasis!=='additional-unapplied-conditions-only'||r.conditionConfirmed!==true||
   !finite(r.conditionMultiplier)||!r.evidenceReference?.trim()||!['unknown','native-contact'].includes(r.cardHitHookEligibility)||
   r.cardHitHookEligibility==='native-contact'&&!r.cardHitHookEvidence?.trim()||r.outcome==='critical-hit'&&!r.criticalContext){
   issues.push({id:r.id,skillId:r.skillId,reason:'Explicit native contact/area/condition/crit/card-hook evidence missing'});continue;
  }
  const power=powers.find(p=>p===componentRef.power);if(!power){issues.push({id:r.id,skillId:r.skillId,reason:'Exact component power selection unresolved'});continue;}
  const hit=estimateExactOldClientHit({version:'0.28.31',soulSha:source.soulSha,skill:r.skillId,owner:componentRef.owner,prePowerComponent:component.base,powerSelection:power,area:r.area},
   {...i.panel,skillBonusPct:skill.skillBonus??0},{version:'0.28.31',mainSha:source.mainSha,job:i.job,rank:rank as 1|2|3,mode:i.mode,target:target.kind,undead:target.undead,scenario:'unmodified-direct-midpoint',cb:i.cb,advanced:i.advanced,skillConditionMultiplier:r.conditionMultiplier},true);
  if(!hit){issues.push({id:r.id,skillId:r.skillId,reason:'Native component formula operand unresolved'});continue;}
  const componentEvidence:HistoricalConditionalOperandEvidence={registry:'old-client-conditional-components',skillId:r.skillId,label:r.component,sourceSha:source.soulSha,offset:componentRef.offset,area:r.area,componentAreaConfirmed:true,conditionBasis:r.conditionBasis,conditionConfirmed:true,evidenceReference:r.evidenceReference};
  const operand:NativePreCardOperand={...historicalNativeOperand(hit),component:componentEvidence};
  const branch=r.criticalContext?applyHistoricalNativeCriticalBranch(operand,r.criticalContext):null;
  if(r.criticalContext&&(!branch||r.criticalContext.job!==i.job||r.criticalContext.skillId!==r.skillId||branch.critical!==(r.outcome==='critical-hit'))){issues.push({id:r.id,skillId:r.skillId,reason:'Explicit branch disagrees with contact receipt'});continue;}
  events.push({kind:'contact',id:r.id,castId:r.castId,skillId:r.skillId,time:r.time,target:r.target,preCardDamage:branch?.amount??hit.normal,critical:branch?.critical??false,operand:branch?.operand??operand,cardHitHookEligibility:r.cardHitHookEligibility});
 }
 return {source,basis:'pre-card-model' as const,modelVersion:'hans-history:0.28.31:explicit-conditional' as const,events,issues,learningSource:scan.learningSource,canReplayResolvedCandidate:i.completeNativeStream&&issues.length===0,completeConfiguration:false as const};
}
export function verifyHistoricalConditionalOperand(skillId:string,operand:NativePreCardOperand){
 if(!operand.component)return true;
 const c=operand.component,row=raw.rows.find(r=>r[0]===skillId),parts=row?.[5] as [string,number][]|undefined;
 return c.registry==='old-client-conditional-components'&&c.skillId===skillId&&c.sourceSha===source.soulSha&&row?.[2]===c.offset&&row[4]!=='status'&&
  !!parts?.some(([label,base])=>label===c.label&&base===operand.baseComponent&&selectableComponent(label))&&typeof c.area==='boolean'&&c.componentAreaConfirmed===true&&
  c.conditionBasis==='additional-unapplied-conditions-only'&&c.conditionConfirmed===true&&typeof c.evidenceReference==='string'&&!!c.evidenceReference.trim();
}
