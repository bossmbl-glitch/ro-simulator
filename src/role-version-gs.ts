import {CURRENT_MODEL} from './equipment-comparison.ts';
import {resolveDifficultyForModel} from './difficulty-rule-comparison.ts';
import {cardOptions} from './card-loadout.ts';
import {evaluateLoadoutGear,loadoutGearScores} from './loadout-equipment.ts';
import {resolveEquipment,weaponCandidates,type WeaponPlan,type WeaponPlans} from './weapon-plans.ts';
import type {Card,Equipment,LapRules,Stage} from './types.ts';
import type {VersionRegistry} from './version-core.ts';
export type RoleVersionDraft=WeaponPlan&{job:string;weaponPlans?:WeaponPlans};
type Row={plan:number;status:'unconfigured'|'no-versioned-gear'|'unknown';reason:string}|{
 plan:number;status:'modeled';a:number;b:number;delta:number;knownGear:number;slots:number;partial:boolean;manual:boolean;tracked:number;
};
/** Sensitivity model, not a validated full game version. Card GS and non-difficulty
 * rules stay pinned to the current catalog. Ignore measured GS overwrites; use
 * exact saved quality/refine/stars and shared gear/card GS, including grip. */
export function compareRoleGs(draft:RoleVersionDraft,roleVersion:string,cards:Card[],rules:LapRules,items:ReadonlyMap<number,Equipment>,
 stages:ReadonlyMap<string,Stage>,registry:VersionRegistry<unknown>,from:string,to:string):Row[]{
 const unknown=(plan:number,reason:string):Row=>({plan,status:'unknown',reason});
 const job=rules.jobs.find(x=>x.id===draft.job);
 if(roleVersion!==CURRENT_MODEL||!job)return Array.from({length:4},(_,plan)=>unknown(plan,'保存角色規則或職業待核'));
 const cls=job.scaling==='magic'||job.scaling==='ranged'?job.scaling:'melee';
 const byKey=new Map(cardOptions(cards,rules,job.id).map(card=>[card.key,card])),itemMap=new Map(items),stageMap=new Map(stages);
 const plans=weaponCandidates(draft,draft.weaponPlans??{active:0,stored:[null,null,null,null]});
 return plans.map((plan,index):Row=>{
  if(!plan)return {plan:index,status:'unconfigured',reason:'未設定武器方案'};
  const current=resolveEquipment(plan,itemMap,byKey,stageMap,cls);
  if(current.slots.some(slot=>plan.selected[slot.id]&&(!slot.current||slot.current.gs===null)))return unknown(index,'有效孔位有卡片版本或 GS 待核');
  let a=0,b=0,knownGear=0,tracked=0,partial=false,manual=false;
  for(const part of current.equippedGear){
   if(part.blocked)continue;
   if(!part.gear){
    if(part.scores?.final!==undefined)manual=true;
    a+=part.cardGs;b+=part.cardGs;partial=true;continue;
   }
   const {item,gear,result}=part;
   if(!item||!result?.version)return unknown(index,'有效裝備 ID 或版本待核：'+part.partKey);
   manual||=!!(gear.actualGs||gear.panelStats||gear.panelVit!==undefined||gear.affixes.some(x=>!x.includes('|@')));
   const diffId=result.version.raid?result.version.difficulty:undefined;
   const left=diffId?resolveDifficultyForModel(registry,from,'difficulty:'+diffId):undefined;
   const right=diffId?resolveDifficultyForModel(registry,to,'difficulty:'+diffId):undefined;
   if(diffId){
    if(!left||!right)return unknown(index,'任一版本難度係數待核：'+diffId);
    tracked++;
   }
   const side=(coefficients:typeof left)=>{
    const evaluated=evaluateLoadoutGear(item,gear,stageMap,cls,current.grip,coefficients??undefined);
    if(evaluated.partial||!evaluated.scoreRule)return undefined;
    return loadoutGearScores(evaluated,undefined,part.cardGs).final;
   };
   const x=side(left),y=side(right);
   if(x===undefined||y===undefined||!Number.isSafeInteger(x)||!Number.isSafeInteger(y))return unknown(index,'裝備或詞綴 GS 無法完整核對：'+part.partKey);
   a+=x;b+=y;knownGear++;
  }
  if(!tracked)return {plan:index,status:'no-versioned-gear',reason:'無已接入難度版本的有效裝備，不推定整體差額為零'};
  if(!Number.isSafeInteger(a)||!Number.isSafeInteger(b))return unknown(index,'GS 超出可核對範圍');
  return {plan:index,status:'modeled',a,b,delta:b-a,knownGear,slots:current.equipmentCount,partial,manual,tracked};
 });
}
