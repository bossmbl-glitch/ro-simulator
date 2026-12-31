import {exactOldSpecialDefinition,OLD_SPECIAL_SOURCE,scheduleExactOldSpecial} from './exact-old-special-scheduler.ts';
import type {SharedDummyScene} from './dummy-preferences.ts';
type Input=Parameters<typeof scheduleExactOldSpecial>[0];
export function hasSpecialScheduledSkill(job:string,skill:string){
 const q=exactOldSpecialDefinition(skill);if(!q)return false;
 return q.owner===job||q.owner==='ninja'&&job==='kagerou_rank3'||q.owner==='gunslinger'&&job==='rebellion_rank3'||q.owner==='soul_linker'&&job==='soul_reaper';
}
export function projectOldSpecialDummy(i:{skill:string;job:string;scene:SharedDummyScene;panel:Input['panel'];timing:Input['timing'];advanced:boolean;includeOperands?:boolean}){
 const q=exactOldSpecialDefinition(i.skill),{scene}=i;
 if(!q||!hasSpecialScheduledSkill(i.job,i.skill)||!Number.isInteger(scene.targetCount)||scene.targetCount<1||scene.targetCount>12||!Number.isInteger(scene.targetsHit)||scene.targetsHit<1||scene.targetsHit>scene.targetCount)return null;
 const targets:Input['targets']=Array.from({length:q.contact==='single'?1:scene.targetCount},(_,n)=>({id:'target:'+n,category:n===0&&scene.primaryBoss?'boss':'normal',primary:n===0,undead:false}));
 const b:Input={version:'0.28.31',soulSha:OLD_SPECIAL_SOURCE.soulSha,mainSha:OLD_SPECIAL_SOURCE.mainSha,job:i.job as Input['job'],skill:i.skill as Input['skill'],level:1,mode:scene.mode,duration:scene.duration,panel:i.panel,timing:i.timing,advanced:i.advanced,includeOperands:i.includeOperands,targets,casts:[],receipts:[],scenario:'unmodified-direct-midpoint',cb:1};
 const nominal=scheduleExactOldSpecial(b);if(!nominal)return null;
 // Projectile contacts and repeated self/target conditions cannot be inferred from a nominal release.
 const unknown=['dynamic','return'].includes(q.contact)||['flaming_petals','spirit_charm','cross_slash','crimson_marker','hammer_of_god','espa','soul_curse','curse_explosion','soul_explosion'].includes(i.skill);
 if(unknown)return {schedule:nominal,spatialUnknown:true};
 const casts:Input['casts']=nominal.nominalCasts.map(({cast})=>({cast,released:true}));
 const pending=scheduleExactOldSpecial({...b,casts});if(!pending)return null;
 const receipts:Input['receipts']=pending.ledger.flatMap(e=> {
  // Single-target pending ledger intentionally has no target until a receipt supplies it.
  const target=e.target??(q.contact==='single'?'target:0':null);
  if(!target)return [];
  return [{cast:e.cast,slot:e.slot,targetId:target,outcome:Number(target.split(':')[1])<scene.targetsHit?'hit' as const:'miss' as const,conditionMultiplier:1,markPct:0,cursed:false,...(q.contact==='anchored'?{anchorId:'target:0'}:{})}];
 });
 const schedule=scheduleExactOldSpecial({...b,casts,receipts});
 return schedule?{schedule,spatialUnknown:false}:null;
}
