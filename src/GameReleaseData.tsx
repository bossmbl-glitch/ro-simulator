import {useEffect,useMemo,useState} from 'react';
import {compareGameVersions,exactRelease,loadReleaseIndex,loadReleasePack,readReleaseBoundary,releaseCardEvidence,releaseChanges,releasePackKind,releaseRows,releaseCardRows,releaseItemRows,releaseSide,saveReleaseBoundary,type GameReleaseIndex,type GameReleaseSnapshot,type ReleaseBundle,type ReleaseCatalogKind,type ReleaseRow} from './game-release-data';
import './game-release-data.css';
import {GameReleaseRulePreview} from './GameReleaseRulePreview';
import {hasReleaseCardCalculation,releaseCardEffectExample,releaseHellSetBonusExample,type ReleaseEffectMode,type HellSetId} from './game-release-effect-rules';
import {releaseOrdinaryCardExample,releaseOrdinaryCardSpec,type OrdinaryEventInput} from './game-release-ordinary-effects';
import {releaseCardRankLabel} from './game-release-data';
import {HansPreviewCatalogPanel} from './HansPreviewCatalogPanel';
import {Hans039UpdatePanel} from './Hans039UpdatePanel';
import {isHans039Snapshot,hans039CardStatus,hans039SetPaused} from './hans-v0390-preview';
import {CatalogOfficialArtwork} from './CatalogOfficialArtwork';
import {catalogArtworkCandidates} from './catalog-artwork-display';
import {frozenJerryReference,frozenJerryCatalogBundle,isJerryReferenceCheckpoint,JERRY_REFERENCE_CHECKPOINT} from './jerry-reference-checkpoint';
import {checkpointCardCoverage} from './checkpoint-card-coverage';
import {createJerryFrozenEquipmentReference} from './jerry-frozen-equipment-reference';
import {FrozenTalentDetails} from './FrozenTalentDetails';
import type {Equipment,Card} from './types';

