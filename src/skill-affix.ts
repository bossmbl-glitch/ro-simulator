import rules from './data/hans-skill-affix-rules.json' with {type:'json'};
import type {Equipment} from './types.ts';
import {gearRecord} from './equipment-stats.ts';

export interface SkillAffixJob{id:string;name:string;rank:number;base:string|null}
export interface SkillAffixEntry{id:string;name:string;jobId:string;jobName:string;rank:number}
export interface SkillAffixPoolResult{
 all:SkillAffixEntry[];
 third:SkillAffixEntry[];
 second:SkillAffixEntry[];
 first:SkillAffixEntry[];
 highTier:boolean;
 canRollThirdJob:boolean;
 isSuperNovice:boolean;
 isTwoHand:boolean;
 isShield:boolean;
 isStarter:boolean;
 notes:string[];
}

export const SKILL_AFFIX_RULES=rules;
export const THIRD_JOB_LIST:readonly SkillAffixJob[]=rules.jobs.filter(j=>j.rank===3);

const SN_FIRST=['swordsman','mage','archer','acolyte','thief','merchant'] as const;
const SN_WEAPONS=new Set(['단검','검','도끼','클럽','롯드']);
const EXTRA_WTYPE:Record<string,string[]>={'활':['rogue'],'롯드':['soul_linker'],'책':['priest']};
const REMOVE_WTYPE:Record<string,string[]>={'활':['assassin']};
const EXCLUDED_SKILLS=new Set<string>(rules.excludedSkills);
const TWO_HAND_TYPES=new Set<string>(rules.twoHandWeaponTypes);
const NEEDS_SHIELD=new Set<string>(rules.needsShieldSkills);
const WEAPON_RESTRICTED=rules.weaponRestrictedSkills as Record<string,string[]>;
const DAMAGING_BY_JOB=rules.damagingSkillsByJob as Record<string,string[]>;
const SKILL_NAMES=rules.skillNames as Record<string,string>;
export const skillDamageAffixNames:Readonly<Record<string,string>> = Object.fromEntries(
 [...new Set(Object.values(DAMAGING_BY_JOB).flat())].map(id=>[id,SKILL_NAMES[id]??id])
);

const JOB_MAP=new Map<string,SkillAffixJob>(rules.jobs.map(j=>[j.id,j]));
const FIRST_JOBS=rules.jobs.filter(j=>!j.base).map(j=>j.id);
const SECOND_JOBS=rules.jobs.filter(j=>j.rank===2);
const NO_SHIELD_SKILLS=new Set(rules.noShieldJobs.flatMap(j=>DAMAGING_BY_JOB[j]??[]));

function jobLine(jobId:string):string[]{
 if(!jobId||!JOB_MAP.has(jobId))return [];
 const out:string[]=[];
 const seen=new Set<string>();
 let cur:string|null=jobId;
 while(cur&&!seen.has(cur)){
  seen.add(cur);
  out.unshift(cur);
  cur=JOB_MAP.get(cur)?.base??null;
 }
 return out;
}

function firstJob(jobId:string):string|null{
 const l=jobLine(jobId);
 return l.length?l[0]:null;
}

function jobRank(jobId:string):number{
 return JOB_MAP.get(jobId)?.rank??0;
}

function secondJobsOf(firstId:string,usable:string[]|null):string[]{
 return SECOND_JOBS.filter(j=>j.base===firstId&&(!usable||usable.includes(j.id))).map(j=>j.id);
}

type ItemShape=Pick<Equipment,'slot'|'jobs'>;

function usableJobs(item:ItemShape,wtype:string):string[]|null{
 if(!item.jobs.length)return null;
 const set=new Set<string>(item.jobs);
 if(item.jobs.some(j=>(SN_FIRST as readonly string[]).includes(j))&&(item.slot!=='weapon'||SN_WEAPONS.has(wtype))){
  set.add('super_novice');
 }
 for(const j of SECOND_JOBS){
  if(j.base&&item.jobs.includes(j.base))set.add(j.id);
 }
 for(const j of EXTRA_WTYPE[wtype]??[])set.add(j);
 for(const j of REMOVE_WTYPE[wtype]??[])set.delete(j);
 return set.size?[...set]:null;
}

function sourceJobs(item:ItemShape,wtype:string,jobId:string,highTier:boolean):string[]{
 const use=usableJobs(item,wtype);
 const fo=(list:string[])=>[...new Set(list.map(firstJob).filter((x):x is string=>!!x))];
 const raw=item.jobs.length?item.jobs:null;
 const R=raw?fo(raw):FIRST_JOBS;
 const f=firstJob(jobId);
 if(!highTier)return f&&R.includes(f)?[f]:R;
 const only2=!!raw&&raw.every(j=>jobRank(j)===2);
 const out=new Set<string>();
 const mine=f?secondJobsOf(f,use):[];
 if(only2){
  for(const j of raw)out.add(j);
 }else if(mine.length){
  for(const j of mine)out.add(j);
 }else if(f&&R.includes(f)){
  out.add(f);
 }else{
  for(const x of use?fo(use):R){
   const ss=secondJobsOf(x,use);
   if(ss.length)for(const j of ss)out.add(j);
   else out.add(x);
  }
 }
 const own=only2?(!!f&&fo(raw).includes(f)):(mine.length>0||(!!f&&R.includes(f)));
 if(own&&jobRank(jobId)>=3&&(!use||jobLine(jobId).some(j=>use.includes(j)))){
  out.add(jobId);
 }
 return [...out];
}

