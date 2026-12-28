/** Read-only counterfactual: remove exactly one identified occupied socket.
 * Other identical card copies and their effects stay in the next model run. */
export function withoutOneSocket<T>(slots:readonly {id:string;current:T|null;unopened?:boolean}[],id:string):T[]|null{
 if(!id||slots.filter(slot=>slot.id===id).length!==1)return null;
 const target=slots.find(slot=>slot.id===id);
 if(!target||target.unopened||target.current===null)return null;
 return slots.flatMap(slot=>slot.id!==id&&slot.current!==null?[slot.current]:[]);
}
type Totals=Readonly<{all:number;primary:number}>;
export function singleCardDpsDelta(withCard:Totals,withoutCard:Totals,seconds:number){
 if(!Number.isFinite(seconds)||seconds<=0||[withCard.all,withCard.primary,withoutCard.all,withoutCard.primary].some(x=>!Number.isFinite(x)||x<0)||
  withCard.primary>withCard.all||withoutCard.primary>withoutCard.all)throw Error('Invalid damage totals');
 const row=(old:number,removed:number)=>{
  const result={withCard:old/seconds,withoutCard:removed/seconds,delta:(old-removed)/seconds};
  if(Object.values(result).some(x=>!Number.isFinite(x)))throw Error('Invalid DPS');
  return result;
 };
 return {all:row(withCard.all,withoutCard.all),primary:row(withCard.primary,withoutCard.primary)};
}
