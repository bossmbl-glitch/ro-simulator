import type {CardOption} from './card-loadout.ts';
import type {SkillCatalog} from './skills.ts';
import {jobSkillReference} from './job-skill-reference.ts';
import {dummyCardAbility,simulateTrainingDummy,type DummyScenario,type DummySource} from './dummy-v2-engine.ts';
import {dummyV2Engine,dummyV2Sources,isDummyV2ReportSummary} from './dummy-v2-report.ts';
import {excludedEffects} from './dummy-v2-status.ts';
import {createDamageLedger,type DamageEvent,type EffectOutcome} from './damage-event-ledger.ts';
import {CURRENT_MODEL} from './equipment-comparison.ts';

export type ObservedScene=Omit<DummyScenario,'direct'|'abilities'|'catalogIds'|'newer'|'burnMultiplier'>&{
 primaryNormal:number;primaryCritical:number;otherNormal:number;otherCritical:number;burnCrit:boolean;
};
const range=(n:number,min:number,max:number)=>typeof n==='number'&&Number.isFinite(n)&&n>=min&&n<=max;
export function observedSkillOptions(catalog:SkillCatalog,job:string){
 const groups=jobSkillReference(catalog,job);
 return groups?.flatMap(group=>group.entries.flatMap(entry=>entry.skill&&!entry.skill.tags.includes('passive')?[entry.skill]:[]))??[];
}
/** Fixed observed direct inputs only. Does NOT infer learned skills, skill eligibility,
 * hit cadence, normal-vs-critical damage, signatures, or any real game rule. */
export function runObservedSkill(catalog:SkillCatalog,job:string,skillId:string,s:ObservedScene,cards:readonly CardOption[],cardStep:number,confirmed:boolean){
 if(confirmed!==true||!catalog.source?.sha256||!observedSkillOptions(catalog,job).some(skill=>skill.id===skillId))throw Error('Unconfirmed or unregistered skill');
 if(!Number.isSafeInteger(cardStep)||cardStep<=0||!range(s.duration,1,120)||!range(s.gap,.1,120)||
  !Number.isInteger(s.targetCount)||!range(s.targetCount,1,12)||!Number.isInteger(s.targetsHit)||!range(s.targetsHit,1,s.targetCount)||
  !range(s.radius,0,60)||!range(s.hurtGap,0,120)||!range(s.incomingDamage,0,1e30)||
  (s.hurtGap===0?s.incomingDamage!==0:s.incomingDamage<=0)||!range(s.playerHp,0,100)||!range(s.primaryHp,0,100)||
  !range(s.playerMaxHp,Number.MIN_VALUE,1e30)||!range(s.crit,0,2000)||!range(s.critMultiplier,Number.MIN_VALUE,1e6)||
  !range(s.dotBonus,-100,1e6)||!range(s.hpBonus,0,1e6)||!range(s.rawGearCardFlee,-1e6,1e6)||
  ![s.primaryNormal,s.primaryCritical,s.otherNormal,s.otherCritical].every(n=>range(n,0,1e30))||
  typeof s.primaryBoss!=='boolean'||typeof s.burnCrit!=='boolean')throw Error('Incomplete measured scene');
 // No impossible fabricated observed hits. A 0% crit chance may have zero crit value,
 // and a guaranteed critical may have zero normal value. Others are explicitly entered.
 if((s.crit<100&&s.primaryNormal<=0)||(s.crit>0&&s.primaryCritical<=0)||
  (s.targetsHit>1&&((s.crit<100&&s.otherNormal<=0)||(s.crit>0&&s.otherCritical<=0))))
  throw Error('Missing observed damage');
 const resolved=cards.map(card=>({card,id:card.card.id%cardStep,ability:dummyCardAbility(card,cardStep)}));
 const abilities=resolved.flatMap(r=>r.ability?[r.ability]:[]);
 const omitted=resolved.filter(r=>r.card.special.length&&!r.ability).map(r=>({id:r.card.key,name:r.card.name,...excludedEffects(r.id,r.card.special)}));
 const {primaryNormal,primaryCritical,otherNormal,otherCritical,burnCrit,...conditions}=s;
 const direct=(target:number,critical:boolean)=>target===0?(critical?primaryCritical:primaryNormal):(critical?otherCritical:otherNormal);
 function run(newer:boolean){
  const versionId='observed-skill-v2:'+CURRENT_MODEL+':'+(newer?'reference':'jerry');
  const events:DamageEvent[]=[];
  const evidence={reference:'Explicit observed direct inputs / existing v2 card effect model',sourceVersion:versionId,confidence:'estimated' as const,
   scope:'Fixed observed hit values and deterministic modeled events, not observed game DPS'};
  const report=simulateTrainingDummy({...conditions,abilities,catalogIds:resolved.map(r=>r.id),burnMultiplier:burnCrit?s.critMultiplier:1,newer,direct},
   (source,target,amount,time)=>{
    if(events.length>=20000)throw Error('Observed event limit exceeded');
    events.push({id:'event:'+events.length,versionId,time,targetId:'target:'+target,skillId,effectId:source==='direct'?null:source,
     role:'damage',amount,formula:null,evidence,reason:source==='direct'?'Confirmed direct hit input':'Existing v2 modeled card effect: '+source});
   });
  const allDps=dummyV2Sources.reduce((sum,id)=>sum+report[id].damage,0)/s.duration;
  const primaryDps=dummyV2Sources.reduce((sum,id)=>sum+report[id].primary,0)/s.duration;
  if(!isDummyV2ReportSummary({engine:dummyV2Engine,duration:s.duration,report,allDps,primaryDps}))throw Error('Invalid observed report');
  const sums=new Map<DummySource,{all:number;primary:number;hits:number}>(dummyV2Sources.map(id=>[id,{all:0,primary:0,hits:0}]));
  events.forEach(event=>{const line=sums.get((event.effectId??'direct') as DummySource)!;line.all+=event.amount!;if(event.targetId==='target:0')line.primary+=event.amount!;line.hits++;});
  for(const [id,line] of sums)if(line.all!==report[id].damage||line.primary!==report[id].primary||line.hits!==report[id].hits)throw Error('Incomplete observed trace');
  const outcomes:EffectOutcome[]=[];
  for(const id of dummyV2Sources){if(id==='direct'||!abilities.some(a=>a.effect===(id==='pillarBurn'?'pillar':id)))continue;
   outcomes.push({effectId:id,status:report[id].hits?'triggered':'unknown',reason:report[id].hits?'Positive modeled contribution':'No positive contribution; actual trigger condition unverified'});
  }
  for(const row of new Map(omitted.map(r=>[r.id,r])).values()){
   if(row.unknown)outcomes.push({effectId:'unmodeled:'+row.id,status:'unsupported',reason:'Card effect is not modeled'});
   if(row.support)outcomes.push({effectId:'support:'+row.id,status:'support-only',reason:'Card support action is not simulated as damage'});
  }
  return {report,allDps,primaryDps,ledger:createDamageLedger(versionId,s.duration,'target:0',events,outcomes)};
 }
 return {job,skillId,sourceSha:catalog.source.sha256,omitted,old:run(false),reference:run(true)};
}
