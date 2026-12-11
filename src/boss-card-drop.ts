import {bossDropFromSliders,DIFFICULTY_SLIDERS} from './discovery.ts';

export const BOSS_DROP_FIELDS = DIFFICULTY_SLIDERS
 .filter(spec=>spec.kind==='percent')
 .map(({key,label,om})=>({id:key,label,threshold:om}));

export function calculateBossCardDrop(percentages:readonly number[],level:number,baseChance:number) {
 const multiples = BOSS_DROP_FIELDS.map((_,index)=>Math.min(20,Math.max(1,Number(percentages[index])/100||1)));
 const tier = Math.min(20,Math.max(1,Number(level)||1));
 const {average:geometricMean,multiplier:boss,legacyMultiplier:normal,band} = bossDropFromSliders([...multiples,tier]);
 const rows = BOSS_DROP_FIELDS.map((field,index)=>{
  const multiple = multiples[index];
  const bonus = 0.2*Math.min(1,(multiple-1)/(field.threshold-1));
  return {...field,multiple,bonus,excess:Math.max(1,multiple/field.threshold)};
 });
 const base = rows.reduce((value,row)=>value+row.bonus,1);
 const excess = rows.reduce((value,row)=>value*row.excess,tier);
 const chance = Math.min(100,baseChance*boss);
 return {rows,geometricMean,base,excess,normal,band,boss,chance};
}
