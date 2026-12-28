// Display-only helpers: grouping never combines counts or changes exact card identities.
export function groupInventoryRows<T extends {name:string;key:string}>(rows:readonly T[]){
 const groups=new Map<string,T[]>();
 for(const row of rows){
  const group=groups.get(row.name)??[];
  group.push(row);groups.set(row.name,group);
 }
 return [...groups].map(([name,rows])=>({name,rows}));
}
// Only the calculator's explicit shortages are included. Never infer a physical copy
// from a simulated socket or assert the result is a complete requirement.
export function inventoryShortages(missing:readonly {key:string;count:number}[]){
 const result=new Map<string,number>();
 for(const {key,count} of missing){
  if(Number.isSafeInteger(count)&&count>0)result.set(key,(result.get(key)??0)+count);
 }
 return result;
}
