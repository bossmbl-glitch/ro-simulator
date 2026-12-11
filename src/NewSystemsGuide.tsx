import {PendingBadge} from './PendingBadge';
import {SOCKET_FEES as holePrice} from './loadout-cost';

// 卡片合成師：數字取自遊戲內公告 V0.18.2／V0.18.3／V0.18.7／V0.18.8 與伺服器合成設定 V0.18.8（2026-12-01）；打孔、個人副本取自客戶端與更新說明（V0.18.1）。公告沒寫的標待驗證。
const synthFees = [['・改', '5 萬'], ['・改²', '10 萬'], ['・改³', '20 萬'], ['・改⁴', '40 萬'], ['・改⁵', '60 萬'], ['・改⁵+1', '80 萬'], ['・改⁵+2', '100 萬'], ['・改⁵+3', '120 萬'], ['・改⁵+4', '140 萬'], ['・改⁵+5', '150 萬']] as const;
// 一般卡與小王卡預設最高到 ・改⁵+3；卡崙卡片（4324）為小王卡特例，2026-12-10 開放至 ・改⁵+5（×17.5／×21）。
const plusMult = [['・改⁵', '3.5', '3.5', '3.5'], ['・改⁵+1', '7', '7', '7'], ['・改⁵+2', '9.1', '10.5', '11.9'], ['・改⁵+3', '11.2', '14', '17.85'], ['・改⁵+4', '—', '17.5（僅卡崙）', '23.205'], ['・改⁵+5', '—', '21（僅卡崙）', '27.86']] as const;
const showMult = (value: string) => (value === '—' ? '—' : '×' + value);

