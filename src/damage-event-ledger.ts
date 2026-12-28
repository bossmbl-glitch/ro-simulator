import {assertKey,immutableJson} from './version-core.ts';
import type {Evidence} from './version-core.ts';
import type {FormulaResult} from './formula-engine.ts';

export type DamageEvent=Readonly<{
 id:string;versionId:string;time:number;targetId:string;skillId:string;effectId:string|null;
 parentId?:string;role:'damage'|'rollup';amount:number|null;components?:readonly string[];
 formula:FormulaResult|null;evidence:Evidence;reason:string;
}>;
export type EffectOutcome=Readonly<{
 effectId:string;status:'triggered'|'not-triggered'|'unsupported'|'support-only'|'unknown';reason:string;
}>;
export type DamageLedger=Readonly<{
 versionId:string;duration:number;mainTargetId:string;events:readonly DamageEvent[];effects:readonly EffectOutcome[];
}>;
const near=(a:number,b:number)=>a===b||Math.abs(a-b)<=16*Number.EPSILON*Math.max(Math.abs(a),Math.abs(b));
function finiteNonNegative(n:number):void{if(!Number.isFinite(n)||n<0)throw Error('Invalid damage or time');}
export function createDamageLedger(versionId:string,duration:number,mainTargetId:string,events:readonly DamageEvent[],effects:readonly EffectOutcome[]=[]):DamageLedger {
 assertKey(versionId);assertKey(mainTargetId);finiteNonNegative(duration);
 if(duration===0)throw Error('Positive battle duration required');
 const byId=new Map<string,DamageEvent>();
 for(const event of events){
  assertKey(event.id);assertKey(event.targetId);assertKey(event.skillId);
  if(event.effectId!==null)assertKey(event.effectId);
  if(byId.has(event.id))throw Error('Duplicate damage event');
  if(event.versionId!==versionId)throw Error('Mixed rules versions');
  if(!['damage','rollup'].includes(event.role))throw Error('Unknown event accounting role');
  finiteNonNegative(event.time);
  if(event.time>duration)throw Error('Event outside battle window');
  if(event.amount!==null)finiteNonNegative(event.amount);
  if(!event.reason?.trim()||!event.evidence?.reference?.trim()||!event.evidence?.sourceVersion?.trim()||!event.evidence?.scope?.trim()||!['verified','reported','estimated','unverified'].includes(event.evidence.confidence))throw Error('Event evidence and reason required');
  if(event.formula){
   if(event.formula.versionId!==versionId)throw Error('Mixed formula version');
   if(event.formula.unit!=='damage')throw Error('GS or multipliers cannot be counted as damage');
   if(event.amount!==null&&(event.formula.status!=='known'||event.formula.value===null||!near(event.amount,event.formula.value)))throw Error('Event amount does not match its formula');
  }
  if(event.role==='damage'&&event.components?.length)throw Error('Contribution cannot also be a rollup');
  byId.set(event.id,event);
 }
 for(const event of events){
  const parents=new Set([event.id]);let at=event;
  while(at.parentId){
   const parent=byId.get(at.parentId);
   if(!parent||parent.time>at.time||parents.has(parent.id))throw Error('Invalid causal parent');
   parents.add(parent.id);at=parent;
  }
 }
 function leaves(id:string,path:Set<string>):string[]{
  if(path.has(id))throw Error('Cyclic damage rollup');
  const event=byId.get(id);
  if(!event)throw Error('Missing rollup component');
  if(event.role==='damage')return [id];
  if(!event.components?.length)throw Error('Rollup requires components');
  const next=new Set(path);next.add(id);
  const ids=event.components.flatMap(component=>leaves(component,next));
  if(new Set(ids).size!==ids.length)throw Error('Repeated damage in a rollup');
  return ids;
 }
 for(const event of events.filter(e=>e.role==='rollup')){
  const parts=leaves(event.id,new Set()).map(id=>byId.get(id)!);
  if(parts.some(part=>part.time>event.time))throw Error('Rollup precedes its contributions');
  if(parts.some(part=>part.amount===null)){
   if(event.amount!==null)throw Error('Unknown components cannot produce a known total');
  }else{
   const total=parts.reduce((sum,part)=>sum+part.amount!,0);finiteNonNegative(total);
   if(event.amount===null||!near(total,event.amount))throw Error('Rollup total disagrees with contributions');
  }
 }
 const effectIds=new Set<string>();
 for(const effect of effects){
  assertKey(effect.effectId);
  if(effectIds.has(effect.effectId)||!effect.reason?.trim()||!['triggered','not-triggered','unsupported','support-only','unknown'].includes(effect.status))throw Error('Invalid effect outcome');
  effectIds.add(effect.effectId);
  if(effect.status!=='triggered'&&events.some(e=>e.role==='damage'&&e.effectId===effect.effectId&&e.amount!==null&&e.amount>0))throw Error('Effect status contradicts its damage events');
 }
 return immutableJson({versionId,duration,mainTargetId,events,effects});
}
/** Only leaf contributions count. Parent links are causal, rollups are explanatory. */
export function aggregateDamage(ledger:DamageLedger,groupBy:'skill-effect'|'skill'|'effect'|'target'='skill-effect',scope:'all'|'main'='all'){
 if(!['skill-effect','skill','effect','target'].includes(groupBy)||!['all','main'].includes(scope))throw Error('Invalid damage grouping');
 const selected=ledger.events.filter(e=>e.role==='damage'&&(scope==='all'||e.targetId===ledger.mainTargetId));
 const buckets=new Map<string,{key:string;skillId:string|null;effectId:string|null;targetId:string|null;knownDamage:number;unknownEventIds:string[];eventIds:string[]}>();
 let knownDamage=0;
 const unknownEventIds:string[]=[];
 for(const event of selected){
  const dimensions={skillId:groupBy==='skill'||groupBy==='skill-effect'?event.skillId:null,
   effectId:groupBy==='effect'||groupBy==='skill-effect'?event.effectId:null,
   targetId:groupBy==='target'?event.targetId:null};
  const key=JSON.stringify([groupBy,dimensions.skillId,dimensions.effectId,dimensions.targetId]);
  const row=buckets.get(key)??{key,...dimensions,knownDamage:0,unknownEventIds:[],eventIds:[]};
  row.eventIds.push(event.id);
  if(event.amount===null){row.unknownEventIds.push(event.id);unknownEventIds.push(event.id);}
  else {row.knownDamage+=event.amount;knownDamage+=event.amount;finiteNonNegative(row.knownDamage);finiteNonNegative(knownDamage);}
  buckets.set(key,row);
 }
 const rows=[...buckets.values()].map(row=>({...row,status:row.unknownEventIds.length?'unknown':'known',
  damage:row.unknownEventIds.length?null:row.knownDamage,dps:row.unknownEventIds.length?null:row.knownDamage/ledger.duration}));
 rows.sort((a,b)=>b.knownDamage-a.knownDamage||(a.key<b.key?-1:a.key>b.key?1:0));
 const incompleteEffectIds=ledger.effects.filter(e=>e.status==='unsupported'||e.status==='unknown').map(e=>e.effectId);
 const incomplete=unknownEventIds.length>0||incompleteEffectIds.length>0;
 return immutableJson({status:incomplete?'unknown':'known',scope,groupBy,knownDamage,
  damage:incomplete?null:knownDamage,dps:incomplete?null:knownDamage/ledger.duration,
  unknownEventIds,incompleteEffectIds,rows,effects:ledger.effects});
}
