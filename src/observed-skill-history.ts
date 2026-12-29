import {assertKey,canonicalJson,immutableJson} from './version-core.ts';
import {dummyV2Engine,dummyV2Sources,isDummyV2ReportSummary} from './dummy-v2-report.ts';
import {isObservedScene,type ObservedScene} from './observed-skill-scene.ts';
import {isObservedDps,type ObservedDps} from './observed-dps.ts';
import type {DummyAbility} from './dummy-v2-engine.ts';
import type {V2Report} from './dummy-v2-scene.ts';
import type {runObservedSkill,ObservedComparison} from './observed-skill-dummy.ts';

export const observedSkillEngine='observed-skill-v2' as const;
type FrozenObservedRun=Readonly<{versionId:string;newer:boolean;abilities:readonly DummyAbility[];report:V2Report;allDps:number;primaryDps:number}>;
export type RecordedObservedDps=Readonly<{
 status:'recorded-model';engine:typeof observedSkillEngine;basis:'fixed-observed-hit-input';modelId:string;
 job:string;skill:string;skillName:string;level:number|null;sourceSha:string;comparison:ObservedComparison;scene:ObservedScene;
 cardStep:number;selected:Readonly<Record<string,string>>;cardKeys:readonly string[];catalogIds:readonly number[];
 omitted:readonly {name:string;unknown:boolean;support:boolean}[];observedDps?:ObservedDps;
 old:FrozenObservedRun;reference:FrozenObservedRun;
}>;
const obj=(x:unknown):x is Record<string,unknown>=>!!x&&typeof x==='object'&&!Array.isArray(x);
const id=(x:unknown):x is string=>typeof x==='string'&&/^[a-z0-9_-]+$/.test(x)&&!['__proto__','constructor','prototype'].includes(x);
const level=(x:unknown):x is number=>typeof x==='number'&&Number.isSafeInteger(x)&&x>=0;
const cardKey=(x:unknown):x is string=>typeof x==='string'&&/^\d+:\d+(?::\d+)?$/.test(x)&&Number.isSafeInteger(Number(x.split(':')[0]));
const same=(a:unknown,b:unknown)=>canonicalJson(a)===canonicalJson(b);
function validRun(value:unknown,duration:number,versionId:string,newer:boolean):value is FrozenObservedRun{
 if(!obj(value)||value.versionId!==versionId||value.newer!==newer||!Array.isArray(value.abilities)||
  !isDummyV2ReportSummary({engine:dummyV2Engine,duration,report:value.report,allDps:value.allDps,primaryDps:value.primaryDps}))return false;
 if(!value.abilities.every(a=>obj(a)&&typeof a.effect==='string'&&a.effect!=='direct'&&a.effect!=='pillarBurn'&&
  (dummyV2Sources as readonly string[]).includes(a.effect)&&typeof a.hero==='boolean'&&level(a.level)&&a.level>=1&&a.level<=22&&
  obj(a.params)&&Object.keys(a.params).length>0&&Object.values(a.params).every(n=>typeof n==='number'&&Number.isFinite(n))))return false;
 const run=value as unknown as FrozenObservedRun;
 const active=new Set(run.abilities.map(a=>String(a.effect)));
 return dummyV2Sources.every(k=>k==='direct'||active.has(k==='pillarBurn'?'pillar':k)||Object.values(run.report[k]).every(n=>n===0));
}
/** Validate frozen schema / totals / model separation only, never rerun newer game rules. */
export function isRecordedObservedDps(value:unknown):value is RecordedObservedDps{
 try{
  if(!obj(value))return false;
  canonicalJson(value);
  const v=value as unknown as RecordedObservedDps;
  assertKey(v.modelId);
  if(v.status!=='recorded-model'||v.engine!==observedSkillEngine||v.basis!=='fixed-observed-hit-input'||!id(v.job)||!id(v.skill)||
   typeof v.skillName!=='string'||!v.skillName.trim()||!(v.level===null||level(v.level))||
   typeof v.sourceSha!=='string'||!/^[a-f0-9]{64}$/i.test(v.sourceSha)||
   !['rules','card-parameters'].includes(v.comparison)||!isObservedScene(v.scene)||
   !level(v.cardStep)||v.cardStep<1||!obj(v.selected)||!Object.values(v.selected).every(cardKey)||
   !Array.isArray(v.cardKeys)||!v.cardKeys.every(cardKey)||!Array.isArray(v.catalogIds)||
   !same([...Object.values(v.selected)].sort(),[...v.cardKeys].sort())||
   !same(v.catalogIds,v.cardKeys.map(k=>Number(k.split(':')[0])%v.cardStep))||
   !Array.isArray(v.omitted)||!v.omitted.every(r=>obj(r)&&typeof r.name==='string'&&!!r.name.trim()&&typeof r.unknown==='boolean'&&typeof r.support==='boolean')||
   (v.observedDps!==undefined&&!isObservedDps(v.observedDps)))return false;
  const prefix=observedSkillEngine+':'+v.modelId+':',parameters=v.comparison==='card-parameters';
  if(!validRun(v.old,v.scene.duration,parameters?'observed-skill-v2:card-parameters:project-baseline':prefix+'jerry',parameters)||
   !validRun(v.reference,v.scene.duration,parameters?'observed-skill-v2:card-parameters:hans-public-20261229':prefix+'reference',true))return false;
  const signature=(run:FrozenObservedRun)=>run.abilities.map(a=>({effect:a.effect,hero:a.hero,level:a.level,fields:Object.keys(a.params).sort()}));
  return v.old.abilities.length<=v.cardKeys.length&&same(signature(v.old),signature(v.reference))&&
   (parameters||same(v.old.abilities,v.reference.abilities))&&same(v.old.report.direct,v.reference.report.direct);
 }catch{return false;}
}
export function matchesObservedHistory(v:RecordedObservedDps,rules:string,draft:unknown):boolean{
 if(v.modelId!==rules||!obj(draft)||draft.job!==v.job||!obj(draft.selected)||!same(draft.selected,v.selected))return false;
 const levels=draft.recordedSkillLevels;
 const jobLevels=obj(levels)?levels[v.job]:undefined;
 const recorded=obj(jobLevels)?jobLevels[v.skill]:undefined;
 return v.level===(recorded??null);
}
export function wrapObservedSkillHistory(result:ReturnType<typeof runObservedSkill>,draft:{job:string;selected:Readonly<Record<string,string>>;recordedSkillLevels?:Record<string,Record<string,number>>},skillName:string,observedDps?:ObservedDps):RecordedObservedDps {
 const freezeRun=({versionId,newer,abilities,report,allDps,primaryDps}:ReturnType<typeof runObservedSkill>['old'])=>({versionId,newer,abilities,report,allDps,primaryDps});
 const v:RecordedObservedDps=immutableJson({
  status:'recorded-model',engine:observedSkillEngine,basis:'fixed-observed-hit-input',modelId:result.modelId,
  job:result.job,skill:result.skillId,skillName,level:draft.recordedSkillLevels?.[result.job]?.[result.skillId]??null,
  sourceSha:result.sourceSha,comparison:result.comparison,scene:result.scene,
  cardStep:result.cardStep,selected:draft.selected,cardKeys:result.cardKeys,catalogIds:result.catalogIds,
  omitted:result.omitted.map(({name,unknown,support})=>({name,unknown,support})),
  ...(observedDps?{observedDps}:{}),old:freezeRun(result.old),reference:freezeRun(result.reference),
 });
 if(!isRecordedObservedDps(v)||!matchesObservedHistory(v,result.modelId,draft))throw Error('Invalid observed skill history');
 return v;
}
