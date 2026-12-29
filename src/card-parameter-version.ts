import audit from './data/hans-20261229-v1-card-params.json' with {type:'json'};
import {cardAbilities} from './card-combat-score.ts';
import {createVersionRegistry,resolveRule,type Evidence,type RuleCell} from './version-core.ts';
import {CURRENT_MODEL} from './equipment-comparison.ts';
const preview='hans:public-card-params-20261229-3bd9cc2d';
const baseline:Evidence={reference:audit.baselineSha256,sourceVersion:'Project numeric baseline',confidence:'estimated',scope:'Existing card parameter table, not verified current Jerry rules'};
const current:Evidence={reference:audit.source.mainSha256,sourceVersion:'HANS public SHA 2026-12-29 (semver unknown)',confidence:'verified',scope:audit.source.scope};
export const cardParameterCoverage=Object.freeze([...audit.coverage]);
export const cardParameterCounts=Object.freeze({...audit.counts});
export const cardParameterChanges=Object.freeze(audit.delta.map(row=>Object.freeze({...row})));
/** Same exact card variant and registration level, source values only. Baseline
 * inheritance allowed exclusively after the pinned audit of all 48 x 22 rows. */
export function compareCardParameters(id:number,level:number){
 if(!cardParameterCoverage.includes(id)||!Number.isInteger(level)||level<1||level>22)return null;
 const base=cardAbilities[id]?.levels[level-1];if(!base)return null;
 const old:Record<string,RuleCell<number>>={},next:Record<string,RuleCell<number>>={};
 for(const [field,value] of Object.entries(base)){
  if(!Number.isFinite(value))return null;
  const key='card:'+id+':'+level+':'+field;
  old[key]={status:'known',value,evidence:baseline};
 }
 for(const change of cardParameterChanges.filter(x=>x.id===id&&x.level===level)){
  const key='card:'+id+':'+level+':'+change.field;
  if(!Object.hasOwn(base,change.field)||base[change.field]!==change.before||!Number.isFinite(change.after))return null;
  next[key]={status:'known',value:change.after,evidence:current};
 }
 const registry=createVersionRegistry<number>([
  {id:CURRENT_MODEL,channel:'jerry-current',entries:old,evidence:baseline},
  {id:preview,channel:'hans-preview',entries:next,evidence:current,baseVersionId:CURRENT_MODEL},
 ],CURRENT_MODEL);
 return Object.keys(base).sort().map(field=>{
  const key='card:'+id+':'+level+':'+field,a=resolveRule(registry,CURRENT_MODEL,key),b=resolveRule(registry,preview,key);
  const before=a.status==='known'?a.value:null,after=b.status==='known'?b.value:null;
  return {field,before,after,delta:before===null||after===null?null:after-before};
 });
}
