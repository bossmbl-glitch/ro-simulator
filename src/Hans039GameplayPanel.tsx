import {useEffect,useState} from 'react';
import {exactRelease,loadReleaseIndex,loadReleasePack} from './game-release-data';
import {isHans039Snapshot} from './hans-v0390-preview';
import {makeHans039Gameplay} from './hans-v0390-gameplay';
export function Hans039GameplayPanel({mode='both'}:{mode?:'challenge'|'gacha'|'both'}){
 const [open,setOpen]=useState(false),[failed,setFailed]=useState(false),[data,setData]=useState<ReturnType<typeof makeHans039Gameplay>>(null);
 useEffect(()=>{if(!open)return;let current=true;setFailed(false);loadReleaseIndex().then(async index=>{const s=exactRelease(index,'0.39.0');if(!s||!isHans039Snapshot(s))throw Error('not exact reference');return makeHans039Gameplay(s,await loadReleasePack(s,'mechanics'))}).then(d=>{if(current){if(d)setData(d);else setFailed(true)}}).catch(()=>{if(current)setFailed(true)});return()=>{current=false}},[open]);
 return <details className="release-status hans039-gameplay" onToggle={e=>setOpen(e.currentTarget.open)}><summary>HANS 0.39 先行公告：{mode==='challenge'?'極限挑戰與 T11':mode==='gacha'?'轉蛋與背飾':'極限挑戰、T11 與轉蛋'}</summary>
  {open&&(failed?<p role="alert">公開公告資料無法核對；不以其他版本數值替換。</p>:!data?<p role="status">核對 0.39 公開公告…</p>:<section aria-label="0.39 玩法公告參考">
   <p>只供 0.39 先行規則查閱；Jerry 現行 0.38 對照、掉落、角色、庫存及實際遊戲不會被修改。</p>
   {mode!=='gacha'&&<section aria-label="極限挑戰與 T11"><h4>極限挑戰與 T11 升階機率</h4>
    <div className="equipment-comparison-scroll"><table><thead><tr><th>挑戰難度</th><th>T10→T11 機率倍率</th><th>無際套裝掉落倍率</th></tr></thead><tbody>{data.challenge.rows.map(r=><tr key={r.tier}><th>×{r.tier}</th><td>約 ×{r.t11Relative}</td><td>×{r.boundlessSetRelative}</td></tr>)}</tbody></table></div>
    <p><strong>倍率不是百分比。</strong> 適用公告的{data.challenge.applies.join('、')}；第五章與無際篇章仍有每場與每日上限。基礎升階機率與上限數值未公布，不計算絕對掉率。</p><p>英雄關卡每日保底裝備英雄詞綴更強；無際套裝部件品質改善。其他場景的精確適用範圍待遊戲確認。</p>
   </section>}
   {mode!=='challenge'&&<section aria-label="轉蛋與背飾"><h4>轉蛋代幣及背飾</h4><p><strong>每週取得上限 {data.gacha.tokenWeeklyCapBefore.toLocaleString()}→{data.gacha.tokenWeeklyCap.toLocaleString()} 枚</strong>，關卡、副本、世界王、主戰場、無限之塔合計；交易購得代幣不列入上限。</p>
    <ul><li>裝備與道具、武器時裝（{data.gacha.weaponCount}）、帽子時裝（{data.gacha.hatCount}）、背飾（{data.gacha.backTotal}）為四個獨立池，各自有保底。</li><li>背飾池 {data.gacha.backNormalCount} 件時裝及 {data.gacha.grandPrizeCount} 件大獎；大獎合計 {data.gacha.grandTotalProbability*100}%。</li><li>有能力的背飾不得交易。每池實際價格、保底次數、一般背飾交易、個別大獎機率待確認。</li></ul>
   </section>}
   <p><a href="https://github.com/hans-ro-fanwiki/hans-ro-fanwiki.github.io/blob/4899d8684f338856d33f17bf90d85e2994f43e15/public/data/balance.json" target="_blank" rel="noreferrer">0.39 公開公告彙整（12/28–30）</a></p>
  </section>)}
 </details>;
}
