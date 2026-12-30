import {compareGameVersions,releaseCardEvidence,type ReleaseBundle} from './game-release-data.ts';

export type ReleaseEffectMode='ordinary'|'world-boss'|'pvp';
export type ReleaseEffectInput={cardId:number;rankIndex:number;copies:number;mode:ReleaseEffectMode;hpBonusPercent?:number;hpLossLastFiveSecondsPercent?:number};
export type ReleaseEffectResult={status:'known';referenceOnly:true;description:string;rows:readonly {label:string;value:number;unit:'%'|'×'|'次'}[];note:string}|{status:'unknown';reason:string};
const ids=[4699,4700,4705,4706,4707] as const;
const finite=(x:unknown):x is number=>typeof x==='number'&&Number.isFinite(x)&&x>=0&&x<=1e9;
const positive=(x:unknown):x is number=>finite(x)&&x>0;
export function hasReleaseCardCalculation(version:string,bundle:ReleaseBundle,id:number){
 return compareGameVersions(version,'0.35.0')>=0&&(ids as readonly number[]).includes(id)&&releaseCardEvidence(bundle,String(id)).levels.length>0;
}
/** An isolated reference calculation from a selected HANS snapshot.
 * Inputs name the exact source rank, homogeneous hypothetical copies and
 * explicit operands. This does not create events or alter a role/DPS/GS. */
export function releaseCardEffectExample(version:string,bundle:ReleaseBundle,input:ReleaseEffectInput):ReleaseEffectResult{
 const unknown=(reason:string):ReleaseEffectResult=>({status:'unknown',reason});
 const {cardId,rankIndex,copies,mode}=input;
 if(!hasReleaseCardCalculation(version,bundle,cardId))return unknown('此節點沒有已核對的獨立特效試算規則');
 if(!Number.isSafeInteger(rankIndex)||rankIndex<1||!Number.isSafeInteger(copies)||copies<1||copies>100||!['ordinary','world-boss','pvp'].includes(mode))return unknown('請選有效登錄階、張數（1～100）與戰鬥模式');
 const e=releaseCardEvidence(bundle,String(cardId)),p=e.levels[rankIndex-1];
 const description=e.special[rankIndex-1];
 if(!p||typeof p!=='object'||Array.isArray(p)||!description)return unknown('缺此精確登錄階參數或對應規則，不以其他階代替');
 const params=p as Record<string,unknown>;
 const known=(rows:Extract<ReleaseEffectResult,{status:'known'}>['rows'],note:string):ReleaseEffectResult=>({status:'known',referenceOnly:true,description,rows,note});
 switch(cardId){
  case 4699:{
   const chance=params.chance;
   if(!finite(chance)||chance>1)return unknown('暴擊重置機率來源不符');
   return known([{label:'每次暴擊的冷卻重置機率',value:mode==='pvp'?0:Math.min(1,chance*copies)*100,unit:'%'}],
    mode==='pvp'?'PvP、公會戰、主戰場、攻城不生效。':'需要實際暴擊與該技能冷卻事件；不表示每秒重置次數、不預測額外施放或總傷害。');
  }
  case 4700:{
   const {step,per}=params,hp=input.hpBonusPercent;
   if(!positive(step)||!finite(per)||!finite(hp))return unknown('需提供最大 HP 加成百分比及已核對數值');
   const steps=hp/(step*100);
   if(Math.abs(steps-Math.round(steps))>1e-8)return unknown('來源未確認不足一個 HP 加成段的計算方式；請使用整段加成試算（例如 200%）');
   const bonus=Math.round(steps)*per*copies*(mode==='pvp'?.5:1);
   return known([{label:'所有傷害額外加成',value:bonus*100,unit:'%'}],
    '依來源每一整段最大 HP 加成與同階張數計算；世界王不減半，PvP 類減半。增傷如何與其他來源結算未確認，不計入 DPS。');
  }
  case 4705:{
   const {per,win}=params,loss=input.hpLossLastFiveSecondsPercent;
   if(!finite(per)||win!==5||!finite(loss))return unknown('需提供最近 5 秒實際累計損失的最大 HP 百分比');
   if(!Number.isInteger(loss))return unknown('來源未確認不足 1% 最大 HP 損失的計算方式；請輸入整數百分比');
   return known([{label:'最近 5 秒 HP 損失所給傷害加成',value:loss*per*copies*(mode==='pvp'?.5:1)*100,unit:'%'}],
    '僅使用明確輸入的實際 HP 損失總額；不會自行產生受擊或假定虧血頻率，不計入 DPS。');
  }
  case 4706:{
   const {cdx,cdK,cost,costN}=params;
   if(!positive(cdx)||cdx>1||!positive(cdK)||cdK>1||!finite(cost)||!finite(costN)||cost+costN*(copies-1)>1)return unknown('冷卻或 HP 成本來源／張數超出可核對範圍');
   return known([{label:'所有技能冷卻倍率',value:cdx*cdK**(copies-1),unit:'×'},{label:'每次施放的目前 HP 成本',value:(cost+costN*(copies-1))*100,unit:'%'}],
    '扣目前 HP 且不致死；不自動產生施放或 HP 事件，其他冷卻來源如何同時計入仍待核對。');
  }
  case 4707:{
   const chance=params.chance;
   if(!finite(chance)||chance>1)return unknown('額外普攻來源參數不符');
   const extra=chance*copies,guaranteed=Math.floor(extra+1e-10),residual=Math.max(0,extra-guaranteed);
   return known([{label:'每次普攻保底額外命中',value:guaranteed,unit:'次'},{label:'再多一次命中的機率',value:residual*100,unit:'%'}],
    '每一下額外命中為原普攻 100% 傷害，不再連打；仍需實際普攻事件，未推算技能／卡片連鎖與總傷害。');
  }
  default:return unknown('此卡效果尚無獨立試算');
 }
}

