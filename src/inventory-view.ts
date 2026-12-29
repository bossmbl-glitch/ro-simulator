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

type RecordedSelection=Readonly<Record<string,string|undefined>>;
type RecordedDraft={selected:RecordedSelection;weaponPlans?:{active:number;scope?:'full-v1';stored:readonly ({selected:RecordedSelection}|null)[]}};
const weaponKey=(key:string)=>key==='main'||key.startsWith('main:')||key.startsWith('off:');
/** Raw saved selections, not effective slot validation or physical occupancy.
 * Shared slots belong to the character once, not to each of the four alternatives.
 */
export function inventoryReferenceGroups(draft:RecordedDraft,key:string){
 const matching=(selection:RecordedSelection,weapon:boolean|null)=>Object.entries(selection)
  .filter(([slot,card])=>card===key&&(weapon===null||weaponKey(slot)===weapon)).map(([slot])=>slot);
 const groups:{plan:number|null;slots:string[]}[]=[];
 const full=draft.weaponPlans?.scope==='full-v1';
 const shared=full?[]:matching(draft.selected,false);
 if(shared.length)groups.push({plan:null,slots:shared});
 const active=draft.weaponPlans?.active??0;
 for(let index=0;index<4;index++){
  const selection=index===active?draft.selected:draft.weaponPlans?.stored[index]?.selected;
  if(!selection)continue;
  const slots=matching(selection,full?null:true);
  if(slots.length)groups.push({plan:index,slots});
 }
 return groups;
}
