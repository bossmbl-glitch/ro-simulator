import type {Equipment} from './types.ts';
import {isWeaponSubtype,weaponLabel,weaponType} from './weapon-filters.ts';

export interface EquipmentJobBranch {
 readonly id:string;
 readonly label:string;
 readonly note?:string;
 readonly covers:readonly string[];
}

export interface EquipmentJobFamily {
 readonly id:string;
 readonly label:string;
 readonly short:string;
 readonly branches:readonly EquipmentJobBranch[];
}

// Grouped strictly by identical HANS equipment eligibility pools (V0.15.1–V0.22.1).
// Every job in `covers` resolves to the exact same equipmentUsableBy() result as `branch.id`.
export const EQUIPMENT_JOB_FAMILIES:readonly EquipmentJobFamily[]=[
 {
  id:'swordsman',label:'劍士',short:'劍士系',
  branches:[{id:'swordsman',label:'劍士系',note:'含騎士・十字軍・三轉',covers:['swordsman','knight','crusader','rune_knight','royal_guard']}],
 },
 {
  id:'mage',label:'法師',short:'法師系',
  branches:[
   {id:'wizard',label:'巫師／咒術',note:'含魔法師',covers:['mage','wizard','warlock']},
   {id:'sage',label:'賢者／元素使',note:'可用書本',covers:['sage','sorcerer']},
  ],
 },
 {
  id:'archer',label:'弓手',short:'弓手系',
  branches:[
   {id:'hunter',label:'獵人／遊俠',note:'含弓箭手',covers:['archer','hunter','ranger']},
   {id:'bard',label:'詩人／舞孃',note:'含樂師・浪姬',covers:['bard','minstrel']},
  ],
 },
 {
  id:'acolyte',label:'服事',short:'服事系',
  branches:[
   {id:'priest',label:'祭司／大主教',note:'可用書本',covers:['priest','arch_bishop']},
   {id:'monk',label:'武道家／修羅',note:'可用拳套',covers:['monk','sura']},
   {id:'acolyte',label:'服事（一轉）',note:'不含書・拳套',covers:['acolyte']},
  ],
 },
 {
  id:'thief',label:'盜賊',short:'盜賊系',
  branches:[
   {id:'assassin',label:'刺客／斬首',note:'可用拳刃',covers:['assassin','guillotine_cross']},
   {id:'rogue',label:'流氓／魅影',note:'含盜賊・可用弓',covers:['thief','rogue','shadow_chaser']},
  ],
 },
 {
  id:'merchant',label:'商人',short:'商人系',
  branches:[{id:'merchant',label:'商人系',note:'含鐵匠・鍊金・三轉',covers:['merchant','blacksmith','alchemist','mechanic','genetic']}],
 },
 {
  id:'taekwon',label:'跆拳',short:'跆拳系',
  branches:[
   {id:'star_gladiator',label:'拳聖／拳皇',note:'可用書本',covers:['star_gladiator','star_emperor']},
   {id:'soul_linker',label:'悟靈／獵靈',note:'可用法杖',covers:['soul_linker','soul_reaper']},
   {id:'taekwon',label:'跆拳（一轉）',note:'不含書・法杖',covers:['taekwon']},
  ],
 },
 {
  id:'ninja',label:'忍者',short:'忍者系',
  branches:[{id:'ninja',label:'忍者系',note:'含影狼／朧',covers:['ninja','kagerou','kagerou_rank3']}],
 },
 {
  id:'gunslinger',label:'神槍手',short:'神槍手系',
  branches:[{id:'gunslinger',label:'神槍手系',note:'含叛亂者',covers:['gunslinger','rebellion','rebellion_rank3']}],
 },
 {
  id:'super_novice',label:'超初',short:'超級初心者',
  branches:[{id:'super_novice',label:'超級初心者',note:'六大一轉防具＋短劍・單手劍・斧・鈍器・法杖',covers:['super_novice']}],
 },
];

const JOB_LOOKUP=new Map<string,{family:EquipmentJobFamily;branch:EquipmentJobBranch}>();
for(const family of EQUIPMENT_JOB_FAMILIES){
 for(const branch of family.branches){
  JOB_LOOKUP.set(branch.id,{family,branch});
  for(const covered of branch.covers)JOB_LOOKUP.set(covered,{family,branch});
 }
}

export function resolveEquipmentJob(jobId:string):{family:EquipmentJobFamily;branch:EquipmentJobBranch}|null{
 if(!jobId||jobId==='all')return null;
 return JOB_LOOKUP.get(jobId)??null;
}

export function canonicalEquipmentJob(jobId:string):string{
 return resolveEquipmentJob(jobId)?.branch.id??'all';
}

