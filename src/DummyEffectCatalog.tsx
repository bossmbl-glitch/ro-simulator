import {AttackerAmbushReferencePanel} from './AttackerAmbushReferencePanel';
import {ExplicitTargetReferencePanel} from './ExplicitTargetReferencePanel';
import IndependentAdditionPanel from './IndependentAdditionPanel';
import {useEffect,useMemo,useRef,useState,type ReactNode} from 'react';
import type {CardOption} from './card-loadout';
import {cardCoverage,effectGroups,setCoverage,type EffectGroup} from './dummy-card-coverage';
import {sourceNames} from './dummy-v2-labels';
import {dummyV2Sources} from './dummy-v2-report';
import type {V2Report} from './dummy-v2-scene';
import type {DamageLedger} from './damage-event-ledger';
import type {SetMode} from './jerry-set-model';
import {automaticJerrySetAudit,setAutoStatusText} from './jerry-set-auto-audit';
import {EffectSetReferencePanel,EVENT_SET_IDS,STATIC_SET_IDS} from './EffectSetReferencePanel';
import {EVENT_REFERENCE_IDS,DOCUMENTED_ONLY_IDS} from './effect-v3-coverage-registry';
import {v2CoverageEvidence} from './effect-v2-coverage-limitations';
import {classifyAutomaticEffect} from './effect-v3-automatic-reference';
import {automaticCatalogCounts,automaticCatalogLabels,automaticCatalogStatusOrder,automaticCatalogStatusFilter,automaticOperandTopics} from './effect-v3-catalog-classification';
import {exactSetLinks,statOnlySetGroups,type SetLink} from './dummy-set-member-links';
import {EffectV3RepeatScenarioPanel} from './EffectV3RepeatScenarioPanel';
import './dummy-effect-layout.css';
const referenceUiIds=new Set<number>(EVENT_REFERENCE_IDS);
const referenceIds=new Set<number>(EVENT_REFERENCE_IDS);
const documentedIds=new Set<number>(DOCUMENTED_ONLY_IDS);

export type EffectCatalogNavigation={kind:'card';id:string;key?:string}|{kind:'set';id:string};
export type CoverageRun={key:'jerry'|'reference';label:string;report:V2Report;primaryBoss:boolean;ledger?:DamageLedger};
export type CoverageCapture={runs:CoverageRun[];trace?:()=>CoverageRun[]};
export type EquippedEffectSlot={slotId:string;card:CardOption};
export type EffectReferenceProps={card:CardOption;cardStep:number;equipped:readonly EquippedEffectSlot[];runs:readonly CoverageRun[]};
const statuses={'modeled-partial':'部分模型接入','missing':'未建模／待查','support':'輔助效果'};
const paramLabels:Record<string,string>={chance:'觸發機率',cd:'冷卻（秒）',secs:'持續時間（秒）',every:'定時週期（秒）',
 n:'計數條件',stacks:'層數條件',max:'上限',pct:'倍率參數',mult:'倍率',r:'範圍（公尺）',range:'距離（公尺）',bounce:'連鎖數'};
