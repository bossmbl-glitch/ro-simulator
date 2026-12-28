import {canonicalJson,immutableJson} from './version-core.ts';
import {simulateTrainingDummy,type DummyScenario} from './loadout-training-dummy.ts';
type Report=ReturnType<typeof simulateTrainingDummy>;
/** The direct callback depends only on (target, critical); sample both branches in the key. */
export function createDummyCache(simulate:(s:DummyScenario)=>Report=simulateTrainingDummy,capacity=24){
 if(!Number.isSafeInteger(capacity)||capacity<1)throw Error('Invalid cache capacity');
 const cache=new Map<string,Report>();
 return (scenario:DummyScenario,modelId:string):Report=>{
  if(!modelId.trim()||!Number.isSafeInteger(scenario.targetCount)||scenario.targetCount<1||scenario.targetCount>12)throw Error('Invalid scenario identity');
  const {direct,...inputs}=scenario;
  const hits=Array.from({length:scenario.targetCount},(_,target)=>[direct(target,false),direct(target,true)]);
  const key=canonicalJson({modelId,inputs,hits}),previous=cache.get(key);
  if(previous){cache.delete(key);cache.set(key,previous);return previous;}
  const result=immutableJson(simulate({...scenario,direct:(target,critical)=>hits[target][critical?1:0]}));
  cache.set(key,result);if(cache.size>capacity)cache.delete(cache.keys().next().value!);
  return result;
 };
}