export function NewSystemsGuide() {
 return <div className="combat-guide">
  <h2>背包、上鎖與卡片合成</h2>
  <p className="combat-lead">V0.18.0（11/30）新增的整理與養成功能。<PendingBadge/> 標記的是公告沒寫、只能從客戶端推讀的部分。</p>
  <dl className="combat-defenses combat-facts">
   <div><dt>背包／倉庫擴充<strong>30～150 萬</strong></dt><dd>卡普拉點數</dd></div>
   <div><dt>解除刻印<strong>12 顆</strong></dt><dd>遠征刻印</dd></div>
   <div><dt>上鎖<strong>不能賣、換、上架、回收</strong></dt><dd>裝備、卡片、卡普拉點數</dd></div>
  </dl>
  <details className="combat-details"><summary>背包與倉庫擴充</summary>
   <p>公告（V0.18.7）：背包與倉庫擴充調降為 30／60／90／120／150 萬卡普拉點數；天賦頁第 2／3／4 頁為 20／40／80 萬。11/30 維修後，「角色 → 背包」也能直接擴充背包。V0.17.3 起背包上限為 250。</p>
   <p>擴充後的背包上限公告沒寫；客戶端資料顯示最多可到 500。<PendingBadge/></p>
  </details>
  <details className="combat-details"><summary>背包／倉庫的篩選與格子標記</summary>
   <p>11/30 夜間後的新版客戶端：背包和倉庫多了「篩選」按鈕，可依品質（普通到傳說）、Tier 範圍、套裝（不限／只看套裝／不是套裝）、標記（首領掉落、副本掉落、打過孔、綁定、沒綁定）顯示裝備。格子上也會加小標記：邊框＝品質，三角形＝套裝（淡色表示 Tier 不夠），「王」MVP／世界王、「首」小王、「副」副本、「孔」打孔、「綁」綁定。這是客戶端程式裡看到的功能，公告沒寫；實際畫面未逐項測試。<PendingBadge/></p>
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
   <p>卡冊裡「同一張卡、同一個等級」合成高一級，一次只升一級：一般卡 6 張、小王卡 5 張、MVP 卡 3 張、隱藏王卡 3 張合成 1 張（改¹～改⁵ 與 ・改⁵＋N 張數都一樣）；手續費每合成 1 張收卡普拉點數。張數與手續費已與公告（V0.18.7／V0.18.8）及伺服器設定（V0.18.8）核對；成功率公告沒寫，遊戲內說明未提到失敗。<PendingBadge/> 想依屬性比較哪張卡最划算，用「卡片 → 合成計算」。</p>
   <table className="combat-table" aria-label="卡片合成手續費">
    <thead><tr><th scope="col">合成後等級</th><th scope="col">手續費（每張）</th></tr></thead>
    <tbody>{synthFees.map(([level,fee])=><tr key={level}><th scope="row">{level}</th><td>{fee}</td></tr>)}</tbody>
   </table>
   <p><strong>・改⁵＋N</strong>　・改⁵ 之後可繼續合成：一般卡與小王卡預設最高到 ・改⁵＋3（<strong>2026-12-10 特例：卡崙卡片 4324 開放至 ・改⁵＋5，維持小王卡 5 張材料與小王倍率 ×17.5／×21</strong>），MVP 卡與隱藏王卡最高到 ・改⁵＋5；<strong>節慶卡片（含第四章冬至／新年）亦開放合成與 ＋N</strong>。效果倍率（相對卡片原值）依卡片分級不同，V0.18.3 起生效，V0.19.2 起隱藏王卡列入 MVP 倍率。一般路線的特殊能力王卡用 MVP 欄，能力數值與觸發率一併放大（觸發率上限 100%，部分控制、治療、護盾另有上限），已合成的 ＋N 卡自動套用。</p>
   <table className="combat-table" aria-label="・改⁵＋N 倍率與張數">
    <thead><tr><th scope="col">等級</th><th scope="col">一般（6 張）</th><th scope="col">小王（5 張）</th><th scope="col">王卡（3 張）</th></tr></thead>
    <tbody>{plusMult.map(([lv,a,b,c])=><tr key={lv}><th scope="row">{lv}</th><td>{showMult(a)}</td><td>{showMult(b)}</td><td>{showMult(c)}</td></tr>)}</tbody>
   </table>
   <p className="combat-note">「・改⁵＋」卡只能合成得到，不能給卡片回收員回收；俄塞里斯卡片依 12/6 公告已可合成到 ・改⁵＋，數值見卡片頁。客戶端另有「每帳號每日合成上限」欄位，預設 0，實際由伺服器設定，上限數字未公開。<PendingBadge/> 卡片 GS 頁的「同時列出所有週目」可加列 ・改⁵＋1～＋5（試算）：用上述分級倍率套進同一套算法，一般卡與小王卡只列到 ＋3；已納入王卡特殊能力和閃避卡；「・副本」與難度專屬版本不套用這條改⁵路線。試算尚未與遊戲內「分數」逐張比對。</p>
  </details>
  <details className="combat-details"><summary>副本卡合成</summary>
   <p>一般副本卡另有「副本 +N」合成路線。可選等級、材料、手續費以遊戲內為準；不用一般卡改⁵的公式。<a href="?page=fusion#raid-fusion">看副本卡倍率預覽</a></p>
  </details>
  <details className="combat-details"><summary>打孔（多一個卡孔）</summary>
   <p>在背包點裝備的詳細資料按「打孔」，用遠征勳章付費，一定成功。第 1～6 孔依序花 {holePrice.join('／')} 枚；一般裝備最多 4 孔、武器最多 6 孔。打出來的孔是空的，用卡片鑲嵌。</p>
   <p>V0.18.7 起打孔不再綁定帳號，可以交易、拍賣、擺攤、存公會倉庫，孔和鑲著的卡跟著裝備走；精煉失敗裝備消失時，打的孔一起消失；初始裝備不能打孔。遊戲內更新說明與客戶端數字一致；遠征副本關閉時不能打孔。</p>
  </details>
  <details className="combat-details"><summary>個人副本「試煉洞窟」</summary>
   <p>NPC「遠征副本管理員」的「個人副本」分頁。單人限定（組隊中不能進）、固定地圖、每日 3 次，入場費依你帳號打過的最高章節周目分三檔：第一章 1 萬、第二章 3 萬、第三章 5 萬（V0.18.7 調降）（卡普拉點數，開打時扣，失敗不退）。獎勵是遠征勳章（V0.18.2 起提高為 1.5 倍，每場勝利 3～12 個），和遠征副本共用每週上限；不算關卡周目進度。</p>
   <p>打倒 MVP 且遊戲時間至少 14 分鐘才拿全額勳章；沒打倒但撐過 5 分鐘有安慰獎。解鎖條件：第一章一周目迷宮森林 MVP 打過。怪物血量、傷害與各進度勳章數客戶端有一張對照表，但伺服器可能調整，維基暫不逐列列出。<PendingBadge/></p>
  </details>
  <details className="combat-details"><summary>試煉洞窟的套裝部件獎勵</summary>
   <p>打倒 MVP 必得 1 件 T8 套裝部件（用信件寄出、綁定帳號）。進場前可選想要的 T8 套裝，不選就隨機。品質依進度：第一章 優良～史詩、第二章 稀有～傳說、第三章史詩以上機會更高。第三章四周目以上有 25% 多 1 件、20% 變成 T9 套裝；六周目另有 10% 變成 T10 套裝。</p>
  </details>
  <details className="combat-details"><summary>MVP 卡改由伺服器擲骰</summary>
   <p>V0.18.8 起 MVP 卡由伺服器擲骰，中了直接寄到信箱（公告：機率不變；無限之塔、試煉洞窟也一樣）。V0.18.9 起結算畫面也會顯示。</p>
  </details>
  <details className="combat-details"><summary>全服補償卡「大神官卡片・漢斯先生的禮物」</summary>
   <p>到信箱領取。效果是墮落大神官 悉潘卡片的 80%，任何部位都能插，可交易、拍賣、擺攤、寄信、存公會倉庫。客戶端資料：低血量時傷害 +16%、尋寶率 +2.4%，賣價 5 萬。</p>
  </details>
  <details className="combat-details"><summary>副本卡片擲骰：選「需要」多 40 點</summary>
   <p>卡片擲骰選「需要」多 40 點，與選「蕭貪」的人一起比，點數最高者得（需要不再一定贏蕭貪）；能選「需要」的條件不變。裝備照舊：需要優先於蕭貪。</p>
  </details>
  <details className="combat-details"><summary>組隊遠征的怪物合體</summary>
   <p>公告：組隊遠征也有怪物合體，不再是「組隊不合體」。第四章（含冬至／新年）一般模式門檻為 120 隻、效能模式 80 隻；其餘章節維持 300／150 隻。組隊層級是否與單人完全相同公告未另寫。<PendingBadge/></p>
  </details>
  <details className="combat-details"><summary>2026-12-10 裝備洗鍊、裝備商人與插卡介面</summary>
   <ul>
    <li><strong>傳說技能詞綴洗鍊</strong>：三轉角色洗 T3 以上傳說裝備時，有機會洗出自己三轉的技能詞綴（以操作角色職業為準）。</li>
    <li><strong>裝備商人</strong>：每小時進貨改依目前操作角色分別計算，不再全帳號共用同一批商品清單。</li>
    <li><strong>插卡選擇器</strong>：支援名稱搜尋與部位／等級篩選。</li>
   </ul>
  </details>
  <p className="combat-note">來源：HANS V0.18.0 公告（11/30）至 2026-12-10 更新公告與客戶端靜態比對，未做實戰測試。</p>
 </div>;
}
