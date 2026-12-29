/** An observation of a completed single-step upgrade, not a gameplay recipe.
 * The player supplies the actual spent/received bag counts. No amount or fee
 * is inferred from the simulator, nor is a physical socket assumed. */
export type ObservedCraft=Readonly<{kind:'observe-craft';sourceKey:string;outputKey:string;consumed:number;produced:number;fee:number|null;confirmed:true}>;
export function observedAscensionOutput(sourceKey:string):string|null{
 const m=/^([1-9]\d*):(?:0:6|([1-4]))$/.exec(sourceKey);
 if(!m||!Number.isSafeInteger(Number(m[1])))return null;
 return m[1]+':'+(Number(m[2]??0)+1);
}
export function isObservedCraft(value:unknown):value is ObservedCraft{
 if(!value||typeof value!=='object'||Array.isArray(value))return false;
 const v=value as ObservedCraft;
 return Object.keys(v).length===7&&v.kind==='observe-craft'&&v.confirmed===true&&typeof v.sourceKey==='string'&&
  typeof v.outputKey==='string'&&observedAscensionOutput(v.sourceKey)===v.outputKey&&
  Number.isSafeInteger(v.consumed)&&Number.isSafeInteger(v.produced)&&v.produced>0&&v.consumed>=v.produced&&
  (v.fee===null||Number.isSafeInteger(v.fee)&&v.fee>=0);
}
