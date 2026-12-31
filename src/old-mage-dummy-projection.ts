import {scheduleExactOldMage,OLD_MAGE_SCHEDULER_SOURCE as source} from './exact-old-mage-scheduler.ts';
import type {SharedDummyScene} from './dummy-preferences.ts';
type SchedulerInput=Parameters<typeof scheduleExactOldMage>[0];
const skills=['lightning','firebolt','coldbolt','soul_strike','napalm','frost_diver','thunderstorm','fire_wall','sight'] as const;
const jobs=['mage','wizard','sage','warlock','sorcerer'] as const;
const isSkill=(s:string):s is SchedulerInput['skill']=>skills.includes(s as SchedulerInput['skill']);
const isJob=(j:string):j is SchedulerInput['job']=>jobs.includes(j as SchedulerInput['job']);
/** A hypothetical motionless dummy scenario, NOT an observed cast/hit receipt.
 * Scheduler's explicit event input is generated from selected target count.
 * No dynamic contact, status, critical, doublecast, or card hook is conjectured. */
export function projectOldMageDummy(input:{skill:string;job:string;scene:SharedDummyScene;panel:SchedulerInput['panel'];timing:SchedulerInput['timing'];advanced:boolean;includeOperands?:boolean}){
 if(!isSkill(input.skill)||!isJob(input.job))return null;
 const {scene}=input;
 if(!Number.isInteger(scene.targetCount)||scene.targetCount<1||scene.targetCount>12||!Number.isInteger(scene.targetsHit)||scene.targetsHit<1||scene.targetsHit>scene.targetCount)return null;
 const targets:SchedulerInput['targets']=Array.from({length:scene.targetCount},(_,i)=>({id:'target:'+i,category:i===0&&scene.primaryBoss?'boss':'normal',undead:false,role:i===0?'primary':'nearby'}));
 const base:SchedulerInput={version:'0.28.31',mainSha:source.mainSha,soulSha:source.soulSha,level:1,skill:input.skill,job:input.job,mode:scene.mode,duration:scene.duration,timing:input.timing,panel:input.panel,advanced:input.advanced,includeOperands:input.includeOperands,targets,scenario:'unmodified-direct-midpoint',cb:1,casts:[],receipts:[]};
 const schedule=scheduleExactOldMage(base);
 if(!schedule)return null;
 const dynamic=input.skill==='fire_wall'||input.skill==='sight';
 if(dynamic)return {schedule,spatialUnknown:true,assumption:'dynamic contacts not modeled' as const};
 const casts=schedule.nominalCasts.map(c=>({cast:c.cast,released:true as const}));
 const receipts:SchedulerInput['receipts']=schedule.ledger.flatMap(e=>{
  if(e.slot===null)return [];
  if(e.target!==null){
   const index=targets.findIndex(t=>t.id===e.target);
   if(index<0)return [];
   return [{cast:e.cast,slot:e.slot,targetId:e.target,outcome:index<scene.targetsHit?'hit' as const:'miss' as const,conditionMultiplier:1}];
  }
  if(input.skill==='coldbolt'&&e.slot===2&&scene.targetsHit<2)return []; // no second eligible target; no invented fallback
  const index=input.skill==='coldbolt'&&e.slot===2?1:0;
  return [{cast:e.cast,slot:e.slot,targetId:'target:'+index,outcome:'hit' as const,conditionMultiplier:1}];
 });
 const result=scheduleExactOldMage({...base,casts,receipts});
 return result?{schedule:result,spatialUnknown:false,assumption:'hypothetical static selected hits' as const}:null;
}
