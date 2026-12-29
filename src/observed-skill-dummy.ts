import type {CardOption} from './card-loadout.ts';
import type {SkillCatalog} from './skills.ts';
import {jobSkillReference} from './job-skill-reference.ts';
import {dummyCardAbility,simulateTrainingDummy,type DummySource} from './dummy-v2-engine.ts';
import {dummyV2Engine,dummyV2Sources,isDummyV2ReportSummary} from './dummy-v2-report.ts';
import {excludedEffects} from './dummy-v2-status.ts';
import {createDamageLedger,type DamageEvent,type EffectOutcome} from './damage-event-ledger.ts';
import {CURRENT_MODEL} from './equipment-comparison.ts';
import {compareCardParameters} from './card-parameter-version.ts';
import {hitMultiplierFormula,observedDirectFormula,uncapturedFormulaReason} from './dummy-v2-event-formula.ts';
import {setCoverage} from './dummy-card-coverage.ts';
export type ObservedComparison='rules'|'card-parameters';

export type {ObservedScene} from './observed-skill-scene.ts';
import {isObservedScene,type ObservedScene} from './observed-skill-scene.ts';
import {immutableJson} from './version-core.ts';
export function observedSkillOptions(catalog:SkillCatalog,job:string){
 const groups=jobSkillReference(catalog,job);
 return groups?.flatMap(group=>group.entries.flatMap(entry=>entry.skill&&!entry.skill.tags.includes('passive')?[entry.skill]:[]))??[];
}
/** Fixed observed direct inputs only. Does NOT infer learned skills, skill eligibility,
 * hit cadence, normal-vs-critical damage, signatures, or any real game rule. */
