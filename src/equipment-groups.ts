import type {Equipment} from './types';

type ItemIdentity=Pick<Equipment,'id'|'name'|'slot'>;
export type EquipmentNameGroup<T extends ItemIdentity>={key:string;name:string;entries:T[]};

/** Group only the already-filtered equipment list for display; retain exact item IDs and order inside each group. */
export function equipmentNameGroups<T extends ItemIdentity>(items:readonly T[]):EquipmentNameGroup<T>[] {
 const groups=new Map<string,EquipmentNameGroup<T>>();
 for(const item of items){
  const name=item.name.normalize('NFKC').trim();
  const key=JSON.stringify(name?[item.slot,name]:['id',item.id]);
  const current=groups.get(key);
  if(current)current.entries.push(item);
  else groups.set(key,{key,name:item.name,entries:[item]});
 }
 return [...groups.values()];
}

/** Page by complete groups, not by variant rows, so a name is never split between pages. */
export function equipmentGroupPage<T extends ItemIdentity>(groups:readonly EquipmentNameGroup<T>[],limit:number){
 const visible=groups.slice(0,limit);
 const remaining=groups.slice(limit);
 return {visible,remainingGroups:remaining.length,remainingEntries:remaining.reduce((sum,g)=>sum+g.entries.length,0)};
}