export function equipmentJobLabel(jobId:string):string{
 const resolved=resolveEquipmentJob(jobId);
 return resolved?resolved.branch.label:'全部職業';
}

export const EQUIPMENT_SLOT_ORDER:readonly (readonly [string,string])[]=[
 ['weapon','武器'],
 ['armor','衣服'],
 ['shield','盾牌'],
 ['garment','披肩'],
 ['shoes','鞋子'],
 ['head_top','頭上'],
 ['head_mid','頭中'],
 ['head_low','頭下'],
 ['acc','飾品'],
];

export interface SlotPillCount {
 readonly key:string;
 readonly label:string;
 readonly count:number;
}

export function countEquipmentSlots(items:readonly Equipment[]):SlotPillCount[]{
 const counts=new Map<string,number>();
 for(const item of items)counts.set(item.slot,(counts.get(item.slot)??0)+1);
 return EQUIPMENT_SLOT_ORDER
  .map(([key,label])=>({key,label,count:counts.get(key)??0}))
  .filter(entry=>entry.count>0);
}

export function countWeaponSubtypes(items:readonly Equipment[]):SlotPillCount[]{
 const counts=new Map<string,{label:string;count:number}>();
 for(const item of items){
  if(item.slot!=='weapon')continue;
  const type=weaponType(item);
  const label=weaponLabel(item);
  if(!type||!label)continue;
  const key='weapon:'+type;
  const prev=counts.get(key);
  counts.set(key,{label,count:(prev?.count??0)+1});
 }
 return [...counts.entries()]
  .map(([key,info])=>({key,label:info.label,count:info.count}))
  .sort((a,b)=>b.count-a.count||a.label.localeCompare(b.label,'zh-Hant'));
}

export function baseEquipmentSlot(slot:string):string{
 return isWeaponSubtype(slot)?'weapon':slot;
}

export interface SavedEquipmentJob {
 readonly job:string;
 readonly auto:boolean;
}

const STORAGE_KEY='hans-wiki-fav-job-v1';
export const FAV_JOB_EVENT='hans-wiki-fav-job-change';

function notifyFavJobChange(){
 if(typeof window!=='undefined'&&typeof window.dispatchEvent==='function'){
  try{window.dispatchEvent(new Event(FAV_JOB_EVENT));}catch{/* Ignore in non-browser environments */}
 }
}

export function loadSavedEquipmentJob():SavedEquipmentJob|null{
 try{
  const raw=window.localStorage.getItem(STORAGE_KEY);
  if(!raw){
   const legacyKey='private-wiki:equipment-job';
   const job=canonicalEquipmentJob(window.localStorage.getItem(legacyKey)??'all');
   if(job==='all')return null;
   const favorite={job,auto:false};
   window.localStorage.setItem(STORAGE_KEY,JSON.stringify(favorite));
   window.localStorage.removeItem(legacyKey);
   return favorite;
  }
  const parsed=JSON.parse(raw) as {job?:unknown;auto?:unknown};
  if(typeof parsed?.job!=='string')return null;
  const canonical=canonicalEquipmentJob(parsed.job);
  if(canonical==='all')return null;
  return {job:canonical,auto:parsed.auto!==false};
 }catch{
  return null;
 }
}

export function saveEquipmentJob(jobId:string):SavedEquipmentJob|null{
 const canonical=canonicalEquipmentJob(jobId);
 if(canonical==='all')return null;
 const next:SavedEquipmentJob={job:canonical,auto:true};
 try{window.localStorage.setItem(STORAGE_KEY,JSON.stringify(next));}catch{/* Optional in private browsing */}
 notifyFavJobChange();
 return next;
}

export function pauseAutoEquipmentJob():void{
 const current=loadSavedEquipmentJob();
 if(!current||!current.auto)return;
 try{window.localStorage.setItem(STORAGE_KEY,JSON.stringify({job:current.job,auto:false}));}catch{/* Optional */}
 notifyFavJobChange();
}

export function clearSavedEquipmentJob():void{
 try{window.localStorage.removeItem(STORAGE_KEY);}catch{/* Optional */}
 notifyFavJobChange();
}

const EXPLICIT_URL_FILTER_KEYS=['job','slot','q','tier','source','attr','detail','unknown','ch','sg','stage','rd','gv'] as const;

export function shouldAutoRestoreEquipmentJob(params:URLSearchParams,page:string,raid:string|null):boolean{
 const eligible=page==='items'||(page==='stages'&&raid==='all');
 if(!eligible)return false;
 return !EXPLICIT_URL_FILTER_KEYS.some(key=>params.has(key));
}
