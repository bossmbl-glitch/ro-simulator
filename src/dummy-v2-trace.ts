import {createDamageLedger,type DamageEvent} from './damage-event-ledger.ts';
import {captureDummyV2,captureDummyV2Run} from './dummy-v2-adapter.ts';
import {previewEngine,type previewDummyV2} from './dummy-v2-engine.ts';
import {dummyV2Sources} from './dummy-v2-report.ts';
import type {V2Run} from './dummy-v2-scene.ts';
import {hitMultiplierFormula,uncapturedFormulaReason,v2DirectFormula} from './dummy-v2-event-formula.ts';

// Optional in-memory diagnostics only. Preserve the engine's accumulation order, even
// when pending per-target ticks and independent timers are drained out of time order.
function ledger(run:V2Run,versionId:string,events:DamageEvent[],directFlags:Map<string,boolean>){
 const sums=new Map(dummyV2Sources.map(source=>[source,{damage:0,primary:0,hits:0}]));
 for(const event of events){
  const line=sums.get((event.effectId??'direct') as typeof dummyV2Sources[number])!;
  line.damage+=event.amount!;
  if(event.targetId==='target:0')line.primary+=event.amount!;
  line.hits++;
 }
 for(const [source,line] of sums){
  const original=run.report[source];
  if(line.damage!==original.damage||line.primary!==original.primary||line.hits!==original.hits)
   throw Error('Incomplete v2 damage trace');
 }
 const unsupported=[...new Set(run.scene.unmodeledCards)].map(name=>({
  effectId:'unmodeled:'+name,status:'unsupported' as const,reason:'Unmodeled card in the captured scene',
 }));
 const enriched=events.map(event=>{
  const critical=directFlags.get(event.id);
  if(event.effectId!==null)return event;
  if(critical===undefined)throw Error('Missing actual direct critical flag');
  return {...event,formula:v2DirectFormula(versionId,event.amount!,run,Number(event.targetId.slice('target:'.length)),critical),
   reason:'Recorded positive damage contribution: direct (frozen model operands recorded)'};
 });
 return createDamageLedger(versionId,run.scene.duration,'target:0',enriched,unsupported);
}

function traceCollector(scene:Parameters<typeof previewDummyV2>[0]){
 const events:{jerry:DamageEvent[];reference:DamageEvent[]}={jerry:[],reference:[]};
 const directFlags={jerry:new Map<string,boolean>(),reference:new Map<string,boolean>()};
 const prefix=previewEngine.engine+':'+scene.modelId+':';
 const engine={...previewEngine,simulateTrainingDummy(s:Parameters<typeof previewEngine.simulateTrainingDummy>[0]){
  const model=s.newer?'reference':'jerry',versionId=prefix+model;
  const rows=events[model];
  const evidence={reference:'dummy-v2-engine.ts:deal',sourceVersion:versionId,confidence:'estimated' as const,
   scope:'Model contribution only. Ifrit refresh is unverified.'};
  return previewEngine.simulateTrainingDummy(s,(source,target,amount,time,observation)=>{
   // Keep optional diagnostics bounded. Never return a truncated ledger as complete.
   if(rows.length>=20000)throw Error('V2 trace event limit exceeded');
   const id=model+':'+observation.ordinal;
   if(source==='direct'&&observation.calculation?.kind==='direct')directFlags[model].set(id,observation.calculation.critical);
   const formula=hitMultiplierFormula(versionId,source,amount,observation.calculation);
   rows.push({id,versionId,time,targetId:'target:'+target,skillId:'rolling_cutter',
    ...(observation.parentOrdinal===undefined?{}:{parentId:model+':'+observation.parentOrdinal}),
    effectId:source==='direct'?null:source,role:'damage',amount,formula,evidence,
    reason:'Recorded positive damage contribution: '+source+
     (formula?' (model operands recorded)':uncapturedFormulaReason(source))});
  });
 }};
 return {engine,read:(run:V2Run,model:'jerry'|'reference')=>ledger(run,prefix+model,events[model],directFlags[model])};
}
export function traceDummyV2(...[scene,controls]:Parameters<typeof previewDummyV2>){
 const collector=traceCollector(scene),pair=captureDummyV2(collector.engine,scene,controls);
 return Object.freeze({pair,jerry:collector.read(pair.jerry,'jerry'),reference:collector.read(pair.reference,'reference')});
}
export function traceDummyV2Run(scene:Parameters<typeof previewDummyV2>[0],controls:Parameters<typeof previewDummyV2>[1],model:'jerry'|'reference'){
 const collector=traceCollector(scene),run=captureDummyV2Run(collector.engine,scene,controls,model);
 return Object.freeze({run,ledger:collector.read(run,model)});
}