type Mode='jerry'|'hans'|'history';
const groups:Record<ReleaseCatalogKind,string>={items:'裝備',cards:'卡片',stages:'關卡',monsters:'怪物',skills:'技能',talents:'天賦',cardSets:'卡片套裝',gearSets:'裝備套裝',mechanics:'遊戲機制與公式資料'};
const fieldNames:Record<string,string>={name:'名稱',originalName:'原始名稱',slot:'部位',equipSlot:'部位',bossRank:'稀有度',jobs:'適用職業',bonuses:'能力',baseStats:'本體能力',starBonuses:'升星能力',effects:'效果參數',tier:'階級',chapter:'章節',lapGS:'各周目 GS 門檻',lapTiers:'各周目裝備階級',levels:'等級',stats:'數值',cooldown:'冷卻',baseDamage:'基礎傷害參數',description:'技能／天賦說明',upgradeDescription:'強化說明',members:'成員',tiers:'套裝件數',text:'套裝效果',pieces:'部位',rank:'轉職',branches:'天賦分支',sources:'取得來源',provenance:'來源核對',abilityLevels:'特殊能力各階數值',abilityDiscovery:'特殊能力尋寶',specialRules:'特殊能力說明',cardSetMemberships:'相關卡片套裝',abilityDescriptions:'原始特效描述',cardModelRules:'卡片登錄規則',equipmentRule:'裝備規則與固定屬性',gearSetMemberships:'相關裝備套裝',needH5:'限地獄Ⅴ來源'};
const compactFields:Partial<Record<ReleaseCatalogKind,string[]>>={
 items:['slot','jobs','baseStats','bonuses','starBonuses','sources','equipmentRule'],cards:['equipSlot','bossRank','bonuses','effects'],stages:['chapter','tier','levels','lapGS','lapTiers'],monsters:['bossRank','stats'],skills:['description','cooldown','baseDamage','upgradeDescription'],talents:['rank','description','rule'],cardSets:['members','tiers','text'],gearSets:['source','needH5','pieces','bonuses','get']};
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
function supplementalPaths(row:ReleaseRow,snapshot:GameReleaseSnapshot){
 const candidates=Object.hasOwn(row.record,'equipmentRule')||Object.hasOwn(row.record,'gearSetMemberships')?['src/data/hans-equipment-rules.json','src/data/hans-gear-sets.json']:
 Object.hasOwn(row.record,'abilityLevels')||Object.hasOwn(row.record,'specialRules')||Object.hasOwn(row.record,'abilityDescriptions')||Object.hasOwn(row.record,'cardModelRules')||Object.hasOwn(row.record,'cardSetMemberships')?['src/data/hans-card-abilities.json','src/data/hans-card-sets.json','src/data/hans-card-model.json','src/data/hans-mvp-descriptions.json']:[];
 return candidates.filter(path=>Object.hasOwn(snapshot.files,path));
}
function downloadRow(row:ReleaseRow,snapshot:GameReleaseSnapshot){
 const value={version:snapshot.version,sourceCommit:snapshot.commit,sourcePath:row.path,supplementalSourcePaths:supplementalPaths(row,snapshot),record:row.record};
 const url=URL.createObjectURL(new Blob([JSON.stringify(value,null,2)],{type:'application/json'}));
 const node=document.createElement('a');node.href=url;node.download='hans-'+snapshot.version+'-'+row.id.replace(/[^a-z0-9_-]/gi,'_')+'.json';node.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
}
function ReferenceCardCalculator({snapshot,data,id,rankIndex}:{snapshot:GameReleaseSnapshot;data:ReleaseBundle;id:string;rankIndex:number}){
 const [copies,setCopies]=useState('1'),[mode,setMode]=useState<ReleaseEffectMode>('ordinary'),[hp,setHp]=useState(''),[loss,setLoss]=useState('');
 const result=releaseCardEffectExample(snapshot.version,data,{cardId:Number(id),rankIndex,copies:copies.trim()?Number(copies):NaN,mode,hpBonusPercent:hp.trim()?Number(hp):undefined,hpLossLastFiveSecondsPercent:loss.trim()?Number(loss):undefined});
 return <section className="release-rule-preview" aria-label="HANS 卡片獨立效果試算"><h4>HANS {snapshot.version} 特效獨立試算</h4>
  <p>只按這筆來源與所選登錄階試算，假設每張卡片皆為此階；不套入 Jerry、角色、庫存、戰力或總 DPS。</p>
  <label>假設插卡張數<input aria-label="假設插卡張數" type="number" min="1" max="100" step="1" value={copies} onChange={e=>setCopies(e.target.value)}/></label>
  <label>戰鬥模式<select aria-label="特效試算戰鬥模式" value={mode} onChange={e=>setMode(e.target.value as ReleaseEffectMode)}><option value="ordinary">一般 PvE</option><option value="world-boss">世界王</option><option value="pvp">PvP／公會戰／主戰場／攻城</option></select></label>
  {id==='4700'&&<label>最大 HP 加成 %<input aria-label="最大 HP 加成百分比" type="number" min="0" step="any" value={hp} onChange={e=>setHp(e.target.value)}/></label>}
  {id==='4705'&&<label>最近 5 秒實際累計 HP 損失（最大 HP 的 %）<input aria-label="最近五秒HP損失百分比" type="number" min="0" step="1" value={loss} onChange={e=>setLoss(e.target.value)}/></label>}
  {result.status==='known'?<div className="release-status" role="status">{result.rows.map(row=><p key={row.label}><strong>{row.label}：{row.value.toLocaleString('zh-TW',{maximumFractionDigits:8})} {row.unit}</strong></p>)}<small>{result.note}</small></div>:<p role="status">{result.reason}</p>}
 </section>;
}
function OrdinaryCardCalculator({snapshot,data,id,rankIndex}:{snapshot:GameReleaseSnapshot;data:ReleaseBundle;id:string;rankIndex:number}){
 const spec=releaseOrdinaryCardSpec(Number(id))!;
 const [event,setEvent]=useState<OrdinaryEventInput['event']>('unspecified');
 const [mode,setMode]=useState<ReleaseEffectMode>('ordinary');
 const [fields,setFields]=useState<Record<string,string>>({});
 const [targetKind,setTargetKind]=useState<OrdinaryEventInput['targetKind']>();
 const field=(k:string,label:string,max?:number,step='any')=><label key={k}>{label}<input aria-label={label} type="number" min="0" max={max} step={step} value={fields[k]??''} onChange={e=>setFields(f=>({...f,[k]:e.target.value}))}/></label>;
 const v=(k:string)=>fields[k]?.trim()?Number(fields[k]):undefined;
 const result=releaseOrdinaryCardExample(snapshot.version,data,{cardId:Number(id),rankIndex,copies:1,mode,event,damage:v('damage'),targets:v('targets'),maxHp:v('maxHp'),hpBonus:v('hpBonus'),hp:v('hp'),targetHp:v('targetHp'),targetKind});
 return <section className="release-rule-preview" aria-label="HANS 普通卡單次事件試算"><h4>單張卡片觸發試算</h4>
 <p>本版單張、單次已知事件，不會自行觸發或套入角色。多張規則及未驗證模式暫不模擬。</p>
 <label>戰鬥模式<select aria-label="普通卡試算戰鬥模式" value={mode} onChange={e=>setMode(e.target.value as ReleaseEffectMode)}><option value="ordinary">一般 PvE</option><option value="world-boss">世界王</option><option value="pvp">PvP／公會戰／主戰場／攻城</option></select></label>
 <p>觸發條件：{spec.event}</p>
 <label>本次條件<select aria-label="普通卡單次觸發條件" value={event} onChange={e=>setEvent(e.target.value as OrdinaryEventInput['event'])}><option value="unspecified">尚未指定</option><option value="confirmed">已達成條件</option><option value="not-triggered">未達成條件</option></select></label>
 {event==='confirmed'&&<>
 {spec.damage&&field('damage',spec.damage)}
 {spec.targets&&field('targets',spec.targets,1000,'1')}
 {spec.maxHp&&field('maxHp','最大 HP')}
 {spec.hpBonus&&field('hpBonus','最大 HP 加成 %')}
 {spec.hp&&field('hp','當時 HP %',100)}
 {spec.targetHp&&field('targetHp','目標判定時 HP %',100)}
 {spec.targetKind&&<label>敵人類型<select aria-label="單次事件敵人類型" value={targetKind??''} onChange={e=>setTargetKind((e.target.value||undefined) as OrdinaryEventInput['targetKind'])}><option value="">請選擇</option><option value="normal">普通</option><option value="elite">菁英</option><option value="boss">頭目</option></select></label>}
 </>}
 {result.status==='known'?<div className="release-status" role="status">{result.rows.map(r=><p key={r.label}><strong>{r.label}：{r.value.toLocaleString('zh-TW',{maximumFractionDigits:8})} {r.unit}</strong></p>)}<small>{result.note}</small></div>:<p role="status">{result.reason}</p>}
 </section>
}
function CardReleaseEvidence({snapshot,id}:{snapshot:GameReleaseSnapshot;id:string}){
 const [data,setData]=useState<ReleaseBundle|null>(null),[error,setError]=useState(false),[level,setLevel]=useState(1);
 useEffect(()=>{let live=true;setData(null);setError(false);setLevel(1);loadReleasePack(snapshot,'mechanics').then(b=>{if(live)setData(b)}).catch(()=>{if(live)setError(true)});return()=>{live=false}},[snapshot.commit,id]);
 if(error)return <p role="alert">額外卡片參數未能核對，不補用其他版。</p>;
 if(!data)return <p role="status">讀取此節點的精確卡片特效…</p>;
 const e=releaseCardEvidence(data,id),count=Math.max(e.levels.length,e.special.length,e.descriptions.length);
 return <section className="release-card-evidence" aria-label="版本卡片特殊能力">
  <h4>特殊能力及套裝（精確卡片 ID）</h4>
  {!count?<p>此節點沒有此精確卡片 ID 的特效數值表。不能用新版或其他卡片代替。</p>:<>
   <label>登錄階索引<select value={level} onChange={v=>setLevel(Number(v.target.value))}>{Array.from({length:count},(_,i)=><option key={i+1} value={i+1}>{releaseCardRankLabel(snapshot.version,i+1,count)}</option>)}</select></label>
   <p>精確來源索引；先行版已核對的階級名稱一併顯示。地獄Ⅴ特殊能力與Ⅳ同列，不等於基礎卡片效果相同。</p>
   {(e.special[level-1]||e.descriptions[level-1])&&<p>{e.special[level-1]||e.descriptions[level-1]}</p>}
   {e.levels[level-1]!==undefined&&<details><summary>來源數值細節</summary><pre>{JSON.stringify(e.levels[level-1],null,2)}</pre></details>}
   {e.discovery!==undefined&&<p>尋寶登錄值：{display(e.discovery)}</p>}
  </>}
  {e.memberships.length>0&&<ul>{e.memberships.map(s=><li key={String(s.id)}><strong>{display(s.name)}{hans039SetPaused(snapshot,String(s.id))&&'（效果暫停）'}</strong><p>{display(s.text)}</p></li>)}</ul>}
  {compareGameVersions(snapshot.version,'0.38.0')<=0&&!hans039CardStatus(snapshot,id)&&releaseOrdinaryCardSpec(Number(id))&&e.special.length===22?<OrdinaryCardCalculator key={snapshot.commit+':'+id+':'+level} snapshot={snapshot} data={data} id={id} rankIndex={level}/>:!hans039CardStatus(snapshot,id)&&hasReleaseCardCalculation(snapshot.version,data,Number(id))?<ReferenceCardCalculator key={snapshot.commit+':'+id} snapshot={snapshot} data={data} id={id} rankIndex={level}/>:<p>此卡尚無獨立效果試算；保留該版登錄規則，未確認的傷害不以零計。</p>}
  <small>參考來源：hans-card-abilities.json、hans-card-sets.json、hans-mvp-descriptions.json；數值與卡文是版本快照，不等同已接入角色 DPS。</small>
 </section>;
}
async function loadBrowsePack(snapshot:GameReleaseSnapshot,kind:ReleaseCatalogKind){
 if(kind==='cards'||kind==='items'){const [catalog,mechanics]=await Promise.all([loadReleasePack(snapshot,'catalog'),loadReleasePack(snapshot,'mechanics')]);
  if(isJerryReferenceCheckpoint(snapshot)&&import.meta.env.VITE_JERRY_PRIVATE_SITE==='1'){const frozen=frozenJerryCatalogBundle(snapshot,catalog,mechanics);if(!frozen)throw Error('分界圖鑑資料無法核對');if(kind==='cards'&&!checkpointCardCoverage(snapshot,frozen,frozen))throw Error('卡片特效登錄不完整');if(kind==='items'&&!createJerryFrozenEquipmentReference(snapshot,catalog,mechanics))throw Error('裝備階級登錄不完整');return frozen;}
  return {...catalog,...mechanics};}
 return loadReleasePack(snapshot,releasePackKind(kind));
}
function browseRows(bundle:ReleaseBundle,kind:ReleaseCatalogKind){return kind==='cards'?releaseCardRows(bundle):kind==='items'?releaseItemRows(bundle):releaseRows(bundle,kind);}
function HellSetCalculator({snapshot,row}:{snapshot:GameReleaseSnapshot;row:ReleaseRow}){
 const [data,setData]=useState<ReleaseBundle|null>(null),[failed,setFailed]=useState(false);
 const names:Record<HellSetId,string>={hell_dragon:'黑龍冥騎',hell_crimson:'赤焰煉獄',hell_abyss:'墮天深淵'};
 const [counts,setCounts]=useState<Record<HellSetId,string>>({hell_dragon:row.id==='hell_dragon'?'6':'0',hell_crimson:row.id==='hell_crimson'?'6':'0',hell_abyss:row.id==='hell_abyss'?'6':'0'});
 useEffect(()=>{let active=true;loadReleasePack(snapshot,'mechanics').then(v=>{if(active)setData(v)}).catch(()=>{if(active)setFailed(true)});return()=>{active=false}},[snapshot.commit]);
 const result=data?releaseHellSetBonusExample(snapshot.version,data,{hell_dragon:counts.hell_dragon.trim()?Number(counts.hell_dragon):NaN,hell_crimson:counts.hell_crimson.trim()?Number(counts.hell_crimson):NaN,hell_abyss:counts.hell_abyss.trim()?Number(counts.hell_abyss):NaN}):null;
 return <section className="release-rule-preview" aria-label="HANS 地獄套裝獨立試算"><h4>HANS {snapshot.version} 地獄Ⅴ套裝</h4>
  <p>請以不同裝備部位且確實符合地獄Ⅴ掉落或兌換資格的假設件數試算；三套合計最多 6 件。</p>
  {(Object.keys(names) as HellSetId[]).map(id=><label key={id}>{names[id]} 件數<input type="number" min="0" max="6" step="1" value={counts[id]} onChange={e=>setCounts(p=>({...p,[id]:e.target.value}))}/></label>)}
  {failed?<p role="alert">此節點套裝來源未能核對。</p>:!result?<p role="status">核對套裝規則…</p>:result.status==='unknown'?<p role="status">{result.reason}</p>:<><div className="equipment-comparison-scroll"><table><thead><tr><th>屬性</th><th>原合計</th><th>生效</th><th>共用上限</th></tr></thead><tbody>{result.bonuses.map(b=><tr key={b.name+b.unit}><th>{b.name}</th><td>+{b.raw}{b.unit}</td><td>+{b.applied}{b.unit}</td><td>+{b.cap}{b.unit}</td></tr>)}</tbody></table></div><small>{result.description}</small></>}
 </section>;
}
function RowDetails({row,snapshot,group}:{row:ReleaseRow;snapshot:GameReleaseSnapshot;group:ReleaseCatalogKind}){
 const source=snapshot.files[row.path],fields=compactFields[group]??Object.keys(row.record).slice(0,8);
 return <section className="release-detail" aria-label="版本資料明細">
  {import.meta.env.VITE_JERRY_PRIVATE_SITE==='1'&&(group==='items'||group==='cards')&&<span className="art large" role="img" aria-label={row.name}><CatalogOfficialArtwork candidates={catalogArtworkCandidates(group==='items'?'item':'card',row.record as unknown as Equipment|Card,{VITE_JERRY_PRIVATE_SITE:import.meta.env.VITE_JERRY_PRIVATE_SITE,VITE_JERRY_PRIVATE_ARTWORK:import.meta.env.VITE_JERRY_PRIVATE_ARTWORK})} fallback={<span>{row.name.slice(0,1)}</span>}/></span>}
  <h3>{row.name}</h3><p>資料身分：{row.id} · HANS 維基 {snapshot.version} 節點</p>
  {group==='cards'&&hans039CardStatus(snapshot,row.id)&&<p className="release-status">{hans039CardStatus(snapshot,row.id)==='domain-unopened'?'王域尚未開放；掉落與合成待公告，不代表可取得。':'副本卡登錄；實際開放、掉落及兌換待遊戲確認。'}</p>}
  {group==='cardSets'&&hans039SetPaused(snapshot,row.id)&&<p className="release-status"><strong>套裝效果暫停生效</strong>；公開公告待修正後再開放，不計算戰鬥收益。</p>}
  <dl>{fields.filter(k=>Object.hasOwn(row.record,k)).map(k=><div key={k}><dt>{fieldNames[k]??k}</dt><dd>{display(row.record[k])}</dd></div>)}</dl>
  {group==='talents'&&<FrozenTalentDetails key={row.id} job={row.record}/>}
  {group==='items'&&Array.isArray(row.record.sources)&&row.record.sources.length>0&&row.record.sources.every(v=>v&&typeof v==='object'&&Object.hasOwn(v,'hell5')&&(v as {hell5?:boolean}).hell5===true)&&<p className="release-status">此件只登錄 T10・地獄Ⅴ來源；不使用舊地獄Ⅳ裝備階級。</p>}
  {group==='gearSets'&&row.record.needH5===true&&<HellSetCalculator key={snapshot.commit+':'+row.id} snapshot={snapshot} row={row}/>}
  {group==='cards'&&<details><summary>版本卡片特效與套裝</summary><CardReleaseEvidence key={snapshot.commit+':'+row.id} snapshot={snapshot} id={row.id}/></details>}
  <details><summary>精確資料與來源</summary>
   <p>檔案：{row.path} · 來源版本：{source?.sourceVersion??'原始資料沒有獨立版本標記'}。此為維基快照，不等同 Jerry 實裝或完整同版戰鬥公式。</p>
   {source&&<p>Git blob：{source.gitBlob} <a href={'https://github.com/hans-ro-fanwiki/hans-ro-fanwiki.github.io/blob/'+snapshot.commit+'/'+row.path} target="_blank" rel="noreferrer">查看原始維基資料</a></p>}
   {supplementalPaths(row,snapshot).length>0&&<ul>{supplementalPaths(row,snapshot).map(path=><li key={path}><a href={'https://github.com/hans-ro-fanwiki/hans-ro-fanwiki.github.io/blob/'+snapshot.commit+'/'+path} target="_blank" rel="noreferrer">{path.split('/').at(-1)}</a> · {snapshot.files[path].gitBlob.slice(0,8)}</li>)}</ul>}
   <button type="button" onClick={()=>downloadRow(row,snapshot)}>下載這筆版本資料 JSON</button>
   <pre>{JSON.stringify(row.record,null,2).slice(0,16000)}{JSON.stringify(row.record).length>16000?'\n…其餘請下載完整資料。':''}</pre>
  </details>
 </section>;
}
export function GameReleaseData({initialKind='items'}:{initialKind?:ReleaseCatalogKind}){
 const [index,setIndex]=useState<GameReleaseIndex|null>(null),[indexError,setIndexError]=useState(false);
 const privateCheckpoint=import.meta.env.VITE_JERRY_PRIVATE_SITE==='1';
 const [mode,setMode]=useState<Mode>(privateCheckpoint?'jerry':'hans'),[boundary,setBoundary]=useState(''),[history,setHistory]=useState('');
 const [group,setGroup]=useState<ReleaseCatalogKind>(initialKind),[query,setQuery]=useState(''),[limit,setLimit]=useState(30);
 const [slotFilter,setSlotFilter]=useState(''),[sourceFilter,setSourceFilter]=useState('');
 const [loaded,setLoaded]=useState<{key:string;bundle:ReleaseBundle}|null>(null),[error,setError]=useState('');
 const [showRules,setShowRules]=useState(false);
 const [diffId,setDiffId]=useState<string|null>(null),[onlyFuture,setOnlyFuture]=useState(false);
 const [selected,setSelected]=useState<string|null>(null),[compare,setCompare]=useState(false),[compareLoaded,setCompareLoaded]=useState<{key:string;bundle:ReleaseBundle}|null>(null),[compareError,setCompareError]=useState('');
 const [status,setStatus]=useState('');
 useEffect(()=>{let live=true;loadReleaseIndex().then(value=>{if(live){setIndex(value);setBoundary(privateCheckpoint?(frozenJerryReference(value)?.version??''):readReleaseBoundary(localStorage,value));setHistory(value.latestReference)}}).catch(()=>{if(live)setIndexError(true)});return()=>{live=false}},[]);
 const version=mode==='jerry'?boundary:mode==='history'?history:index?.latestReference??'';
 const snapshot=index?exactRelease(index,version):null;
 const pack=releasePackKind(group);
 const key=snapshot?snapshot.commit+':'+pack+(group==='cards'||group==='items'?'+mechanics':''):'';
 const left=index&&boundary?exactRelease(index,boundary):null;
 const right=index?exactRelease(index,index.latestReference):null;
 const other=mode==='hans'?left:right;
 const otherKey=other?other.commit+':'+pack+(group==='cards'||group==='items'?'+mechanics':''):'';
 useEffect(()=>{let live=true;setLoaded(null);setError('');setSelected(null);setLimit(30);if(snapshot)loadBrowsePack(snapshot,group).then(bundle=>{if(live)setLoaded({key,bundle})}).catch(e=>{if(live)setError(e instanceof Error?e.message:'資料讀取失敗')});return()=>{live=false}},[key]);
 useEffect(()=>{let live=true;setCompareLoaded(null);setCompareError('');if(compare&&other&&key!==otherKey)loadBrowsePack(other,group).then(bundle=>{if(live)setCompareLoaded({key:otherKey,bundle})}).catch(e=>{if(live)setCompareError(e instanceof Error?e.message:'差異讀取失敗')});return()=>{live=false}},[compare,key,otherKey]);
 const rowResult=useMemo(()=>{if(loaded?.key!==key)return {rows:[] as ReleaseRow[],problem:''};try{return {rows:browseRows(loaded.bundle,group),problem:''};}catch(e){return {rows:[] as ReleaseRow[],problem:String(e)}}},[loaded,key,group]);
 const comparison=useMemo(()=>{if(!compare||!other||key===otherKey||compareLoaded?.key!==otherKey||loaded?.key!==key)return null;try{const older=browseRows(compareLoaded.bundle,group),current=rowResult.rows;return mode==='hans'?releaseChanges(older,current):releaseChanges(current,older);}catch{return null}},[compare,compareLoaded,loaded,key,otherKey,mode,group,rowResult.rows]);
 const search=query.trim().toLocaleLowerCase();
 const futureIds=useMemo(()=>new Set(comparison?.filter(c=>c.status==='added'||c.status==='changed').map(c=>c.id)??[]),[comparison]);
 const slots=useMemo(()=>[...new Set(rowResult.rows.map(r=>String(r.record.slot??r.record.equipSlot??'')).filter(Boolean))].sort(),[rowResult.rows]);
 const matchesSource=(row:ReleaseRow)=>!sourceFilter||Array.isArray(row.record.sources)&&row.record.sources.some(s=>s&&typeof s==='object'&&(sourceFilter==='hell-v'?(s as {hell5?:boolean}).hell5===true:sourceFilter==='boundless'?Array.isArray((s as {stageRefs?:unknown[]}).stageRefs)&&(s as {stageRefs:unknown[]}).stageRefs.some(ref=>!!ref&&typeof ref==='object'&&String((ref as {stageId?:unknown}).stageId??'').startsWith('bd1_')):(s as {sourceType?:string}).sourceType===sourceFilter));
 const filtered=rowResult.rows.filter(row=>(!slotFilter||String(row.record.slot??row.record.equipSlot??'')===slotFilter)&&matchesSource(row)&&(!onlyFuture||mode!=='hans'||futureIds.has(row.id))&&(!search||(row.name+' '+row.id).toLocaleLowerCase().includes(search)));
 const row=rowResult.rows.find(r=>r.id===selected);
 const summary=comparison&&['added','removed','changed','same'].map(s=>comparison.filter(c=>c.status===s).length);
 const changes=comparison?.filter(c=>c.status!=='same'&&(!search||(c.name+' '+c.id).toLocaleLowerCase().includes(search)))??[];
 const detailedChange=changes.find(c=>c.id===diffId);
 const beforeVersion=mode==='hans'?other?.version:snapshot?.version,afterVersion=mode==='hans'?snapshot?.version:other?.version;
 function setCutoff(value:string){if(!index||privateCheckpoint)return;setOnlyFuture(false);if(!saveReleaseBoundary(localStorage,index,value)){setStatus('本機分界未儲存');return;}setBoundary(value);setStatus(value?'已儲存對照分界 '+value+'；不修改正式遊戲規則或角色。':'已清除對照分界。');}
 function changeGroup(v:ReleaseCatalogKind){setGroup(v);setQuery('');setSlotFilter('');setSourceFilter('');setLimit(30);setSelected(null);setDiffId(null);}
 if(indexError)return <p role="alert">版本資料清單無法核對；不以其他版本資料替代。</p>;
 if(!index)return <p role="status">載入 HANS 維基版本節點…</p>;
 return <section className="release-workbench" aria-label="遊戲版本資料瀏覽" id="game-version-data">
  <header><h2>遊戲版本資料</h2><p>Jerry 現行對照與 HANS 先行參考獨立。以下為已凍結的 HANS 維基資料，不代表 Jerry 已實裝或完整戰鬥公式。</p></header>
  <div className="release-controls">
   <label>Jerry 對照分界<select aria-label="Jerry 對照分界" value={boundary} disabled={privateCheckpoint} onChange={e=>setCutoff(e.target.value)}>
    <option value="">尚未核對版本</option>{index.snapshots.map(s=><option key={s.version} value={s.version}>{s.version}</option>)}
   </select></label>
   <p className="release-hint">{privateCheckpoint?'12/30 已凍結目前核對資料為 Jerry 對照節點；之後 HANS 新資料列為先行版。實際遊戲係數由新版木樁校正；原角色與舊戰報保留。':'選擇實際公告相符的對照點；此設定只影響本頁資料瀏覽，不切換角色、庫存、現行公式。'}</p>
   {status&&<p role="status">{status}</p>}
   <div className="release-modes" role="group" aria-label="資料版本分流">
    {([['jerry','Jerry 對照版'],['hans','HANS 先行參考'],['history','歷史節點']] as const).map(([v,label])=><button key={v} type="button" aria-pressed={mode===v} onClick={()=>{setMode(v);setSelected(null);setCompare(false);setOnlyFuture(false);setLimit(30)}}>{label}</button>)}
   </div>
   {mode==='history'&&<label>歷史維基節點<select aria-label="歷史維基節點" value={history} onChange={e=>{setHistory(e.target.value);setSelected(null);setLimit(30)}}>{index.snapshots.map(s=><option key={s.version} value={s.version}>{s.version} · {s.date}</option>)}</select></label>}
  </div>
  {!snapshot?<div className="release-status" role="status"><h3>尚未設定 Jerry 對照分界</h3><p>請先選擇可核對的歷史節點，未確認的版本不套用 HANS 最新值。</p></div>:<>
   <div className="release-status">
    <strong>{privateCheckpoint&&mode==='jerry'?'Jerry 凍結對照（HANS 維基來源）':'HANS 維基'} {snapshot.version} · {snapshot.date}</strong>
    {privateCheckpoint&&mode==='jerry'&&isJerryReferenceCheckpoint(snapshot)&&<p data-jerry-reference-checkpoint={JERRY_REFERENCE_CHECKPOINT.id}>版本節點：{JERRY_REFERENCE_CHECKPOINT.date} · 包含術語校正 {JERRY_REFERENCE_CHECKPOINT.terminologyCommit.slice(0,8)}。僅圖鑑資料已對齊；新遊戲實測與傷害模型仍分開驗證。</p>}
    <span>{releaseSide(snapshot.version,boundary)==='preview'?'分界之後｜先行參考':releaseSide(snapshot.version,boundary)==='through-boundary'?'分界之內｜Jerry 核對用':'Jerry 分界尚未設定'}</span>
    <a href={'https://github.com/hans-ro-fanwiki/hans-ro-fanwiki.github.io/commit/'+snapshot.commit} target="_blank" rel="noreferrer">來源更新節點 {snapshot.commit.slice(0,8)}</a>
    <p>未提供中間版本或完整同版數值時保持待核，不能拿最新值補舊版。</p>
   </div>
   {mode!=='jerry'&&isHans039Snapshot(snapshot)&&<Hans039UpdatePanel key={snapshot.commit} snapshot={snapshot}/>}
   {mode==='hans'&&!privateCheckpoint&&(group==='items'||group==='cards')&&<HansPreviewCatalogPanel key={group} initialKind={group} renderArtwork={(kind,entity,fallback)=><CatalogOfficialArtwork candidates={catalogArtworkCandidates(kind,entity,{VITE_JERRY_PRIVATE_SITE:import.meta.env.VITE_JERRY_PRIVATE_SITE,VITE_JERRY_PRIVATE_ARTWORK:import.meta.env.VITE_JERRY_PRIVATE_ARTWORK})} fallback={fallback}/>}/>}
   {(group==='items'||group==='cards'||group==='mechanics')&&<details className="release-status" onToggle={e=>setShowRules(e.currentTarget.open)}><summary>此版本機制與獨立試算</summary>{showRules&&<GameReleaseRulePreview key={snapshot.commit+':'+group} snapshot={snapshot} mode={group==='items'?'equipment':group==='cards'?'cards':'both'} cardId={row?.id}/>}</details>}
   {privateCheckpoint&&mode==='jerry'&&group==='cards'&&loaded?.key===key&&!error&&<p className="release-hint" data-checkpoint-card-coverage>170 種特效、3,740 階參數與觸發文字已逐筆核對。資料已備齊，實際觸發與戰報仍由新版木樁驗證。</p>}
   <div className="release-counts">{(['items','cards','stages','monsters','skills','cardSets','gearSets'] as const).map(k=><button type="button" key={k} aria-pressed={k===group} onClick={()=>changeGroup(k)}><span>{groups[k]}</span><strong>{snapshot.counts[k]??'待核'}</strong></button>)}</div>
   <div className="release-filters"><label>資料類別<select aria-label="版本資料類別" value={group} onChange={e=>changeGroup(e.target.value as ReleaseCatalogKind)}>{Object.entries(groups).map(([k,label])=><option key={k} value={k}>{label}</option>)}</select></label>
    {privateCheckpoint&&(group==='items'||group==='cards')&&<><label>部位<select aria-label="版本裝備部位" value={slotFilter} onChange={e=>{setSlotFilter(e.target.value);setSelected(null);setLimit(30)}}><option value="">全部</option>{slots.map(s=><option key={s} value={s}>{simpleLabels[s]??({head_top:'頭飾',acc:'飾品',offhand:'副手'} as Record<string,string>)[s]??s}</option>)}</select></label><label>取得來源<select aria-label="版本裝備來源" value={sourceFilter} onChange={e=>{setSourceFilter(e.target.value);setSelected(null);setLimit(30)}}><option value="">全部</option><option value="boundless">第六章／無際</option><option value="hell-v">地獄Ⅴ</option><option value="raid">副本</option><option value="monsterDrop">怪物掉落</option></select></label></>}
    <label>查詢名稱或 ID<input type="search" value={query} onChange={e=>{setQuery(e.target.value);setLimit(30)}} placeholder="例：別西卜"/></label>
    <button type="button" aria-pressed={compare} disabled={!other||otherKey===key} onClick={()=>{if(compare)setOnlyFuture(false);setCompare(v=>!v)}}>{compare?'收合差異':'比較 Jerry／先行差異'}</button>
    {mode==='hans'&&boundary&&<button type="button" aria-pressed={onlyFuture} disabled={otherKey===key} onClick={()=>{setOnlyFuture(v=>!v);setCompare(true);setLimit(30)}}>{onlyFuture?'顯示完整 HANS 版本':'只看分界後新增／變更'}</button>}
   </div>
   {compare&&compareError&&<p role="alert">{compareError}，不套用其他版本。</p>}
   {compare&&summary&&<section className="release-diff" aria-label="版本資料差異"><h3>版本差異（來源資料，不代表實戰）</h3><p>新增 {summary[0]} · 移除 {summary[1]} · 內容修改 {summary[2]} · 未變 {summary[3]}</p>
    <ul>{changes.slice(0,25).map(c=><li key={c.id}><button type="button" aria-pressed={diffId===c.id} onClick={()=>setDiffId(c.id)}>{c.name} · {c.status==='added'?'新增':c.status==='removed'?'移除':'變更：'+c.fields.map(f=>fieldNames[f]??f).join('、')}</button></li>)}</ul><p>顯示符合搜尋的前 25 筆；上方數量為全類別。來源、圖片與證據欄位改動不當作能力變更；卡片與裝備差異也包含該節點的特殊能力、登錄數值及套裝成員。</p>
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