const hellIds=['hell_dragon','hell_crimson','hell_abyss'] as const;
const isRecord=(v:unknown):v is Record<string,unknown>=>!!v&&typeof v==='object'&&!Array.isArray(v);
export type HellSetId=typeof hellIds[number];
export type HellSetCounts=Readonly<Record<HellSetId,number>>;
export type HellSetResult={status:'known';referenceOnly:true;bonuses:readonly {name:string;raw:number;applied:number;cap:number;unit:string}[];description:string}|{status:'unknown';reason:string};
function parseBonus(s:unknown){if(typeof s!=='string')return null;const match=/^(.+?)\s*\+(\d+(?:\.\d+)?)(%?)$/.exec(s);return match?{name:match[1],value:Number(match[2]),unit:match[3]}:null;}
/** Independent reference of the three verified H5 sets. Counts must be
 * distinct-slot, qualifying H5/converted pieces as assumed by caller.
 * Actual drop eligibility or current role's inventory is not inferred. */
export function releaseHellSetBonusExample(version:string,bundle:ReleaseBundle,counts:HellSetCounts):HellSetResult{
 const unknown=(reason:string):HellSetResult=>({status:'unknown',reason});
 if(compareGameVersions(version,'0.34.0')<0)return unknown('此節點尚無地獄套裝規則');
 const source=bundle['src/data/hans-gear-sets.json'];
 if(!isRecord(source)||!Array.isArray(source.sets)||!Array.isArray(source.hellCap))return unknown('此節點地獄套裝資料未核對');
 if(Object.keys(counts).length!==3||hellIds.some(id=>!Number.isSafeInteger(counts[id])||counts[id]<0||counts[id]>6)||hellIds.reduce((sum,id)=>sum+counts[id],0)>6)return unknown('請輸入三套各自符合地獄Ⅴ條件的件數，合計最多六個不同裝備部位');
 const caps=new Map<string,{name:string;value:number;unit:string}>();
 for(const line of source.hellCap){const parsed=parseBonus(line);if(!parsed||caps.has(parsed.name+parsed.unit))return unknown('來源套裝上限未核對');caps.set(parsed.name+parsed.unit,parsed);}
 const totals=new Map<string,number>();
 for(const id of hellIds){
  const set=source.sets.find(s=>isRecord(s)&&s.id===id);
  if(!isRecord(set)||set.needH5!==true||!Array.isArray(set.bonuses)||set.bonuses.length!==3||!Array.isArray(set.pieces)||set.pieces.length!==6)return unknown('缺完整地獄Ⅴ套裝與套裝門檻');
  const tiers=new Set<number>();
  for(const b of set.bonuses){
   if(!isRecord(b)||typeof b.pieces!=='number'||![2,4,6].includes(b.pieces)||tiers.has(b.pieces)||!Array.isArray(b.effects))return unknown('地獄Ⅴ套裝門檻未核對');
   tiers.add(b.pieces);
   for(const line of b.effects){
    const parsed=parseBonus(line);if(!parsed||!caps.has(parsed.name+parsed.unit))return unknown('遇到未核對的套裝屬性');
    if(counts[id]>=b.pieces){const k=parsed.name+parsed.unit;totals.set(k,(totals.get(k)??0)+parsed.value);}
   }
  }
 }
 return {status:'known',referenceOnly:true,bonuses:[...caps].map(([k,cap])=>{const raw=totals.get(k)??0;return {name:cap.name,raw,applied:Math.min(raw,cap.value),cap:cap.value,unit:cap.unit};}),
  description:'僅按所選版本來源的 2／4／6 件加成合計，三套共享上限。假設已符合地獄Ⅴ掉落或兌換之資格且無重複部位；不變更角色能力或完整傷害公式。'};
}
