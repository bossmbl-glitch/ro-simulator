/** Five groups shown in the HANS V0.17.3 client announcement. */
export const groupLayers=([
 {name:'群聚',threshold:10,attackMultiplier:1.5},
 {name:'成群',threshold:100,attackMultiplier:2},
 {name:'大群',threshold:1000,attackMultiplier:2.5},
 {name:'軍團',threshold:10000,attackMultiplier:3},
 {name:'浪潮',threshold:100000,attackMultiplier:3.5}
] as const);
export function mergeLevel(population:number){
 if(!Number.isSafeInteger(population)||population<0)throw new RangeError('population');
 return groupLayers.filter(layer=>population>=layer.threshold).at(-1);
}
