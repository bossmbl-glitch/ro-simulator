import {aggregateDamage,type DamageLedger} from './damage-event-ledger.ts';

export type BattleSourceKey=Readonly<{skillId:string;effectId:string|null}>;
export type BattleSourceEvidence=BattleSourceKey&Readonly<{
 label:string;triggerCondition:string;status:'triggered'|'not-triggered'|'support-only'|'unknown'|'unsupported';
 /** Explicit originating activation ID keyed by the exact damage event ID.
  * Do not infer proc count from event times, hits or same-card slots. */
 activationByDamageEvent?:Readonly<Record<string,string>>;
 reason:string;
}>;
export type FullRoleCoverage=Readonly<{
 /** Required active skill/effect pairs, from exact equipped/learned data. */
 required:readonly BattleSourceKey[];
 sources:readonly BattleSourceEvidence[];
 /** Caller must certify that all learned/equipped damage-producing sources
  * are represented, not just those supported by the current model. */
 completeConfiguration:boolean;
}>;
export const battleSourceKey=(s:BattleSourceKey)=>JSON.stringify([s.skillId,s.effectId]);

export function fullRoleBattleReport(ledger:DamageLedger,coverage:FullRoleCoverage,scope:'all'|'main'='all'){
 const required=new Set(coverage.required.map(battleSourceKey));
 if(required.size!==coverage.required.length)throw Error('Repeated required battle source');
 const evidence=new Map<string,BattleSourceEvidence>();
 for(const entry of coverage.sources){
  const key=battleSourceKey(entry);
  if(evidence.has(key)||!entry.reason.trim()||!entry.label.trim())throw Error('Invalid source evidence');
  evidence.set(key,entry);
 }
 const aggregate=aggregateDamage(ledger,'skill-effect',scope);
 const all=aggregateDamage(ledger,'skill-effect','all');
 const allEvents=ledger.events.filter(e=>e.role==='damage');
 const eventIndex=new Map(allEvents.map(event=>[event.id,event]));
 const produced=new Set(allEvents.map(battleSourceKey));
 const errors:string[]=[];
 if(!coverage.completeConfiguration)errors.push('configuration-incomplete');
 for(const key of required){
  const entry=evidence.get(key);
  if(!entry||entry.status==='unknown'||entry.status==='unsupported'||!entry.triggerCondition.trim())errors.push('source:'+key);
 }
 for(const entry of coverage.sources){
  const key=battleSourceKey(entry);
  if(!required.has(key))errors.push('undeclared-source:'+key);
  if(entry.status==='unknown'||entry.status==='unsupported')errors.push('unresolved-source:'+key);
  for(const [id,activation] of Object.entries(entry.activationByDamageEvent??{})){
   const event=eventIndex.get(id);
   if(!event||battleSourceKey(event)!==key||!activation.trim())errors.push('invalid-activation:'+id);
  }
 }
 for(const event of allEvents){
  const key=battleSourceKey(event);
  const source=evidence.get(key);
  if(!required.has(key)||!source||source.status!=='triggered')errors.push('unbound-event:'+event.id);
  if(event.amount===null||!event.formula||event.formula.status!=='known'||!event.formula.trace)errors.push('unverified-calculation:'+event.id);
  if(!source?.activationByDamageEvent?.[event.id])errors.push('missing-activation:'+event.id);
 }
 for(const entry of coverage.sources){
  if(entry.status==='triggered'&&!produced.has(battleSourceKey(entry)))errors.push('triggered-without-accounting:'+battleSourceKey(entry));
 }
 if(all.status!=='known')errors.push('ledger-incomplete');
 const complete=errors.length===0;
 const rows=aggregate.rows.map(row=>{
  const source=evidence.get(battleSourceKey({skillId:row.skillId!,effectId:row.effectId}));
  const events=row.eventIds.map(id=>eventIndex.get(id)!).filter(Boolean);
  const activations=events.map(e=>source?.activationByDamageEvent?.[e.id]);
  const activationCount=events.length&&activations.every(Boolean)?new Set(activations).size:null;
  const detail={events,triggerCondition:source?.triggerCondition??null,reason:source?.reason??null,activationCount,hitCount:events.length,
   maxHit:events.some(e=>e.amount===null)?null:events.reduce((n,e)=>Math.max(n,e.amount??0),0)} as const;
  return {...row,label:source?.label??null,percentage:complete&&aggregate.knownDamage>0&&row.damage!==null?row.damage/aggregate.knownDamage*100:null,detail};
 });
 return {complete,errors:[...new Set(errors)],duration:ledger.duration,scope,
  damage:complete?aggregate.damage:null,dps:complete?aggregate.dps:null,knownDamage:aggregate.knownDamage,
  positiveSources:rows.filter(row=>row.damage!==null&&row.damage>0).length,rows,effects:ledger.effects} as const;
}
