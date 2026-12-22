/** Scheduled spawn time (seconds of run time) of each stage's intruder boss, from audited HANS client stage scripts. */
export const INTRUDER_AT:Readonly<Record<string,number>>={
 xmas:430,louyang:480,c2_abyss:480,c2_nif:480,c3_amatsu:480,c3_gefenia:480,c3_thor:480,c3_thanatos:480,c4_biolab3:480,c4f_dongzhi:480,c4f_newyear:480,c5_rift:480,c5f_frost:480,c5f_lunar:480,bd1_ma_lake:480,bd1_lava_b:480,bd1_marsh_b:480,bd1_relic_b:480,bd1_phant_b:480
};
export function intruderTime(stageId:string):string|null{
 const sec=INTRUDER_AT[stageId];
 return sec===undefined?null:Math.floor(sec/60)+':'+String(sec%60).padStart(2,'0');
}
export function intruderLabel(stageId:string):string{
 const time=intruderTime(stageId);
 return time?`闖入 Boss（約 ${time} 出現）`:'闖入 Boss';
}
