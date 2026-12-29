import {CURRENT_MODEL} from './equipment-comparison.ts';
import {gearVersionKey} from './equipment-difficulty.ts';
import {loadoutGearVersions,type LoadoutGear} from './loadout-equipment.ts';
import type {Equipment,Stage} from './types.ts';
import type {VersionRegistry} from './version-core.ts';
import {resolveDifficultyForModel} from './difficulty-rule-comparison.ts';
import {equipmentBaseValues} from './equipment-stats.ts';
import {equipmentBaseGs} from './equipment-gs.ts';

type GearEntry=Pick<LoadoutGear,'itemId'|'version'>&Partial<Pick<LoadoutGear,'quality'>>;
type Plan={gearLoadout?:Readonly<Record<string,GearEntry>>};
type Draft=Plan&{weaponPlans?:{active:number;stored:readonly (Plan|null)[]}};
const weapon=(slot:string)=>slot==='main'||slot.startsWith('main:')||slot.startsWith('off:');
/** Exact saved references, not effective/equipped physical slots; alternate weapon plans
 * remain separate. Only the registry's difficulty keys have been versioned. */
export function roleDifficultyReferences(draft:Draft,items:ReadonlyMap<number,Equipment>,stages:ReadonlyMap<string,Stage>,knownKeys:ReadonlySet<string>,rulesVersionId:string){
 const stageMap=new Map(stages);
 const refs:{plan:number|null;slot:string;itemId:number;name:string;version:string;quality:number|null;key:string|null;status:'tracked'|'untracked'|'unknown'}[]=[];
 function visit(gear:Plan['gearLoadout'],plan:number|null){
  for(const [slot,entry] of Object.entries(gear??{})){
   if(weapon(slot)!==(plan!==null))continue;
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
 visit(draft.gearLoadout,null);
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
