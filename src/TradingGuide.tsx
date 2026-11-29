import {useState} from 'react';
import {tradeFeeEstimate} from './trade-calculators';
const fmt=(n:number)=>n.toLocaleString('zh-TW',{maximumFractionDigits:0});
export function TradingGuide(){
 const [amount,setAmount]=useState(1000000);
 const [rate,setRate]=useState('');
 const pct=Number(rate);
 const valid=rate.trim()!==''&&Number.isFinite(pct)&&pct>=0&&pct<=100;
 const result=valid?tradeFeeEstimate(amount,pct/100):null;
 return <div className="combat-guide">
  <h2>交易與拍賣所</h2>
  <dl className="combat-defenses combat-facts"><div><dt>高額交易<strong>100 萬起</strong></dt></div><div><dt>交易上限<strong>3,000 萬</strong></dt></div><div><dt>拍賣搜尋<strong>多關鍵字</strong></dt></div></dl>
  <div className="combat-tool"><div className="combat-tool-heading"><h3>交易手續費計算機</h3><p>費率尚未確認，請填遊戲結算視窗顯示值。</p></div>
   <div className="combat-tool-fields"><label className="combat-field">交易金額（Zeny）<input type="number" inputMode="numeric" min="0" max="30000000" step="1" value={amount} onChange={e=>setAmount(Math.max(0,Math.min(30000000,Math.floor(Number(e.target.value)||0))))}/></label><label className="combat-field">遊戲顯示費率（%）<input type="number" inputMode="decimal" min="0" max="100" step="any" placeholder="請以遊戲結算值填入" value={rate} onChange={e=>setRate(e.target.value)}/></label></div>
   <div className="combat-tool-results" aria-live="polite"><div className="combat-tool-result"><span>交易手續費</span><strong>{result===null?'待輸入':fmt(result.fee)+' Z'}</strong></div><div className="combat-tool-result"><span>扣費後實收</span><strong>{result===null?'待輸入':fmt(result.received)+' Z'}</strong></div></div>
   {rate!==''&&!valid&&<p role="alert" className="combat-note">費率請填 0 至 100 之間的數字。</p>}
   <details className="combat-tool-advanced"><summary>計算方式與資料不確定性</summary><p>假設手續費由收款者負擔，費用 = ceil(交易金額 × 輸入費率)，實收 = 交易金額 − 費用。這是前端客戶端呈現的預覽計算方式，尚未證明與實際伺服器結算一致。</p><p>官方 V0.17.1 公告指出 100 萬以上可能採 5–16% 分級手續費；當前客戶端的本地預覽階梯與公告區間並不完全一致。為避免誤導，不在此預填任一費率。交易前請以遊戲結算視窗為準。</p></details>
  </div>
  <details className="combat-details"><summary>第二主城斐揚</summary><p>V0.17.2 公告指出可從普隆德拉的藍色傳送門前往第二主城「斐揚」。此處先列已確認的入口，不推測 NPC 座標、開放服務或傳送限制。</p></details>
  <details className="combat-details"><summary>拍賣與擺攤規則</summary><p>V0.17.1 公告預告高額交易分級手續費，拍賣所與擺攤上限調整為 3,000 萬，仍以伺服器與交易結算視窗為準。</p><p>V0.17.2 起可使用空白分隔名稱、卡片、詞條、技能等搜尋詞，結果以遊戲即時顯示為準。</p></details>
  <p className="combat-note">來源：HANS V0.17.1–V0.17.3 官方公告與客戶端靜態資訊。</p>
 </div>;
}
