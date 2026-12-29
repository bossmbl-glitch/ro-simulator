/** Additive role-only transfer. Never accepts a full backup, performs a write,
 * imports inventory/history, or supplies a model result. */
import {canonicalJson,immutableJson} from './version-core.ts';
import {captureSimulationDraft,saveSimulationProfile,type SimulationWorkspace} from './simulation-workspace.ts';
export const roleImportFormat='ro-card-loadout-role-v1' as const;
export type RoleImport<T>={format:typeof roleImportFormat;name:string;draft:T};
const obj=(v:unknown):v is Record<string,unknown>=>!!v&&typeof v==='object'&&!Array.isArray(v)&&[Object.prototype,null].includes(Object.getPrototypeOf(v));
const fields=(v:unknown,keys:readonly string[])=>obj(v)&&Object.keys(v).every(k=>keys.includes(k));
const each=(v:unknown,fn:(a:unknown)=>boolean)=>v===undefined||obj(v)&&Object.values(v).every(fn);
const optional=(v:unknown,fn:(a:unknown)=>boolean)=>v===undefined||fn(v);
const safe=(v:unknown,depth=0):boolean=>{
 if(depth>24)return false;
 if(v===null||typeof v==='boolean')return true;
 if(typeof v==='number')return Number.isFinite(v);
 if(typeof v==='string')return v.length<=300000;
 if(Array.isArray(v))return v.length<=10000&&v.every(a=>safe(a,depth+1));
 return obj(v)&&Object.keys(v).length<=10000&&Object.entries(v).every(([k,a])=>k.trim()&&k.length<=200&&!['__proto__','prototype','constructor'].includes(k)&&safe(a,depth+1));
};
const weaponKeys=['off','extra','selected','locked','required','equipmentGs','gearLoadout'];
const schemeKeys=[...weaponKeys,'lap','job','settings','minimums','preserve','statPlan','talentBuilds','recordedSkillLevels','ascensionTargets','dummyPreferences'];
const settingsKeys=['damageTarget','damageKind','damageAtk','damageBonus','damageBossElite','damageBossUndead','damageCrit','damageCritBonus','damageMinGs','damageCopyLimit','damageCanCrit','damageMarked','damageBurning','damageLinks','mode','ranking','bannedCards','priority','source','kind','maxPlus','maxChapter','allowOpen','maxOpenings','costAware','maxPoints','baseline','baselineCardGs','target','baselineCards'];
const statKeys=['mode','rebirths','budget','startingBudget','baseLevel','base','planned','other','reference','gearReference','talentReference','petDamageReference','mountEnabled','mountReference','observedJob','panel'];
const attributes=['str','agi','vit','int','dex','luk'];
const gearKeys=['itemId','version','quality','refine','stars','affixes','disabledAffixSources','actualGs','skillDamage','panelVit','panelStats'];
function weaponShape(v:Record<string,unknown>){
 return each(v.equipmentGs,g=>fields(g,['base','final']))&&each(v.gearLoadout,g=>obj(g)&&fields(g,gearKeys)&&
  optional(g.actualGs,a=>fields(a,['base','final','cardGs','panelCardGs','grip']))&&optional(g.skillDamage,a=>fields(a,['id','bonus'])));
}
function schemeShape(v:unknown,top:boolean):boolean{
 if(!obj(v)||!fields(v,top?[...schemeKeys,'weaponPlans']:schemeKeys)||!weaponShape(v))return false;
 if(!fields(v.settings,settingsKeys)||!Array.isArray(v.minimums)||!v.minimums.every(x=>fields(x,['key','value'])))return false;
 if(!optional(v.statPlan,x=>obj(x)&&fields(x,statKeys)&&['base','planned','other'].every(k=>fields(x[k],attributes))))return false;
 if(!optional(v.ascensionTargets,x=>obj(x)&&fields(x,['defaultGoal','byCard','bySlot','currentGs','chapterFilter'])&&each(x.bySlot,s=>fields(s,['cardId','goal']))))return false;
 if(top&&v.weaponPlans!==undefined){
  const w=v.weaponPlans;
  if(!obj(w)||!fields(w,['active','stored','scope','names'])||!Array.isArray(w.stored))return false;
  if(w.scope==='full-v1'){
   if(w.stored[w.active as number]!==null||!w.stored.every(x=>x===null||schemeShape(x,false)))return false;
  }else if(!w.stored.every(x=>x===null||obj(x)&&fields(x,weaponKeys)&&weaponShape(x)))return false;
 }
 return true;
}
export function parseRoleImport<T>(raw:string,validDraft:(draft:unknown)=>draft is T):RoleImport<T>{
 if(!raw.trim()||raw.length>1_000_000)throw Error('角色資料為空或超過大小限制。');
 let value:unknown;
 try{value=JSON.parse(raw);}catch{throw Error('角色資料不是有效 JSON。');}
 if(!obj(value)||Object.keys(value).length!==3||!fields(value,['format','name','draft'])||value.format!==roleImportFormat||!safe(value))
  throw Error('只接受安全、完整的新增角色格式，不接受完整備份或額外欄位。');
 if(typeof value.name!=='string'||value.name.trim().length===0||value.name.trim().length>80||/[\u0000-\u001f\u007f]/.test(value.name))
  throw Error('角色名稱須為 1–80 字，且不得含控制字元。');
 if(!schemeShape(value.draft,true)||!validDraft(value.draft))throw Error('角色草稿欄位或規則無效，沒有匯入。');
 return immutableJson({format:roleImportFormat,name:value.name.trim(),draft:value.draft});
}
export function roleImportDuplicates<T>(workspace:SimulationWorkspace<T>,entry:RoleImport<T>){
 const normalized=entry.name.normalize('NFKC').toLocaleLowerCase('zh-TW');
 const signature=canonicalJson(entry.draft);
 return Object.values(workspace.profiles).filter(p=>p.name.normalize('NFKC').toLocaleLowerCase('zh-TW')===normalized||canonicalJson(p.draft)===signature).map(p=>p.name);
}
export function prepareRoleImportWorkspace<T>(workspace:SimulationWorkspace<T>,outgoing:T,entry:RoleImport<T>,newId:string,currentModel:string):SimulationWorkspace<T>{
 if(workspace.activeId&&workspace.profiles[workspace.activeId]?.rulesVersionId!==currentModel)throw Error('歷史版本角色不可匯入。');
 if(Object.hasOwn(workspace.profiles,newId))throw Error('新角色識別衝突，未匯入。');
 // Live editor may include undefined optional empty sockets; use the same
 // JSON draft representation the existing role switch already captures.
 const frozen=JSON.parse(JSON.stringify(outgoing)) as T;
 return saveSimulationProfile(captureSimulationDraft(workspace,frozen),newId,entry.name,currentModel,entry.draft);
}
