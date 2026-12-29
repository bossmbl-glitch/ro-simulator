import {CURRENT_MODEL} from './equipment-comparison.ts';
import {gearVersionKey} from './equipment-difficulty.ts';
import {loadoutGearVersions,type LoadoutGear} from './loadout-equipment.ts';
import type {Card,Equipment,LapRules,Stage} from './types.ts';
import {cardOptions,type CardOption} from './card-loadout.ts';
import {cardAbilityLevel} from './raid-difficulties.ts';
import {compareCardParameters} from './card-parameter-version.ts';
import {jobBalanceRows} from './job-balance-version.ts';
import type {Equipped} from './weapon-plans.ts';
import type {VersionRegistry} from './version-core.ts';
import {resolveDifficultyForModel} from './difficulty-rule-comparison.ts';
import {equipmentBaseValues} from './equipment-stats.ts';
import {equipmentBaseGs} from './equipment-gs.ts';

type GearEntry=Pick<LoadoutGear,'itemId'|'version'>&Partial<Pick<LoadoutGear,'quality'>>;
type Plan={gearLoadout?:Readonly<Record<string,GearEntry>>};
type Draft=Plan&{weaponPlans?:{active:number;scope?:'full-v1';stored:readonly (Plan|null)[]}};
const weapon=(slot:string)=>slot==='main'||slot.startsWith('main:')||slot.startsWith('off:');
/** Exact saved references, not effective/equipped physical slots; alternate weapon plans
 * remain separate. Only the registry's difficulty keys have been versioned. */
export function roleDifficultyReferences(draft:Draft,items:ReadonlyMap<number,Equipment>,stages:ReadonlyMap<string,Stage>,knownKeys:ReadonlySet<string>,rulesVersionId:string){
 const stageMap=new Map(stages);
 const full=draft.weaponPlans?.scope==='full-v1';
 const refs:{plan:number|null;slot:string;itemId:number;name:string;version:string;quality:number|null;key:string|null;status:'tracked'|'untracked'|'unknown'}[]=[];
 function visit(gear:Plan['gearLoadout'],plan:number|null){
  for(const [slot,entry] of Object.entries(gear??{})){
   if(!full&&weapon(slot)!==(plan!==null))continue;
   const quality=typeof entry.quality==='number'&&Number.isInteger(entry.quality)&&entry.quality>=0&&entry.quality<=4?entry.quality:null;
   // The current catalog cannot validate a role saved against an unconnected rules version.
   // Keep its exact saved identity, but do not infer names/difficulty from current data.
   if(rulesVersionId!==CURRENT_MODEL){
    refs.push({plan,slot,itemId:entry.itemId,name:'裝備 '+entry.itemId,version:entry.version,quality,key:null,status:'unknown'});
    continue;
   }
   const item=items.get(entry.itemId);
   const option=item&&loadoutGearVersions(item,stageMap).find(candidate=>gearVersionKey(candidate)===entry.version);
   const key=option?.raid&&option.difficulty!==undefined?'difficulty:'+option.difficulty:null;
   const tracked=key!==null&&knownKeys.has(key);
   refs.push({plan,slot,itemId:entry.itemId,name:item?.name??'裝備 '+entry.itemId,version:entry.version,quality,key:tracked?key:null,
    status:!option||key!==null&&!tracked?'unknown':tracked?'tracked':'untracked'});
  }
 }
 if(!full)visit(draft.gearLoadout,null);
 const active=draft.weaponPlans?.active??0;
 for(let i=0;i<4;i++)visit(i===active?draft.gearLoadout:draft.weaponPlans?.stored[i]?.gearLoadout,i);
 return refs;
}

/** Same legal saved item and quality, baseline formula fixed: only the explicitly
 * resolved difficulty whole-item coefficient varies. No current fallback for
 * an absent candidate; random affixes/refine/stars/cards/recorded stats excluded.
 * All three class weights shown, a one-handed weapon assumes shield on both sides. */
