export const BOSS_DROP_FIELDS = [
 {id:'count',label:'敵人數量',threshold:3},
 {id:'damage',label:'敵人傷害',threshold:1.5},
 {id:'hp',label:'敵人 HP',threshold:2},
 {id:'speed',label:'敵方速度',threshold:1.5},
 {id:'event',label:'事件數量',threshold:2},
] as const;

export function calculateBossCardDrop(percentages:readonly number[],level:number,baseChance:number) {
 const rows = BOSS_DROP_FIELDS.map((field,index)=>{
  const multiple = percentages[index]/100;
  const bonus = 0.2*Math.min(1,(multiple-1)/(field.threshold-1));
  return {...field,multiple,bonus,excess:Math.max(1,multiple/field.threshold)};
 });
 const product = rows.reduce((value,row)=>value*row.multiple,level);
 const geometricMean = product ** (1/6);
 const base = rows.reduce((value,row)=>value+row.bonus,1);
 const excess = rows.reduce((value,row)=>value*row.excess,level);
 const normal = Math.min(20,base*excess**0.37);
 const band = product>10**6 ? 3 : product>5**6 ? 2 : 1;
 const boss = band===3 ? 50+25*Math.log2(geometricMean/10) :
  band===2 ? 20+30*Math.log2(geometricMean/5) : normal;
 const chance = Math.min(100,baseChance*boss);
 return {rows,geometricMean,base,excess,normal,band,boss,chance};
}