const num=(n:number)=>n!==0&&Math.abs(n)<.005?n.toExponential(3):n.toLocaleString('zh-TW',{maximumFractionDigits:3});
function SetLinks({links,onOpen}:{links:readonly SetLink[];onOpen:(id:string)=>void}){
 if(!links.length)return null;
 return <div data-card-set-links>
  <strong>相關套裝（精確圖鑑成員）</strong>
  <ul>{links.map(set=><li key={set.id}><button type="button" data-open-set={set.id} onClick={()=>onOpen(set.id)}>查看 {set.name} · {set.tiers.join('／')}{set.unit}</button></li>)}</ul>
  <p>列為成員不代表目前達成門檻；參考不加到 DPS。</p>
 </div>;
}
function StatOnlyMemberDetail({group,equipped,cardStep,links,onOpenSet,initialVersion}:{initialVersion?:string;group:EffectGroup;equipped:readonly CardOption[];cardStep:number;links:readonly SetLink[];onOpenSet:(id:string)=>void}){
 const current=equipped.filter(c=>c.card.id%cardStep===group.id);
 const [version,setVersion]=useState(initialVersion??current[0]?.key??group.defaultCard.key);
 const card=group.versions.find(c=>c.key===version)??group.defaultCard;
 return <details open className="dummy-effect-entry" data-card-id={group.id} data-stat-only-set-member>
  <summary><span>{group.defaultCard.card.name} <small>#{group.id}{current.length?' · 已裝備 '+current.length+' 張':''}</small></span><span className="dummy-coverage-badge">套裝成員／無單卡特效</span></summary>
  <div className="dummy-effect-body">
   <label>卡片版本<select value={card.key} onChange={e=>setVersion(e.target.value)}>{group.versions.map(v=><option key={v.key} value={v.key}>{v.name} · {v.version}</option>)}</select></label>
   <p>精確版本 {card.key}；此卡只有圖鑑面板屬性，沒有單卡特效入口。</p>
   <ul>{card.lines.map((line,i)=><li key={i}>{line}</li>)}</ul>
   <SetLinks links={links} onOpen={onOpenSet}/>
  </div>
 </details>;
}
function CardDetail({group,cardStep,equipped,equippedSlots,runs,onTrace,renderReference,links,onOpenSet,initialVersion}:{initialVersion?:string;links:readonly SetLink[];onOpenSet:(id:string)=>void;group:EffectGroup;cardStep:number;equipped:readonly CardOption[];equippedSlots:readonly EquippedEffectSlot[];runs:readonly CoverageRun[];onTrace?:()=>void;renderReference?:(props:EffectReferenceProps)=>ReactNode}){
 const current=equipped.filter(c=>c.card.id%cardStep===group.id);
 const [version,setVersion]=useState(initialVersion??current[0]?.key??group.defaultCard.key);
 const card=group.versions.find(c=>c.key===version)??group.defaultCard;
 const c=cardCoverage(card,cardStep);
 const effect=c.model;
 const autoBase=classifyAutomaticEffect(group.base,cardStep);
 const autoExact=classifyAutomaticEffect(card.card.id,cardStep);
 const topics=automaticOperandTopics(autoExact.required);
 const referenced=referenceIds.has(c.base),referenceUi=referenceUiIds.has(c.base);
 const isExact=current.some(x=>x.key===card.key);
 const evidence=effect?v2CoverageEvidence(c.id,c.level):undefined;
 return <details open className="dummy-effect-entry" data-card-id={c.id} data-coverage={c.status} data-auto-category={autoBase.status} data-auto-base={autoBase.canonicalId}>
  <summary><span>{group.defaultCard.card.name} <small>#{group.id} {current.length?'· 已裝備 '+current.length+' 張':''}</small></span><span className="dummy-coverage-badge">{effect?statuses[c.status]:referenced?referenceUi?'事件參考介面':'事件參考核心／待接介面':documentedIds.has(c.base)?'規則文字／數值待核':statuses[c.status]}</span></summary>
  <div className="dummy-effect-body">
   <label>效果版本<select value={card.key} onChange={e=>setVersion(e.target.value)}>{group.versions.map(v=><option key={v.key} value={v.key}>{v.name} · {v.version}</option>)}</select></label>
   <p><strong>觸發類型：</strong>{c.trigger} · 效果階級 {c.level}</p>
   <ul>{card.special.map((text,i)=><li key={i}>{text}</li>)}</ul>
   <SetLinks links={links} onOpen={onOpenSet}/>
   <details className="dummy-detail" data-auto-classification={autoExact.status}>
    <summary>自動／待明示事件：{automaticCatalogLabels[autoBase.status]}</summary>
    <p>圖鑑觸發類型：{c.trigger}。{autoExact.status==='already-v2'?'已由 V2 部分計算，不重複加入傷害；仍須另查交互。':autoExact.status==='automatic-partial'?'基底有部分本場自動參考；精確版本、裝配與條件仍需核對，不代表已觸發或證實實戰傷害。':autoExact.status==='unsupported'?'完整數值契約或精確版本待核，不以其他版本推算。':'V2 模型直擊不等同實際事件；此卡須另外明示事件與操作數，不自動推算。'}</p>
    {autoExact.status!==autoBase.status&&<p>所選版本分類：{automaticCatalogLabels[autoExact.status]}，不直接套用基底結果。</p>}
    <p><strong>尚需核對：</strong>{topics.join('、')}。</p>
    <details><summary>精確技術條件（登錄欄位）</summary><ul>{autoExact.required.map(q=><li key={q}>{q}</li>)}</ul></details>
   </details>
   <p>{c.reason}</p>{referenced&&<p>{referenceUi?'基底卡種已有獨立事件參考入口；所選精確版本及事件條件仍由模型核對，不計入共用 DPS。':'基底卡種已有參考核心，仍待接介面與整體驗證；不計入共用 DPS。'}</p>}
   {c.params&&<details><summary>已收錄參數（圖鑑原值，不代表實測）</summary><dl className="dummy-effect-params">
    {Object.entries(c.params).map(([key,val])=><div key={key}><dt>{paramLabels[key]??key} <small>{key}</small></dt><dd>{typeof val==='number'?num(val):String(val)}</dd></div>)}
   </dl></details>}
   {evidence&&<details className="dummy-detail" data-v2-coverage-evidence={c.base}>
    <summary>目前共用模型怎麼算／尚待驗證</summary>
    <p><strong>目前：</strong>{evidence.finding.modeled}</p>
    <p><strong>新舊模型：</strong>{evidence.finding.branches}</p>
    <p><strong>尚待核對：</strong></p><ul>{evidence.finding.limits.map(v=><li key={v}>{v}</li>)}</ul>
    <p><strong>需要的遊戲輸入：</strong>{evidence.finding.missingInputs.join('、')}</p>
    <p>來源：專案已登錄卡文與凍結 V2 模型，未驗證實際 Jerry 戰報。未知不等於零傷害。</p>
   </details>}
   {(referenced||documentedIds.has(c.base))&&renderReference?.({card,cardStep,equipped:equippedSlots,runs})}
   <EffectV3RepeatScenarioPanel key={card.key} card={card} cardStep={cardStep}/>
   <ExplicitTargetReferencePanel key={card.key+':targets'} card={card} equipped={equippedSlots}/>
   <AttackerAmbushReferencePanel key={card.key+':attacker-ambush'} card={card} equipped={equippedSlots}/>
   {effect&&isExact&&runs.length>0?<div className="dummy-effect-result">
    {runs.map(run=>{
     const sources=dummyV2Sources.filter(source=>source===effect||(effect==='pillar'&&source==='pillarBurn'));
     return <div key={run.key}><h4>{run.label} · 目前配置同類特效合計（非單張個別貢獻）</h4>
      {sources.map(source=>{
       const line=run.report[source],events=run.ledger?.events.filter(e=>e.effectId===source)??[];
       return <div key={source}><strong>{sourceNames[source]}</strong>
        {line.hits>0?<p>正傷害 {num(line.damage)}／主目標 {num(line.primary)} · 觸發 {line.activations} 次 · 命中 {line.hits} 次</p>:
          <p>本場沒有正傷害事件。{line.activations>0?'模型有觸發，但未記錄正傷害。':'未記錄正傷害觸發；未達條件／機率或模型限制的具體原因待核。'}</p>}
        {events.length>0&&<details><summary>實際事件公式代入（{events.length} 筆，先列前 12 筆）</summary>
         <ul>{events.slice(0,12).map(e=><li key={e.id}>{e.time}s · {e.targetId==='target:0'?'主目標':e.targetId} · {num(e.amount??0)} 傷害 · {e.formula?.trace?.substituted??'公式未捕獲，未知'}<br/>
          {e.formula?.trace&&<small>操作數：{JSON.stringify(e.formula.trace.inputs)}</small>}<br/><small>父事件：{e.parentId??'未知／無唯一父事件'}</small></li>)}</ul>
         {events.length>12&&<p>完整事件請使用戰報事件診斷；此處只提供快速查閱。</p>}</details>}
       </div>;
      })}
     </div>;
    })}
    {onTrace&&runs.some(run=>!run.ledger)&&<button type="button" onClick={onTrace}>追蹤本次特效公式</button>}
   </div>:<p>{!isExact?'不是目前實插的同版本卡片，沒有可歸屬本場的單卡觸發次數。':runs.length===0?'請先完成木樁試算，再查看本場模型觸發或未觸發狀態。':'此卡未接入模型，不計入排名與 DPS。'}</p>}
  </div>
 </details>;
}
export function DummyEffectCatalog({options,equipped,equippedSlots,cardStep,runs,onTrace,renderReference,setSceneMode='unknown',unresolvedSetSlots=false,initialNavigation,onNavigationHandled}:{initialNavigation?:EffectCatalogNavigation;onNavigationHandled?:()=>void;options:readonly CardOption[];equipped:readonly CardOption[];equippedSlots:readonly EquippedEffectSlot[];cardStep:number;runs:readonly CoverageRun[];onTrace?:()=>void;renderReference?:(props:EffectReferenceProps)=>ReactNode;setSceneMode?:SetMode;unresolvedSetSlots?:boolean}){
 const [search,setSearch]=useState(initialNavigation?.kind==='card'?initialNavigation.id:''),[filter,setFilter]=useState(initialNavigation?.kind==='card'?'all':'equipped'),[limit,setLimit]=useState(35);
 const [selectedId,setSelectedId]=useState<number|null>(initialNavigation?.kind==='card'?Number(initialNavigation.id):null);
 const groups=useMemo(()=>effectGroups(options,cardStep),[options,cardStep]);
 const sets=useMemo(()=>setCoverage(equipped,cardStep),[equipped,cardStep]);
 const [setThresholdFilter,setSetThresholdFilter]=useState('all');
 const memberGroups=useMemo(()=>statOnlySetGroups(options,cardStep,sets,groups),[options,cardStep,sets,groups]);
 const memberBaseIds=useMemo(()=>new Set([...groups,...memberGroups].map(g=>g.id)),[groups,memberGroups]);
 const sectionRef=useRef<HTMLElement>(null);
 const [jump,setJump]=useState<EffectCatalogNavigation|null>(initialNavigation??null);
 const openSet=(id:string)=>{setSetThresholdFilter('all');setJump({kind:'set',id});};
 const openCard=(id:number)=>{setFilter('set-member');setSearch(String(id));setLimit(35);setSelectedId(id);setJump({kind:'card',id:String(id)});};
 useEffect(()=>{
  if(!jump)return;
  const entry=sectionRef.current?.querySelector<HTMLDetailsElement>(`[data-${jump.kind}-id="${jump.id}"]`);
  if(entry){
   entry.open=true;
   // A set destination may live inside the compact, initially closed set section.
   for(let ancestor=entry.parentElement?.closest<HTMLDetailsElement>('details');ancestor;ancestor=ancestor.parentElement?.closest<HTMLDetailsElement>('details'))ancestor.open=true;
   const head=entry.querySelector('summary');
   head?.focus({preventScroll:true});
   entry.scrollIntoView({block:'start'});
  }
  setJump(null);
  if(initialNavigation)onNavigationHandled?.();
 },[jump,initialNavigation,onNavigationHandled]);
 const exactSets=useMemo(()=>automaticJerrySetAudit(equipped,cardStep,setSceneMode,unresolvedSetSlots),[equipped,cardStep,setSceneMode,unresolvedSetSlots]);
 const equippedIds=new Set(equipped.map(c=>c.card.id%cardStep));
 const autoCounts=useMemo(automaticCatalogCounts,[]);
 const statusesAtDefault=useMemo(()=>groups.map(g=>{
  const coverage=cardCoverage(g.defaultCard,cardStep);
  const auto=classifyAutomaticEffect(g.base,cardStep);
  return {group:g,status:coverage.status,auto,trigger:coverage.trigger,topics:automaticOperandTopics(auto.required).join(' ')};
 }),[groups,cardStep]);
 const baseCount=new Set(groups.map(g=>g.base)).size;
 const modeledCount=new Set(statusesAtDefault.filter(g=>g.status==='modeled-partial').map(g=>g.group.base)).size;
 const referenceBases=new Set(groups.filter(g=>referenceIds.has(g.base)).map(g=>g.base));
 const referenceUiBases=new Set(groups.filter(g=>referenceUiIds.has(g.base)).map(g=>g.base));
 const knownBases=new Set(statusesAtDefault.filter(g=>g.status==='modeled-partial'||referenceBases.has(g.group.base)).map(g=>g.group.base));
 const q=search.trim().toLocaleLowerCase('zh-TW');
 const autoFilter=automaticCatalogStatusFilter(filter);
 const shown=statusesAtDefault.filter(({group,status,auto,trigger,topics})=>(autoFilter?auto.status===autoFilter:filter==='all'||filter==='set-member'&&exactSetLinks(sets,group.id).length>0||filter==='equipped'&&equippedIds.has(group.id)||filter==='event-reference'&&referenceBases.has(group.base)||filter==='unmodeled'&&status==='missing'&&!knownBases.has(group.base)||filter===status)&&
  (!q||String(group.id).includes(q)||group.versions.some(v=>(v.name+' '+v.special.join(' ')).toLocaleLowerCase('zh-TW').includes(q))||
   (trigger+' '+topics+' '+automaticCatalogLabels[auto.status]+' '+auto.required.join(' ')+' '+exactSetLinks(sets,group.id).map(s=>s.name).join(' ')).toLocaleLowerCase('zh-TW').includes(q)));
 const shownMembers=(filter==='set-member'||filter==='all'&&!!q||filter==='equipped')?memberGroups.filter(g=>(filter!=='equipped'||equippedIds.has(g.id))&&(!q||String(g.id).includes(q)||g.versions.some(v=>v.name.toLocaleLowerCase('zh-TW').includes(q))||exactSetLinks(sets,g.id).some(s=>s.name.toLocaleLowerCase('zh-TW').includes(q)))):[];
 shown.sort((a,b)=>Number(equippedIds.has(b.group.id))-Number(equippedIds.has(a.group.id)));
 const visible=[...shown.slice(0,limit).map(row=>({group:row.group,member:false,status:row.status,auto:row.auto})),
  ...shownMembers.slice(0,Math.max(0,limit-shown.length)).map(group=>({group,member:true,status:null,auto:null}))];
 // If search is an exact ID, use that result rather than a coincidental name/substring match.
 const chosen=visible.find(row=>row.group.id===selectedId)??visible.find(row=>q===String(row.group.id))??visible[0];
 const choose=(id:number)=>{
  setSelectedId(id);
  const entry=sectionRef.current?.querySelector<HTMLDetailsElement>('[data-card-id="'+id+'"]');
  if(entry)entry.open=true;
 };
 const updateFilter=(value:string)=>{setFilter(value);setLimit(35);setSelectedId(null);};
 const updateSearch=(value:string)=>{setSearch(value);setLimit(35);setSelectedId(null);};
 const badge=(row:typeof visible[number])=>row.member?'套裝成員／無單卡特效':row.status==='modeled-partial'?statuses[row.status]:referenceUiIds.has(row.group.base)?'事件參考介面':documentedIds.has(row.group.base)?'規則文字／數值待核':statuses[row.status??'missing'];
 const name=(id:number)=>groups.find(g=>g.id===id)?.defaultCard.card.name??options.find(c=>c.card.id%cardStep===id)?.card.name??'#'+id;
 return <section ref={sectionRef} aria-label="完整卡片及套裝特效圖鑑">
  <h3>卡片特效</h3>
  <p className="dummy-effect-intro">選擇卡片查閱精確版本、觸發條件與本場模型結果。未建模不等於實戰零傷害。</p>
  <details className="dummy-box dummy-effect-coverage" data-effect-audit><summary>完整模型盤點（{groups.length} ID ／ {baseCount} 基底）</summary>
  <div className="dummy-coverage-summary">
   <div><strong>{groups.length}</strong><span>圖鑑特效卡 ID（含英雄）</span></div>
   <div><strong>{baseCount}</strong><span>基底卡種</span></div>
   <div><strong>{modeledCount}</strong><span>共用 DPS 基底（部分接入）</span></div>
   <div><strong>{referenceBases.size}</strong><span>獨立事件參考核心基底（部分條件）</span></div>
   <div><strong>{referenceUiBases.size}</strong><span>其中已接參考介面基底</span></div>
   <div><strong>{baseCount-knownBases.size}</strong><span>僅規則文字／數值待核</span></div>
  </div>
  <p>依實際模型登記計數，共用 DPS 與獨立事件參考可能重疊；獨立事件參考不計入戰報 DPS。按已裝備優先排序；可搜尋全部圖鑑特效與精確版本。圖鑑有文字或參數不等於已完成遊戲公式；未建模、未觸發、輔助與傷害分開。</p>
  <p data-auto-catalog-summary><strong>自動／待明示事件（基底分類）：</strong>{automaticCatalogStatusOrder.map(status=>automaticCatalogLabels[status]+' '+autoCounts[status]).join(' · ')}。英雄與精確版本沿用原圖鑑入口，並非所有版本都能自動計算；不加到 DPS。</p>
  </details>
  <div className="dummy-effect-layout">
   <div className="dummy-effect-sidebar">
    <h4>卡片列表</h4>
    <div className="dummy-effect-quick-filters" role="group" aria-label="卡片篩選捷徑">
     <button type="button" aria-pressed={filter==='equipped'} onClick={()=>updateFilter('equipped')}>目前已裝備</button>
     <button type="button" aria-pressed={filter==='all'} onClick={()=>updateFilter('all')}>查看全部</button>
    </div>
  <div className="dummy-effect-search">
   <label>卡片特效搜尋<input type="search" value={search} onChange={e=>updateSearch(e.target.value)} placeholder="卡名、ID、效果或待核條件"/></label>
   <label>模型涵蓋篩選<select value={filter} onChange={e=>updateFilter(e.target.value)}><option value="all">全部特效</option><option value="equipped">目前已裝備</option><option value="set-member">套裝成員（含無單卡特效）</option>
    <option value="modeled-partial">部分模型接入</option><option value="event-reference">獨立事件參考</option><option value="unmodeled">未接入兩類模型</option><option value="missing">無共用 DPS 模型</option><option value="support">輔助效果</option>
    <optgroup label="自動／待明示事件">{automaticCatalogStatusOrder.map(status=><option key={status} value={'auto:'+status}>{automaticCatalogLabels[status]}（{autoCounts[status]} 基底）</option>)}</optgroup></select></label>
  </div>
  <p>符合 {shown.length+shownMembers.length} 個 ID{shownMembers.length?'（其中 '+shownMembers.length+' 個僅套裝成員）':''}{autoFilter?'（'+new Set(shown.map(row=>row.auto.canonicalId)).size+' 基底）':''}；目前顯示 {Math.min(limit,shown.length+shownMembers.length)} 個。</p>
  <ul className="dummy-effect-list" aria-label="符合篩選的卡片">
   {visible.map(row=><li key={row.group.id}><button type="button" data-card-choice={row.group.id} data-choice-auto-category={row.auto?.status} data-choice-auto-base={row.auto?.canonicalId} data-choice-stat-only={row.member||undefined} aria-pressed={chosen?.group.id===row.group.id} onClick={()=>choose(row.group.id)}>
    <strong>{row.group.defaultCard.card.name}</strong><small>#{row.group.id}{equippedIds.has(row.group.id)?' · 已裝備':''} · {badge(row)}</small>
   </button></li>)}
  </ul>
  {!visible.length&&<p role="status">{filter==='equipped'?'目前裝備沒有符合條件的特效卡或套裝成員；可使用「查看全部」查閱完整圖鑑。':'查無符合條件的卡片，請調整搜尋或篩選。'}</p>}
  {shown.length+shownMembers.length>limit&&<button type="button" onClick={()=>setLimit(n=>n+35)}>顯示更多特效（剩 {shown.length+shownMembers.length-limit}）</button>}
   </div>
   <div className="dummy-effect-selection" aria-label="所選卡片詳細資訊">
    {chosen?chosen.member?<StatOnlyMemberDetail key={chosen.group.id} group={chosen.group} equipped={equipped} cardStep={cardStep} links={exactSetLinks(sets,chosen.group.id)} onOpenSet={openSet} initialVersion={initialNavigation?.kind==='card'&&initialNavigation.id===String(chosen.group.id)?initialNavigation.key:undefined}/>:<CardDetail key={chosen.group.id} group={chosen.group} cardStep={cardStep} equipped={equipped} equippedSlots={equippedSlots} runs={runs} onTrace={onTrace} renderReference={renderReference} links={exactSetLinks(sets,chosen.group.id)} onOpenSet={openSet} initialVersion={initialNavigation?.kind==='card'&&initialNavigation.id===String(chosen.group.id)?initialNavigation.key:undefined}/>:<p>選擇卡片後，將於此顯示特效說明、模型限制與公式來源。</p>}
   </div>
  </div>
  <IndependentAdditionPanel options={options} equipped={equipped} cardStep={cardStep}/>
  <details className="dummy-box dummy-effect-sets" data-effect-sets><summary>卡片套裝（{sets.length} 組）</summary>
  <p>件數以圖鑑獨立成員／配對計數，非實際角色占用。列出套裝條件不代表已納入傷害；27 組已有成員門檻與至少部分參考規則；未完整建模的機制仍未知。</p>
  {exactSets.error&&<p role="alert">目前配裝有卡片版本或配置孔位無法完整核對，所有套裝門檻與效果未知；不採用替代版本。</p>}
  <label>套裝門檻篩選<select aria-label="套裝門檻篩選" value={setThresholdFilter} onChange={e=>setSetThresholdFilter(e.target.value)}><option value="all">全部 27 組</option><option value="met">目前達成門檻</option><option value="not-met">未達成門檻</option><option value="unknown">待核條件／配置未知</option></select></label>
  {sets.filter(set=>{const auto=exactSets.rows.find(r=>r.membership.setId===set.id);return setThresholdFilter==='all'||setThresholdFilter==='met'&&!!auto?.membership.activatedTiers.length||setThresholdFilter==='not-met'&&auto?.status==='not-met'||setThresholdFilter==='unknown'&&(!auto||auto.status==='met-unknown'||auto.status==='met-partial')}).map(set=>{const automatic=exactSets.rows.find(r=>r.membership.setId===set.id),membership=automatic?.membership;return <details className="dummy-effect-entry" key={set.id} data-set-id={set.id}>
   <summary><span>{set.name}<small> · {set.kind==='pair'?'王卡雙卡':'多卡套裝'} · 目前 {membership?membership.count+' '+(membership.unit==='pairs'?'對':'件'):'未知'} · {setAutoStatusText[automatic?.status??'unknown']}</small></span><span className="dummy-coverage-badge">{(STATIC_SET_IDS.has(set.id)||set.kind==='pair')?'條件／參數參考':EVENT_SET_IDS.has(set.id)?'獨立事件參考':'規則已收錄／未建模'}{set.status==='modeled-partial'?' · 共用 DPS 部分接入':''}</span></summary>
   <div className="dummy-effect-body">
    <p>圖鑑門檻：{set.tiers.join('／')}{set.unit}；{membership?membership.activatedTiers.length?'符合成員門檻 '+membership.activatedTiers.join('／')+'（場景及機制仍須確認）':'未達成員門檻':'門檻未知'}</p>
    <p>{set.description.replace('目前裝配階級：',exactSets.error||membership?.exactCards.some((c,i,a)=>a.some((x,j)=>i!==j&&x.baseId===c.baseId&&x.key!==c.key))?'其中已裝配版本參考（控制階級未知）：':'目前裝配階級：')}</p>{set.status==='modeled-partial'&&<p>{set.reason}</p>}
    {membership&&<EffectSetReferencePanel key={membership.setId} membership={membership} autoMode={setSceneMode} automatic={automatic}/>}
    <ul>{set.members.map(id=><li key={id}>{membership?.matchedBaseIds.includes(id)?'已裝備':exactSets.error?'未核對':'未裝備'} · {memberBaseIds.has(id)?<button type="button" data-open-member={id} onClick={()=>openCard(id)}>{name(id)} #{id}</button>:<span>{name(id)} #{id}（圖鑑版本待核）</span>}</li>)}</ul>
   </div>
  </details>})}
  </details>
 </section>;
}
