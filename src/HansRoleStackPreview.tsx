import {useEffect,useMemo,useState} from 'react';
import {exactRelease,loadReleaseIndex,loadReleasePack,type ReleaseBundle,type GameReleaseSnapshot} from './game-release-data';
import {frozenJerryReference} from './jerry-reference-checkpoint';
import {releaseRoleStackPreview,releaseStackCards} from './game-release-rules';

export function HansRoleStackPreview({cardIds,crit,unresolved}:{cardIds:readonly number[];crit:number;unresolved:boolean}){
 const [trial,setTrial]=useState<Record<number,number>>({});
 const [open,setOpen]=useState(false),[source,setSource]=useState<{snapshot:GameReleaseSnapshot;bundle:ReleaseBundle}|null>(null),[failed,setFailed]=useState(false);
 useEffect(()=>{if(!open||source)return;let live=true;
  loadReleaseIndex().then(index=>{const snap=import.meta.env.VITE_JERRY_PRIVATE_SITE==='1'?frozenJerryReference(index):exactRelease(index,index.latestReference);if(!snap)throw Error('No reference');return loadReleasePack(snap,'mechanics').then(bundle=>({snapshot:snap,bundle}))})
   .then(value=>{if(live)setSource(value)}).catch(()=>{if(live)setFailed(true)});
  return()=>{live=false};
 },[open,source]);
 const result=useMemo(()=>source?releaseRoleStackPreview(source.snapshot.version,source.bundle,cardIds,crit,unresolved):null,[source,cardIds,crit,unresolved]);
 const available=useMemo(()=>source?releaseStackCards(source.snapshot.version,source.bundle):[],[source]);
 const hypothetical=useMemo(()=>{if(!source||!Object.values(trial).some(n=>n>0))return null;const ids=[...cardIds,...available.flatMap(c=>Array.from({length:Math.min(trial[c.id]??0,c.max)},()=>c.id))];return releaseRoleStackPreview(source.snapshot.version,source.bundle,ids,crit,unresolved)},[source,trial,available,cardIds,crit,unresolved]);
 return <details className="loadout-advanced-gs" onToggle={e=>setOpen(e.currentTarget.open)}><summary>{import.meta.env.VITE_JERRY_PRIVATE_SITE==='1'?'異●卡額外戰力（估算）':'HANS 先行：異●卡額外戰力'}</summary>
 {open&&<section aria-label="HANS角色疊加戰力參考">
  <p>使用目前方案已插的精確卡片、現有角色模型的原始暴擊率；即時重算額外 GS，不加到 Jerry 總 GS、不改傷害、實際配裝或卡冊。</p>
  {failed?<p role="alert">資料暫時無法載入。</p>:!source?<p role="status">讀取卡片資料…</p>:!result?<p>有無法識別的插槽、暴擊率或公式來源，未提供額外 GS。</p>:<>
   <p>角色暴擊率 {crit.toLocaleString('zh-TW',{maximumFractionDigits:2})}%</p>
   {result.unresolvedVariants.length>0&&<p role="status">有 {result.unresolvedVariants.length} 個可能相關的副本變體 ID 尚無同版疊加適用證據，總額待核。</p>}
   {result.rows.length===0?<p>目前未插入此來源的六張精確異●卡，不由同名、其他版本或庫存推定。</p>:<>
    <p role="status">額外 GS：{result.totalExtraGs===null?'待核':result.totalExtraGs.toLocaleString('zh-TW')}</p>
    <div className="equipment-comparison-scroll"><table aria-label="目前配裝異●卡額外 GS"><thead><tr><th>卡片</th><th>張數</th><th>額外 GS</th><th>說明</th></tr></thead><tbody>{result.rows.map(r=><tr key={r.id}><th>{r.name}</th><td>{r.copies}</td><td>{r.result.status==='known'?r.result.extraGs.toLocaleString('zh-TW'):'待核'}</td><td>{r.result.reason}{r.result.status==='known'&&r.result.capped?'；超過上限計入 '+r.result.effectiveCopies+' 張':''}</td></tr>)}</tbody></table></div>
   </>}
   {available.length>0&&<details className="loadout-stat-baseline"><summary>{import.meta.env.VITE_JERRY_PRIVATE_SITE==='1'?'試算疊加張數（不改配裝）':'先行卡片假設試插（不改原配裝）'}</summary><p>以目前角色暴擊率試算不同張數；不會更動配裝、庫存或總戰力。</p><div className="loadout-fields">{available.map(c=><label key={c.id}>{c.name}<input type="number" aria-label={c.name+'假設張數'} min="0" max={c.max} step="1" value={trial[c.id]??0} onChange={e=>{const n=e.target.valueAsNumber;if(Number.isInteger(n)&&n>=0&&n<=c.max)setTrial(t=>({...t,[c.id]:n}));else if(e.target.value==='')setTrial(t=>({...t,[c.id]:0}));}}/></label>)}</div>{hypothetical&&<p role="status">假設配裝額外 GS：{hypothetical.totalExtraGs===null?'待核':hypothetical.totalExtraGs.toLocaleString('zh-TW')}（包括已插卡與假設加入；條件仍依目前精確搭配卡）</p>}</details>}
  </>}
 </section>}
 </details>
}
