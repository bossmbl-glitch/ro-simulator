import legacy from './data/hans-job-balance-layers.json' with {type:'json'};
import boss from './data/hans-boss-skill-multipliers.json' with {type:'json'};
import recent from './data/hans-20261229-job-balance.json' with {type:'json'};
import {createVersionRegistry,resolveRule,type Evidence,type RuleCell} from './version-core.ts';
import {CURRENT_MODEL} from './equipment-comparison.ts';
import {currentJobId} from './retired-jobs.ts';
export const HANS_JOB_REFERENCE='hans:public-20261229-3bd9cc2d';
const oldEvidence:Evidence={reference:legacy.source.file,sourceVersion:legacy.version,confidence:'estimated',scope:'Legacy reference source in project; not full current JERRY runtime'};
const bossEvidence:Evidence={reference:boss.sha256,sourceVersion:boss.version,confidence:'estimated',scope:'Legacy HANS boss coefficient reference'};
const newEvidence:Evidence={reference:recent.source.sha256,sourceVersion:'HANS public SHA 2026-12-29 (semver unknown)',confidence:'verified',scope:'Exact static declared table, not verified JERRY or server/runtime behavior'};
type Table=Record<string,number|Record<string,number|number[]>>;
const modern=recent.tables as unknown as Record<string,Table>;
const oldTables={M:legacy.M,ER:legacy.ER,ES:legacy.ES,K:legacy.K,B:legacy.B,S:boss.jobs} as unknown as Record<string,Table>;
function entries(tables:Record<string,Table>,recent:boolean){
 const result:Record<string,RuleCell<number>>={};
 const set=(key:string,value:number,evidence:Evidence)=>{
  if(!Number.isFinite(value)||value<=0||Object.hasOwn(result,key))throw Error('Invalid or duplicate job rule');
  result[key]={status:'known',value,evidence};
 };
 for(const [layer,table] of Object.entries(tables)){
  const evidence=recent?newEvidence:layer==='S'?bossEvidence:oldEvidence;
  for(const [raw,entry] of Object.entries(table)){
   const job=currentJobId(raw);
   if(typeof entry==='number')set('job:'+job+':'+layer,entry,evidence);
   else for(const [skill,value] of Object.entries(entry)){
    if(Array.isArray(value)){set('job:'+job+':'+layer+':'+skill+':0',value[0],evidence);set('job:'+job+':'+layer+':'+skill+':1',value[1],evidence);}
    else set('job:'+job+':'+layer+':'+skill,value,evidence);
   }
  }
 }
 return result;
}
export const jobBalanceVersions=createVersionRegistry<number>([
 {id:CURRENT_MODEL,channel:'jerry-current',evidence:oldEvidence,entries:entries(oldTables,false)},
 {id:HANS_JOB_REFERENCE,channel:'hans-preview',evidence:newEvidence,entries:entries(modern,true)},
],CURRENT_MODEL);
export function jobBalanceRows(jobId:string){
 const id=currentJobId(jobId),prefix='job:'+id+':';
 const keys=new Set(['M','ER','ES'].map(layer=>prefix+layer));
 for(const snap of Object.values(jobBalanceVersions.snapshots))for(const key of Object.keys(snap.entries))if(key.startsWith(prefix))keys.add(key);
 return [...keys].sort((a,b)=>{
  const order=['M','ER','ES','K','B','S'],aLayer=a.split(':')[2],bLayer=b.split(':')[2];
  return order.indexOf(aLayer)-order.indexOf(bLayer)||a.localeCompare(b);
 }).map(key=>{
  const a=resolveRule(jobBalanceVersions,CURRENT_MODEL,key),b=resolveRule(jobBalanceVersions,HANS_JOB_REFERENCE,key);
  const left=a.status==='known'?a.value:null,right=b.status==='known'?b.value:null;
  return {key,label:key.slice(prefix.length),left,right,delta:left===null||right===null?null:right-left,oldSource:a.status==='known'?a.evidence.sourceVersion:null};
 });
}
export function soloTableChanges(){
 const keys=new Set(Object.values(jobBalanceVersions.snapshots).flatMap(s=>Object.keys(s.entries)).filter(k=>k.endsWith(':ES')));
 return [...keys].sort().map(key=>{
  const id=key.split(':')[1],row=jobBalanceRows(id).find(r=>r.key===key)!;
  return {id,...row};
 }).filter(row=>row.left!==row.right);
}
