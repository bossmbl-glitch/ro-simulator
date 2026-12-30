import {useState} from 'react';
import type {AutomaticReferenceResult} from './effect-v3-automatic-reference';
import type {AutomaticPreviewCard} from './effect-v3-automatic-preview';

export type AutomaticPreviewCapture={cards:readonly AutomaticPreviewCard[];read:()=>readonly AutomaticReferenceResult[]};
const statusLabels={'modeled':'參考數值','conditional-reference':'條件參考','excluded':'不符合','unknown':'待核對'};
const coverageLabels={'automatic-partial':'可自動呈現部分條件','manual-required':'須補事件／操作數','already-v2':'已由 v2 分列','unsupported':'數值待查'};
const titles:Readonly<Record<number,string>>={4988:'開場無敵',4134:'面板吸血',4357:'斬殺資格',4472:'鈽鐳震擊',4458:'岩甲重擊',4367:'鷹眼／獵鷹',300272:'墮天審判',300148:'潮汐召喚',4305:'怒爆',4318:'冰凍',27298:'岩甲重擊',4526:'深淵潮湧',4582:'狂笑震地',4592:'死亡翻滾',4698:'鑽頭',4529:'蠻牛衝撞',4392:'監視哨',4590:'夢魘標記',27209:'女王之針',4674:'女僕長的命令',27360:'煉獄鐮刃',4686:'假寶箱代價',4683:'受傷代價',4688:'自然／移動回復代價'};
const missing:Readonly<Record<number,string>>={
 4988:'缺少實際進場事件、適用遊戲模式、實際受擊與無敵／其他保護優先順序；不推定本場已無敵。',
 4134:'缺少真正普攻、機率抽樣、連鎖目標、當擊傷害與回血前血量。',
 4357:'缺少每次斬殺檢查時的目標血量、確切類型、擊殺與嗜血狀態。',
 4472:'缺少實戰命中計數定義、重置與後續輪次、確切傷害基礎、效果中心、目標與控場條件。',
 4458:'缺少實戰命中計數定義、護甲與倍率組合、強化命中後的計數刷新。',
 4367:'缺少實戰合格計數、玩家距離、活目標當前 HP、平均傷害、共用冷卻與套裝狀態。',
 300272:'缺少實戰合格計數與刷新、主擊及濺射各自的傷害基準、範圍目標。',
 300148:'缺少實戰合格計數、範圍屬性單位、鑰匙狀態、傷害基準及實際目標。',
 4305:'機率來自登錄參數，未實測或獨立核對；缺少實戰命中資格、冷卻狀態、實際機率抽樣、爆炸中心和傷害基準。',
 4318:'缺少實戰命中資格、非首領目標、先前冰凍狀態、機率抽樣與傷害或擊殺實證。',
 27298:'缺少實戰合格計數、護甲、當擊傷害基準與特效刷新；不推定傷害倍率。',
 4526:'缺少實戰合格計數、傷害基準、效果中心與實際目標；搭檔倍率未知，不套用。',
 4582:'缺少實戰合格計數、傷害基準、範圍目標、控場資格與攻速重疊；不改攻速或 DPS。',
 4592:'缺少實戰合格計數、冷卻、實際四次咬擊及個別傷害基準；套裝重複及計數回饋未知。',
 4698:'缺少實戰合格計數、前方穿透路徑、實際目標及獨立傷害基準。',
 4529:'缺少實戰命中資格、首次冷卻相位、機率抽樣、衝撞中心及實際傷害基準。',
 4392:'缺少實際普攻傷害、急速、砲台發射頻率、最近目標與爆炸命中；S2狀態仍須核對。',
 4590:'缺少實際活目標、標記既有層數／期限、非首領資格與S10/S11交互；不觸發沉睡或增傷。',
 27209:'缺少實際毒層、每層期限／刷新及每秒傷害基礎；不產生毒傷。',
 4674:'缺少非首領活目標、既有魅惑容量、S2交互及獨立抽樣；不推定魅惑。',
 27360:'缺少實戰合格命中、冷卻、抽樣、傷害基準／目標及搭檔適用性。',
 4686:'缺少實際技能施放／冷卻、S8代價調整及擊殺／爆炸證據；不改技能頻率。',
 4683:'缺少實際受擊、攻擊者類型、防護優先及反傷基準；不計反傷或承受傷害。',
 4688:'缺少實際命中資格、計數、回血對象血量、護盾及自然／移動回復；不計回復或護盾。',
};
const precision=(n:number)=>n.toLocaleString('zh-TW',{maximumFractionDigits:3});
function explain(row:AutomaticReferenceResult['rows'][number]){
 const d=row.detail;
 switch(d.kind){
  case 'opening-immunity':return `條件式開場無敵 ${precision(d.duration)} 秒；只有模型 0 秒確為合格遊戲進場且模式適用，假設窗口才涵蓋 0–${precision(d.modelWindowEnd)} 秒。進場與模式均未確認；不代表已無敵或扣除受傷。`;
  case 'passive-rate':return `吸血 +${precision(d.rate*100)}%；每秒上限為最大 HP 的 ${precision(d.capRatePerSecond*100)}%。已在面板，不再加算，未模擬回血。`;
  case 'boss-exclusion':return '主目標為首領，該次模型直擊不符合斬殺資格。';
  case 'counter-threshold':return `第 ${d.directCount} 筆模型直擊達到首次 ${d.threshold} 的條件式計數。不是已觸發特效，不推定重置、後續輪次或額外傷害。`;
  case 'counter-next-hit':return `第 ${d.directCount} 筆模型直擊為首次門檻後下一擊候選。門檻來源 ${d.armedBy}；不計增傷。`;
  case 'first-counter-candidate':return `第 ${d.directCount} 筆模型直擊是首次 ${d.threshold} 擊門檻候選（${d.thresholdSource==='exact-set-registry'?'精確魔弓搭檔':d.thresholdSource==='display-crosschecked'?'圖鑑文字與登錄交叉核對':'登錄階級'}）。${d.relatedPartner?' 搭檔 '+d.relatedPartner.catalogId+' Lv.'+d.relatedPartner.level+' '+d.relatedPartner.slotId+'。':''}${d.distanceCap?' 距離增傷上限 '+Number((d.distanceCap.value*100).toFixed(6))+'%（實際距離未確認）。':''}${d.falconHitOverload?' 套裝規則：獵鷹命中使魔力過載 +1 層；僅條件說明，不另加層數。':''} 不是已觸發特效，不推算下一輪或 DPS。`;
  case 'roll-required-candidate':return `首筆機率條件候選：登錄機率 ${precision(d.chance*100)}%（未實測），目標 ${d.targetId}（${d.targetKind==='primary-boss'?'主目標首領':d.targetKind==='primary-nonboss'?'主目標非首領':'類型未知'}）。須核對合格命中及實際 roll，${d.mechanic==='freeze'?'非首領資格與先前冰凍狀態':d.mechanic==='charm'?'非首領活目標及魅惑容量':'冷卻狀態'}仍未知；未抽樣、未觸發、未計傷害。`;
  case 'target-count-candidate':return `目標 ${d.targetId}（${d.targetKind==='primary-boss'?'主目標首領':d.targetKind==='primary-nonboss'?'主目標非首領':'類型未知'}）首次 ${d.targetDirectCount} 筆模型直擊發生於 ${precision(d.elapsedSeconds)} 秒內，低於登錄 ${precision(d.registeredDuration)} 秒期限。僅為條件式層數上限／門檻候選；未確認實際層數、刷新、控場或傷害。`;
  case 'static-turret-reference':return `登錄每張常駐 ${d.perCard} 座，同階級 ${d.copies} 張，一般模式上限 ${d.registeredOrdinaryCap} 座、每座每秒最多顯示 ${d.visualLimitPerSecond} 發。${d.baseCount===null?' S2或版本條件未知，不選實際台數。':' 基礎宣告台數 '+d.baseCount+'；不是已觀測砲台。'} 不產生發射或DPS。`;
  case 'static-penalty-reference':return `登錄基礎${d.mechanic==='incoming-damage'?'受到傷害':d.mechanic==='natural-movement-regen'?'自然／移動HP回復量':'技能冷卻'}代價 ${d.mechanic==='natural-movement-regen'?'−':'+'}${precision(d.registeredFraction*100)}%。${d.baseOnlyFraction===null?' S8代價調整未知，不選有效值。':' 目前不足S8門檻，只列基礎代價。'} ${d.mechanic==='incoming-damage'?'不推定受擊或反傷。':d.mechanic==='natural-movement-regen'?'不含其他治療，不推定回血或護盾。':'不改技能冷卻、施放或DPS。'}`;
  case 'note':return d.reason.includes('Duplicate')?'有重複卡片，選擇優先序或疊加未知。':d.reason.includes('Incomplete')?'正傷害直擊記錄不完整，不推算計數。':d.reason.includes('identical registered')?'同效果且持續時間相同，不疊加第二次。':d.reason.includes('Exact Magic Bow partner')?'魔弓搭檔為英雄／重複版本或資格未知；不選基礎或套裝門檻。':d.reason.includes('All captured target-hit')?'本次直擊僅首領主目標，不推定冰凍抽樣機會。':d.reason.includes('does not reach')?'本次完整模型直擊未達首次條件門檻，未推定實戰觸發。':d.reason.includes('Same exact turret rank')?'同階級副本已包含在單一宣告台數，不重複計算。':d.reason.includes('S2 charm')?'S2魅惑容量或成員條件未知，不選抽樣候選。':d.reason.includes('No first target-specific')?'本次沒有落在登錄期限內的首次目標別計數，不推定刷新或狀態。':d.reason.includes('threshold unavailable')?'卡片計數門檻未知。':missing[row.card.canonicalId]??'缺少精確事件或條件，未自動計算。';
 }
}
function modelName(r:AutomaticReferenceResult){return r.model==='jerry'?'Jerry 現行模型':'HANS 先行參考模型'}
export function EffectV3AutomaticPreview({capture,bindingError}:{capture:AutomaticPreviewCapture|null;bindingError:string}){
 const [results,setResults]=useState<readonly AutomaticReferenceResult[]|null>(null);
 const [error,setError]=useState('');
 function read(){
  if(!capture||results||error)return;
  try{setResults(capture.read())}catch{setError('無法完整核對本次 v2 事件與目前插槽；自動參考未產生，原戰報及 DPS 不變。')}
 }
 return <section aria-label="V3 本場自動參考" style={{overflowWrap:'anywhere'}}>
  <details className="dummy-detail" onToggle={e=>{if(e.currentTarget.open)read()}}>
   <summary>V3 本場自動參考（不計入 DPS）</summary>
   <p>只讀取本次已確認的目前插槽、精確卡片版本及 v2 模型事件；不適用於歷史快照、試卡或其他技能。參考結果不保存、不加到 DPS。</p>
   {bindingError?<p role="status">{bindingError}；仍保留原戰報及 DPS。</p>:capture&&!results&&!error?<p>展開後核對同一次模型捕獲，再顯示可用的參考。</p>:null}
   {error&&<p role="alert">{error}</p>}
   {results&&capture&&<div data-auto-reference="ready">
    {results.map(r=><div key={r.sourceVersionId}>
     <h4>{modelName(r)}</h4>
     <p>已核對 {r.directStream.capturedPositiveHitCount}／{r.directStream.expectedTargetHitEvaluations} 筆正傷害模型直擊；{r.directStream.status==='complete'?'計數來源完整':'計數來源不完整，未知'}。直擊不是實際施法、普攻或擊殺。原全場 DPS {precision(r.v2Totals.allDps)}／主目標 {precision(r.v2Totals.primaryDps)}；未加入任何參考傷害。</p>
     {capture.cards.filter(c=>c.hasSpecial).length===0&&<p>目前沒有插入特效卡片。</p>}
     {capture.cards.map((c,i)=>{
      if(!c.hasSpecial)return null;
      const classification=r.classification[i],rows=r.rows.filter(row=>row.card.slotId===c.slotId),notes=rows.filter(row=>row.status==='unknown'),events=rows.filter(row=>row.status!=='unknown'),short=events.slice(0,12);
      return <details key={c.slotId} className="dummy-effect-entry" data-auto-slot={c.slotId} data-auto-card-key={c.key}>
       <summary><span>{c.name} · {c.version} · Lv.{c.level} <small>（{c.slotId}）</small></span><span className="dummy-coverage-badge">{coverageLabels[classification.status]}</span></summary>
       <p>精確版本 {c.key} · {titles[classification.canonicalId]??'特效卡片'}。</p>
       <p>{classification.status==='already-v2'?'已由原 v2 來源傷害分列，自動參考不重複計算。':missing[classification.canonicalId]??'尚缺獨立事件或操作數，不以固定木樁命中替代。'}</p>
       {classification.status==='automatic-partial'&&!events.length&&<p role="status">本次無已核對有效值或排除條件；若有已登錄基礎值，下方仍列出，實際效果未知。</p>}
       {notes.length>0&&<ul data-auto-unknown>{notes.map((row,j)=><li key={j}>{statusLabels[row.status]} · {explain(row)}</li>)}</ul>}
       {short.length>0&&<ul>{short.map((row,j)=><li key={j}>{statusLabels[row.status]} · {precision(row.time)} 秒 · {explain(row)}{row.sourceEventId&&<small>　模型來源 {row.sourceEventId}</small>}</li>)}</ul>}
       {events.length>12&&<p>參考事件共 {events.length} 筆，先列前 12 筆；未知附註完整顯示，不代表額外傷害總額。</p>}
       <details><summary>尚缺條件（技術欄位）</summary><ul>{classification.required.map(q=><li key={q}>{q}</li>)}</ul></details>
      </details>
     })}
    </div>)}
   </div>}
  </details>
 </section>
}
