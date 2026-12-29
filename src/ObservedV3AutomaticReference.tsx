import type {CardOption} from './card-loadout';
import type {ObservedAutomaticReference} from './effect-v3-observed-reference';

type Slot=Readonly<{slotId:string;card:CardOption}>;
type Row=ObservedAutomaticReference['rows'][number];
const fmt=(n:number)=>n.toLocaleString('zh-TW',{maximumFractionDigits:2});
const time=(n:number)=>fmt(n)+' 秒';
function summary(row:Row):string {
 const d=row.detail;
 switch(d.kind){
 case 'opening-immunity':return '條件式開場免疫 '+time(d.duration)+'（若模型 0 秒確為合格進場且模式適用，假設窗口涵蓋 '+time(d.modelWindowEnd)+'；進場與模式未確認，不代表已免疫）';
 case 'passive-rate':return '靜態吸血 '+fmt(d.rate*100)+'%；每秒上限 '+fmt(d.capRatePerSecond*100)+'%（已屬卡片面板，不另算）';
 case 'boss-exclusion':return '主目標確認為首領，排除斬殺';
 case 'counter-threshold':return '第 '+d.directCount+' 次模型直傷評估達首次 '+d.threshold+' 次條件門檻（未推定重置或後續輪次）';
 case 'counter-next-hit':return '達門檻後下一次模型直傷評估（第 '+d.directCount+' 次；未計傷害）';
 case 'note':
  return row.status==='excluded'?'同效果相同免疫時間，不重複計算。':
   row.card.canonicalId===4357?'缺逐擊目標 HP 及其他目標類型，不推定斬殺、擊殺或層數。':
   row.card.canonicalId===4472||row.card.canonicalId===4458?'實際技能命中資格、特效計數、重置、後續輪次、傷害基礎及目標範圍未核對；只提供首次直傷評估條件點。':
   '疊加、優先順序或必要條件未核對，保持未知。';
 }
}
export default function ObservedV3AutomaticReference({references,slots,failed}:{
 references:readonly ObservedAutomaticReference[]|null;slots:readonly Slot[];failed:boolean;
}){
 if(!references&&!failed)return null;
 return <details className="dummy-box dummy-detail" aria-label="固定命中 V3 自動參考">
  <summary>固定命中 V3 自動參考（不計入 DPS）</summary>
  <p>只使用本次確認的固定直傷輸入、模型命中評估及精確插槽。不是實戰事件紀錄，未推定普攻、施法、擊殺或血量變化。參考結果不保存，也不加入原 V2 DPS。</p>
  {failed?<p role="status">V3 精確槽位、卡片版本或模型事件未能核對，所有自動特效參考保持未知；原固定命中 V2 戰報仍可使用。</p>:
   references?.map(ref=><section key={ref.model} aria-label={ref.model==='jerry'?'舊模型事件來源':'參考模型事件來源'}>
    <h4>{ref.comparison==='card-parameters'?(ref.model==='jerry'?'基礎參數事件':'HANS 12/29 參數事件'):(ref.model==='jerry'?'Jerry 現行模型事件':'HANS 先行參考模型事件')}</h4>
    <p>V3 均使用同一專案基礎註冊值，並非 HANS 12/29 的 V3 數值差異。{ref.directStream.status==='complete'?'完整模型直傷評估':'直傷評估不完整，不產生計數條件點'}：{ref.directStream.capturedPositiveHitCount}／{ref.directStream.expectedTargetHitEvaluations} 次。</p>
    {!ref.classification.length?<p>目前無插卡，沒有 V3 卡片自動參考。</p>:<p>可提供部分自動參考 {ref.classification.filter(c=>c.status==='automatic-partial').length} 槽；既有 V2 模型 {ref.classification.filter(c=>c.status==='already-v2').length} 槽；仍需手動條件／缺證據 {ref.classification.filter(c=>c.status==='manual-required'||c.status==='unsupported').length} 槽。</p>}
    {slots.map((slot,i)=>{
     const c=ref.classification[i];if(!c)return null;
     const rows=ref.rows.filter(r=>r.card.slotId===slot.slotId);
     if(c.status!=='automatic-partial')return <p key={slot.slotId}><strong>{slot.card.name}</strong> · {slot.slotId}：{c.status==='already-v2'?'既有 V2 已處理，不重複計算':'仍需手動條件或資料未確認'}</p>;
     const groups=new Map<Row['detail']['kind'],Row[]>();
     for(const row of rows){const group=groups.get(row.detail.kind);if(group)group.push(row);else groups.set(row.detail.kind,[row]);}
     return <div key={slot.slotId}>
      <p><strong>{slot.card.name}</strong> · {slot.slotId}</p>
      {(!rows.length||rows.every(r=>r.status==='unknown'))&&<p role="status">本次沒有可核對的自動參考，保持未知。</p>}
      {rows.length>0&&<ul>{[...groups.entries()].map(([kind,group])=>
       <li key={kind}>{group.length===1?summary(group[0]):kind==='boss-exclusion'?'排除首領斬殺 '+group.length+' 次':kind==='counter-threshold'?'條件門檻 '+group.length+' 次':summary(group[0])+'（'+group.length+' 筆）'}
        {group.some(r=>r.sourceEventId)&&<details><summary>查看模型事件（{group.length} 筆）</summary><ul>{group.slice(0,20).map((r,j)=><li key={j}>{time(r.time)} · {r.sourceEventId} · {summary(r)}</li>)}</ul>
        {group.length>20&&<p>僅顯示前 20 筆，完整計數如上。</p>}</details>}
       </li>)}</ul>}
     </div>;
    })}
   </section>)}
 </details>;
}
