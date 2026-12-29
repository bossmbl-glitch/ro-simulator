import {aggregateDamage,type DamageLedger} from './damage-event-ledger.ts';
import {traceDummyV2} from './dummy-v2-trace.ts';
import {dummyV2Sources} from './dummy-v2-report.ts';
import {canonicalJson} from './version-core.ts';

type Source=typeof dummyV2Sources[number];
type Pair=ReturnType<typeof traceDummyV2>['pair'];
export type DiagnosticRequest={pair:Pair;controls:Parameters<typeof traceDummyV2>[1]};
export type Diagnostics=ReturnType<typeof diagnoseV2>;
export type DiagnosticResponse={data:Diagnostics}|{error:'limit'|'invalid'};

function summarize(ledger:DamageLedger,run:Pair['jerry']){
 function scope(which:'all'|'main'){
  const grouped=aggregateDamage(ledger,'skill-effect',which);
  const field=which==='all'?'damage':'primary';
  // Keep the preview's exact source order for the total, not chronological float addition.
  const damage=dummyV2Sources.reduce((sum,key)=>sum+run.report[key][field],0);
  const groups=grouped.rows.map(row=>{
   const source=(row.effectId??'direct') as Source;
   if(row.skillId!=='rolling_cutter'||row.damage!==run.report[source][field])throw Error('Mismatched source');
   return {source,damage:row.damage,hits:row.eventIds.length};
  });
  return {damage,hits:groups.reduce((n,g)=>n+g.hits,0),groups,incomplete:grouped.status==='unknown'};
 }
 const events=ledger.events.map(event=>{
  if(event.role!=='damage'||event.amount===null)throw Error('Unexpected contribution');
  const substituted=event.formula?.trace?.substituted;
  return {id:event.id,time:event.time,target:Number(event.targetId.slice('target:'.length)),
   source:(event.effectId??'direct') as Source,damage:event.amount,
   ...(substituted===undefined?{}:{substituted}),
   ...(event.parentId===undefined?{}:{parentId:event.parentId})};
 });
 return {all:scope('all'),main:scope('main'),events};
}

// One opt-in replay of the confirmed scene. Discard both ledgers on any mismatch.
export function diagnoseV2({pair,controls}:DiagnosticRequest){
 const trace=traceDummyV2(pair.jerry.scene,controls);
 if(canonicalJson(trace.pair)!==canonicalJson(pair))throw Error('Different preview');
 return {jerry:summarize(trace.jerry,pair.jerry),reference:summarize(trace.reference,pair.reference)};
}