function prepareObservedSkill(catalog:SkillCatalog,job:string,skillId:string,s:ObservedScene,cards:readonly CardOption[],cardStep:number,confirmed:boolean,comparison:ObservedComparison='rules'){
 if(comparison!=='rules'&&comparison!=='card-parameters')throw Error('Unknown comparison');
 if(confirmed!==true||!catalog.source?.sha256||!observedSkillOptions(catalog,job).some(skill=>skill.id===skillId))throw Error('Unconfirmed or unregistered skill');
 if(!Number.isSafeInteger(cardStep)||cardStep<=0||!isObservedScene(s))throw Error('Incomplete measured scene');
 const resolved=cards.map(card=>({card,id:card.card.id%cardStep,ability:dummyCardAbility(card,cardStep)}));
 const abilities=resolved.flatMap(r=>r.ability?[r.ability]:[]);
 const omitted=[...resolved.filter(r=>r.card.special.length&&!r.ability).map(r=>({id:r.card.key,name:r.card.name,...excludedEffects(r.id,r.card.special)})),
  ...setCoverage(cards,cardStep).filter(set=>set.eligible.length>0).map(set=>({id:'set:'+set.id,name:'套裝 '+set.name+'（未完整建模）',unknown:true,support:false}))];
 const {primaryNormal,primaryCritical,otherNormal,otherCritical,burnCrit,...conditions}=s;
 const direct=(target:number,critical:boolean)=>target===0?(critical?primaryCritical:primaryNormal):(critical?otherCritical:otherNormal);
 // In the parameter comparison, hold the modeled trigger/refresh behavior
 // constant. Only replace explicitly SHA-audited numeric rows, never default
 // an unverified value or infer actual game semantics.
 const latest=()=>comparison==='card-parameters'?resolved.flatMap(r=>{
  if(!r.ability)return [];
  const rows=compareCardParameters(r.id,r.ability.level);
  if(!rows||rows.length!==Object.keys(r.ability.params).length||
   rows.some(row=>row.before!==r.ability!.params[row.field]||row.after===null))throw Error('Unverified card parameter version');
  return [{...r.ability,params:Object.fromEntries(rows.map(row=>[row.field,row.after!]))}];
 }):abilities;
 function run(newer:boolean,active:typeof abilities,reference:boolean){
  const versionId=comparison==='rules'?'observed-skill-v2:'+CURRENT_MODEL+':'+(newer?'reference':'jerry'):
   'observed-skill-v2:card-parameters:'+(reference?'hans-public-20261229':'project-baseline');
  const events:DamageEvent[]=[];
  const evidence={reference:'Explicit observed direct inputs / existing v2 card effect model',sourceVersion:versionId,confidence:'estimated' as const,
   scope:comparison==='rules'?'Fixed observed hit values and deterministic modeled events, not observed game DPS':'Fixed observed hits and identical modeled v2 mechanisms; only audited card parameter values differ, not game DPS'};
  const report=simulateTrainingDummy({...conditions,abilities:active,catalogIds:resolved.map(r=>r.id),burnMultiplier:burnCrit?s.critMultiplier:1,newer,direct},
   (source,target,amount,time,observation)=>{
    if(events.length>=20000)throw Error('Observed event limit exceeded');
    const formula=source==='direct'
     ?observedDirectFormula(versionId,amount,target,{primaryNormal,primaryCritical,otherNormal,otherCritical},observation.calculation)
     :hitMultiplierFormula(versionId,source,amount,observation.calculation);
    events.push({id:'event:'+observation.ordinal,versionId,time,targetId:'target:'+target,skillId,effectId:source==='direct'?null:source,
     ...(observation.parentOrdinal===undefined?{}:{parentId:'event:'+observation.parentOrdinal}),
     role:'damage',amount,formula,evidence,
     reason:(source==='direct'?'Confirmed direct hit input':'Existing v2 modeled card effect: '+source)+
      (formula?' (model operands recorded)':uncapturedFormulaReason(source))});
   });
  const allDps=dummyV2Sources.reduce((sum,id)=>sum+report[id].damage,0)/s.duration;
  const primaryDps=dummyV2Sources.reduce((sum,id)=>sum+report[id].primary,0)/s.duration;
  if(!isDummyV2ReportSummary({engine:dummyV2Engine,duration:s.duration,report,allDps,primaryDps}))throw Error('Invalid observed report');
  const sums=new Map<DummySource,{all:number;primary:number;hits:number}>(dummyV2Sources.map(id=>[id,{all:0,primary:0,hits:0}]));
  events.forEach(event=>{const line=sums.get((event.effectId??'direct') as DummySource)!;line.all+=event.amount!;if(event.targetId==='target:0')line.primary+=event.amount!;line.hits++;});
  for(const [id,line] of sums)if(line.all!==report[id].damage||line.primary!==report[id].primary||line.hits!==report[id].hits)throw Error('Incomplete observed trace');
  const outcomes:EffectOutcome[]=[];
  for(const id of dummyV2Sources){if(id==='direct'||!active.some(a=>a.effect===(id==='pillarBurn'?'pillar':id)))continue;
   outcomes.push({effectId:id,status:report[id].hits?'triggered':'unknown',reason:report[id].hits?'Positive modeled contribution':'No positive contribution; actual trigger condition unverified'});
  }
  for(const row of new Map(omitted.map(r=>[r.id,r])).values()){
   if(row.unknown)outcomes.push({effectId:'unmodeled:'+row.id,status:'unsupported',reason:'Card effect is not modeled'});
   if(row.support)outcomes.push({effectId:'support:'+row.id,status:'support-only',reason:'Card support action is not simulated as damage'});
  }
  return {report,allDps,primaryDps,versionId,newer,abilities:immutableJson(active),ledger:createDamageLedger(versionId,s.duration,'target:0',events,outcomes)};
 }
 const meta={job,skillId,sourceSha:catalog.source.sha256,modelId:CURRENT_MODEL,comparison,scene:immutableJson(s),cardStep,cardKeys:cards.map(c=>c.key),catalogIds:resolved.map(r=>r.id),omitted};
 return {meta,old:()=>run(comparison==='card-parameters',abilities,false),reference:()=>run(true,latest(),true)};
}
export function runObservedSkill(...args:Parameters<typeof prepareObservedSkill>){
 const prepared=prepareObservedSkill(...args);
 return {...prepared.meta,old:prepared.old(),reference:prepared.reference()};
}
export function runObservedSkillRun(model:'jerry'|'reference',...args:Parameters<typeof prepareObservedSkill>){
 const prepared=prepareObservedSkill(...args);
 return {...prepared.meta,model,result:model==='reference'?prepared.reference():prepared.old()};
}
