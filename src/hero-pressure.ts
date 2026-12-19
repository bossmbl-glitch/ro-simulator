import hero from './data/hans-hero.json' with {type:'json'};

const {pressure:p,ultimate,quality}=hero.plus;
export const heroTiers=[1,2,3] as const;

// RO_HEROPLUS 以壓力 0 為基準。品質係數為加法，精英間隔逐級相乘。
export const pressureRows=Array.from({length:p.max+1},(_,level)=>({
 level,
 hp:1+p.hp*level,
 bossDamage:1+p.bossDmg*level,
 eliteInterval:p.elite**level,
 extraMid:level>=p.midAt,
 tiers:heroTiers.map(tier=>{
  const u=ultimate[tier];
  return {
   quality:quality[tier-1]+p.qf*level,
   warning:Math.max(Math.min(u.warn,p.warnMin),u.warn-p.warn*level),
  };
 }),
}));
