import {useState} from 'react';
import type {SkillCatalog} from './skills.ts';
import type {projectedPanel} from './loadout-attributes.ts';
import {hansPublicExplicitOverflow} from './hans-public-explicit-overflow.ts';

export type HansOverflowPreviewProps={
 version:'hans-preview'|'jerry-current';
 catalog:SkillCatalog;job:string;skill:string;
 panel:Pick<ReturnType<typeof projectedPanel>,'crit'|'doubleCast'|'stats'|'castHaste'>;
 mode:'expedition'|'raid';boss:boolean;
};
const valid=(v:unknown):v is number=>typeof v==='number'&&Number.isFinite(v)&&v>=0;
export function explicitTotalPierce(raw:string){
 if(raw.trim()==='')return undefined;
 const v=Number(raw);
 return valid(v)?v:undefined;
}
const format=new Intl.NumberFormat('zh-TW',{maximumFractionDigits:4});
const addition=(n:number)=>'+'+format.format(n);
function display(flag:boolean|null,value:number|null){
 if(flag===false)return '不適用';
 if(flag===null)return '條件未確認';
 return value===null?'待輸入':addition(value);
}
/** Independent reference only; never change the selected role panel or hit
 * math. The role's older crit multiplier is not a HANS multiplier input. */
export function HansOverflowPreview(props:HansOverflowPreviewProps){
 if(props.version!=='hans-preview'||props.mode!=='expedition'||props.boss)return null;
 if(!hansPublicExplicitOverflow(props.catalog,{job:props.job,skill:props.skill,mode:'expedition',target:'normal'}))return null;
 return <OverflowValues key={props.job+':'+props.skill} {...props}/>;
}
function OverflowValues({catalog,job,skill,panel}:HansOverflowPreviewProps){
 const [pierce,setPierce]=useState('');
 const totalPierce=explicitTotalPierce(pierce);
 const result=hansPublicExplicitOverflow(catalog,{
  job,skill,mode:'expedition',target:'normal',
  ...(valid(panel.crit)?{critical:{chancePct:panel.crit,multiplierBasis:'addition-only' as const}}:{}),
  ...(valid(panel.doubleCast)?{doubleChancePct:panel.doubleCast}:{}),
  ...(totalPierce!==undefined?{pierce:{basis:'all-in-total' as const,chancePct:totalPierce}}:{}),
  ...(valid(panel.stats?.dex)&&valid(panel.castHaste)?{cast:{dex:panel.stats.dex,castSpeedPoints:panel.castHaste}}:{})
 });
 if(!result)return null;
 const {critical,double,pierce:p,cast}=result;
 if([critical.applicable,double.applicable,p.applicable,cast.applicable].every(flag=>flag===false))return null;
 return <section className="dummy-box" aria-label="HANS 先行版溢出參考" data-hans-overflow-reference={skill}>
  <details>
   <summary>技能溢出加成（HANS 先行）</summary>
   <p>使用目前配裝的暴擊率、雙重施放及詠唱數值，分別估算溢出加成。不併入這次傷害。</p>
   <div className="loadout-fields dummy-metrics">
    <div>暴擊溢出　<b>{display(critical.applicable,critical.overflowAddition)}</b>
      {critical.rawPct!==null&&<small>（暴擊率 {format.format(critical.rawPct)}%）</small>}</div>
    <div>雙重施放溢出　<b>{display(double.applicable,double.overflowAddition)}</b>
      {double.rawPct!==null&&<small>（雙重率 {format.format(double.rawPct)}%）</small>}</div>
    <div>穿透溢出　<b>{display(p.applicable,p.overflowAddition)}</b>
     {p.applicable===true&&<label>穿透總機率（%）<input type="number" min="0" step="any" aria-label="HANS 穿透總機率" value={pierce} placeholder="請填入" onChange={e=>setPierce(e.target.value)}/></label>}
    </div>
    <div>詠唱速度溢出　<b>{display(cast.applicable,cast.overflowAddition)}</b>
     {cast.threshold!==null&&<small>（DEX {cast.threshold} 以上；{cast.active===null?'未確認':cast.active?'已達標':'未達標'}）</small>}</div>
   </div>
   {p.applicable===true&&<p>穿透率請填入含武器及增益的總機率，不會自動沿用舊版數值。</p>}
   <details><summary>怎麼計算？</summary>
    <ul><li>暴擊率超過 100%：每多 1%，暴擊傷害倍率 +0.05。只列增加量，不重複加入原面板爆傷。</li>
    <li>雙重施放超過 100%：每多 1%，單擊倍率 +0.05。</li>
    <li>穿透總機率超過 75%：每多 1%，單擊倍率 +0.05。天生完全貫穿不適用。</li>
    <li>詠唱技能達到 DEX 門檻後，每 1 點詠唱速度使單擊倍率 +0.02；超出門檻的 DEX 不另算。</li></ul>
    <p>以上為一般遠征小怪的公開公式參考，未確認各項共同計算方式及實戰觸發。</p>
    <a href={result.source.url} target="_blank" rel="noreferrer">職業技能說明（{result.source.checkedDate}）</a>
   </details>
  </details>
 </section>;
}
