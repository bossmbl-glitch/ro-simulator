import {useEffect,useMemo,useState} from 'react';
import {exactRelease,loadReleaseIndex,loadReleasePack,readReleaseBoundary,releaseCardEvidence,releaseChanges,releasePackKind,releaseRows,releaseSide,saveReleaseBoundary,type GameReleaseIndex,type GameReleaseSnapshot,type ReleaseBundle,type ReleaseCatalogKind,type ReleaseRow} from './game-release-data';
import './game-release-data.css';
import {GameReleaseRulePreview} from './GameReleaseRulePreview';

type Mode='jerry'|'hans'|'history';
const groups:Record<ReleaseCatalogKind,string>={items:'裝備',cards:'卡片',stages:'關卡',monsters:'怪物',skills:'技能',talents:'天賦',cardSets:'卡片套裝',gearSets:'裝備套裝',mechanics:'遊戲機制與公式資料'};
const fieldNames:Record<string,string>={name:'名稱',originalName:'原始名稱',slot:'部位',equipSlot:'部位',bossRank:'稀有度',jobs:'適用職業',bonuses:'能力',baseStats:'本體能力',starBonuses:'升星能力',effects:'效果參數',tier:'階級',chapter:'章節',lapGS:'各周目 GS 門檻',lapTiers:'各周目裝備階級',levels:'等級',stats:'數值',cooldown:'冷卻',baseDamage:'基礎傷害參數',description:'技能／天賦說明',upgradeDescription:'強化說明',members:'成員',tiers:'套裝件數',text:'套裝效果',pieces:'部位',rank:'轉職',branches:'天賦分支',sources:'取得來源',provenance:'來源核對'};
const compactFields:Partial<Record<ReleaseCatalogKind,string[]>>={
 items:['slot','jobs','baseStats','bonuses','starBonuses'],cards:['equipSlot','bossRank','bonuses','effects'],stages:['chapter','tier','levels','lapGS','lapTiers'],monsters:['bossRank','stats'],skills:['description','cooldown','baseDamage','upgradeDescription'],talents:['rank','description','rule'],cardSets:['members','tiers','text'],gearSets:['source','pieces','bonuses']};
