import {PendingBadge} from './PendingBadge';

// 卡片合成師：所需張數與費用取自 V0.18.0 客戶端資料欄位（靜態解析，SHA 釘選）；合成方向與機率公告未寫。
const synthNeed = [['一般卡', 10], ['小王卡', 8], ['MVP 卡', 5]] as const;
const synthFees = [[2, '10 萬'], [3, '25 萬'], [4, '50 萬'], [5, '100 萬'], [6, '250 萬']] as const;

export function NewSystemsGuide() {
 return <div className="combat-guide">
  <h2>背包、上鎖與卡片合成</h2>
  <p className="combat-lead">V0.18.0（11/30）新增的整理與養成功能。<PendingBadge/> 標記的是公告沒寫、只能從客戶端推讀的部分。</p>
  <dl className="combat-defenses combat-facts">
   <div><dt>背包／倉庫擴充<strong>100～500 萬</strong></dt><dd>卡普拉點數</dd></div>
   <div><dt>解除刻印<strong>12 顆</strong></dt><dd>遠征刻印</dd></div>
   <div><dt>上鎖<strong>不能賣、換、上架、回收</strong></dt><dd>裝備、卡片、卡普拉點數</dd></div>
  </dl>
  <details className="combat-details"><summary>背包與倉庫擴充</summary>
   <p>公告：背包與倉庫可用卡普拉點數擴充，價格 100 萬～500 萬。11/30 維修後，「角色 → 背包」也能直接擴充背包。V0.17.3 起背包上限為 250。</p>
   <p>擴充後的背包上限與每一級的價格公告沒寫；客戶端資料顯示最多可到 500，各級價格未逐一確認。<PendingBadge/></p>
  </details>
  <details className="combat-details"><summary>上鎖</summary>
   <p>公告：裝備、卡片、卡普拉點數都可以上鎖，上鎖後不能賣出、交易、上架、回收。卡片回收員的「全部選取」不會選到上鎖的卡片。</p>
  </details>
  <details className="combat-details"><summary>解除刻印</summary>
   <p>公告：花 12 顆遠征刻印，可以拿掉裝備上的刻印詞綴。刻印詞綴的取得與重洗見副本頁。</p>
  </details>
  <details className="combat-details"><summary>吉他與鞭子改為雙手武器</summary>
   <p>公告：吉他、鞭子改為雙手武器，裝備時盾牌會自動放回背包，吟遊詩人與舞孃因此少了盾牌的防禦。</p>
  </details>
  <details className="combat-details"><summary>拍賣所「最近成交均價」</summary>
   <p>公告：拍賣所的卡片會顯示最近成交均價，統計包含拍賣所與擺攤的成交。均價取樣筆數與期間公告沒寫。<PendingBadge/></p>
  </details>
  <details className="combat-details"><summary>天賦頁</summary>
   <p>公告：每個角色可存多頁天賦配點，在主城一鍵切換；遠征、副本等對局中不能切換。維基的天賦模擬器是獨立配點試算，不受影響。</p>
  </details>
  <details className="combat-details"><summary>卡片合成師</summary>
   <p>公告只說「用卡片合成其他卡片」。以下取自客戶端資料欄位，合成方向、成功率與保底都沒有任何公開數字。<PendingBadge/></p>
   <dl className="combat-defenses">
    {synthNeed.map(([name,count])=><div key={name}><dt>{name}<strong>{count} 張</strong></dt><dd>合成所需張數（客戶端資料）</dd></div>)}
   </dl>
   <table className="combat-table" aria-label="卡片合成費用（客戶端資料）">
    <thead><tr><th scope="col">合成後等級</th><th scope="col">費用（Zeny）</th></tr></thead>
    <tbody>{synthFees.map(([level,fee])=><tr key={level}><th scope="row">{level} 級</th><td>{fee}</td></tr>)}</tbody>
   </table>
   <p className="combat-note">最高 6 級。費用與張數是客戶端預設值，伺服器可能另有設定。</p>
  </details>
  <details className="combat-details"><summary>組隊遠征的怪物合體</summary>
   <p>公告：組隊遠征也有怪物合體，不再是「組隊不合體」。組隊的觸發門檻與層級是否與單人相同，公告沒寫。<PendingBadge/></p>
  </details>
  <p className="combat-note">來源：HANS V0.18.0 公告（11/30）與客戶端靜態比對，未做實戰測試。</p>
 </div>;
}
