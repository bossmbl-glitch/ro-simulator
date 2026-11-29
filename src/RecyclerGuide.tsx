import {useState} from 'react';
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
    <p className="combat-lead">把不要的卡片回收，再抽取對應卡池。一般卡、副本卡的計算與保底獨立；實際費用、機率與保底以遊戲內回收員顯示為準。</p>
    <dl className="combat-defenses">
      <div><dt>一至四週目<strong>每日 20 抽</strong></dt><dd>V0.17.2 全服回收抽取次數調整；此值為公告標示的次數。</dd></div>
      <div><dt>五週目<strong>每日 15 抽</strong></dt><dd>依 V0.17.2 公告。</dd></div>
      <div><dt>六週目<strong>每日 10 抽</strong></dt><dd>依 V0.17.2 公告。</dd></div>
    </dl>
    <div className="combat-tool">
      <div className="combat-tool-heading"><h3>回收與抽卡試算</h3><p>依你的遊戲畫面輸入機率／保底門檻；網站不提供未證實的官方預設數值。</p></div>
      <div className="combat-tool-fields">
        <label className="combat-field">卡池類型<select value={pool} onChange={e=>setPool(e.target.value as 'regular'|'raid')}><option value="regular">一般遠征卡</option><option value="raid">團隊副本卡</option></select></label>
        <label className="combat-field">卡片週目<select value={lap} onChange={e=>setLap(Number(e.target.value))}>{[1,2,3,4,5,6].map(n=><option key={n} value={n}>{n} 週目</option>)}</select></label>
        <label className="combat-field">預計抽取次數<input type="number" inputMode="numeric" min={1} max={10000} value={count} onChange={e=>setCount(Math.min(10000,Math.max(1,Math.floor(Number(e.target.value)||1))))}/></label>
        <label className="combat-field">目標卡單抽機率（%）<input type="number" inputMode="decimal" min="0.0001" max="100" step="any" placeholder="請輸入遊戲內顯示值" value={probability} onChange={e=>setProbability(e.target.value)}/></label>
        <label className="combat-field">保底抽數（選填）<input type="number" inputMode="numeric" min="1" step="1" placeholder="未確認就留空" value={pity} onChange={e=>setPity(e.target.value)}/></label>
      </div>
      <div className="combat-tool-results" aria-live="polite">
        <div className="combat-tool-result"><span>目前選擇的每日抽數</span><strong>{recyclerSummary(lap).dailyLimit} 抽</strong><small>{pool==='raid'?'副本回收卡池獨立計算':'一般卡池；本次抽數不等於每天可抽數'}</small></div>
        <div className="combat-tool-result"><span>至少抽中一次（模型試算）</span><strong>{result===null?'待輸入':fmt(result*100)+'%'}</strong><small>{validPity?'以自行輸入的保底門檻推估':'未輸入保底時，假設每抽獨立'}</small></div>
        <div className="combat-tool-result"><span>無保底平均等待抽數</span><strong>{validRate?fmt(expectedDraws(rate/100))+' 抽':'待輸入'}</strong><small>幾何分配期望值，不是必中抽數</small></div>
      </div>
      {probability!==''&&!validRate&&<p className="combat-note" role="alert">單抽機率必須大於 0%、且不超過 100%。</p>}
      {pity!==''&&!validPity&&<p className="combat-note" role="alert">保底抽數必須是正整數。</p>}
      <details className="combat-tool-advanced"><summary>試算模型與限制</summary><p>未提供保底時，至少中一次的理論機率為 1 − (1 − p)^n；平均首次中獎抽數為 1/p。輸入保底後，僅模擬「到第 N 抽必定取得指定目標卡」這種假設；若遊戲保底是保證稀有度、卡池類別或每日歸零，結果不適用。</p><p>一至六週目的卡池、團隊副本卡池與各自保底互不混算。第三章的同階卡片權重及不同章節、週目卡池內容不應憑空推斷。</p></details>
    </div>
    <details className="combat-details"><summary>回收數量與副本卡規則</summary><p>依 V0.17.1 客戶端流程，副本卡回收獨立計算，首領卡與其他卡的回收價值有不同權重；抽取費用、機率、保底和每日上限的完整設定由伺服器提供，尚無法單靠靜態客戶端保證實際數字。</p></details>
    <p className="combat-note">資料依據：HANS V0.17.1–V0.17.3 公告與靜態客戶端；所有自行輸入機率的結果均為假設性試算。</p>
  </div>;
}
