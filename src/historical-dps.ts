import {assertKey,canonicalJson,immutableJson} from './version-core.ts';
import type {DummyScenario,simulateTrainingDummy} from './loadout-training-dummy.ts';

type Report=ReturnType<typeof simulateTrainingDummy>;
export type FrozenDummyRun=Readonly<{
 inputs:Omit<DummyScenario,'direct'>;
 hits:readonly (readonly [number,number])[];
 report:Report;
 allDps:number;primaryDps:number;
}>;
export type RecordedDummyDps=Readonly<{
 status:'recorded-model';engine:'rolling-cutter-dummy-v1';modelId:string;
 basis:'model-input-estimate'|'measured-input-estimate';
 job:string;skill:'rolling_cutter';level:number;mode:'raid'|'expedition';boss:boolean;
 measuredCrit:number|null;signatureEnabled:boolean;jerrySignature:number;referenceSignature:number;burnCrit:boolean;skillBonus:number;
 unmodeledCards:readonly string[];
 jerry:FrozenDummyRun;reference:FrozenDummyRun;
}>;
export type HistoricalDps=Readonly<{status:'not-recorded';reason:'no-frozen-scenario'}>|RecordedDummyDps;
const obj=(x:unknown):x is Record<string,unknown>=>!!x&&typeof x==='object'&&!Array.isArray(x);
const finite=(x:unknown):x is number=>typeof x==='number'&&Number.isFinite(x);
const between=(x:unknown,min:number,max:number)=>finite(x)&&x>=min&&x<=max;
const integer=(x:unknown,min:number,max:number)=>between(x,min,max)&&Number.isSafeInteger(x);
const nonnegative=(x:unknown)=>finite(x)&&x>=0;
const sources=['direct','ambush','ifrit','firework','stomp','volley'] as const;
function validRun(value:unknown,newer:boolean):value is FrozenDummyRun{
 if(!obj(value)||!obj(value.inputs)||!obj(value.report))return false;
 const v=value as unknown as FrozenDummyRun,s=v.inputs;
 if(s.newer!==newer||!between(s.duration,1,120)||!between(s.gap,.1,120)||!integer(s.targetCount,1,12)||
  !integer(s.targetsHit,1,s.targetCount)||!between(s.radius,0,60)||!between(s.hurtGap,0,120)||
  ![s.crit,s.critMultiplier,s.dotBonus,s.hpBonus,s.burnMultiplier].every(finite)||
  !Array.isArray(s.abilities)||!s.abilities.every(a=>obj(a)&&typeof a.effect==='string'&&sources.some(key=>key===a.effect)&&a.effect!=='direct'&&
   integer(a.level,1,100)&&obj(a.params)&&Object.values(a.params).every(finite))||
  !Array.isArray(v.hits)||v.hits.length!==s.targetCount||!v.hits.every(h=>Array.isArray(h)&&h.length===2&&h.every(nonnegative))||
  !nonnegative(v.allDps)||!nonnegative(v.primaryDps)||v.primaryDps>v.allDps)return false;
 if(!sources.every(key=>{const line=v.report[key];return obj(line)&&nonnegative(line.damage)&&nonnegative(line.primary)&&line.primary<=line.damage&&
  integer(line.activations,0,Number.MAX_SAFE_INTEGER)&&integer(line.hits,0,Number.MAX_SAFE_INTEGER);}))return false;
 const all=sources.reduce((sum,key)=>sum+v.report[key].damage,0)/s.duration;
 const primary=sources.reduce((sum,key)=>sum+v.report[key].primary,0)/s.duration;
 return all===v.allDps&&primary===v.primaryDps;
}
export function isHistoricalDps(value:unknown):value is HistoricalDps{
 if(!obj(value))return false;
 if(value.status==='not-recorded')return value.reason==='no-frozen-scenario';
 if(value.status!=='recorded-model')return false;
 const v=value as unknown as RecordedDummyDps;
 try{assertKey(v.modelId);assertKey(v.job);canonicalJson(v);}catch{return false;}
 if(v.engine!=='rolling-cutter-dummy-v1'||v.skill!=='rolling_cutter'||!integer(v.level,1,30)||
  (v.mode!=='raid'&&v.mode!=='expedition')||typeof v.boss!=='boolean'||typeof v.signatureEnabled!=='boolean'||typeof v.burnCrit!=='boolean'||
  !between(v.jerrySignature,1,100)||!finite(v.referenceSignature)||v.referenceSignature<=0||!finite(v.skillBonus)||
  !Array.isArray(v.unmodeledCards)||!v.unmodeledCards.every(card=>typeof card==='string'&&card.length>0)||
  !(v.basis==='model-input-estimate'&&v.measuredCrit===null&&v.job==='guillotine_cross'||
    v.basis==='measured-input-estimate'&&between(v.measuredCrit,Number.MIN_VALUE,1e30))||
  !validRun(v.jerry,false)||!validRun(v.reference,true))return false;
 // Compare the same actual resolved scene, except the model flag and direct hits.
 const {newer:_,...a}=v.jerry.inputs;
 const {newer:__,...b}=v.reference.inputs;
 return canonicalJson(a)===canonicalJson(b);
}
/** Capture the exact resolved callback inputs and completed report using the existing calculation order. */
export function freezeDummyRun(scenario:DummyScenario,report:Report):FrozenDummyRun{
 const {direct,...inputs}=scenario;
 const hits=Array.from({length:scenario.targetCount},(_,target)=>[direct(target,false),direct(target,true)] as const);
 const run:FrozenDummyRun={inputs,hits,report,allDps:sources.reduce((sum,key)=>sum+report[key].damage,0)/inputs.duration,
  primaryDps:sources.reduce((sum,key)=>sum+report[key].primary,0)/inputs.duration};
 if(!validRun(run,inputs.newer))throw Error('Invalid dummy snapshot run');
 return immutableJson(run);
}
export function createRecordedDummyDps(meta:Omit<RecordedDummyDps,'status'|'engine'|'skill'|'basis'|'jerry'|'reference'>,jerry:FrozenDummyRun,reference:FrozenDummyRun):RecordedDummyDps{
 const next:RecordedDummyDps={...meta,status:'recorded-model',engine:'rolling-cutter-dummy-v1',skill:'rolling_cutter',
  basis:meta.measuredCrit===null?'model-input-estimate':'measured-input-estimate',jerry,reference};
 if(!isHistoricalDps(next))throw Error('Invalid historical DPS');
 return immutableJson(next);
}
