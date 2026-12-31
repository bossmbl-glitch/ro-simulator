import {HISTORICAL_NATIVE_ROLE_SOURCE as source,scanHistoricalNativeRole} from './historical-role-native-contacts.ts';
import {scheduleExactOldRanged,exactOldRangedDefinition} from './exact-old-ranged-scheduler.ts';
import {scheduleExactOldMage} from './exact-old-mage-scheduler.ts';
import {validateHistoricalResolvedSkillTiming,type HistoricalResolvedSkillTiming} from './historical-native-timing.ts';
import type {SharedNativeV2Event,NativePreCardOperand} from './dummy-v2-engine.ts';
type Ranged=Parameters<typeof scheduleExactOldRanged>[0];
type Mage=Parameters<typeof scheduleExactOldMage>[0];
type Scan=Parameters<typeof scanHistoricalNativeRole>[0];
type Target={id:string;kind:'normal'|'elite'|'boss';undead:boolean};
type SkillInput={skillId:string;casts:readonly {id:string;cast:number;time:number;contactsComplete:boolean}[];
 contacts:readonly {cast:number;slot:number;target:number;time:number;outcome:'hit'|'miss';conditionMultiplier:number;stunned?:boolean}[];
 timing:HistoricalResolvedSkillTiming;evidenceReference:string};
const mageSkills=new Set(['fire_wall','sight']);
const rangedSkills=new Set(['arrow_repel','retreat','claymore_trap','beast_strafing','phantasmic_arrow','aimed_bolt']);
type Input=Scan&{duration:number;mode:'expedition'|'raid';advanced:boolean;panel:Omit<Ranged['panel'],'skillBonusPct'>;
 timing:Pick<Ranged['timing'],'hastePct'|'dex'|'castHasteRatio'|'projectileSpeedMultiplier'>;
 targets:readonly Target[];skills:readonly SkillInput[]};
const finite=(n:unknown):n is number=>typeof n==='number'&&Number.isFinite(n)&&n>=0;
type Schedule={nominalCasts:readonly {cast:number;release:number}[];ledger:readonly {id:string;src:string;cast:number;time:number;target:string|null;damage:number|null;status:string;operand?:NativePreCardOperand}[]};
/** Dynamic contacts never auto-land. Reuse existing exact-source timing and
 * geometry receipt validators, carry actual supplied cast times and IDs into
 * one shared native stream. Card/crit hooks remain unverified, not assumed.
 * A caller must not merge another projection of the same skill. */
