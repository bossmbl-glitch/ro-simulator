import {useEffect,useMemo,useState,type ReactNode} from 'react';
import {releaseCardRankLabel} from './game-release-data.ts';
import {loadHansPreviewCatalogPanel,previewPanelRows,type HansPreviewCatalogPanelModel,type PreviewPanelKind} from './hans-preview-catalog-panel-model.ts';
import {BookOpen,Shield} from 'lucide-react';
import type {Card,Equipment} from './types';

const labels:Record<string,string>={weapon:'武器',armor:'身體／盔甲',shield:'盾牌',garment:'披肩',shoes:'鞋子',accessory:'飾品',acc:'飾品',headgear:'頭飾',head_top:'頭上',head_mid:'頭中',head_low:'頭下'};
const slotName=(slot:string)=>labels[slot]??'部位待核';
const releaseRoot='https://github.com/hans-ro-fanwiki/hans-ro-fanwiki.github.io/blob/';
const recordUrl=(commit:string,path:string)=>releaseRoot+commit+'/'+path;
const kinds:ReadonlyArray<readonly [PreviewPanelKind,string]>=[['items','新裝備'],['cards','新異●卡'],['changed','卡片數值變更']];
const record=(v:unknown):v is Record<string,unknown>=>!!v&&typeof v==='object'&&!Array.isArray(v);
export type HansPreviewCatalogPanelProps={initialKind?:PreviewPanelKind;onBrowseRecord?:(kind:'items'|'cards',id:number)=>void;renderArtwork?:(kind:'item'|'card',entity:Equipment|Card|undefined,fallback:ReactNode)=>ReactNode};
/** Load only when explicitly opened, with three verified archive packs and no
 * current catalog or storage writes. Future unsupported snapshots fail closed. */
