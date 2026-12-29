import {CURRENT_MODEL} from './equipment-comparison.ts';
import {gearVersionKey} from './equipment-difficulty.ts';
import {loadoutGearVersions,type LoadoutGear} from './loadout-equipment.ts';
import type {Equipment,Stage} from './types.ts';

type GearEntry=Pick<LoadoutGear,'itemId'|'version'>;
type Plan={gearLoadout?:Readonly<Record<string,GearEntry>>};
type Draft=Plan&{weaponPlans?:{active:number;stored:readonly (Plan|null)[]}};
const weapon=(slot:string)=>slot==='main'||slot.startsWith('main:')||slot.startsWith('off:');
/** Exact saved references, not effective/equipped physical slots; alternate weapon plans
 * remain separate. Only the registry's difficulty keys have been versioned. */
export function roleDifficultyReferences(draft:Draft,items:ReadonlyMap<number,Equipment>,stages:ReadonlyMap<string,Stage>,knownKeys:ReadonlySet<string>,rulesVersionId:string){
 const stageMap=new Map(stages);
 const refs:{plan:number|null;slot:string;itemId:number;name:string;version:string;key:string|null;status:'tracked'|'untracked'|'unknown'}[]=[];
 function visit(gear:Plan['gearLoadout'],plan:number|null){
  for(const [slot,entry] of Object.entries(gear??{})){
   if(weapon(slot)!==(plan!==null))continue;
   // The current catalog cannot validate a role saved against an unconnected rules version.
   // Keep its exact saved identity, but do not infer names/difficulty from current data.
   if(rulesVersionId!==CURRENT_MODEL){
    refs.push({plan,slot,itemId:entry.itemId,name:'裝備 '+entry.itemId,version:entry.version,key:null,status:'unknown'});
    continue;
   }
   const item=items.get(entry.itemId);
   const option=item&&loadoutGearVersions(item,stageMap).find(candidate=>gearVersionKey(candidate)===entry.version);
   const key=option?.raid&&option.difficulty!==undefined?'difficulty:'+option.difficulty:null;
   const tracked=key!==null&&knownKeys.has(key);
   refs.push({plan,slot,itemId:entry.itemId,name:item?.name??'裝備 '+entry.itemId,version:entry.version,key:tracked?key:null,
    status:!option||key!==null&&!tracked?'unknown':tracked?'tracked':'untracked'});
  }
 }
 visit(draft.gearLoadout,null);
 const active=draft.weaponPlans?.active??0;
 for(let i=0;i<4;i++)visit(i===active?draft.gearLoadout:draft.weaponPlans?.stored[i]?.gearLoadout,i);
 return refs;
}
