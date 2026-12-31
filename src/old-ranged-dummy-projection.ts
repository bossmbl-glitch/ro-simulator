import {scheduleExactOldRanged,exactOldRangedDefinition,OLD_RANGED_SOURCE as source} from './exact-old-ranged-scheduler.ts';
import type {SharedDummyScene} from './dummy-preferences.ts';
type Input=Parameters<typeof scheduleExactOldRanged>[0];
const jobs=['archer','hunter','ranger','bard','minstrel'];
export function projectOldRangedDummy(input:{skill:string;job:string;scene:SharedDummyScene;panel:Input['panel'];timing:Input['timing'];advanced:boolean;includeOperands?:boolean}){
 const q=exactOldRangedDefinition(input.skill),{scene}=input;
 if(!q||!jobs.includes(input.job)||!Number.isInteger(scene.targetsHit)||scene.targetsHit<1||scene.targetsHit>scene.targetCount||!Number.isInteger(scene.targetCount)||scene.targetCount<1||scene.targetCount>12)return null;
 const targets:Input['targets']=Array.from({length:scene.targetCount},(_,i)=>({id:'target:'+i,category:i===0&&scene.primaryBoss?'boss':'normal',undead:false,primary:i===0}));
 const base:Input={version:'0.28.31',mainSha:source.mainSha,soulSha:source.soulSha,level:1,skill:input.skill as Input['skill'],job:input.job as Input['job'],mode:scene.mode,duration:scene.duration,timing:input.timing,panel:input.panel,advanced:input.advanced,includeOperands:input.includeOperands,targets,scenario:'unmodified-direct-midpoint',cb:1,casts:[],receipts:[]};
 const nominal=scheduleExactOldRanged(base);if(!nominal)return null;
 if(q.contact==='dynamic')return {schedule:nominal,spatialUnknown:true};
 const receipts:Input['receipts']=nominal.ledger.flatMap(e=>{
  if(e.slot===null)return [];
  const targetId=e.target??'target:0';
  const index=targets.findIndex(t=>t.id===targetId);
  return [{cast:e.cast,slot:e.slot,targetId,outcome:index<scene.targetsHit?'hit' as const:'miss' as const,conditionMultiplier:1,...(q.contact==='anchored'?{anchorId:'target:0'}:{})}];
 });
 const schedule=scheduleExactOldRanged({...base,casts:nominal.nominalCasts.map(c=>({cast:c.cast,released:true as const})),receipts});
 return schedule?{schedule,spatialUnknown:false}:null;
}
