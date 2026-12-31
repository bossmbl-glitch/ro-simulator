import {scheduleExactOldRogueStar,exactOldRogueStarDefinition,ROGUE_STAR_SOURCE,canScheduleRogueStar} from './exact-old-rogue-star-scheduler.ts';
import type {SharedDummyScene} from './dummy-preferences.ts';
type Input=Parameters<typeof scheduleExactOldRogueStar>[0];
export function hasRogueStarScheduledSkill(job:string,skill:string){return canScheduleRogueStar(job,skill);}
export function projectOldRogueStarDummy(i:{skill:string;job:string;scene:SharedDummyScene;panel:Input['panel'];timing:Input['timing'];advanced:boolean;includeOperands?:boolean}){
 const q=exactOldRogueStarDefinition(i.skill),{scene}=i;
 if(!q||!hasRogueStarScheduledSkill(i.job,i.skill)||!Number.isInteger(scene.targetCount)||scene.targetCount<1||scene.targetCount>12||!Number.isInteger(scene.targetsHit)||scene.targetsHit<1||scene.targetsHit>scene.targetCount)return null;
 const targets:Input['targets']=Array.from({length:q.kind==='single'?1:scene.targetCount},(_,n)=>({id:'target:'+n,category:n===0&&scene.primaryBoss?'boss':'normal',primary:n===0,undead:false}));
 const b:Input={version:'0.28.31',mainSha:ROGUE_STAR_SOURCE.mainSha,soulSha:ROGUE_STAR_SOURCE.soulSha,job:i.job,skill:i.skill,level:1,mode:scene.mode,duration:scene.duration,panel:i.panel,timing:i.timing,advanced:i.advanced,includeOperands:i.includeOperands,targets,casts:[],receipts:[],scenario:'unmodified-direct-midpoint',cb:1};
 const nominal=scheduleExactOldRogueStar(b);if(!nominal)return null;
 const dynamic=['flash','stars','random-ground','mask','periodic'].includes(q.kind)||['gravity_control','nova_explosion'].includes(i.skill)||i.skill==='raid'&&nominal.timing.cd<4-1e-7;
 if(dynamic)return {schedule:nominal,spatialUnknown:true};
 const casts:Input['casts']=nominal.nominalCasts.map(({cast})=>({cast,released:true,...(['single','anchored'].includes(q.kind)?{anchorId:'target:0'}:{})}));
 const pending=scheduleExactOldRogueStar({...b,casts});if(!pending)return null;
 const receipts:Input['receipts']=pending.ledger.flatMap(e=>e.event&&e.target?[{cast:e.cast,event:e.event,targetId:e.target,outcome:Number(e.target.split(':')[1])<scene.targetsHit?'hit' as const:'miss' as const,conditionMultiplier:1}]:[]);
 const schedule=scheduleExactOldRogueStar({...b,casts,receipts});
 return schedule?{schedule,spatialUnknown:false}:null;
}