const simpleLabels:Record<string,string>={normal:'普通',mini:'迷你王',mvp:'MVP',weapon:'武器',armor:'鎧甲',accessory:'飾品',head:'頭飾',shield:'盾牌',garment:'披肩',shoes:'鞋子',atk:'物理攻擊',matk:'魔法攻擊',def:'防禦',hp:'HP',damage:'傷害',critChance:'暴擊率',castHaste:'詠唱速度',flee:'迴避',stat:'屬性鍵',value:'登錄值'};
function display(data:unknown):string{
 const format=(v:unknown,depth:number):string=>{
  if(v===null||v===undefined)return '資料未提供';
  if(typeof v==='string')return simpleLabels[v]??v;
  if(typeof v==='number'||typeof v==='boolean')return String(v);
  if(Array.isArray(v))return depth>2?JSON.stringify(v).slice(0,500):v.slice(0,12).map(item=>format(item,depth+1)).join('、')+(v.length>12?'…（共 '+v.length+' 筆）':'');
  if(typeof v==='object'){const entries=Object.entries(v);return depth>2?JSON.stringify(v).slice(0,500):entries.slice(0,12).map(([key,value])=>(simpleLabels[key]??fieldNames[key]??key)+'：'+format(value,depth+1)).join('；')+(entries.length>12?'…（共 '+entries.length+' 項）':'');}
  return String(v);
 };
 const result=format(data,0);return result.length>1200?result.slice(0,1200)+'…（完整內容可展開或下載）':result;
}
function downloadRow(row:ReleaseRow,snapshot:GameReleaseSnapshot){
 const value={version:snapshot.version,sourceCommit:snapshot.commit,sourcePath:row.path,record:row.record};
 const url=URL.createObjectURL(new Blob([JSON.stringify(value,null,2)],{type:'application/json'}));
 const node=document.createElement('a');node.href=url;node.download='hans-'+snapshot.version+'-'+row.id.replace(/[^a-z0-9_-]/gi,'_')+'.json';node.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
}
function CardReleaseEvidence({snapshot,id}:{snapshot:GameReleaseSnapshot;id:string}){
 const [data,setData]=useState<ReleaseBundle|null>(null),[error,setError]=useState(false),[level,setLevel]=useState(1);
 useEffect(()=>{let live=true;setData(null);setError(false);setLevel(1);loadReleasePack(snapshot,'mechanics').then(b=>{if(live)setData(b)}).catch(()=>{if(live)setError(true)});return()=>{live=false}},[snapshot.commit,id]);
 if(error)return <p role="alert">額外卡片參數未能核對，不補用其他版。</p>;
 if(!data)return <p role="status">讀取此節點的精確卡片特效…</p>;
 const e=releaseCardEvidence(data,id),count=Math.max(e.levels.length,e.special.length);
 return <section className="release-card-evidence" aria-label="版本卡片特殊能力">
  <h4>特殊能力及套裝（精確卡片 ID）</h4>
  {!count?<p>此節點沒有此精確卡片 ID 的特效數值表。不能用新版或其他卡片代替。</p>:<>
   <label>登錄階索引<select value={level} onChange={v=>setLevel(Number(v.target.value))}>{Array.from({length:count},(_,i)=><option key={i+1} value={i+1}>{i+1}</option>)}</select></label>
   <p>索引屬來源參數表，不自行轉換成遊戲改造階級。</p>
   {e.special[level-1]&&<p>{e.special[level-1]}</p>}
   {e.levels[level-1]!==undefined&&<pre>{JSON.stringify(e.levels[level-1],null,2)}</pre>}
   {e.discovery!==undefined&&<p>尋寶登錄值：{display(e.discovery)}</p>}
  </>}
  {e.memberships.length>0&&<ul>{e.memberships.map(s=><li key={String(s.id)}><strong>{display(s.name)}</strong><p>{display(s.text)}</p></li>)}</ul>}
  <small>參考來源：hans-card-abilities.json、hans-card-sets.json；數值與卡文是版本快照，不等同已接入角色 DPS。</small>
 </section>;
}
function RowDetails({row,snapshot,group}:{row:ReleaseRow;snapshot:GameReleaseSnapshot;group:ReleaseCatalogKind}){
 const source=snapshot.files[row.path],fields=compactFields[group]??Object.keys(row.record).slice(0,8);
 return <section className="release-detail" aria-label="版本資料明細">
  <h3>{row.name}</h3><p>資料身分：{row.id} · HANS 維基 {snapshot.version} 節點</p>
  <dl>{fields.filter(k=>Object.hasOwn(row.record,k)).map(k=><div key={k}><dt>{fieldNames[k]??k}</dt><dd>{display(row.record[k])}</dd></div>)}</dl>
  {group==='cards'&&<details><summary>版本卡片特效與套裝</summary><CardReleaseEvidence key={snapshot.commit+':'+row.id} snapshot={snapshot} id={row.id}/></details>}
  <details><summary>精確資料與來源</summary>
   <p>檔案：{row.path} · 來源版本：{source?.sourceVersion??'原始資料沒有獨立版本標記'}。此為維基快照，不等同 Jerry 實裝或完整同版戰鬥公式。</p>
   {source&&<p>Git blob：{source.gitBlob} <a href={'https://github.com/hans-ro-fanwiki/hans-ro-fanwiki.github.io/blob/'+snapshot.commit+'/'+row.path} target="_blank" rel="noreferrer">查看原始維基資料</a></p>}
   <button type="button" onClick={()=>downloadRow(row,snapshot)}>下載這筆版本資料 JSON</button>
   <pre>{JSON.stringify(row.record,null,2).slice(0,16000)}{JSON.stringify(row.record).length>16000?'\n…其餘請下載完整資料。':''}</pre>
  </details>
 </section>;
}
export function GameReleaseData({initialKind='items'}:{initialKind?:ReleaseCatalogKind}){
 const [index,setIndex]=useState<GameReleaseIndex|null>(null),[indexError,setIndexError]=useState(false);
 const [mode,setMode]=useState<Mode>('hans'),[boundary,setBoundary]=useState(''),[history,setHistory]=useState('');
 const [group,setGroup]=useState<ReleaseCatalogKind>(initialKind),[query,setQuery]=useState(''),[limit,setLimit]=useState(30);
 const [loaded,setLoaded]=useState<{key:string;bundle:ReleaseBundle}|null>(null),[error,setError]=useState('');
 const [showRules,setShowRules]=useState(false);
 const [diffId,setDiffId]=useState<string|null>(null),[onlyFuture,setOnlyFuture]=useState(false);
 const [selected,setSelected]=useState<string|null>(null),[compare,setCompare]=useState(false),[compareLoaded,setCompareLoaded]=useState<{key:string;bundle:ReleaseBundle}|null>(null),[compareError,setCompareError]=useState('');
 const [status,setStatus]=useState('');
 useEffect(()=>{let live=true;loadReleaseIndex().then(value=>{if(live){setIndex(value);setBoundary(readReleaseBoundary(localStorage,value));setHistory(value.latestReference)}}).catch(()=>{if(live)setIndexError(true)});return()=>{live=false}},[]);
 const version=mode==='jerry'?boundary:mode==='history'?history:index?.latestReference??'';
 const snapshot=index?exactRelease(index,version):null;
 const pack=releasePackKind(group);
 const key=snapshot?snapshot.commit+':'+pack:'';
 const left=index&&boundary?exactRelease(index,boundary):null;
 const right=index?exactRelease(index,index.latestReference):null;
 const other=mode==='hans'?left:right;
 const otherKey=other?other.commit+':'+pack:'';
 useEffect(()=>{let live=true;setLoaded(null);setError('');setSelected(null);setLimit(30);if(snapshot)loadReleasePack(snapshot,pack).then(bundle=>{if(live)setLoaded({key,bundle})}).catch(e=>{if(live)setError(e instanceof Error?e.message:'資料讀取失敗')});return()=>{live=false}},[key]);
 useEffect(()=>{let live=true;setCompareLoaded(null);setCompareError('');if(compare&&other&&key!==otherKey)loadReleasePack(other,pack).then(bundle=>{if(live)setCompareLoaded({key:otherKey,bundle})}).catch(e=>{if(live)setCompareError(e instanceof Error?e.message:'差異讀取失敗')});return()=>{live=false}},[compare,key,otherKey]);
 const rowResult=useMemo(()=>{if(loaded?.key!==key)return {rows:[] as ReleaseRow[],problem:''};try{return {rows:releaseRows(loaded.bundle,group),problem:''};}catch(e){return {rows:[] as ReleaseRow[],problem:String(e)}}},[loaded,key,group]);
 const comparison=useMemo(()=>{if(!compare||!other||key===otherKey||compareLoaded?.key!==otherKey||loaded?.key!==key)return null;try{const older=releaseRows(compareLoaded.bundle,group),current=rowResult.rows;return mode==='hans'?releaseChanges(older,current):releaseChanges(current,older);}catch{return null}},[compare,compareLoaded,loaded,key,otherKey,mode,group,rowResult.rows]);
 const search=query.trim().toLocaleLowerCase();
 const futureIds=useMemo(()=>new Set(comparison?.filter(c=>c.status==='added'||c.status==='changed').map(c=>c.id)??[]),[comparison]);
 const filtered=rowResult.rows.filter(row=>(!onlyFuture||mode!=='hans'||futureIds.has(row.id))&&(!search||(row.name+' '+row.id).toLocaleLowerCase().includes(search)));
 const row=rowResult.rows.find(r=>r.id===selected);
 const summary=comparison&&['added','removed','changed','same'].map(s=>comparison.filter(c=>c.status===s).length);
 const changes=comparison?.filter(c=>c.status!=='same'&&(!search||(c.name+' '+c.id).toLocaleLowerCase().includes(search)))??[];
 const detailedChange=changes.find(c=>c.id===diffId);
 const beforeVersion=mode==='hans'?other?.version:snapshot?.version,afterVersion=mode==='hans'?snapshot?.version:other?.version;
 function setCutoff(value:string){if(!index)return;setOnlyFuture(false);if(!saveReleaseBoundary(localStorage,index,value)){setStatus('本機分界未儲存');return;}setBoundary(value);setStatus(value?'已儲存對照分界 '+value+'；不修改正式遊戲規則或角色。':'已清除對照分界。');}
 function changeGroup(v:ReleaseCatalogKind){setGroup(v);setQuery('');setLimit(30);setSelected(null);setDiffId(null);}
 if(indexError)return <p role="alert">版本資料清單無法核對；不以其他版本資料替代。</p>;
 if(!index)return <p role="status">載入 HANS 維基版本節點…</p>;
 return <section className="release-workbench" aria-label="遊戲版本資料瀏覽" id="game-version-data">
  <header><h2>遊戲版本資料</h2><p>Jerry 現行對照與 HANS 先行參考獨立。以下為已凍結的 HANS 維基資料，不代表 Jerry 已實裝或完整戰鬥公式。</p></header>
  <div className="release-controls">
   <label>Jerry 對照分界<select aria-label="Jerry 對照分界" value={boundary} onChange={e=>setCutoff(e.target.value)}>
    <option value="">尚未核對版本</option>{index.snapshots.map(s=><option key={s.version} value={s.version}>{s.version}</option>)}
   </select></label>
   <p className="release-hint">選擇實際公告相符的對照點；此設定只影響本頁資料瀏覽，不切換角色、庫存、現行公式。</p>
   {status&&<p role="status">{status}</p>}
   <div className="release-modes" role="group" aria-label="資料版本分流">
    {([['jerry','Jerry 對照版'],['hans','HANS 先行參考'],['history','歷史節點']] as const).map(([v,label])=><button key={v} type="button" aria-pressed={mode===v} onClick={()=>{setMode(v);setSelected(null);setCompare(false);setOnlyFuture(false);setLimit(30)}}>{label}</button>)}
   </div>
   {mode==='history'&&<label>歷史維基節點<select aria-label="歷史維基節點" value={history} onChange={e=>{setHistory(e.target.value);setSelected(null);setLimit(30)}}>{index.snapshots.map(s=><option key={s.version} value={s.version}>{s.version} · {s.date}</option>)}</select></label>}
  </div>
  {!snapshot?<div className="release-status" role="status"><h3>尚未設定 Jerry 對照分界</h3><p>請先選擇可核對的歷史節點，未確認的版本不套用 HANS 最新值。</p></div>:<>
   <div className="release-status">
    <strong>HANS 維基 {snapshot.version} · {snapshot.date}</strong>
    <span>{releaseSide(snapshot.version,boundary)==='preview'?'分界之後｜先行參考':releaseSide(snapshot.version,boundary)==='through-boundary'?'分界之內｜Jerry 核對用':'Jerry 分界尚未設定'}</span>
    <a href={'https://github.com/hans-ro-fanwiki/hans-ro-fanwiki.github.io/commit/'+snapshot.commit} target="_blank" rel="noreferrer">來源更新節點 {snapshot.commit.slice(0,8)}</a>
    <p>未提供中間版本或完整同版數值時保持待核，不能拿最新值補舊版。</p>
   </div>
   {(group==='items'||group==='cards'||group==='mechanics')&&<details className="release-status" onToggle={e=>setShowRules(e.currentTarget.open)}><summary>此版本機制與獨立試算</summary>{showRules&&<GameReleaseRulePreview key={snapshot.commit+':'+group} snapshot={snapshot} mode={group==='items'?'equipment':group==='cards'?'cards':'both'} cardId={row?.id}/>}</details>}
   <div className="release-counts">{(['items','cards','stages','monsters','skills','cardSets','gearSets'] as const).map(k=><button type="button" key={k} aria-pressed={k===group} onClick={()=>changeGroup(k)}><span>{groups[k]}</span><strong>{snapshot.counts[k]??'待核'}</strong></button>)}</div>
   <div className="release-filters"><label>資料類別<select aria-label="版本資料類別" value={group} onChange={e=>changeGroup(e.target.value as ReleaseCatalogKind)}>{Object.entries(groups).map(([k,label])=><option key={k} value={k}>{label}</option>)}</select></label>
    <label>查詢名稱或 ID<input type="search" value={query} onChange={e=>{setQuery(e.target.value);setLimit(30)}} placeholder="例：別西卜"/></label>
    <button type="button" aria-pressed={compare} disabled={!other||otherKey===key} onClick={()=>{if(compare)setOnlyFuture(false);setCompare(v=>!v)}}>{compare?'收合差異':'比較 Jerry／先行差異'}</button>
    {mode==='hans'&&boundary&&<button type="button" aria-pressed={onlyFuture} disabled={otherKey===key} onClick={()=>{setOnlyFuture(v=>!v);setCompare(true);setLimit(30)}}>{onlyFuture?'顯示完整 HANS 版本':'只看分界後新增／變更'}</button>}
   </div>
   {compare&&compareError&&<p role="alert">{compareError}，不套用其他版本。</p>}
   {compare&&summary&&<section className="release-diff" aria-label="版本資料差異"><h3>版本差異（來源資料，不代表實戰）</h3><p>新增 {summary[0]} · 移除 {summary[1]} · 內容修改 {summary[2]} · 未變 {summary[3]}</p>
    <ul>{changes.slice(0,25).map(c=><li key={c.id}><button type="button" aria-pressed={diffId===c.id} onClick={()=>setDiffId(c.id)}>{c.name} · {c.status==='added'?'新增':c.status==='removed'?'移除':'變更：'+c.fields.map(f=>fieldNames[f]??f).join('、')}</button></li>)}</ul><p>顯示符合搜尋的前 25 筆；上方數量為全類別。來源、圖片與證據欄位改動不當作能力變更。</p>
    {detailedChange&&<section aria-label="版本差異明細"><h4>{detailedChange.name}</h4><div className="release-diff-grid">{([['舊節點',beforeVersion,detailedChange.before],['新節點',afterVersion,detailedChange.after]] as const).map(([label,v,r])=><div key={label}><strong>{label} {v}</strong>{!r?<p>此資料在該節點沒有登錄，不推定遊戲中不存在。</p>:<dl>{(detailedChange.fields.length?detailedChange.fields:compactFields[group]??['name']).filter(f=>Object.hasOwn(r.record,f)).map(f=><div key={f}><dt>{fieldNames[f]??f}</dt><dd>{display(r.record[f])}</dd></div>)}</dl>}</div>)}</div></section>}
   </section>}
   {error||rowResult.problem?<p role="alert">{error||rowResult.problem}；未套用其他版本。</p>:loaded?.key!==key?<p role="status">正在讀取並核對版本資料…</p>:<>
    {onlyFuture&&!comparison?<p role="status">正在核對分界後的變更…</p>:<p role="status">{filtered.length} 筆符合條件 · {groups[group]}</p>}
    <div className="release-grid"><div className="release-list" aria-label="版本資料清單">
     {filtered.slice(0,limit).map(r=><button type="button" key={r.id} aria-pressed={selected===r.id} onClick={()=>setSelected(r.id)}><strong>{r.name}</strong><small>{r.id}</small></button>)}
     {filtered.length>limit&&<button type="button" onClick={()=>setLimit(v=>v+30)}>載入更多（{filtered.length-limit}）</button>}
     {filtered.length===0&&<p>此節點沒有符合的資料，不從新版補入。</p>}
    </div>{row?<RowDetails row={row} snapshot={snapshot} group={group}/>:<p className="release-hint">選擇一筆資料查看該版本的能力、數值及來源。</p>}</div>
   </>}
  </>}
 </section>;
}
