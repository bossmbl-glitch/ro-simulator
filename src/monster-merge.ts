/** Five groups shown in the HANS V0.17.3 client announcement. */
export const groupLayers=([
 {name:'群聚',threshold:10,attackMultiplier:1.5},
 {name:'成群',threshold:100,attackMultiplier:2},
 {name:'大群',threshold:1000,attackMultiplier:2.5},
 {name:'軍團',threshold:10000,attackMultiplier:3},
 {name:'浪潮',threshold:100000,attackMultiplier:3.5}
] as const);
/**
 * HANS RO_MM active monster count thresholds before merging kicks in.
 * 2026-12-10: Chapter 4 (incl. festival stages) 120／80.
 * V0.28.2 (ch4Re ^c[45](?:f|h[1-9])?_): Chapter 5 (incl. festival and Hero stages) uses the same 120／80.
 */
export const mergeThresholds={
 default:{normal:300,perf:150},
 chapter4:{normal:120,perf:80},
 chapter5:{normal:120,perf:80},
} as const;
/** Stage IDs matched by the V0.28.2 RO_MM reduced-threshold pattern. */
export const MERGE_REDUCED_STAGE_PATTERN=/^c[45](?:f|h[1-9])?_/;
export function mergeThresholdFor(stageId:string){
 if(!MERGE_REDUCED_STAGE_PATTERN.test(stageId))return mergeThresholds.default;
 return stageId.startsWith('c5')?mergeThresholds.chapter5:mergeThresholds.chapter4;
}
/** Per-monster HP of a merged group is floored so total HP never exceeds the original monsters' sum (RO_MM). */
export function mergedUnitHp(hpA:number,countA:number,hpB:number,countB:number){
 if(!Number.isFinite(hpA)||hpA<=0||!Number.isFinite(hpB)||hpB<=0||!Number.isSafeInteger(countA)||countA<1||!Number.isSafeInteger(countB)||countB<1)throw new RangeError('merge');
 return Math.max(1,Math.floor((hpA*countA+hpB*countB)/(countA+countB)));
}
export function mergeLevel(population:number){
 if(!Number.isSafeInteger(population)||population<0)throw new RangeError('population');
 return groupLayers.filter(layer=>population>=layer.threshold).at(-1);
}