export function buildHistoricalDynamicNativeContacts(i:Input){
 const scan=scanHistoricalNativeRole(i);
 if(!scan||i.catalog.source.version!==source.version||i.catalog.source.sha256!==source.soulSha||!finite(i.duration)||i.duration<1||i.duration>120||
  !['expedition','raid'].includes(i.mode)||typeof i.advanced!=='boolean'||!Object.values(i.timing).every(finite)||i.timing.projectileSpeedMultiplier<=0||
  !Array.isArray(i.targets)||!i.targets.length||i.targets.length>12||i.targets.some(t=>!t||!t.id||!['normal','elite','boss'].includes(t.kind)||typeof t.undead!=='boolean')||
  new Set(i.targets.map(t=>t.id)).size!==i.targets.length||!Array.isArray(i.skills)||new Set(i.skills.map(s=>s.skillId)).size!==i.skills.length)return null;
 const learned=new Map(scan.coverage.filter(r=>['selected','observed'].includes(r.learning)).map(r=>[r.skillId,r]));
 const eligible=new Set(learned.keys()),ids=new Set<string>(),events:SharedNativeV2Event[]=[],issues:{skillId:string;eventId?:string;reason:string}[]=[];
 for(const item of i.skills){
  const skillId=item.skillId,row=learned.get(skillId),isMage=mageSkills.has(skillId),isRanged=rangedSkills.has(skillId);
  if(!row||!isMage&&!isRanged||!validateHistoricalResolvedSkillTiming(item.timing,i.job,eligible)||item.timing.skillId!==skillId||
   !item.evidenceReference?.trim()||!Array.isArray(item.casts)||!Array.isArray(item.contacts)||item.contacts.length>20000)return null;
  const casts=new Map<number,SkillInput['casts'][number]>();
  for(const c of item.casts){
   if(!c||!c.id||ids.has(c.id)||!Number.isInteger(c.cast)||c.cast<1||casts.has(c.cast)||!finite(c.time)||c.time>=i.duration||typeof c.contactsComplete!=='boolean')return null;
   ids.add(c.id);casts.set(c.cast,c);
  }
  const input={version:source.version,mainSha:source.mainSha,soulSha:source.soulSha,level:1 as const,mode:i.mode,duration:i.duration,
   timing:{...i.timing,...item.timing,firstReadySeconds:.4},panel:{...i.panel,skillBonusPct:row.skillBonus??0},advanced:i.advanced,includeOperands:true,
   scenario:'unmodified-direct-midpoint' as const,cb:1,casts:item.casts.map((c:SkillInput['casts'][number])=>({cast:c.cast,released:true as const,contactsComplete:c.contactsComplete}))};
  const contacts:Ranged['receipts'][number][]=[];
  for(const c of item.contacts){
   if(!c||!casts.has(c.cast)||!Number.isInteger(c.target)||!i.targets[c.target]||!finite(c.time)||c.time>=i.duration||!finite(c.conditionMultiplier)||c.conditionMultiplier<=0||!['hit','miss'].includes(c.outcome))return null;
   contacts.push({cast:c.cast,slot:c.slot,targetId:i.targets[c.target].id,outcome:c.outcome,time:c.time,conditionMultiplier:c.conditionMultiplier,stunned:c.stunned});
  }
  let schedule:Schedule|null=null;
  if(isMage)schedule=scheduleExactOldMage({...input,skill:skillId as Mage['skill'],job:i.job as Mage['job'],targets:i.targets.map((t,n)=>({id:t.id,category:t.kind,undead:t.undead,role:n===0?'primary':'nearby'})),receipts:contacts});
  if(isRanged&&exactOldRangedDefinition(skillId)?.contact==='dynamic')schedule=scheduleExactOldRanged({...input,skill:skillId as Ranged['skill'],job:i.job as Ranged['job'],targets:i.targets.map((t,n)=>({id:t.id,category:t.kind,undead:t.undead,primary:n===0})),receipts:contacts});
  if(!schedule)return null;
  for(const c of item.casts){
   const nominal=schedule.nominalCasts.find(n=>n.cast===c.cast);
   if(!nominal||Math.abs(nominal.release-c.time)>1e-7)return null;
   events.push({kind:'cast',id:c.id,skillId,time:c.time});
  }
  for(const row of schedule.ledger){
   if(row.time>=i.duration)continue;
   if(row.status==='explicit-miss'&&row.damage===0)continue;
   const parent=casts.get(row.cast),target=i.targets.findIndex(t=>t.id===row.target);
   if(row.status!=='hit-estimate'||!parent||!row.operand||row.damage===null||row.damage<=0||target<0){
    issues.push({skillId,reason:'Incomplete nominal cast or spatial contact receipt; damage remains unknown.'});continue;
   }
   const id=parent.id+':dynamic:'+row.id;if(ids.has(id))return null;ids.add(id);
   events.push({kind:'contact',id,castId:parent.id,skillId,time:row.time,target,preCardDamage:row.damage,critical:false,operand:row.operand,cardHitHookEligibility:'unknown'});
  }
 }
 events.sort((a,b)=>a.time-b.time||Number(a.kind==='contact')-Number(b.kind==='contact')||a.id.localeCompare(b.id));
 if(events.length>20000)return null;
 return {source,events,issues,scope:'historical-explicit-dynamic-contacts-only' as const,activeSkillIds:i.skills.map(s=>s.skillId),completeConfiguration:false as const,cardHooksVerified:false as const};
}
