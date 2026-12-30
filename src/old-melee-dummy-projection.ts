import {scheduleExactOldMelee,exactOldMeleeDefinition,OLD_MELEE_SOURCE} from './exact-old-melee-scheduler.ts';
import type {SharedDummyScene} from './dummy-preferences.ts';
type Input=Parameters<typeof scheduleExactOldMelee>[0];
/** Hypothetical static dummy contacts explicitly constructed from chosen settings.
 * Single-skill ripper uses zero rolling stacks: no alternate skill is simulated.
 * Contact ordering is a model assumption, not a live receipt. */
export function projectOldMeleeDummy(input:{skill:string;job:string;scene:SharedDummyScene;panel:Input['panel'];timing:Omit<Input['timing'],'firstReadySeconds'>;advanced:boolean}){
 const q=exactOldMeleeDefinition(input.skill),{scene}=input;
 if(!q||!Number.isInteger(scene.targetCount)||scene.targetCount<1||scene.targetCount>12||!Number.isInteger(scene.targetsHit)||scene.targetsHit<1||scene.targetsHit>scene.targetCount)return null;
 const targets:Input['targets']=Array.from({length:scene.targetCount},(_,i)=>({id:'target:'+i,category:i===0&&scene.primaryBoss?'boss':'normal',undead:false,primary:i===0}));
 const base:Input={version:'0.28.31',mainSha:OLD_MELEE_SOURCE.mainSha,soulSha:OLD_MELEE_SOURCE.soulSha,skill:input.skill,job:input.job,level:1,mode:scene.mode,duration:scene.duration,timing:{...input.timing,firstReadySeconds:.4},panel:input.panel,targets,casts:[],receipts:[],scenario:'unmodified-direct-midpoint',cb:1,advanced:input.advanced};
 const nominal=scheduleExactOldMelee(base);if(!nominal)return null;
 const casts:Input['casts']=nominal.nominalCasts.map(({cast})=>({cast,released:true,...(q.contact==='blades'?{bladeAnchors:targets.slice(0,4).map(t=>t.id),rollingStacks:0}:q.contact==='single'||q.contact==='anchored'?{anchorId:'target:0'}:{})}));
 const receipts:Input['receipts']=nominal.nominalCasts.flatMap(({cast,release})=>{
  const c=casts[cast-1],slots=q.contact==='blades'?c.bladeAnchors!.length:q.slots;
  return Array.from({length:slots},(_,i)=>i+1).flatMap(slot=>{
   const time=release+q.delay+(slot-1)*q.gap;if(time>scene.duration+1e-7)return [];
   const anchor=q.contact==='blades'?c.bladeAnchors![slot-1]:c.anchorId;
   if(q.contact==='single')return [{cast,slot,targetId:anchor!,outcome:'hit' as const,conditionMultiplier:1}];
   const ordered=[...(anchor?[anchor]:[]),...targets.map(t=>t.id).filter(id=>id!==anchor)];
   const hits=new Set(ordered.slice(0,scene.targetsHit));
   return targets.map(t=>({cast,slot,targetId:t.id,outcome:hits.has(t.id)?'hit' as const:'miss' as const,conditionMultiplier:1}));
  });
 });
 const schedule=scheduleExactOldMelee({...base,casts,receipts});
 return schedule?{schedule,spatialUnknown:false,rollingStacks:input.skill==='cross_ripper_slasher'?0:null}:null;
}
export function hasMeleeScheduledSkill(job:string,skill:string){
 const q=exactOldMeleeDefinition(skill);if(!q)return false;
 const families:Record<string,string[]>={
 swordsman:['swordsman','knight','crusader','rune_knight','royal_guard'],knight:['knight','rune_knight'],thief:['thief','assassin','rogue','guillotine_cross','shadow_chaser'],assassin:['assassin','guillotine_cross'],guillotine_cross:['guillotine_cross'],rune_knight:['rune_knight'],monk:['monk','sura']};
 return families[q.owner]?.includes(job)??false;
}
