import type {DummyScenario} from './dummy-v2-engine.ts';
export type ObservedScene=Omit<DummyScenario,'direct'|'abilities'|'catalogIds'|'newer'|'burnMultiplier'>&{
 primaryNormal:number;primaryCritical:number;otherNormal:number;otherCritical:number;burnCrit:boolean;
};
const range=(n:number,min:number,max:number)=>typeof n==='number'&&Number.isFinite(n)&&n>=min&&n<=max;
// Frozen histories validate the original explicit inputs without invoking a newer model.
export function isObservedScene(value:unknown):value is ObservedScene {
 if(!value||typeof value!=='object'||Array.isArray(value))return false;
 const s=value as ObservedScene;
 const fields='duration gap targetCount targetsHit radius hurtGap crit critMultiplier dotBonus hpBonus incomingDamage playerHp primaryHp primaryBoss rawGearCardFlee playerMaxHp primaryNormal primaryCritical otherNormal otherCritical burnCrit'.split(' ');
 if(Object.keys(s).length!==fields.length||!fields.every(k=>Object.hasOwn(s,k)))return false;
 if(!range(s.duration,1,120)||!range(s.gap,.1,120)||
  !Number.isInteger(s.targetCount)||!range(s.targetCount,1,12)||!Number.isInteger(s.targetsHit)||!range(s.targetsHit,1,s.targetCount)||
  !range(s.radius,0,60)||!range(s.hurtGap,0,120)||!range(s.incomingDamage,0,1e30)||
  (s.hurtGap===0?s.incomingDamage!==0:s.incomingDamage<=0)||!range(s.playerHp,0,100)||!range(s.primaryHp,0,100)||
  !range(s.playerMaxHp,Number.MIN_VALUE,1e30)||!range(s.crit,0,2000)||!range(s.critMultiplier,Number.MIN_VALUE,1e6)||
  !range(s.dotBonus,-100,1e6)||!range(s.hpBonus,0,1e6)||!range(s.rawGearCardFlee,-1e6,1e6)||
  ![s.primaryNormal,s.primaryCritical,s.otherNormal,s.otherCritical].every(n=>range(n,0,1e30))||
  typeof s.primaryBoss!=='boolean'||typeof s.burnCrit!=='boolean')return false;
 // No impossible fabricated observed hits. A 0% crit chance may have zero crit value,
 // and a guaranteed critical may have zero normal value. Others are explicitly entered.
 if((s.crit<100&&s.primaryNormal<=0)||(s.crit>0&&s.primaryCritical<=0)||
  (s.targetsHit>1&&((s.crit<100&&s.otherNormal<=0)||(s.crit>0&&s.otherCritical<=0))))
  return false;
 return s.hurtGap===0||Math.floor((s.duration+1e-8)/s.hurtGap)<=14400;
}
