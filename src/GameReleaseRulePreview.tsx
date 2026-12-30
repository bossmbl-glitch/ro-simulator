import {useEffect,useMemo,useState} from 'react';
import {loadReleasePack,type GameReleaseSnapshot,type ReleaseBundle} from './game-release-data';
import {releaseEquipmentRules,releaseHell5AffixExample,releaseNeutralFallback,releaseStackCards,releaseStackExtraGs} from './game-release-rules';
const number=(n:number|null)=>n===null?'待核':n.toLocaleString('zh-TW',{maximumFractionDigits:3});
export function GameReleaseRulePreview({snapshot,mode,cardId}:{snapshot:GameReleaseSnapshot;mode:'equipment'|'cards'|'both';cardId?:string}){
 const [data,setData]=useState<ReleaseBundle|null>(null),[error,setError]=useState(false);
 const [id,setId]=useState(4699),[copies,setCopies]=useState('2'),[crit,setCrit]=useState('100'),[partner,setPartner]=useState(false);
 useEffect(()=>{let live=true;setData(null);setError(false);loadReleasePack(snapshot,'mechanics').then(v=>{if(live)setData(v)}).catch(()=>{if(live)setError(true)});return()=>{live=false}},[snapshot.commit]);
 const equipment=useMemo(()=>data?releaseEquipmentRules(snapshot.version,data):[],[data,snapshot.version]);
 const stack=useMemo(()=>data?releaseStackCards(snapshot.version,data):[],[data,snapshot.version]);
 useEffect(()=>{if(cardId&&stack.some(s=>String(s.id)===cardId))setId(Number(cardId))},[cardId,stack]);
 const current=stack.find(s=>s.id===id);
 const result=data&&current&&copies.trim()&&crit.trim()?releaseStackExtraGs(snapshot.version,data,id,Number(copies),Number(crit),partner):null;
 if(error)return <p role="alert">未能核對此節點的規則資料。</p>;
 if(!data)return <p role="status">核對此版來源係數…</p>;
 return <section aria-label="獨立版本規則試算" className="release-rule-preview">
  <p>僅用目前所選 HANS 維基節點的來源，不更動角色面板、卡冊、Jerry 公式，亦不是遊戲實測。</p>
  {mode!=='cards'&&<section aria-label="版本裝備倍率">
   <h4>難度與整件／額外詞綴倍率</h4>
   {!equipment.length?<p>此節點沒有可核對的難度來源。</p>:<div className="equipment-comparison-scroll"><table><thead><tr><th>難度</th><th>整件倍率</th><th>額外詞綴</th><th>詞綴顯示乘數</th><th>公告前值</th></tr></thead><tbody>{equipment.map(e=><tr key={e.name}><th>{e.name}</th><td>{number(e.whole)}</td><td>{number(e.affix)}</td><td>{e.affixScale===undefined?'—':number(e.affixScale)}</td><td>{e.before===undefined?'—':number(e.before)}</td></tr>)}</tbody></table></div>}
   {equipment.some(r=>r.before!==undefined)&&<><p>0.37 公告前後整件倍率差異：{equipment.filter(r=>r.before!==undefined).map(e=>e.name+' '+((e.whole!/e.before!-1)*100).toFixed(2)+'%').join('、')}。不是完整 GS 或 DPS 增幅。</p><p>PvP／公會戰／主戰場／世界王減半；套用與取整順序、未登錄詞綴仍待核。</p></>}
   {releaseHell5AffixExample(snapshot.version,data)&&<p>上游 0.37／0.38 詞綴顯示分支：地獄Ⅴ仍取地獄Ⅳ額外詞綴 2.3 與顯示乘數 1.13。T10 單手持盾範例：主屬性 {releaseHell5AffixExample(snapshot.version,data)!.displayPrimary}、暴擊率 {number(releaseHell5AffixExample(snapshot.version,data)!.displayCritPercent)}%。這是維基程式結果，伺服器實際是否同樣處理仍待確認，未把 1.65 乘上額外詞綴。</p>}
   {snapshot.version==='0.37.0'||snapshot.version==='0.38.0'?<p>轉蛋 T11 與神話 T11 的舊來源額外詞綴係數 1.3／2.7 屬 0.27.1 登錄，不能與 0.37 新整件倍率直接混算；完整新版本詞綴待核。</p>:null}
   {releaseNeutralFallback(snapshot.version,data)&&<p>{releaseNeutralFallback(snapshot.version,data)}</p>}
  </section>}
  {mode!=='equipment'&&<section aria-label="版本異●卡疊加戰力">
   <h4>異●卡額外戰力</h4>
   {!stack.length?<p>此節點未登錄 V0.38 疊加 GS 規則，不拿新版表補舊版。</p>:<>
    <label>卡片<select aria-label="疊加戰力卡片" value={id} onChange={e=>setId(Number(e.target.value))}>{stack.map(s=><option value={s.id} key={s.id}>{s.name}（最多{s.max}張）</option>)}</select></label>
    <label>插卡張數<input aria-label="疊加卡張數" type="number" min="0" step="1" value={copies} onChange={e=>setCopies(e.target.value)}/></label>
    {id===4699&&<label>角色暴擊率 %<input aria-label="鬼牌暴擊率" type="number" min="0" step="any" value={crit} onChange={e=>setCrit(e.target.value)}/></label>}
    {current?.requiresPartner&&<label className="release-partner"><input type="checkbox" checked={partner} onChange={e=>setPartner(e.target.checked)}/>符合來源指定的搭配卡條件</label>}
    {result?.status==='known'?<div className="release-status" role="status"><strong>額外 GS：{number(result.extraGs)}</strong><span>{result.reason} · 有效張數 {result.effectiveCopies}{result.capped?'（已達上限）':''}</span></div>:<p role="status">{result?.reason??'請核對張數／暴擊率'}</p>}
    <p>來源 0.38.0 疊加表與鬼牌公式，只計額外顯示戰力，不加到傷害、觸發率、暴擊率或實際庫存。</p>
   </>}
  </section>}
 </section>
}