export function HansPreviewCatalogPanel({initialKind='items',onBrowseRecord,renderArtwork}:HansPreviewCatalogPanelProps){
 const [open,setOpen]=useState(false),[model,setModel]=useState<HansPreviewCatalogPanelModel|null>(null),[failed,setFailed]=useState(false);
 const [retry,setRetry]=useState(0);
 useEffect(()=>{if(!open||model)return;let live=true;setFailed(false);loadHansPreviewCatalogPanel().then(v=>{if(live)setModel(v)}).catch(()=>{if(live)setFailed(true)});return()=>{live=false}},[open,model,retry]);
 return <details className="release-status hans-preview-catalog-panel" onToggle={e=>setOpen(e.currentTarget.open)}><summary>HANS 0.38.0 歷史圖鑑：新增及數值變更</summary>
  {open&&<section className="release-workbench" aria-label="HANS 0.38 歷史圖鑑預覽">
   <p>唯讀資料瀏覽，只顯示來源已核對的圖鑑差異；不是實際可裝備或插卡清單，不改 JERRY 現行、角色、庫存、存檔及傷害木樁。</p>
   {failed?<div role="alert"><p>先行版資料完整性或版本未能核對；不使用其他版本補入。</p><button type="button" onClick={()=>setRetry(x=>x+1)}>重試核對</button></div>:!model?<p role="status">讀取資料並核對 SHA-256…</p>:<HansPreviewCatalogView model={model} initialKind={initialKind} onBrowseRecord={onBrowseRecord} renderArtwork={renderArtwork}/>}
  </section>}
 </details>;
}
function CardRankEvidence({model,id}:{model:HansPreviewCatalogPanelModel;id:number}){
 const card=model.overlay.card(id);
 const [rank,setRank]=useState(0);
 const evidence=card?model.overlay.cardRank(id,rank):null;
 if(!card)return null;
 return <section aria-label="先行卡片登錄階">
  {card.registeredRankCount?<label>精確登錄階<select aria-label="先行卡片登錄階" value={rank} onChange={e=>setRank(Number(e.target.value))}>{Array.from({length:card.registeredRankCount},(_,i)=><option value={i} key={i}>{releaseCardRankLabel(model.snapshot.version,i+1,card.registeredRankCount??0)}</option>)}</select></label>:<p>此卡無可核對登錄階。</p>}
  {evidence&&<><p>{evidence.description??'本階特效文字未登錄，不以其他階或舊卡補入。'}</p><details><summary>原始登錄參數（非最終傷害）</summary><pre>{JSON.stringify(evidence.parameters,null,2)}</pre></details></>}
  {card.sets.length>0&&<p>相關套裝：{card.sets.map(s=>record(s)&&typeof s.name==='string'?s.name:'未提供名稱').join('、')}</p>}
  <small>登錄階資料不等同可實際插卡或完整效果已接入。</small>
 </section>;
}
/** Ready view is also separately exercisable in render tests. */
export function HansPreviewCatalogView({model,initialKind='items',onBrowseRecord,renderArtwork}:{model:HansPreviewCatalogPanelModel}&HansPreviewCatalogPanelProps){
 const [kind,setKind]=useState<PreviewPanelKind>(initialKind),[query,setQuery]=useState(''),[slot,setSlot]=useState('all'),[selected,setSelected]=useState<number|null>(null);
 const tabs=useMemo(()=>previewPanelRows(model,kind),[kind,model]);
 const slots=[...new Set(tabs.map(r=>r.slot))];
 const rows=previewPanelRows(model,kind,query,slot);
 const current=rows.find(r=>r.id===selected)??rows[0];
 const gear=kind==='items'&&current?model.overlay.equipment(current.id):null;
 const card=kind==='cards'&&current?model.overlay.card(current.id):null;
 const change=kind==='changed'&&current?model.changes.find(x=>x.id===current.id):null;
 const imageEntity=gear?.item??(current?model.overlay.card(current.id)?.card:undefined);
 const imageKind=kind==='items'?'item':'card';
 const fallback=imageKind==='item'?<Shield size={35}/>:<BookOpen size={35}/>;
 const count={items:model.newGear.length,cards:model.newCards.length,changed:model.changes.length};
 return <div className="release-workbench" data-hans-preview-verified={model.snapshot.commit}>
  <p role="status"><strong>來源已核對 · HANS {model.snapshot.version}</strong>　比較 HANS 封存 {model.baseline.version}（非 JERRY 版本認定）。</p>
  <div className="release-counts" role="group" aria-label="先行版圖鑑分類">{kinds.map(([id,label])=><button key={id} type="button" aria-pressed={kind===id} onClick={()=>{setKind(id);setQuery('');setSlot('all');setSelected(null)}}><span>{label}</span><strong>{count[id]}</strong></button>)}</div>
  <p className="release-hint">另外 {model.terminologyChanges.length} 筆既有卡僅更新「持續傷害」名稱為「中毒、燃燒與出血傷害」，數值不變；不計入數值變更。</p>
  <div className="release-filters"><label>名稱、ID 或效果<input type="search" aria-label="搜尋先行圖鑑" value={query} onChange={e=>{setQuery(e.target.value);setSelected(null)}}/></label>
   <label>部位<select aria-label="先行版部位篩選" value={slot} onChange={e=>{setSlot(e.target.value);setSelected(null)}}><option value="all">全部</option>{slots.map(s=><option key={s} value={s}>{slotName(s)}</option>)}</select></label>
  </div>
  <p role="status">{rows.length} 筆符合條件</p>
  <div className="release-grid"><div className="release-list" aria-label="先行圖鑑清單">{rows.map(row=><button type="button" key={row.id} aria-pressed={current?.id===row.id} onClick={()=>setSelected(row.id)}><strong>{row.name}</strong><small>{slotName(row.slot)} · {row.id}{kind==='items'?' · T10 地獄Ⅴ':''}</small></button>)}{!rows.length&&<p>沒有符合資料。</p>}</div>
   {current&&<section className="release-detail" aria-label="先行圖鑑資料明細"><div className="detail-hero"><span className={'art large '+imageKind} role="img" aria-label={current.name}>{renderArtwork?renderArtwork(imageKind,imageEntity,fallback):fallback}</span><div className="hero-info"><h3>{current.name}</h3><p>{slotName(current.slot)} · ID {current.id}</p></div></div>
    {gear&&<><p><strong>T10 地獄Ⅴ</strong> · {gear.setReferences.map(s=>record(s)&&typeof s.name==='string'?s.name:'未提供套裝名稱').join('、')}</p>
     <p>限地獄Ⅴ裝備來源；首領掉落替換機率未公開，不推定其他階級。</p>
     {gear.item.baseStats&&<p>本體登錄（不含升星、強化與套裝）：{Object.entries(gear.item.baseStats).map(([key,value])=>(key==='atk'?'物攻':key==='matk'?'魔攻':key==='def'?'防禦':key==='wlv'?'武器等級':key==='elv'?'裝備等級':key)+' '+value).join('、')}</p>}
     {gear.item.bonuses.length>0&&<ul>{gear.item.bonuses.map(b=><li key={b}>{b}</li>)}</ul>}
     <p><a href={recordUrl(model.snapshot.commit,'src/data/hans-gear-sets.json')} target="_blank" rel="noreferrer">套裝版本紀錄</a></p></>}
    {card&&<><p>迷你王登錄 · 普通卡 GS 底階 · {card.registeredRankCount??'待核'} 個特殊能力登錄階。</p>
     <ul>{card.card.bonuses.map(b=><li key={b}>{b}</li>)}</ul>
     <p>{[...new Set(card.card.sources.map(s=>s.detail??s.label??'來源未提供'))].join('、')}</p>
     <CardRankEvidence key={current.id} model={model} id={current.id}/></>}
    {change&&<div className="release-diff-grid"><div><strong>封存 {model.baseline.version}</strong><ul>{change.beforeBonuses.length?change.beforeBonuses.map(b=><li key={b}>{b}</li>):<li>無該項數值登錄</li>}</ul></div><div><strong>先行 {model.snapshot.version}</strong><ul>{change.afterBonuses.map(b=><li key={b}>{b}</li>)}</ul></div></div>}
    <p><a href={recordUrl(model.snapshot.commit,'public/data/catalog.json')} target="_blank" rel="noreferrer">先行版本圖鑑紀錄（搜尋 ID {current.id}）</a>{change&&<> · <a href={recordUrl(model.baseline.commit,'public/data/catalog.json')} target="_blank" rel="noreferrer">舊版本圖鑑紀錄</a></>}{card&&<> · <a href={recordUrl(model.snapshot.commit,'src/data/hans-card-abilities.json')} target="_blank" rel="noreferrer">登錄階版本紀錄</a></>}</p>
    {onBrowseRecord&&<button type="button" onClick={()=>onBrowseRecord(kind==='items'?'items':'cards',current.id)}>查看完整先行版本資料</button>}
   </section>}
  </div>
  <details><summary>資料來源與分界</summary><p>先行圖鑑、機制、比較基準資料包皆通過解壓後 SHA-256 核對；保留原始裝備／卡片 ID。不代表已完整支援這些裝備、變體或技能效果。</p><p><a href={recordUrl(model.overlay.terminologyCommit,'public/data/catalog.json')} target="_blank" rel="noreferrer">最新術語更新紀錄（只改文字）</a></p></details>
 </div>;
}