export function compareRoleBaseGear(ref:ReturnType<typeof roleDifficultyReferences>[number],items:ReadonlyMap<number,Equipment>,
 stages:ReadonlyMap<string,Stage>,registry:VersionRegistry<unknown>,from:string,to:string){
 if(ref.status!=='tracked'||ref.key===null||ref.quality===null)return null;
 const item=items.get(ref.itemId);
 const option=item&&loadoutGearVersions(item,new Map(stages)).find(o=>gearVersionKey(o)===ref.version);
 if(!item||!option?.raid||!option.difficulty||ref.key!=='difficulty:'+option.difficulty)return null;
 const model=(version:string)=>{
  const coeff=resolveDifficultyForModel(registry,version,ref.key!);
  if(!coeff)return null;
  const values=equipmentBaseValues(item,option,ref.quality!,false,1,coeff.multiplier);
  const gs=equipmentBaseGs(item,option,ref.quality!,undefined,'shield',undefined,coeff.multiplier);
  if(!values||!gs||[...Object.values(values),...Object.values(gs.values)].some(n=>!Number.isFinite(n)||Math.abs(n)>Number.MAX_SAFE_INTEGER))return null;
  return {values,gs};
 };
 const a=model(from),b=model(to);
 return a&&b?{a,b}:null;
}


type CardSelection={selected?:Readonly<Equipped>;job?:string};
type SourceRoleDraft=CardSelection&{job:string;weaponPlans?:{active:number;scope?:'full-v1';stored:readonly (CardSelection|null)[]}};
type CardRef={slot:string;key:string;name:string;cardId:number|null;parameterId:number|null;version:string|null;level:number|null;
 rows:ReturnType<typeof compareCardParameters>;reason:string|null};
/** Saved simulation references only. Compare pinned source tables, not a
 * calculated role effect nor local management A/B candidates. No fallback
 * to current options for roles saved against unconnected rules versions. */
export function roleSourceReferences(draft:SourceRoleDraft,cards:Card[],rules:LapRules,roleVersion:string){
 const job=roleVersion===CURRENT_MODEL?rules.jobs.find(item=>item.id===draft.job):undefined;
 const full=draft.weaponPlans?.scope==='full-v1';
 function scan(selection:CardSelection['selected'],weaponOnly:boolean|null,jobId=draft.job):CardRef[]{
  const job=roleVersion===CURRENT_MODEL?rules.jobs.find(item=>item.id===jobId):undefined;
  const lookup=new Map<string,CardOption|null>();
  const ids=new Set(Object.values(selection??{}).flatMap(key=>key&&/^\d+:/.test(key)?[Number(key.split(':')[0])]:[]));
  if(job)for(const option of cardOptions(cards.filter(card=>ids.has(card.id)),rules,job.id)){
   lookup.set(option.key,lookup.has(option.key)?null:option);
  }
  return Object.entries(selection??{}).flatMap(([slot,key]):CardRef[]=>{
   if(!key||weaponOnly!==null&&weapon(slot)!==weaponOnly)return [];
   const option=lookup.get(key);
   const unresolved:CardRef={slot,key,name:'卡片 '+key,cardId:null,parameterId:null,version:null,level:null,rows:null,
    reason:job?'確切卡片版本無法唯一核對':'保存角色規則或職業待核'};
   if(!option)return [unresolved];
   const parameterId=option.card.id%rules.cardStep;
   const level=cardAbilityLevel(option.card.raidVariant?7:option.lap??rules.max,option.card.raidDifficulty,option.plus,!!option.card.raidVariant);
   const rows=compareCardParameters(parameterId,level);
   return [{slot,key,name:option.name,cardId:option.card.id,parameterId,version:option.version,level,rows,
    reason:rows?null:'此精確卡片 ID／參數階未經來源表核對'}];
  });
 }
 const active=draft.weaponPlans?.active??0;
 return {jobId:draft.job,jobName:job?.name??draft.job,jobRows:job?jobBalanceRows(job.id):null,
  shared:full?[]:scan(draft.selected,false),
  plans:Array.from({length:4},(_,plan)=>({plan,active:plan===active,configured:plan===active||!!draft.weaponPlans?.stored[plan],
   refs:scan(plan===active?draft.selected:draft.weaponPlans?.stored[plan]?.selected,full?null:true,plan===active||!full?draft.job:draft.weaponPlans?.stored[plan]?.job)}))};
}
