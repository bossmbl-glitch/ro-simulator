import {scheduleExactOldPriestMonk,exactOldPriestMonkDefinition,PRIEST_MONK_SOURCE,canSchedulePriestMonk} from './exact-old-priest-monk-scheduler.ts';
import type {SharedDummyScene} from './dummy-preferences.ts';
type Input=Parameters<typeof scheduleExactOldPriestMonk>[0];
export function hasPriestMonkScheduledSkill(job:string,skill:string){return skill!=='holy_smite'&&canSchedulePriestMonk(job,skill)}
export function projectOldPriestMonkDummy(i:{skill:string;job:string;scene:SharedDummyScene;panel:Input['panel'];timing:Input['timing'];advanced:boolean;includeOperands?:boolean}){
 const q=exactOldPriestMonkDefinition(i.skill),{scene}=i;if(!q||!hasPriestMonkScheduledSkill(i.job,i.skill))return null;
 if(!Number.isInteger(scene.targetsHit)||scene.targetsHit<1||scene.targetsHit>scene.targetCount||!Number.isInteger(scene.targetCount)||scene.targetCount<1||scene.targetCount>12)return null;
 const targets:Input['targets']=Array.from({length:q.kind==='single'?1:scene.targetCount},(_,n)=>({id:'target:'+n,category:n===0&&scene.primaryBoss?'boss':'normal',primary:n===0,undead:false}));
 const b:Input={version:'0.28.31',mainSha:PRIEST_MONK_SOURCE.mainSha,soulSha:PRIEST_MONK_SOURCE.soulSha,job:i.job,skill:i.skill,level:1,mode:scene.mode,duration:scene.duration,panel:i.panel,timing:i.timing,advanced:i.advanced,includeOperands:i.includeOperands,targets,casts:[],receipts:[],contactMode:'explicit-receipts',scenario:'unmodified-direct-midpoint',cb:1};
 const nominal=scheduleExactOldPriestMonk(b);if(!nominal)return null;
 // Repeated self-mark would need independently resolved multipliers; avoid pretending complete.
 if(q.mark>nominal.timing.cycle+1e-7)return {schedule:nominal,spatialUnknown:true};
 const casts:Input['casts']=nominal.nominalCasts.map(({cast})=>({cast,released:true}));
 const receipts:Input['receipts']=nominal.ledger.map(e=>({cast:e.cast,slot:e.slot,targetId:e.target,outcome:Number(e.target.split(':')[1])<scene.targetsHit?'hit':'miss',conditionMultiplier:1}));
 const schedule=scheduleExactOldPriestMonk({...b,casts,receipts});return schedule?{schedule,spatialUnknown:false}:null;
}
