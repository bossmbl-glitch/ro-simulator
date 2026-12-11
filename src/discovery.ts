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
export type DifficultySliderSpec={
 readonly key:'count'|'damage'|'hp'|'speed'|'events'|'tier';
 readonly label:string;
 readonly kind:'percent'|'level';
 readonly min:number;
 readonly max:number;
 readonly step:number;
 readonly om:number;
};
export const DIFFICULTY_SLIDERS:readonly DifficultySliderSpec[]=[
 {key:'count',label:'敵人數量',kind:'percent',min:100,max:2000,step:5,om:3},
 {key:'damage',label:'敵人傷害',kind:'percent',min:100,max:2000,step:5,om:1.5},
 {key:'hp',label:'敵人 HP',kind:'percent',min:100,max:2000,step:5,om:2},
 {key:'speed',label:'敵方速度',kind:'percent',min:100,max:2000,step:5,om:1.5},
 {key:'events',label:'事件數量',kind:'percent',min:100,max:2000,step:5,om:2},
 {key:'tier',label:'刷關等級',kind:'level',min:1,max:20,step:1,om:1},
];
export const BOSS_DROP_PRESETS:readonly {readonly label:string;readonly values:readonly number[]}[]=[
 {label:'全 100%',values:[1,1,1,1,1,1]},
 {label:'全 500%',values:[5,5,5,5,5,5]},
 {label:'全 1000%',values:[10,10,10,10,10,10]},
 {label:'全 2000%',values:[20,20,20,20,20,20]},
];
const clamp=(v:number,min:number,max:number)=>Math.max(min,Math.min(max,v));
const BASE_SLIDERS=DIFFICULTY_SLIDERS.slice(0,5);
export function sliderDisplayValue(mult:number,index:number):number{
 const spec=DIFFICULTY_SLIDERS[index];
 const safe=clamp(Number(mult)||1,1,20);
 return spec?.kind==='level'?Math.round(safe):Math.round(safe*100);
}
export function sliderMultiplierFromDisplay(display:number,index:number):number{
 const spec=DIFFICULTY_SLIDERS[index];
 if(!spec)return clamp(Number(display)||1,1,20);
 const clamped=clamp(Number.isFinite(display)?display:spec.min,spec.min,spec.max);
 if(spec.kind==='level')return Math.round(clamped);
 const snapped=Math.round((clamped-spec.min)/spec.step)*spec.step+spec.min;
 return clamp(snapped,spec.min,spec.max)/100;
}
export function averageDifficultyMultiple(percents:readonly number[]):number{
 const values=percents.map(v=>Math.max(100,Number.isFinite(v)?v:100)/100);
 if(!values.length)return 1;
 return Math.exp(values.reduce((sum,v)=>sum+Math.log(v),0)/values.length);
}
/** Exact HANS client RO_LCF.Bc curve for six difficulty sliders (1..20 scale; tier is Lv 1..20). */
export function bossDropFromSliders(multiples:readonly number[]):{
 average:number;
 band:1|2|3;
 multiplier:number;
 legacyMultiplier:number;
 chance:number;
 official:boolean;
}{
 const v=Array.from({length:6},(_,i)=>clamp(Number(multiples[i])||1,1,20));
 const product=v.reduce((prod,x)=>prod*x,1);
 const average=product**(1/6);
 const band=product>10**6?3:product>5**6?2:1;
 const base=1+BASE_SLIDERS.reduce((sum,spec,i)=>sum+(Math.min(v[i],spec.om)-1)/(spec.om-1),0)/5;
 const legacyMultiplier=Math.min(20,base*Math.pow(BASE_SLIDERS.reduce((prod,spec,i)=>prod*Math.max(1,v[i]/spec.om),v[5]),0.37));
 const multiplier=band===1
  ?legacyMultiplier
  :Math.max(legacyMultiplier,band===2
   ?20+30*Math.log(average/5)/Math.log(2)
   :Math.min(75,50+25*Math.log(average/10)/Math.log(2)));
 const chance=multiplier*.001;
 const official=BOSS_DROP_ANCHORS.some(([a,p])=>Math.abs(average-a)<1e-9&&Math.abs(chance-p)<1e-9);
 return {average,band,multiplier,legacyMultiplier,chance,official};
}
/** Single-value reference along equal sliders using the HANS client RO_LCF.Bc curve. */
export function bossDropChance(average:number):{chance:number;estimated:boolean;capped:boolean}{
 const x=Math.max(1,Number.isFinite(average)?average:1);
 const last=BOSS_DROP_ANCHORS[BOSS_DROP_ANCHORS.length-1];
 if(x>=last[0])return {chance:last[1],estimated:x>last[0],capped:x>last[0]};
 const exact=BOSS_DROP_ANCHORS.find(([a])=>Math.abs(a-x)<1e-9);
 if(exact)return {chance:exact[1],estimated:false,capped:false};
 const {chance}=bossDropFromSliders([x,x,x,x,x,x]);
 return {chance,estimated:true,capped:false};
}
