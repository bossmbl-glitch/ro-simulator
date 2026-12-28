import {canonicalJson,immutableJson,resolveRule} from './version-core.ts';
import type {Confidence,Evidence,VersionRegistry} from './version-core.ts';

export type FormulaRule=Readonly<{implementation:string;parameters?:Readonly<Record<string,number|null>>}>;
export type FormulaInputs=Readonly<Record<string,unknown>>;
export type FormulaHandler=Readonly<{
 id:string;domain:'gs'|'attributes'|'skill'|'card'|'equipment'|'talent'|'passive'|'damage'|'dps';
 unit:string;inputUnits:Readonly<Record<string,string>>;dependencies:readonly string[];
 compute:(inputs:FormulaInputs,dependencies:Readonly<Record<string,FormulaRule>>)=>{
  value:number;expression:string;rounding:string;assumptions:readonly string[];
 };
}>;
export type FormulaResult=Readonly<{
 status:'known'|'unknown'|'missing'|'not-existent'|'unsupported';versionId:string;formulaKey:string;
 value:number|null;unit:string|null;confidence:Confidence;reason:string|null;
 trace:Readonly<{
  domain:FormulaHandler['domain'];expression:string;substituted:string;inputs:FormulaInputs;
  inputUnits:Readonly<Record<string,string>>;rounding:string;assumptions:readonly string[];
  resolvedRules:Readonly<Record<string,FormulaRule>>;
  evidence:readonly {key:string;definedIn:string;evidence:Evidence}[];
 }>|null;
}>;

/** A registry/implementation set is captured once. Identical input never reruns a simulation. */
export function createFormulaEngine(registry:VersionRegistry<FormulaRule>,handlers:readonly FormulaHandler[],maxEntries=256){
 if(!Number.isSafeInteger(maxEntries)||maxEntries<1)throw Error('Invalid formula cache size');
 const implementations=new Map<string,FormulaHandler>();
 for(const handler of handlers){
  if(implementations.has(handler.id))throw Error('Duplicate formula implementation');
  implementations.set(handler.id,Object.freeze({...handler,inputUnits:immutableJson(handler.inputUnits),dependencies:immutableJson(handler.dependencies)}));
 }
 const cache=new Map<string,{versionId:string;keys:readonly string[];result:FormulaResult}>();
 function evaluate(versionId:string,formulaKey:string,inputs:FormulaInputs):FormulaResult {
  const frozenInputs=immutableJson(inputs),cacheKey=canonicalJson({versionId,formulaKey,inputs:frozenInputs});
  const hit=cache.get(cacheKey);
  if(hit){cache.delete(cacheKey);cache.set(cacheKey,hit);return hit.result;}
  const rule=resolveRule(registry,versionId,formulaKey);
  let result:FormulaResult;
  const empty=(status:FormulaResult['status'],reason:string,unit:string|null=null):FormulaResult=>({
   status,versionId,formulaKey,value:null,unit,confidence:'unverified',reason,trace:null,
  });
  let dependencies:readonly string[]=[formulaKey];
  if(rule.status!=='known')result=empty(rule.status,rule.reason);
  else {
   const handler=implementations.get(rule.value.implementation);
   if(!handler)result=empty('unsupported','No registered implementation: '+rule.value.implementation);
   else {
    dependencies=[formulaKey,...handler.dependencies];
    const cells=dependencies.map(key=>resolveRule(registry,versionId,key));
    const unresolved=cells.find(cell=>cell.status!=='known');
    const unknownParameter=cells.find(cell=>cell.status==='known'&&Object.values(cell.value.parameters??{}).some(value=>value===null));
    const missingInput=Object.keys(handler.inputUnits).find(key=>!Object.hasOwn(frozenInputs,key)||frozenInputs[key]===null);
    if(unresolved)result=empty(unresolved.status,'Unresolved dependency: '+unresolved.key,handler.unit);
    else if(unknownParameter)result=empty('unknown','Unknown parameter: '+unknownParameter.key,handler.unit);
    else if(missingInput)result=empty('unknown','Missing input: '+missingInput,handler.unit);
    else {
     try{
      const values=Object.fromEntries(cells.flatMap(cell=>cell.status==='known'?[[cell.key,cell.value]]:[]));
      const computed=handler.compute(frozenInputs,immutableJson(values));
      if(typeof computed.value!=='number'||!Number.isFinite(computed.value))throw Error('Non-finite formula output');
      const evidence=cells.flatMap(cell=>cell.status==='known'?[{key:cell.key,definedIn:cell.definedIn!,evidence:cell.evidence}]:[]);
      const confidenceOrder:Confidence[]=['verified','reported','estimated','unverified'];
      const confidence=confidenceOrder[Math.max(...evidence.map(row=>confidenceOrder.indexOf(row.evidence.confidence)))];
      result={status:'known',versionId,formulaKey,value:computed.value,unit:handler.unit,confidence,reason:null,
       trace:{domain:handler.domain,expression:computed.expression,
        substituted:computed.expression.replace(/\{([^{}]+)\}/g,(token,key:string)=>{
         let at:unknown=key.startsWith('rules.')?{rules:values}:frozenInputs;
         for(const part of key.split('.')){
          if(!at||typeof at!=='object'||!Object.hasOwn(at,part))return token;
          at=(at as Record<string,unknown>)[part];
         }
         return canonicalJson(at);
        }),
        inputs:frozenInputs,inputUnits:handler.inputUnits,resolvedRules:values,rounding:computed.rounding,assumptions:computed.assumptions,evidence}};
     }catch(error){result=empty('unknown',error instanceof Error?error.message:'Formula evaluation failed',handler.unit);}
    }
   }
  }
  const frozen=immutableJson(result);
  cache.set(cacheKey,{versionId,keys:dependencies,result:frozen});
  if(cache.size>maxEntries)cache.delete(cache.keys().next().value!);
  return frozen;
 }
 function invalidate(versionId:string,changedKeys:readonly string[]):void {
  const changed=new Set(changedKeys);
  for(const [key,entry] of cache)if(entry.versionId===versionId&&entry.keys.some(k=>changed.has(k)))cache.delete(key);
 }
 return Object.freeze({evaluate,invalidate});
}
