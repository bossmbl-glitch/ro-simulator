import {scheduleExactOldMerchant,exactOldMerchantDefinition,OLD_MERCHANT_SOURCE} from './exact-old-merchant-scheduler.ts';
import type {SharedDummyScene} from './dummy-preferences.ts';
type Input=Parameters<typeof scheduleExactOldMerchant>[0];
const jobs=['merchant','blacksmith','alchemist','genetic','mechanic'];
export function hasMerchantScheduledSkill(job:string,skill:string){
 const q=exactOldMerchantDefinition(skill);return !!q&&jobs.includes(job)&&(q.owner==='merchant'||q.owner===job||q.owner==='blacksmith'&&job==='mechanic'||q.owner==='alchemist'&&job==='genetic');
}
export function projectOldMerchantDummy(input:{skill:string;job:string;scene:SharedDummyScene;panel:Input['panel'];timing:Input['timing'];advanced:boolean;includeOperands?:boolean}){
 const q=exactOldMerchantDefinition(input.skill),{scene}=input;
 if(!q||!hasMerchantScheduledSkill(input.job,input.skill)||!Number.isInteger(scene.targetCount)||scene.targetCount<1||scene.targetCount>12||!Number.isInteger(scene.targetsHit)||scene.targetsHit<1||scene.targetsHit>scene.targetCount)return null;
 const targets:Input['targets']=Array.from({length:scene.targetCount},(_,i)=>({id:'target:'+i,category:i===0&&scene.primaryBoss?'boss':'normal',undead:false,primary:i===0}));
 const b:Input={version:'0.28.31',mainSha:OLD_MERCHANT_SOURCE.mainSha,soulSha:OLD_MERCHANT_SOURCE.soulSha,level:1,skill:input.skill as Input['skill'],job:input.job as Input['job'],mode:scene.mode,duration:scene.duration,timing:input.timing,panel:input.panel,advanced:input.advanced,includeOperands:input.includeOperands,targets,scenario:'unmodified-direct-midpoint',cb:1,casts:[],receipts:[]};
 const nominal=scheduleExactOldMerchant(b);if(!nominal)return null;
 if(q.contact==='dynamic'||q.contact==='return')return {schedule:nominal,spatialUnknown:true};
 const casts:Input['casts']=nominal.nominalCasts.map(c=>({cast:c.cast,released:true}));
 // Isolate base damage: status changes do not persist into this hypothetical sample.
 const receipts:Input['receipts']=nominal.ledger.map(e=>({cast:e.cast,slot:e.slot,targetId:e.target??'target:0',outcome:Number((e.target??'target:0').split(':')[1])<scene.targetsHit?'hit':'miss',conditionMultiplier:1,markPct:0,zenyMarked:false,...(q.contact==='anchored'?{anchorId:'target:0'}:{})}));
 const schedule=scheduleExactOldMerchant({...b,casts,receipts});return schedule?{schedule,spatialUnknown:false}:null;
}
