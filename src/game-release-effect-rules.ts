import {compareGameVersions,releaseCardEvidence,type ReleaseBundle} from './game-release-data.ts';

export type ReleaseEffectMode='ordinary'|'world-boss'|'pvp';
export type ReleaseEffectInput={cardId:number;rankIndex:number;copies:number;mode:ReleaseEffectMode;hpBonusPercent?:number;hpLossLastFiveSecondsPercent?:number};
export type ReleaseEffectResult={status:'known';referenceOnly:true;description:string;rows:readonly {label:string;value:number;unit:'%'|'×'|'次'|'秒'|'個'|'公尺'|'傷害'|'HP'}[];note:string}|{status:'unknown';reason:string};
const ids=[4693,4694,4695,4696,4697,4698,4699,4700,4701,4702,4703,4704,4705,4706,4707,4708] as const;
const finite=(x:unknown):x is number=>typeof x==='number'&&Number.isFinite(x)&&x>=0&&x<=1e9;
const positive=(x:unknown):x is number=>finite(x)&&x>0;
export function hasReleaseCardCalculation(version:string,bundle:ReleaseBundle,id:number){
 return compareGameVersions(version,'0.35.0')>=0&&compareGameVersions(version,'0.38.0')<=0&&(ids as readonly number[]).includes(id)&&releaseCardEvidence(bundle,String(id)).levels.length>0;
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
 const description=e.special[rankIndex-1]??(cardId===4698?e.descriptions[rankIndex-1]:undefined);
 if(!p||typeof p!=='object'||Array.isArray(p)||!description)return unknown('缺此精確登錄階參數或對應規則，不以其他階代替');
 const params=p as Record<string,unknown>;
 const known=(rows:Extract<ReleaseEffectResult,{status:'known'}>['rows'],note:string):ReleaseEffectResult=>({status:'known',referenceOnly:true,description,rows,note});
 const pct=(label:string,value:number)=>({label,value:value*100,unit:'%' as const});
 const sec=(label:string,value:number)=>({label,value,unit:'秒' as const});
 const count=(label:string,value:number)=>({label,value,unit:'個' as const});
 const multiplier=(label:string,value:number)=>({label,value,unit:'×' as const});
 const disabled=()=>known([], '來源明示此模式不生效；不產生角色事件。');
 switch(cardId){
  case 4693:{
   const {delay,delayN,pool,poolN,pvp,pvpN,pvpMax,secs,kill}=params;
   if(!finite(delay)||!finite(delayN)||!finite(pool)||!finite(poolN)||!finite(pvp)||!finite(pvpN)||!finite(pvpMax)||!positive(secs)||!finite(kill))return unknown('緩衝參數未核對');
   if(mode==='world-boss')return unknown('來源未明示世界王使用的延遲與緩衝池規則');
   const delayValue=mode==='pvp'?Math.min(pvpMax,pvp+pvpN*(copies-1)):Math.min(1,delay+delayN*(copies-1));
   return known([pct('傷害延遲比例',delayValue),...(mode==='ordinary'?[pct('緩衝池容量（最大 HP）',pool+poolN*(copies-1))]:[]),sec('延遲扣血時間',secs),pct('每次擊殺消除緩衝池比例',kill)],'只驗算明文比例；PvP 緩衝池規則與實際扣血時間分布仍待確認，不建立傷害事件。');
  }
  case 4694:{
   const {haste,idle,hurt,cut,pvp,pvpMax}=params;
   if(!finite(haste)||!positive(idle)||!finite(hurt)||!finite(cut)||!finite(pvp)||!finite(pvpMax))return unknown('攻速參數未核對');
   if(mode!=='ordinary')return known([pct('每張每秒攻速加成',pvp),pct('來源每秒上限文字',pvpMax)],'此模式被玩家打到歸零；上限究竟是總量或速率仍待實測，不計算累積攻速。');
   return known([pct('持續普攻每秒攻速加成',haste*copies),sec('未命中歸零時間',idle),pct('受擊門檻（最大 HP）',hurt),pct('受擊扣除比例（原文）',cut)],'僅列明文參數，不推算攻擊次數，受擊扣除的計算基準仍待確認。');
  }
  case 4695:{
   const {hp,pct:damage,range,secs,wb}=params;
   if(!finite(hp)||!finite(damage)||!positive(range)||!positive(secs)||!finite(wb))return unknown('鏡像參數未核對');
   if(mode==='pvp')return disabled();
   return known([count('每次明示召喚事件的鏡像數',copies),pct('每個鏡像的來源傷害比例',damage*(mode==='world-boss'?wb:1)),sec('存活時間',secs),pct('本局首次低血觸發門檻',hp)],'需實際免死／復活或首次低血事件；不推算召喚頻率、技能池或總傷害。');
  }
  case 4696:{
   const {hp,secs,secsN,back,backN,cd,wbCd}=params;
   if(!finite(hp)||!positive(secs)||!finite(secsN)||!finite(back)||!finite(backN)||!positive(cd)||!positive(wbCd))return unknown('屍僵參數未核對');
   if(mode==='pvp')return disabled();
   const refund=back+backN*(copies-1);
   return known([pct('低血觸發門檻',hp),sec('屍僵持續時間',secs+secsN*(copies-1)),sec('冷卻',mode==='world-boss'?wbCd:cd),...(refund<=1?[pct('期間擋下傷害轉為 HP',refund)]:[])],refund>1?'回復比例推算超過100%，來源未明示此邊界；不顯示未核對的回復量。':'只有明示低血、受擊阻擋事件才可推算回復量；不建立傷害或治療事件。');
  }
  case 4697:{
   const {shield,shieldN,decay,pvp,pvpN,pvpMax}=params;
   if(!finite(shield)||!finite(shieldN)||!finite(decay)||!finite(pvp)||!finite(pvpN)||!finite(pvpMax))return unknown('護盾參數未核對');
   if(mode!=='ordinary')return unknown('來源僅寫 PvP 類，未展開此模式範圍；護盾上限不代入');
   return known([pct('護盾容量（最大 HP）',shield+shieldN*(copies-1)),pct('每秒消耗（最大 HP）',decay)],'須有真實治療溢出事件；不自行推算護盾生成或傷害。');
  }
  case 4698:{
   const {n,tg,range,mult}=params;
   if(!positive(n)||!positive(tg)||!positive(range)||!positive(mult))return unknown('鑽頭參數未核對');
   if(copies!==1||mode!=='ordinary')return unknown('多張計數、疊加及模式限制尚未核對');
   return known([{label:'命中門檻',value:n,unit:'次'},count('最多目標數',tg),{label:'前方距離',value:range,unit:'公尺'},multiplier('每目標公布倍率',mult)],'僅單張參數；尚不確定技能命中是否計入或多張如何計數，不建立傷害事件。');
  }
  case 4701:{
   const {every,win,hp,cd,wbCd}=params;
   if(!positive(every)||!positive(win)||!finite(hp)||!positive(cd)||!positive(wbCd))return unknown('回溯參數未核對');
   if(mode==='pvp')return disabled();
   return known([count('獨立 HP 記錄份數',copies),sec('記錄間隔',every),sec('回溯可觸發時間窗',win),pct('低血觸發門檻',hp),sec('每張獨立冷卻',mode==='world-boss'?wbCd:cd)],'只列明文設定；多張同時觸發的順序、實際 HP 記錄及事件需實測。');
  }
  case 4702:{
   const {conv,healer,pvpConv,r,tick,maxN,wbX}=params;
   if(!positive(conv)||!finite(healer)||!positive(pvpConv)||!positive(r)||!positive(tick)||!positive(maxN)||!finite(wbX))return unknown('轉換參數未核對');
   const conversion=mode==='pvp'?Math.min(pvpConv,conv*copies):conv*copies*(mode==='world-boss'?wbX:1);
   return known([multiplier('一般治療來源轉換倍率',conversion),sec('傷害結算間隔',tick),{label:'範圍',value:r,unit:'公尺'},count('最多敵人',maxN)],'補師額外轉換及不同來源治療分配、跳數仍待核對；不計算 DPS，也不概括排除所有吸血。');
  }
  case 4703:{
   const {secs,secsN,cd,cdN}=params;
   if(!positive(secs)||!finite(secsN)||!positive(cd)||!finite(cdN))return unknown('幽體化參數未核對');
   if(mode==='world-boss')return disabled();
   if(mode==='pvp')return unknown('原文 PvP 類不生效，但未明示完整模式範圍');
   const cooldown=cd-cdN*(copies-1);
   if(cooldown<=0)return unknown('冷卻下限未公開；此張數不可假設零冷卻');
   return known([sec('閃避後免接觸傷害時間',secs+secsN*(copies-1)),sec('冷卻',cooldown)],'接觸傷害範圍與冷卻起算時間未核對，不自動判定常駐。');
  }
  case 4704:{
   const {every,secs,boss,hp,range,r,mult}=params;
   if(!positive(every)||!positive(secs)||!positive(boss)||!finite(hp)||!positive(range)||!positive(r)||!positive(mult))return unknown('人偶參數未核對');
   if(mode==='pvp')return disabled();
   return known([count('每次明示事件的人偶數',copies),sec('時間間隔',every),pct('每個人偶最大 HP 比例',hp),...(mode==='ordinary'?[sec('普通敵人引怪時間',secs),sec('頭目引怪時間',boss)]:[]),{label:'爆炸範圍',value:r,unit:'公尺'},multiplier('公布單次爆炸倍率',mult)],'世界王不引怪；爆炸事件條件與目標須明示，不估計 DPS。');
  }
  case 4708:{
   const {dmg,life,merc}=params;
   if(!finite(dmg)||!finite(life)||!finite(merc))return unknown('召喚物參數未核對');
   const scale=mode==='pvp'?.5:1;
   return known([pct('召喚物／砲台／寵物傷害加成',dmg*copies*scale),pct('存活時間加成',life*copies*scale),...(mode==='pvp'?[]:[pct('傭兵傷害加成',merc*copies)])],'不推算召喚數或傭兵上限；PvP 傭兵減半範圍未確定，因此不顯示該模式傭兵值。');
  }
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
 if(compareGameVersions(version,'0.34.0')<0||compareGameVersions(version,'0.38.0')>0)return unknown('此節點尚無已核對的地獄套裝獨立試算規則');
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
