import {useState} from 'react';
import {NumberInput} from './NumberInput';
import {MAX_TRADE_AMOUNT,tradeFeeEstimate} from './trade-calculators';
import {V0220} from './v0220';
import v0260 from './data/hans-v0260.json';
import v0282 from './data/hans-v0282.json';
const fmt=(n:number)=>n.toLocaleString('zh-TW',{maximumFractionDigits:0});
export function TradingGuide(){
 const [amount,setAmount]=useState(1000000);
 const [rate,setRate]=useState('');
 const pct=Number(rate);
 const valid=rate.trim()!==''&&Number.isFinite(pct)&&pct>=0&&pct<=100;
 const result=valid?tradeFeeEstimate(amount,pct/100):null;
 return <div className="combat-guide">
  <h2>交易與拍賣所</h2>
  <details className="combat-details"><summary>聊天交易、組隊與邀請權限（V0.22.0）</summary>
   <ul className="combat-key-points"><li>點擊聊天中的玩家名稱即可發起交易或邀請組隊；對方在其他大廳時，會先詢問是否移動過去。</li><li>收到跨大廳組隊邀請可選「{V0220.chat.crossLobbyPartyOptions[0]}」或「{V0220.chat.crossLobbyPartyOptions[1]}」。</li><li>密語的設定可分別控制誰能發起交易與組隊邀請：{V0220.chat.permissions.join('／')}。</li></ul>
   <p className="combat-note">來源：12/6 V0.22.0 官方公告；實際操作未逐項實測。</p>
  </details>
  <details className="combat-details" open><summary>時裝交易、招募與交易頻道（V{v0260.version}）</summary>
   <ul className="combat-key-points">
    <li>頭飾時裝和時裝武器都能面對面交易、上拍賣所、擺攤，三個地方都多了「時裝」分類，可以搜尋，也能依部位或來源篩選。一次交易最多放 {v0260.costumeTradeMax} 件；正在穿的時裝上架時會自動脫下。</li>
    <li>不能交易的時裝會反灰，點一下會說明原因，例如綁定帳號、從背包頭飾收進收藏、已經在拍賣所／攤位／交易視窗裡；買方已經擁有的時裝也不能再買。</li>
    <li>聊天新增「招募」頻道：團長在副本的團視窗按「📣 分享到招募」，其他人點貼文就能直接加入；團滿、出發或解散時貼文會自動變灰。</li>
    <li>聊天新增「交易」頻道：每則要附 1 件物品，每則 {v0260.tradeChannelCost.toLocaleString('en-US')} 卡普拉點數，別人點物品名就能看到詳細說明。</li>
    <li>轉蛋代幣也能交易。V0.26.0 規定拍賣、擺攤只能用 {v0260.gacha.tokenTradeHours} 小時前入帳的代幣；V0.27.0 起用戶端已拿掉 24 小時的說明，錯誤訊息改為「暫時不能上架或轉出」，實際規則以遊戲內為準。<a href="?page=events#gacha">轉蛋機說明</a></li>
   </ul>
   <p className="combat-note">來源：12/11 V{v0260.version} 官方公告；實際操作未逐項實測。</p>
  </details>
  <dl className="combat-defenses combat-facts"><div><dt>上架費<strong>2%</strong></dt><dd>最少 5 點，不退還</dd></div><div><dt>拍賣上架<strong>同時 100 件</strong></dt><dd>每天 200 次</dd></div><div><dt>擺攤<strong>每攤 20 件</strong></dt><dd>放 12 小時</dd></div></dl>
  <div className="combat-tool"><div className="combat-tool-heading"><h3>交易手續費計算機</h3><p>級距見下表，請填遊戲結算視窗顯示的費率。</p></div>
   <div className="combat-tool-fields"><label className="combat-field">交易金額（卡普拉點數）<NumberInput min={0} max={MAX_TRADE_AMOUNT} value={amount} onNumber={n=>setAmount(Math.floor(n))}/></label><label className="combat-field">遊戲顯示費率（%）<input type="number" inputMode="decimal" min="0" max="100" step="any" placeholder="請以遊戲結算值填入" value={rate} onChange={e=>setRate(e.target.value)}/></label></div>
   <div className="combat-tool-results" aria-live="polite"><div className="combat-tool-result"><span>交易手續費</span><strong>{result===null?'待輸入':fmt(result.fee)+' 點'}</strong></div><div className="combat-tool-result"><span>扣費後實收</span><strong>{result===null?'待輸入':fmt(result.received)+' 點'}</strong></div></div>
   {rate!==''&&!valid&&<p role="alert" className="combat-note">費率請填 0 至 100 之間的數字。</p>}
   <details className="combat-tool-advanced"><summary>計算方式與資料不確定性</summary><p>假設手續費由收款者負擔，費用 = ceil(交易金額 × 輸入費率)，實收 = 交易金額 − 費用。這是前端客戶端呈現的預覽計算方式，尚未證明與實際伺服器結算一致。</p><p>下表取自 V0.19.1 客戶端內建設定與遊戲內說明，伺服器可能調整，因此不預填費率。交易前請以遊戲結算視窗為準。</p></details>
  </div>
  <details className="combat-details"><summary>第二主城斐揚</summary><p>V0.17.2 公告指出可從普隆德拉的藍色傳送門前往第二主城「斐揚」。此處先列已確認的入口，不推測 NPC 座標、開放服務或傳送限制。</p></details>
  <details className="combat-details"><summary>手續費級距（V0.19.1 遊戲內說明）</summary><table className="balance-table"><thead><tr><th>單筆金額</th><th>拍賣／擺攤</th><th>玩家交易</th></tr></thead><tbody>
   <tr><th scope="row">未滿 100 萬</th><td>5%</td><td>不收</td></tr>
   <tr><th scope="row">100 萬以上</th><td>5%</td><td>4%</td></tr>
   <tr><th scope="row">500 萬以上</th><td>6.5%</td><td>6.5%</td></tr>
   <tr><th scope="row">1,000 萬以上</th><td>10%</td><td>10%</td></tr>
   <tr><th scope="row">1,500 萬以上</th><td>10.5%</td><td>10.5%</td></tr>
   <tr><th scope="row">2,000 萬以上</th><td>11.5%</td><td>11.5%</td></tr>
   <tr><th scope="row">2,500 萬以上</th><td>12%</td><td>12%</td></tr>
   <tr><th scope="row">3,000 萬以上</th><td>13%</td><td>13%</td></tr>
  </tbody></table><p>依該筆金額整筆計算。拍賣／擺攤由賣家支付；玩家交易由收到卡普拉點數的一方支付，只換物品不收。V0.17.1 公告與舊版遊戲說明為 5～16%，此表為 V0.19.1 版本的數字，伺服器實際值未驗證。</p></details>
  <details className="combat-details"><summary>拍賣與擺攤規則</summary><p>V0.19.1 起能上架的東西都自由訂價，最低 1 點，上限 2,000,000,000 點。拍賣每件上架 12 小時，每個帳號同時 100 件、每天 200 次；每攤 20 件，主城同時可有 50 位玩家擺攤（HANS 首頁公告）。11/30 維修後公告另有擺攤每日上架上限 100 件。</p><p>精煉材料可以交易、拍賣、擺攤，以單價上架，買家可只買一部分。</p><p>V0.28.2 的「{v0282.holePunch.name}」可以面對面交易、上拍賣所、擺攤，但不能存公會倉庫。<a href="?page=combat#newsys">打孔器說明</a></p><p>可使用空白分隔名稱、卡片、詞條、技能等搜尋詞，結果以遊戲即時顯示為準。</p></details>
  <details className="combat-details"><summary>哪些東西不能交易</summary><p>刻印過的裝備綁定帳號，解除刻印且沒有其他綁定原因才能交易。副本首通拿到的裝備永久綁定。打孔不會綁定裝備，孔和卡跟著裝備走。上鎖、穿在身上、放在倉庫的物品也不能上架。</p></details>
  <p className="combat-note">來源：HANS V0.17.2–V0.19.1 官方公告與客戶端靜態資訊（2026-12-03 核對）。</p>
 </div>;
}
