import type {ConfigCoverage,ConfigCategory,ConfigSetCategory} from './dummy-current-config-coverage';
import {currentSourceContribution} from './dummy-current-config-coverage';
import type {CoverageRun,EffectCatalogNavigation} from './DummyEffectCatalog';
import {sourceNames} from './dummy-v2-labels';
import {setAutoStatusText} from './jerry-set-auto-audit';

const categoryLabels:Record<ConfigCategory,string>={'shared-v2':'共用 V2 部分接入',reference:'獨立參考（不加到 DPS）','panel-only':'純面板屬性',unknown:'特效數值／版本待核'};
const setLabels:Record<ConfigSetCategory,string>={'shared-partial':'原 V2 部分聯動',reference:'門檻達成，僅獨立參考','not-met':'未達成員門檻'};
const sourceLabels={positive:'本場有正傷害','active-no-damage':'有模型觸發，無正傷害','no-positive':'沒有正傷害，原因待核',unknown:'未知'} as const;
const categories=Object.keys(categoryLabels) as ConfigCategory[];
export function DummyCurrentConfigCoverage({coverage,runs,trial,onOpen}:{coverage:ConfigCoverage|null;runs:readonly CoverageRun[];trial:boolean;onOpen:(target:EffectCatalogNavigation)=>void}){
 return <details className="dummy-box dummy-detail" aria-label="目前配裝涵蓋摘要" data-current-config-coverage>
  <summary>目前配裝涵蓋摘要{coverage&&!trial?'（'+coverage.cards.length+' 孔）':''}</summary>
  {trial?<p>正在試卡；此處不將試卡結果當成目前配裝，請停用試卡後核對。</p>:!coverage?<p role="status">目前角色、實際插槽或精確版本無法完整核對；不宣稱已接入或未接入，也不展示推測套裝。</p>:<>
   <p>{runs.length?'已有本場現行 V2／固定命中戰報；來源狀態取自當次模型結果。':'本場未完成現行 V2／固定命中計算，以下只核對目前插卡的模型入口，不宣稱已觸發。'} 此摘要不讀歷史、試卡或舊版五類戰報。</p>
   <p>共 {coverage.cards.length} 孔實插：{categories.map(c=>categoryLabels[c]+' '+coverage.counts[c]).join(' · ')}。同類特效只看原來源合計，未分派單卡傷害；未建模不等於實戰無傷害。</p>
   {categories.filter(category=>coverage.counts[category]>0).map(category=><details key={category} data-config-category={category}>
    <summary>{categoryLabels[category]}（{coverage.counts[category]} 孔）</summary>
    {category==='shared-v2'&&<p>已知同類來源／參數入口，不代表每張獨自加入正傷害；英雄及重複卡可能選擇較高優先版本。部分被動只影響另一來源。</p>}
    {category==='reference'&&<p>基底已有事件參考，不保證所選精確版本或本場條件完整；其特殊效果未併入原 DPS。</p>}
    {category==='panel-only'&&<p>配裝估算只依原面板；若使用手填直傷，面板傷害已由輸入取代，不另加一次。部分面板屬性亦可能不影響當前技能。</p>}
    {category==='unknown'&&<p>未提供完整精確特效參數，不估算額外傷害。</p>}
    <ul>{coverage.cards.filter(row=>row.category===category).map(row=><li key={row.slotId} data-config-slot={row.slotId} data-config-card-key={row.key}>
     <strong>{row.name} · {row.version}</strong>（{row.slotId} · Lv.{row.level}）
     {row.hasCatalogLink&&<>　<button type="button" onClick={()=>onOpen({kind:'card',id:String(row.id),key:row.key})}>查看此卡</button></>}
     <br/>精確版本 {row.key}
     {category==='reference'&&row.automaticPartial&&<p>可在符合條件的目前 V2 場次查看部分自動參考；固定命中觀測僅原五項。</p>}
     {row.sources.length>0&&<p>共用來源：{row.sources.map(source=>sourceNames[source]).join('、')}{row.sameSourceCount>1?'（同類 '+row.sameSourceCount+' 孔，非單卡貢獻）':''}。{runs.length?currentSourceContribution(row,runs).map(r=>r.label+'：'+r.sources.map(s=>sourceNames[s.source]+' '+sourceLabels[s.status]).join('、')).join('／'):'尚無本場戰報。'}</p>}
    </li>)}</ul>
   </details>)}
   <details data-config-sets>
    <summary>相關套裝（{coverage.sets.length} 組，{coverage.sets.filter(s=>s.tiers.length).length} 組達成成員門檻）</summary>
    <p>僅列目前精確插卡相關套裝。門檻達成不代表實戰觸發；原 V2 部分聯動不另算傷害。其他參考不加到 DPS。</p>
    {!coverage.sets.length?<p>目前沒有圖鑑套裝成員。</p>:<ul>{coverage.sets.map(set=><li key={set.id} data-config-set={set.id} data-config-set-category={set.category}>
     <strong>{set.name}</strong> · {set.count} {set.unit==='cards'?'件':'對'} · {setLabels[set.category]}。
     <button type="button" onClick={()=>onOpen({kind:'set',id:set.id})}>查看套裝</button>
     <br/>{setAutoStatusText[set.status]}{set.tiers.length?'（'+set.tiers.join('／')+'）':''}{set.missingRequiredTiers.length?'；缺指定必要卡：'+set.missingRequiredTiers.join('／'):''}
    </li>)}</ul>}
   </details>
  </>}
 </details>;
}
