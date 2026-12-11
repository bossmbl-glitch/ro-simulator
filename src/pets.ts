import data from './data/hans-pets.json' with {type:'json'};
import statLabels from './data/hans-stat-labels.json' with {type:'json'};
import type {CardEffect} from './types.ts';

export const petData = data;
export type PetScaling = 'melee'|'ranged'|'magic';
const labels:Record<string,{label:string}> = statLabels;
const attributes=new Set(['str','agi','vit','int','dex','luk']);
const flat=new Set([...attributes,'maxHp','armor','atk','matk','extraProjectiles']);
const points=new Set(['haste','castHaste']);

// HANS Bk + CC[scaling] weights used by Dk(petId, job) for pet GS.
const BASE_WEIGHTS:Record<string,number>={
 damageMult:250,speedMult:120,areaMult:100,extraProjectiles:30,armor:4,damageReduction:250,
 maxHp:0.25,maxHpPct:180,regen:12,regenStill:6,regenMoving:6,regen5:2,lifesteal:300,
 discovery:80,dotDmg:80,critChance:150,pierceChance:60,critMult:50,doubleChance:150,flee:220,
 expMult:60,zenyMult:30,potionMult:20,bossUndeadMult:70,bossEliteMult:70,lowHpDamage:40,
 lowHpBleed:50,endureReduction:60,endureReflect:40,berserk:20,bleedLifesteal:50,petrifyChance:80,
 stunChance:120,revives:60,castHaste:60,haste:250,atk:0.3,matk:0.3,str:1,agi:1.5,vit:1.5,int:1,dex:1.5,luk:1.5,
};
const CLASS_WEIGHTS:Record<PetScaling,Record<string,number>>={
 melee:{atk:1.2,str:3,dex:1.5,reachMult:80,critChance:180,castHaste:40},
 ranged:{atk:1.2,dex:3,str:1,projSpeedMult:40,extraProjectiles:50,critChance:180,pierceChance:150,castHaste:40},
 magic:{matk:1.2,int:3,dex:2.5,atk:0.2,str:0.3,castHaste:180,critChance:180,doubleChance:40},
};

export function petMultiplier(lap:number,intimacy:number,accessory:boolean){
 const byLap=data.lapMultipliers[lap-1]??1;
 const bond=[...data.intimacy].reverse().find(row=>intimacy>=row.min)?.mult??data.intimacy[0].mult;
 return byLap*bond*(accessory?data.accessoryMultiplier:1);
}
export function petGsContribution(effects:readonly CardEffect[],multiplier:number,scaling:PetScaling):number{
 const weights={...BASE_WEIGHTS,...CLASS_WEIGHTS[scaling]};
 const base=effects.reduce((sum,effect)=>sum+(weights[effect.stat]??0)*effect.value,0);
 return Math.max(0,Math.round(base*multiplier));
}
export function petEffectText({stat,value}:CardEffect,multiplier:number){
 const scaled=value*multiplier;
 const unit=flat.has(stat)||points.has(stat)?'':stat.startsWith('regen')?' HP/s':'%';
 const number=attributes.has(stat)?Math.round(scaled):Number((scaled*(unit==='%'||points.has(stat)?100:1)).toFixed(3));
 return (labels[stat]?.label||stat)+' +'+number+unit;
}
