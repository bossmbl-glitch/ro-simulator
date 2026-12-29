import {cardOptions,parts,type CardOption,type FitSlot} from './card-loadout.ts';
import {loadoutCostEstimator,loadoutRecipes,type CostRecipe} from './loadout-cost.ts';
import {resolveAscensionSelection,defaultAscensionTargets,type AscensionTargets} from './loadout-ascension.ts';
import {resolveEquipment,socketCaps,socketLayout,weaponCandidates,type WeaponPlan,type WeaponPlans} from './weapon-plans.ts';
import {CURRENT_MODEL} from './equipment-comparison.ts';
import type {Card,Equipment,LapRules,Stage} from './types';
import type {Counts} from './inventory-ledger.ts';

type Scheme=WeaponPlan&{job:string;ascensionTargets?:AscensionTargets};
type Draft=Scheme&{weaponPlans?:WeaponPlans<Scheme>};
export type DemandRole={id:string;name:string;rulesVersionId:string;draft:Draft};
type Selection=Record<string,number>;
type DemandLine={key:string;name:string;owned:number;current:number;target:number;currentGap:number};
type RoleDemand={id:string;name:string;plan:number;current:number;target:number;replacements:number;limited:number;hidden:number};
const defaultPlans:WeaponPlans<Scheme>={active:0,stored:[null,null,null,null]};
const count=(n:number)=>{if(!Number.isSafeInteger(n)||n<0)throw Error('Invalid card demand');return n;};
const increment=(map:Map<string,number>,key:string,n=1)=>map.set(key,count((map.get(key)??0)+n));
// Reuse legal socket layout with every possible grip and maximum holes. A valid
// hidden socket can reappear after grip/opening changes; arbitrary stored keys cannot.
const maximumExtra=Object.fromEntries([...parts.map(([id])=>id),'off:weapon','off:shield'].map(id=>[id,socketCaps.twoHand]));
const possibleSlots=new Map(([['weapon',false],['shield',false],['shield',true]] as const).flatMap(([off,twoHanded])=>
 socketLayout({off,extra:maximumExtra},twoHanded).flatMap(part=>part.holes.map(hole=>[hole.id,hole.type] as const))));

export function rolePlanOptions(role:DemandRole){
 const plans=role.draft.weaponPlans??defaultPlans;
 return [0,1,2,3].map(index=>({index,active:index===plans.active,available:role.rulesVersionId===CURRENT_MODEL&&(index===plans.active||!!plans.stored[index])}));
}
export function resolveDemandPlan(roles:readonly DemandRole[],id:string,index:number,cards:Card[],rules:LapRules,gearItems:Map<number,Equipment>,stages:Map<string,Stage>){
  const role=roles.find(r=>r.id===id);
  if(!role||roles.filter(r=>r.id===id).length!==1||!rolePlanOptions(role).some(p=>p.index===index&&p.available))throw Error('角色或方案版本無法核對');
  const roleDraft=role.draft,plans=roleDraft.weaponPlans??defaultPlans;
  const candidate=weaponCandidates(roleDraft,plans)[index];
  if(!candidate)throw Error('未設定方案');
  const roleJob=rules.jobs.find(item=>item.id===candidate.job);
  if(!roleJob)throw Error('職業無法核對');
  const gearClass=roleJob.scaling==='magic'||roleJob.scaling==='ranged'?roleJob.scaling:'melee';
  const options=cardOptions(cards,rules,candidate.job),byKey=new Map(options.map(option=>[option.key,option]));
  if(candidate.gearLoadout?.main&&!gearItems.has(candidate.gearLoadout.main.itemId))throw Error('主手武器版本或雙手孔位無法核對：'+role.name);
  const resolved=resolveEquipment(candidate,gearItems,byKey,stages,gearClass);
  const validIds=new Set(resolved.slots.map(slot=>slot.id));
  const selected=Object.entries(candidate.selected).filter(([,key])=>!!key);
  const hidden=selected.filter(([slot])=>!validIds.has(slot)).length;
  const invalid=selected.some(([slot,key])=>!possibleSlots.has(slot)||byKey.get(key!)?.card.equipSlot!==possibleSlots.get(slot));
  if(invalid)throw Error('已選卡片版本或孔位無法核對：'+role.name);
  return {role,roleDraft:candidate,options,byKey,resolved,hidden};
}

