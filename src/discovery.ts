export const qualityNames=['普通','優良','稀有','史詩','傳說'] as const;
const weights=[55,25,13,6.6,1.5] as const;
// Additional Discovery is in percentage points; the minimum quality excludes lower tiers.
export function discoveryProbabilities(percent:number,minimum=0){
 const d=Math.max(0,Number.isFinite(percent)?percent:0)/100;
 const factor=1+d/(1+d);
 const min=Math.max(0,Math.min(4,Math.trunc(minimum)||0));
 const adjusted=weights.map((w,i)=>i<min?0:w*factor**i);
 const total=adjusted.reduce((sum,w)=>sum+w,0);
 return adjusted.map(w=>w/total);
}

/** Boss card / egg drop anchors announced by the in-game librarian: geometric mean of the six difficulty sliders → chance. */
export const BOSS_DROP_ANCHORS:readonly (readonly [number,number])[]=[[1,.001],[5,.02],[10,.05],[20,.075]];
export function averageDifficultyMultiple(percents:readonly number[]):number{
 const values=percents.map(v=>Math.max(100,Number.isFinite(v)?v:100)/100);
 if(!values.length)return 1;
 return Math.exp(values.reduce((sum,v)=>sum+Math.log(v),0)/values.length);
}
/** Only 1/5/10/20x are announced; values between them are a linear estimate, not an official figure. */
export function bossDropChance(average:number):{chance:number;estimated:boolean;capped:boolean}{
 const x=Math.max(1,Number.isFinite(average)?average:1);
 const last=BOSS_DROP_ANCHORS[BOSS_DROP_ANCHORS.length-1];
 if(x>=last[0])return {chance:last[1],estimated:x>last[0],capped:x>last[0]};
 const exact=BOSS_DROP_ANCHORS.find(([a])=>Math.abs(a-x)<1e-9);
 if(exact)return {chance:exact[1],estimated:false,capped:false};
 const index=BOSS_DROP_ANCHORS.findIndex(([a])=>a>x);
 const [x0,y0]=BOSS_DROP_ANCHORS[index-1],[x1,y1]=BOSS_DROP_ANCHORS[index];
 return {chance:y0+(y1-y0)*(x-x0)/(x1-x0),estimated:true,capped:false};
}