function okSkill(skillId:string,slot:string,wtype:string):boolean{
 if(EXCLUDED_SKILLS.has(skillId))return false;
 const restricted=WEAPON_RESTRICTED[skillId];
 if(restricted&&slot==='weapon'&&!restricted.includes(wtype))return false;
 if(NEEDS_SHIELD.has(skillId)&&slot==='weapon'&&TWO_HAND_TYPES.has(wtype))return false;
 return true;
}

function rawSkillEntries(item:ItemShape,wtype:string,jobId:string,highTier:boolean):SkillAffixEntry[]{
 const src=sourceJobs(item,wtype,jobId,highTier);
 const seen=new Map<string,SkillAffixEntry>();
 for(const jid of src){
  const j=JOB_MAP.get(jid);
  if(!j)continue;
  for(const sid of DAMAGING_BY_JOB[jid]??[]){
   if(item.slot==='shield'&&NO_SHIELD_SKILLS.has(sid))continue;
   if(!okSkill(sid,item.slot,wtype))continue;
   if(!seen.has(sid)){
    seen.set(sid,{id:sid,name:SKILL_NAMES[sid]??sid,jobId:j.id,jobName:j.name,rank:j.rank});
   }
  }
 }
 return [...seen.values()];
}

export function isTwoHandWeapon(item:Equipment):boolean{
 const wtype=gearRecord(item)?.weaponType??'';
 return item.slot==='weapon'&&TWO_HAND_TYPES.has(wtype);
}

/** Exact legendary skill affix pool matching HANS HZAF.pool(item, job, tier). */
export function legendarySkillAffixPool(item:Equipment,jobId:string,tier:number):SkillAffixPoolResult{
 const isStarter=item.sources.length>0&&item.sources.every(s=>s.sourceType==='starter');
 const wtype=gearRecord(item)?.weaponType??'';
 const isTwoHand=item.slot==='weapon'&&TWO_HAND_TYPES.has(wtype);
 const isShield=item.slot==='shield';
 const highTier=tier>=rules.highTier;
 const isSuperNovice=jobId==='super_novice';
 if(isStarter){
  return {all:[],third:[],second:[],first:[],highTier,canRollThirdJob:false,isSuperNovice,isTwoHand,isShield,isStarter:true,notes:['初始裝備沒有傳說隨機詞綴。']};
 }
 let entries:SkillAffixEntry[];
 if(isSuperNovice){
  const merged=new Map<string,SkillAffixEntry>();
  for(const base of SN_FIRST){
   for(const entry of rawSkillEntries(item,wtype,base,false)){
    if(!merged.has(entry.id))merged.set(entry.id,entry);
   }
  }
  entries=[...merged.values()];
 }else{
  entries=rawSkillEntries(item,wtype,jobId,highTier);
 }
 entries.sort((a,b)=>b.rank-a.rank||a.jobId.localeCompare(b.jobId)||a.name.localeCompare(b.name,'zh-Hant'));
 const third=entries.filter(e=>e.rank===3);
 const second=entries.filter(e=>e.rank===2);
 const first=entries.filter(e=>e.rank===1);
 const notes:string[]=[];
 if(isSuperNovice)notes.push('超級初心者固定從六大一轉職業的可出傷害技能抽選（不因 T3+ 切二／三轉）。');
 else if(!highTier)notes.push('T1～T2 僅出一轉技能；升至 T3 以上才出二轉技能（三轉角色另加自身三轉技能）。');
 else if(!jobId||jobRank(jobId)<3)notes.push('目前未選三轉角色：僅顯示基礎二轉／一轉詞綴池；切換三轉角色洗鍊時會額外加入該職業三轉技能。');
 if(isTwoHand)notes.push('雙手武器：排除需盾牌技能（盾擊、迴旋盾擊、盾牌衝鋒）。');
 if(isShield)notes.push('盾牌：排除弓箭手、獵人、神槍手技能。');
 if(item.slot==='weapon'&&wtype&&!WEAPON_RESTRICTED.holy_smite.includes(wtype)&&entries.some(e=>e.jobId==='acolyte')){
  notes.push('限定武器技能（如神聖打擊限鈍器／拳套／書本）不在此武器池中。');
 }
 return {
  all:entries,
  third,
  second,
  first,
  highTier,
  canRollThirdJob:third.length>0,
  isSuperNovice,
  isTwoHand,
  isShield,
  isStarter:false,
  notes,
 };
}

export type ReforgePreviewKind='armor'|'shield'|'twohand';
/** Quick preview of what a 3rd-job character rolls when reforging a T3+ legendary item. */
export function thirdJobReforgeOverview(thirdJobId:string,kind:ReforgePreviewKind='armor'):{
 job:SkillAffixJob;
 third:SkillAffixEntry[];
 companion:SkillAffixEntry[];
 companionLabel:string;
 total:number;
}{
 const job=JOB_MAP.get(thirdJobId);
 if(!job||job.rank!==3)throw new RangeError('Unknown 3rd job: '+thirdJobId);
 const shape:ItemShape={
  slot:kind==='shield'?'shield':kind==='twohand'?'weapon':'armor',
  jobs:[],
 };
 const wtype=kind==='twohand'?'양손검':'';
 const entries=rawSkillEntries(shape,wtype,thirdJobId,true)
  .sort((a,b)=>b.rank-a.rank||a.jobId.localeCompare(b.jobId)||a.name.localeCompare(b.name,'zh-Hant'));
 const third=entries.filter(e=>e.rank===3);
 const companion=entries.filter(e=>e.rank<3);
 const hasSecond=companion.some(e=>e.rank===2);
 return {
  job,
  third,
  companion,
  companionLabel:hasSecond?'同系二轉技能':'同系一轉技能',
  total:entries.length,
 };
}
