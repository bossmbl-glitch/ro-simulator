import {attackPower,type JobTier} from './damage-formula.ts';
import {overflowCritDamage} from './combat-calculators.ts';
import v0260 from './data/hans-v0260.json' with {type:'json'};

export type LoadoutDamage = {
 kind:'melee'|'ranged'|'magic'; tier:JobTier; target:'boss'|'normal';
 atk:number; damage:number; crit:number; critDamage:number; canCrit:boolean;
};

export const damageStats = ['str','dex','int','luk','damageMult%','bossUndeadMult%','bossEliteMult%','critChance%','critMult%'] as const;

export function loadoutDamage(config:LoadoutDamage,stat:(key:string)=>number):number {
 // Inputs already include the character's stats and equipment without cards.
 // The allocated-stat reduction does not apply to these added card points.
 const atk = config.atk + (config.kind === 'melee' ? 3*stat('str')
  : config.kind === 'ranged' ? stat('str')+3*stat('dex') : 3*stat('int'));
 const factor = (bonus:number) => Math.max(0,1+bonus/100);
 const global = factor(config.damage+stat('damageMult%'));
 const target = config.target === 'boss' ? factor(stat('bossUndeadMult%'))*factor(stat('bossEliteMult%')) : 1;
 const luk = stat('luk');
 const crit = config.crit+stat('critChance%')+.3*luk;
 const criticalHit = 1.6+(config.critDamage+stat('critMult%')+luk*v0260.stats.lukCritDamage*100+overflowCritDamage(crit))/100;
 const averageCrit = config.canCrit ? 1+Math.min(100,Math.max(0,crit))/100*Math.max(0,criticalHit-1) : 1;
 return attackPower(atk,config.tier)*global*target*averageCrit;
}