/** Hypothetical one simultaneous setup per chosen role, using the same actual
 * recorded card book once. No physical equip/share/transfer claim or writes. */
export function multiRoleDemand(roles:readonly DemandRole[],selections:Selection,bag:Counts,cards:Card[],rules:LapRules,gearItems:Map<number,Equipment>,stages:Map<string,Stage>){
 const slots:FitSlot[]=[],proposed:(CardOption|null)[]=[],currentCounts=new Map<string,number>(),targetCounts=new Map<string,number>(),names=new Map<string,string>(),roleRows:RoleDemand[]=[];
 const stock={...bag};for(const amount of Object.values(stock))count(amount);
 let allRecipes:CostRecipe[]|null=null;
 for(const [id,index] of Object.entries(selections)){
  const {role,roleDraft,options,byKey,resolved,hidden}=resolveDemandPlan(roles,id,index,cards,rules,gearItems,stages);
  const recipes=loadoutRecipes(options,rules,stages);
  // Costs/recipes are exact-version and job independent in the existing contract.
  if(allRecipes===null)allRecipes=recipes;
  else if(JSON.stringify(allRecipes)!==JSON.stringify(recipes))throw Error('角色配方版本不一致');
  const goals=roleDraft.ascensionTargets??defaultAscensionTargets;
  const selection=resolveAscensionSelection(resolved.slots,byKey,recipes,goals.defaultGoal,goals.byCard,goals.bySlot);
  let current=0,target=0,replacements=0,limited=0;
  const prefix=id.length+':'+id+':';
  resolved.slots.forEach((slot,i)=>{
   const next=selection.proposed[i],goal=selection.targets[i];
   if(slot.current){
    current++;increment(currentCounts,slot.current.key);names.set(slot.current.key,slot.current.name);
    if(goal==='replace'){
     replacements++;
     if(slot.locked)stock[slot.current.key]=Math.max(0,(stock[slot.current.key]??0)-1);
    }else if(next&&next.plus<goal)limited++;
   }
   if(next){target++;increment(targetCounts,next.key);names.set(next.key,next.name);}
   slots.push({...slot,id:prefix+slot.id,partKey:slot.partKey?prefix+slot.partKey:undefined});
   proposed.push(next);
  });
  for(const item of options)if(!names.has(item.key))names.set(item.key,item.name);
  roleRows.push({id,name:role.name,plan:index,current,target,replacements,limited,hidden});
 }
 if(!roleRows.length||!allRecipes)throw Error('請先選擇至少一個已設定角色方案');
 // Existing ascension estimator reserves all requested outputs together before
 // spending shared material stock, never crediting the same bag per role.
 const materials=loadoutCostEstimator({stock,recipes:allRecipes,ownedOnly:true},slots)(proposed,true);
 const lines:DemandLine[]=[...new Set([...currentCounts.keys(),...targetCounts.keys()])].sort().map(key=>{
  const owned=bag[key]??0,current=currentCounts.get(key)??0,target=targetCounts.get(key)??0;
  return {key,name:names.get(key)??key,owned,current,target,currentGap:Math.max(0,current-owned)};
 });
 return {roles:roleRows,lines,materials:{missing:materials.missing.map(m=>({...m,name:names.get(m.key)??m.key})),missingCount:count(materials.missingCount),points:count(materials.points),unknownFees:count(materials.unknownFees)},
  currentGap:lines.reduce((sum,row)=>count(sum+row.currentGap),0)};
}
