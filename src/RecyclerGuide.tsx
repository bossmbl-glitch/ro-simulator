import {useState} from 'react';
import {NumberInput} from './NumberInput';
import {recyclerSummary,expectedDraws,probabilityAtLeastOne} from './recycler-calculators';

const fmt=(n:number)=>n.toLocaleString('zh-TW',{maximumFractionDigits:2});

export function RecyclerGuide(){
  const [lap,setLap]=useState(1);
  const [count,setCount]=useState(10);
  const [pool,setPool]=useState<'regular'|'raid'>('regular');
  const [probability,setProbability]=useState('');
  const [pity,setPity]=useState('');
  const rate=Number(probability);
  const validRate=probability.trim()!==''&&Number.isFinite(rate)&&rate>0&&rate<=100;
  const pityCount=Number(pity);
  const validPity=pity.trim()!==''&&Number.isSafeInteger(pityCount)&&pityCount>0;
  const result=validRate?probabilityAtLeastOne(rate/100,count,validPity?pityCount:undefined):null;
  return <div className="combat-guide">
    <h2>卡片回收員</h2>
    <p className="combat-lead">每日回收抽數 · 一般卡與副本卡獨立計算</p>
    <p className="combat-note">V0.26.0 公告：一般卡片回收員不收英雄卡，「英雄回收」即將開放。<a href="?page=events#hero-cards">英雄卡說明</a></p>
    <dl className="combat-defenses combat-facts">
      <div><dt>1–4 週目<strong>每日 20 抽</strong></dt></div>
      <div><dt>5 週目<strong>每日 15 抽</strong></dt></div>
      <div><dt>6 週目<strong>每日 10 抽</strong></dt></div>
    </dl>
    <div className="combat-tool">
      <div className="combat-tool-heading"><h3>回收與抽卡試算</h3><p>機率與保底尚未證實，請自行填入試算。</p></div>
      <div className="combat-tool-fields">
        <label className="combat-field">卡池類型<select value={pool} onChange={e=>setPool(e.target.value as 'regular'|'raid')}><option value="regular">一般遠征卡</option><option value="raid">團隊副本卡</option></select></label>
        <label className="combat-field">卡片週目<select value={lap} onChange={e=>setLap(Number(e.target.value))}>{[1,2,3,4,5,6].map(n=><option key={n} value={n}>{n} 週目</option>)}</select></label>
        <label className="combat-field">預計抽取次數<NumberInput min={1} max={10000} value={count} onNumber={n=>setCount(Math.floor(n))}/></label>
        <label className="combat-field">目標卡單抽機率（%）<input type="number" inputMode="decimal" min="0.0001" max="100" step="any" placeholder="請輸入遊戲內顯示值" value={probability} onChange={e=>setProbability(e.target.value)}/></label>
      </div>
      <details className="combat-tool-advanced"><summary>保底抽數（選填）{validPity?' · '+pityCount+' 抽':''}</summary><label className="combat-field">保底抽數（選填）<input type="number" inputMode="numeric" min="1" step="1" placeholder="未確認就留空" value={pity} onChange={e=>setPity(e.target.value)}/></label></details>
      <div className="combat-tool-results" aria-live="polite">
        <div className="combat-tool-result"><span>目前選擇的每日抽數</span><strong>{recyclerSummary(lap).dailyLimit} 抽</strong><small>{pool==='raid'?'副本回收卡池獨立計算':'一般卡池；本次抽數不等於每天可抽數'}</small></div>
        <div className="combat-tool-result"><span>至少抽中一次（模型試算）</span><strong>{result===null?'待輸入':fmt(result*100)+'%'}</strong><small>{validPity?'以自行輸入的保底門檻推估':'未輸入保底時，假設每抽獨立'}</small></div>
        <div className="combat-tool-result"><span>無保底平均等待抽數</span><strong>{validRate?fmt(expectedDraws(rate/100))+' 抽':'待輸入'}</strong><small>幾何分配期望值，不是必中抽數</small></div>
      </div>
      {probability!==''&&!validRate&&<p className="combat-note" role="alert">單抽機率必須大於 0%、且不超過 100%。</p>}
      {pity!==''&&!validPity&&<p className="combat-note" role="alert">保底抽數必須是正整數。</p>}
      <details className="combat-tool-advanced"><summary>試算模型與限制</summary><p>未提供保底時，至少中一次的理論機率為 1 − (1 − p)^n；平均首次中獎抽數為 1/p。輸入保底後，僅模擬「到第 N 抽必定取得指定目標卡」這種假設；若遊戲保底是保證稀有度、卡池類別或每日歸零，結果不適用。</p><p>一至六週目的卡池、團隊副本卡池與各自保底互不混算。第三章的同階卡片權重及不同章節、週目卡池內容不應憑空推斷。</p></details>
    </div>
    <details className="combat-details"><summary>回收數量、各章卡權重與副本卡規則</summary>
     <ul className="combat-key-points">
      <li><strong>回收點數</strong>：MVP 卡 10 點、小王卡 2 點、一般卡 1 點；每 100 點抽 1 張（單次最多 10 抽），依週目各自累計點數、各自每日 20 抽與各自保底（連續 50 抽未中 MVP 卡時保底）。</li>
      <li><strong>各章節單張權重（2026-12-10 更新）</strong>：第一、二章同等級卡片為基準（1×）；第三章卡片單張機率為一、二章同級卡的 <strong>1/2（0.5×）</strong>；2026-12-10 起第四章卡片也加入卡池，單張機率為一、二章同級卡的 <strong>1/4（0.25×）</strong>。保底抽出 MVP 卡亦依同比例加權。</li>
      <li><strong>無際篇章卡（V0.32.0 公告）</strong>：已開放無際篇章的玩家，1～6 週目卡池多了 74 張無際卡，單張機率都比第一～五章的卡低，MVP 卡的總機率不變。實際機率與保底以回收員的「機率表」為準。</li>
      <li><strong>限制</strong>：節慶卡可回收換點數但不可抽中；「・改⁵+N」與「・副本+N」合成卡不可回收；・副本卡與難度卡回收換「副本點數」，僅抽副本卡池。實際卡池與即時機率以伺服器設定為準。</li>
     </ul>
    </details>
    <p className="combat-note">資料依據：HANS 圖書館與 2026-12-10 靜態客戶端（RO_CR）、V0.32.0 公告；自行輸入機率的試算區塊僅供參考。</p>
  </div>;
}
