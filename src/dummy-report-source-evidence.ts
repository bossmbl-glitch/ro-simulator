/** Read-only view over the exact ledger that produced a report. No formula
 * evaluation, event reconstruction or attribution to individual card slots. */
import type {DamageEvent,DamageLedger} from './damage-event-ledger.ts';
export type ReportSourceLine={damage:number;primary:number;hits:number;activations:number};
export type ReportSourceRun={key:string;label:string;report:Record<string,ReportSourceLine>;allDps:number;primaryDps:number;ledger?:DamageLedger};
export type ReportSourceScope='all'|'primary';
type View={status:'ready';sources:readonly {source:string;events:readonly DamageEvent[];outcome:DamageLedger['effects'][number]|null}[]}|{status:'missing'|'mismatch'};
const near=(a:number,b:number)=>Number.isFinite(a)&&Number.isFinite(b)&&Math.abs(a-b)<=16*Number.EPSILON*Math.max(Math.abs(a),Math.abs(b));
export function reportSourceEvidence(run:ReportSourceRun,sources:readonly string[],scope:ReportSourceScope,provided?:DamageLedger):View{
 const ledger=provided??run.ledger;
 if(!ledger)return {status:'missing'};
 if(!sources.length||new Set(sources).size!==sources.length||!['all','primary'].includes(scope))return {status:'mismatch'};
 const rows=[];
 for(const source of sources){
  const line=run.report[source];
  // Account only leaf damage, never explanatory rollups. This is a strict
  // matching view; an incomplete or misaligned ledger isn't silently usable.
  const leaves=ledger.events.filter(e=>e.role==='damage'&&(e.effectId??'direct')===source);
  if(!line||leaves.some(e=>e.amount===null||e.versionId!==ledger.versionId)||
   !near(leaves.reduce((n,e)=>n+e.amount!,0),line.damage)||
   !near(leaves.filter(e=>e.targetId===ledger.mainTargetId).reduce((n,e)=>n+e.amount!,0),line.primary)||leaves.length!==line.hits)return {status:'mismatch'};
  rows.push({source,events:scope==='all'?leaves:leaves.filter(e=>e.targetId===ledger.mainTargetId),
   outcome:ledger.effects.find(e=>e.effectId===source)??null});
 }
 return {status:'ready',sources:rows};
}
