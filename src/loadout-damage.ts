import {attackPower,type JobTier} from './damage-formula.ts';
import {overflowCritDamage} from './combat-calculators.ts';
import v0260 from './data/hans-v0260.json' with {type:'json'};
import jobBalance from './data/hans-job-balance-layers.json' with {type:'json'};

export type LoadoutDamage = {
 kind:'melee'|'ranged'|'magic'; tier:JobTier; target:'boss'|'normal';
 atk:number; damage:number; vit?:number; jobFactor?:number; bossElite?:number; bossUndead?:number; crit:number; critDamage:number; canCrit:boolean; marked?:boolean; burning?:boolean; linkedTargets?:number;
};

export const baseCriticalMultiplier = 1.6;

export const damageStats = ['str','dex','int','luk','vit','damageMult%','bossUndeadMult%','bossEliteMult%','critChance%','critMult%'] as const;

// HANS RO_STBA multiplies the accumulated damage multiplier by 1 + 0.002 × VIT.
export const vitDamageMultiplier = (vit:number)=>1+Math.max(0,vit)*v0260.stats.vitDamagePct/100;
const jobFactors:Readonly<Partial<Record<string,number>>> = jobBalance.M;
export const characterJobDamageFactor = (job:string)=>jobFactors[job] ?? 1;

export function loadoutAttack(config:LoadoutDamage,stat:(key:string)=>number):number {
 // Inputs already include the character's stats and equipment without cards.
 // The allocated-stat reduction does not apply to these added card points.
 return Math.max(0,config.atk + (config.kind === 'melee' ? 3*stat('str')
  : config.kind === 'ranged' ? stat('str')+3*stat('dex') : 3*stat('int')));
}

export function loadoutDamage(config:LoadoutDamage,stat:(key:string)=>number):number {
 const atk = loadoutAttack(config,stat);
 const factor = (bonus:number) => Math.max(0,1+bonus/100);
 const vit = config.vit ?? 0;
 const baseDamage = (1+config.damage/100)/vitDamageMultiplier(vit);
 const global = config.vit===undefined ? factor(config.damage+stat('damageMult%'))
  : Math.max(0,baseDamage+stat('damageMult%')/100)*vitDamageMultiplier(vit+stat('vit'));
 const target = config.target === 'boss' ? factor((config.bossUndead ?? 0)+stat('bossUndeadMult%'))*factor((config.bossElite ?? 0)+stat('bossEliteMult%')) : 1;
 const luk = stat('luk');
 const crit = config.crit+stat('critChance%')+.3*luk;
 const criticalHit = baseCriticalMultiplier+(config.critDamage+stat('critMult%')+luk*v0260.stats.lukCritDamage*100+overflowCritDamage(crit))/100;
 const averageCrit = config.canCrit ? 1+Math.min(100,Math.max(0,crit))/100*Math.max(0,criticalHit-1) : 1;
 const abilities = modeledAbilityFactors(config,stat).reduce((product,{factor})=>product*factor,1);
 return attackPower(atk,config.tier)*global*(config.jobFactor ?? 1)*target*averageCrit*abilities;
}

// Use the strongest modeled instance per mechanic. Replaying the same trigger
// on multiple copies has not been verified for these scenarios.
export const damageAbilityStats = ['nightmareMark','nightmareSetMark','nightmarePartner','burningHit','linkedHit1','linkedHit2','linkedHit3','linkedHit4'] as const;
export function isDamageAbilityStat(key:string):boolean {
 return (damageAbilityStats as readonly string[]).includes(key);
}

export function damageAbilityValues(id:number,params:Record<string,number>|undefined):ReadonlyMap<string,number> {
 if (id===4407) return new Map([['nightmarePartner',1]]);
 if (!params) return new Map();
 if (id===4485) return new Map([['nightmareMark',params.dmg],['nightmareSetMark',params.setDmg]]);
 if (id===4276) return new Map([['burningHit',params.burn]]);
 if (id===4374 || id===4972) return new Map([1,2,3,4].map(count=>
  ['linkedHit'+count,Math.min(count,Math.max(0,params.n-1))*params.pct]));
 return new Map();
}

export function modeledAbilityFactors(config:LoadoutDamage,stat:(key:string)=>number) {
 const mark = config.target === 'boss' && config.marked
  ? stat('nightmarePartner') > 0 ? Math.max(stat('nightmareSetMark'),stat('nightmareMark')) : stat('nightmareMark') : 0;
 const burn = config.burning ? stat('burningHit') : 0;
 const link = config.linkedTargets ? stat('linkedHit'+config.linkedTargets) : 0;
 return [
  {name:'夢魘標記',factor:1+mark},
  {name:'死靈騎士對燃燒目標增傷',factor:1+burn},
  {name:'貝思波能量線轉移傷害',factor:1+link},
 ];
}
