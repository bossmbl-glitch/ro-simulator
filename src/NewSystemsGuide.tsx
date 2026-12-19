import {mercenary as growth,guild as community} from './data/hans-v02831.json';
import {useEffect, useRef, useState} from 'react';
import {PendingBadge} from './PendingBadge';
import {FUSION_SOURCE,feeMultiplierPending,formatFee,scaleFee} from './card-fusion';
import {RAID_FUSION_PREVIEW,RAID_FUSION_SOURCE,getRaidFusionPreview} from './raid-fusion-preview';
import type {RaidFusionKind} from './raid-fusion-preview';
import twoHanded from './data/hans-two-handed.json';
import shieldRules from './data/hans-shield-onehand.json';
import systems from './data/hans-v02824.json';
import v0282 from './data/hans-v0282.json';
import {mergeThresholds} from './monster-merge';

// 卡片合成師：數字取自遊戲內公告 V0.18.2／V0.18.3／V0.18.7／V0.18.8 與伺服器合成設定 V0.18.8（2026-12-01）；打孔、個人副本取自客戶端與更新說明（V0.18.1）。公告沒寫的標待驗證。
// 原價（王卡／隱藏王）；V0.27.0 起一般卡 ×0.1、小王卡 ×0.2（待驗證），倍率來自 hans-card-fusion.json 的 feeMul。
const synthFees = [['・改', 50000], ['・改²', 100000], ['・改³', 200000], ['・改⁴', 400000], ['・改⁵', 600000], ['・改⁵+1', 800000], ['・改⁵+2', 1000000], ['・改⁵+3', 1200000], ['・改⁵+4', 1400000], ['・改⁵+5', 1500000]] as const;
// 一般卡與小王卡預設最高到 ・改⁵+3；卡崙卡片（4324）為小王卡特例，2026-12-10 開放至 ・改⁵+5（×17.5／×21）。
const plusMult = [['・改⁵', '3.5', '3.5', '3.5'], ['・改⁵+1', '7', '7', '7'], ['・改⁵+2', '9.1', '10.5', '11.9'], ['・改⁵+3', '11.2', '14', '17.85'], ['・改⁵+4', '—', '17.5（僅卡崙）', '23.205'], ['・改⁵+5', '—', '21（僅卡崙）', '27.86']] as const;
const showMult = (value: string) => (value === '—' ? '—' : '×' + value);
// V0.28.2 前的勳章打孔價格（第 1～8 孔），只做新舊對照。
const holePrice = twoHanded.holePrice;
const punch = v0282.holePunch;
const RAID_KINDS = Object.keys(RAID_FUSION_PREVIEW) as RaidFusionKind[];
const ratio = new Intl.NumberFormat('zh-TW', {maximumFractionDigits: 4});

const {mercenary:merc,idleGrounds:idle,soloRaidV2:solo,dailyBoss:boss,setCodex:codex,guildUpgrades:guild,medals}=systems;
const limits=idle.defaults;
const topics=['fusion','punch','merc','idle','solo','dboss','codex','guild'] as const;

export function NewSystemsGuide() {
 const target=useRef<HTMLDetailsElement>(null);
 const [selected]=useState(()=>{
  const params=new URLSearchParams(typeof location==='undefined'?'':location.search);
  return topics.find(key=>params.has(key));
 });
 const linked=(key:typeof topics[number])=>selected===key?{open:true,ref:target}:{};
 useEffect(() => {
  if(!selected||history.state?.scroll)return;
  const frame=requestAnimationFrame(()=>target.current?.scrollIntoView({block:'start'}));
  return ()=>cancelAnimationFrame(frame);
 }, [selected]);
 return <div className="combat-guide">
  <h2>傭兵、掛網場與帳號養成</h2>
  <details className="combat-details" {...linked('merc')}><summary>傭兵系統與養成（V0.28.29）</summary>
   <p>到廣場找「{merc.npc}」雇用，可隨你進入{merc.modes.join('、')}。客戶端預設雇用 {ratio.format(merc.defaultHireCost)}、更換 {ratio.format(merc.defaultSwapCost)} 卡普拉點數，實際費用以遊戲內伺服器設定為準。</p>
   <ul className="combat-key-points">
    <li><strong>等級與經驗</strong>　最高 Lv {growth.levelCap}。跟隊遠征取得經驗，不分走角色經驗。每日上限於台灣時間 {growth.resetHour} 點重置，額度以遊戲內為準。改版時原傭兵從 Lv 1 開始，保留四格裝備，仍不會受傷。</li>
    <li><strong>配點與外觀</strong>　在「屬性」分配六圍。{growth.firstResetFree&&'首次重置免費，之後花費卡普拉點數，確認前會顯示價格。'}雇用時可選男女外觀，之後可在「屬性」免費切換。</li>
    <li><strong>傭兵技能</strong>　每種傭兵有 {growth.skillsPerKind} 招，達指定等級後用技能點學習，遠征時自動施放已學的主動技。{growth.energyCoat}</li>
    <li>切換種類後，各種類分別保留等級、配點和技能。</li>
   </ul>
   <table className="combat-table" aria-label="傭兵職業與武器">
    <thead><tr><th scope="col">職業</th><th scope="col">攻擊類型／定位</th><th scope="col">可用武器</th></tr></thead>
    <tbody>{merc.classes.map(c=><tr key={c.id}><th scope="row">{c.name}</th><td>{c.damageType}{c.aoe?'（範圍）':c.role&&'（'+c.role+'）'}</td><td>{c.weapons.join('、')}</td></tr>)}</tbody>
   </table>
   <p><strong>傭兵戰力的 {merc.gsSharePercent}% 計入角色戰力。</strong>{merc.rules[0]}</p>
   <p>裝備共 {merc.slots.length} 格（{merc.slots.join('、')}）。{merc.rules[1]}</p>
   <p><strong>傭兵插卡</strong>　{merc.cardPath}。</p>
  </details>
  <details className="combat-details" {...linked('idle')}><summary>掛網場：挖礦場與釣魚場（V0.28.13～V0.28.20）</summary>
   <p>到{idle.location}找「{idle.guideNpc}」。{idle.rules[0]}</p>
   <ul>{idle.places.map(p=><li key={p.id}>{p.name} → {p.npc} →「{p.action}」</li>)}</ul>
   <p>{idle.rules[1]}</p>
   <p>可獲得{idle.rewards.join('、')}，機率見場內「獎勵一覽」。</p>
   <p className="combat-note">客戶端預設在線每 {limits.onlineMinutes} 分鐘、離線每 {limits.offlineMinutes} 分鐘收穫一次，每日最多 {limits.dailyLimit} 次、每週 {limits.weeklyLimit} 次，離線最長 {limits.offlineHoldHours} 小時。以遊戲內伺服器實際設定為準。</p>
  </details>
  <details className="combat-details" {...linked('dboss')}><summary>每日個人王（V0.28.13）</summary>
   <p>遠征隊長 → 關卡 →「{boss.tabName}」。第一～五章共 {boss.stageCount} 關，全服每天同一隻王，單人每日 {boss.dailyLimit} 次。{boss.scaling}。</p>
   <p>勝利{boss.winRewards[0]}，另可獲得{boss.winRewards.slice(1).join('、')}。{boss.failReward}。<strong>開打後失敗、離開或斷線都會扣當天次數。</strong></p>
  </details>
  <details className="combat-details" {...linked('codex')}><summary>套裝圖鑑（V0.28.13／V0.28.22）</summary>
   <p>共 {codex.totalSets} 套，含節慶套裝。{codex.rules[0]}<a href="?page=sets">查套裝部件</a></p>
   <p><strong>{codex.rules[1]}</strong></p>
   <p>{codex.rules[2]}圖鑑戰力倍率上限 ×{codex.gsMaxMult}。加成種類有{codex.bonusKinds.join('、')}。</p>
  </details>
  <details className="combat-details" {...linked('guild')}><summary>公會戰、公會王與倉庫管理（V0.28.28）</summary>
   <p>新增{guild.features.slice(0,3).join('、')}。公會戰每週一季，在公會頁報名後抽籤配對，同頁也有公會王入口。{guild.flag}</p>
   <p><strong>公會戰</strong>　分數＝擊殺數 ÷ 對方人數，時間到時比較分數。重新整理後回場，卡片復活次數不重算。</p>
   <p><strong>公會王</strong>　符合條件的線上成員會收到同意視窗，{community.consentSeconds} 秒內未回覆視為不同意，可勾選「這次不再詢問」。出發需 {community.minimum} 人同意。</p>
   <p>成員列表顯示累計與本週捐獻，只有本人能看本週剩餘額度。好友上限 {community.friends} 人。</p>
   <p><strong>公會倉庫</strong>　{guild.storage}。{guild.cleanup}</p>
   <p>{guild.lastOnline}。</p>
  </details>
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
  <details className="combat-details" id="card-fusion-rules" {...linked('fusion')}><summary>卡片合成師</summary>
   <p>卡冊裡「同一張卡、同一個等級」合成高一級，一次只升一級：一般卡 6 張、小王卡 5 張、MVP 卡 3 張、隱藏王卡 3 張合成 1 張（改¹～改⁵ 與 ・改⁵＋N 張數都一樣）；手續費每合成 1 張收卡普拉點數；<strong>V0.27.0（12/12）起一般卡手續費降低</strong>（下表一般卡欄，約為原價的 1/10，改⁵→+1 為 8 萬）。張數與手續費已與公告（V0.18.7／V0.18.8）及伺服器設定（V0.18.8）核對；成功率公告沒寫，遊戲內說明未提到失敗。<PendingBadge/> 想依屬性比較哪張卡最划算，在卡片頁選屬性（會依該屬性排序），再把週目切到「改⁵＋N 以下」。</p>
   <table className="combat-table" aria-label="卡片合成手續費">
    <thead><tr><th scope="col">合成後等級</th><th scope="col">王卡／隱藏王（原價）</th><th scope="col">一般卡</th><th scope="col">小王卡{feeMultiplierPending('mini')&&<PendingBadge/>}</th></tr></thead>
    <tbody>{synthFees.map(([level,fee])=><tr key={level}><th scope="row">{level}</th><td>{formatFee(fee)}</td><td>{formatFee(scaleFee(fee,'normal'))}</td><td>{formatFee(scaleFee(fee,'mini'))}</td></tr>)}</tbody>
   </table>
   <p><strong>・改⁵＋N</strong>　・改⁵ 之後可繼續合成：一般卡與小王卡預設最高到 ・改⁵＋3（<strong>2026-12-10 特例：卡崙卡片 4324 開放至 ・改⁵＋5，維持小王卡 5 張材料與小王倍率 ×17.5／×21</strong>），MVP 卡與隱藏王卡最高到 ・改⁵＋5；<strong>節慶卡片（含第四章冬至／新年）亦開放合成與 ＋N</strong>。效果倍率（相對卡片原值）依卡片分級不同，V0.18.3 起生效，V0.19.2 起隱藏王卡列入 MVP 倍率。一般路線的特殊能力王卡用 MVP 欄，能力數值與觸發率一併放大（觸發率上限 100%，部分控制、治療、護盾另有上限），已合成的 ＋N 卡自動套用。</p>
   <table className="combat-table" aria-label="・改⁵＋N 倍率與張數">
    <thead><tr><th scope="col">等級</th><th scope="col">一般（6 張）</th><th scope="col">小王（5 張）</th><th scope="col">王卡（3 張）</th></tr></thead>
    <tbody>{plusMult.map(([lv,a,b,c])=><tr key={lv}><th scope="row">{lv}</th><td>{showMult(a)}</td><td>{showMult(b)}</td><td>{showMult(c)}</td></tr>)}</tbody>
   </table>
   <p className="combat-note">「・改⁵＋」卡只能合成得到，不能給卡片回收員回收；俄塞里斯卡片依 12/6 公告已可合成到 ・改⁵＋，數值見卡片頁。客戶端另有「每帳號每日合成上限」欄位，預設 0，實際由伺服器設定，上限數字未公開。<PendingBadge/> 卡片頁週目選「改⁵＋1～＋5 以下」可列出 ・改⁵＋N（試算）：用上述分級倍率套進同一套算法，一般卡與小王卡只列到 ＋3；已納入王卡特殊能力和閃避卡；「・副本」與難度專屬版本不套用這條改⁵路線。試算尚未與遊戲內「分數」逐張比對。</p>
   <p className="combat-note">一般卡手續費 ×0.1（改⁵→+1 為 8 萬）已與遊戲內顯示一致；小王卡 ×0.2 只在用戶端程式的註解看到，公告沒寫，尚未在遊戲視窗核對。節慶卡（聖誕節、元宵燈會與第四章冬至／新年）皆可正常合成與做到 ＋N。個別卡片若有伺服器另訂的分級例外，會與這裡不同。</p>
   <p className="combat-note">資料：{FUSION_SOURCE.version} 伺服器合成設定（{FUSION_SOURCE.fetchedAt}），之後可能調整。第四、五章分級、倍率與特殊能力已依 V0.25.0 客戶端更新，合成資格沿用上次伺服器設定，尚待同版確認。</p>
  </details>
  <details className="combat-details"><summary>副本卡合成</summary>
   <p>一般副本卡另有「副本 +N」合成路線。可選等級、材料、手續費以遊戲內為準（V0.27.0 的手續費倍率是否同樣套用在副本卡上，尚未核對）；不用一般卡改⁵的公式。各級效果、GS 與難度升階試算在<a href="?page=cards&cv=none&rm=0">副本卡</a>的卡片詳情。</p>
   <table className="combat-table" aria-label="副本 ＋N 效果倍率">
    <thead><tr><th scope="col">等級</th>{RAID_KINDS.map(kind=><th key={kind} scope="col">{RAID_FUSION_PREVIEW[kind].label}（相對原卡／相對未強化副本卡）</th>)}</tr></thead>
    <tbody>{[1,2,3,4,5].map(level=><tr key={level}><th scope="row">副本 +{level}</th>{RAID_KINDS.map(kind=>{const v=getRaidFusionPreview(kind,level);return <td key={kind}>{v?'×'+ratio.format(v.baseMultiplier)+'／×'+ratio.format(v.unenhancedRatio):'—'}</td>;})}</tr>)}</tbody>
   </table>
   <p className="combat-note">客戶端預設倍率，不是戰力分數。實際倍率、可合成等級、材料與費用以遊戲內為準；若個別卡片有特殊規則，遊戲數值可能不同。來源：<time dateTime={RAID_FUSION_SOURCE.verifiedAt}>{RAID_FUSION_SOURCE.verifiedAt}</time> 公開客戶端；<a href="https://ro.hans-webgametw.com/" target="_blank" rel="noreferrer">HANS 官網</a>。</p>
  </details>
  <details className="combat-details" id="puncher" {...linked('punch')}><summary>打孔（多一個卡孔）</summary>
   <p><strong>V0.28.2 起打孔改用「{punch.name}」</strong>：在背包點裝備的詳細資料按「打孔」，每打 1 孔消耗 {punch.perHole} 個{punch.name}，第 1～{punch.maxSlots.twoHand} 孔價格相同，一定成功。已打好的孔不受影響，品質自帶的孔不用打。</p>
   <ul>
    <li><strong>取得</strong>：遠征副本管理員「兌換」分頁，每個 {punch.medalPrice} 枚遠征勳章，不限每週次數；一次可買 {punch.perPurchase.join('～')} 個，直接放進背包，不用收信。</li>
    <li><strong>流通</strong>：可以面對面交易、上拍賣所、擺攤；不能存公會倉庫。</li>
    <li><strong>孔數上限</strong>（不變）：一般裝備 {punch.maxSlots.other} 孔、盾牌 {shieldRules.shieldCardSlots} 孔（V0.28.0 起）、單手武器 {twoHanded.cardSlots.oneHand} 孔、雙手武器 {twoHanded.cardSlots.twoHand} 孔（V0.27.0 起）。雙手武器指雙手劍／槍／斧、弓、手槍、步槍、霰彈槍、手裏劍、拳刃、樂器與鞭子。打出來的孔是空的，用卡片鑲嵌。</li>
   </ul>
   <table className="combat-table" aria-label="打孔新舊價格對照">
    <thead><tr><th scope="col">第幾孔</th><th scope="col">V0.28.2 前（遠征勳章）</th><th scope="col">現在（{punch.name} 1 個 = {punch.medalPrice} 枚）</th></tr></thead>
    <tbody>{holePrice.map((price,i)=><tr key={i}><th scope="row">第 {i+1} 孔</th><td>{price.toLocaleString('en-US')}</td><td>{punch.medalPrice.toLocaleString('en-US')}（{price<punch.medalPrice?'比以前貴':price===punch.medalPrice?'相同':'比以前便宜'}）</td></tr>)}</tbody>
   </table>
   <p>V0.18.7 起已打孔的裝備不會綁定帳號，可以交易、拍賣、擺攤、存公會倉庫，孔和鑲著的卡跟著裝備走；精煉失敗裝備消失時，打的孔一起消失；初始裝備不能打孔。遊戲內更新說明與客戶端數字一致；遠征副本關閉時不能打孔。</p>
  </details>
  <details className="combat-details" {...linked('solo')}><summary>個人副本「試煉洞窟」</summary>
   <p>V0.28.13 起，帳號通關該章尾關即可解鎖對應進度。第四、五章尾關依序為{solo.finalStages.map(s=>'「'+s.name+'」').join('、')}，怪物、頭目與掉落等級依該章決定。</p>
   <p><strong>{solo.difficultiesAdded.join('、')}每日各 {solo.dailyPerDifficulty} 次</strong>，{solo.rules}</p>
   <p>V0.28.3 起遠征勳章每週上限提高至 {ratio.format(medals.weeklyCap)} 枚，副本通關勳章增加，一般關卡過關也掉 {medals.normalStageDropRange.join('～')} 枚。反傷怪關卡標記為 {medals.thornsMarker}。</p>
   <p>NPC「遠征副本管理員」的「個人副本」分頁。單人限定（組隊中不能進）、固定地圖、普通每日 3 次。前三章入場費：第一章 1 萬、第二章 3 萬、第三章 5 萬（V0.18.7 調降）（卡普拉點數，開打時扣，失敗不退）。第四、五章費用與勳章數以遊戲內為準。勳章與遠征副本共用每週上限，通關不計入關卡周目進度。</p>
   <p>打倒 MVP 且遊戲時間至少 14 分鐘才拿全額勳章；沒打倒但撐過 5 分鐘有安慰獎。前三章解鎖條件：第一章一周目迷宮森林 MVP 打過。怪物血量、傷害與各進度勳章數客戶端有一張對照表，但伺服器可能調整，維基暫不逐列列出。<PendingBadge/></p>
  </details>
  <details className="combat-details"><summary>試煉洞窟的套裝部件獎勵</summary>
   <p>前三章普通難度打倒 MVP 必得 1 件 T8 套裝部件（用信件寄出、綁定帳號）。進場前可選想要的 T8 套裝，不選就隨機。品質依進度：第一章 優良～史詩、第二章 稀有～傳說、第三章史詩以上機會更高。第三章四周目以上有 25% 多 1 件、20% 變成 T9 套裝；六周目另有 10% 變成 T10 套裝。</p>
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
   <p>公告：組隊遠征也有怪物合體，不再是「組隊不合體」。第四章（含冬至／新年）與第五章（含節慶關卡與英雄模式，V0.28.2 起）一般模式門檻為 {mergeThresholds.chapter5.normal} 隻、效能模式 {mergeThresholds.chapter5.perf} 隻；其餘章節維持 {mergeThresholds.default.normal}／{mergeThresholds.default.perf} 隻。擊殺數、經驗、掉落總量不變；V0.28.2 起合體怪單隻血量無條件捨去，總血量不會超過原本各隻加總。組隊層級是否與單人完全相同公告未另寫。<PendingBadge/></p>
  </details>
  <details className="combat-details"><summary>2026-12-10 裝備洗鍊、裝備商人與插卡介面</summary>
   <ul>
    <li><strong>傳說技能詞綴洗鍊</strong>：三轉角色洗 T3 以上傳說裝備時，有機會洗出自己三轉的技能詞綴（以操作角色職業為準）。</li>
    <li><strong>裝備商人</strong>：每小時進貨改依目前操作角色分別計算，不再全帳號共用同一批商品清單。</li>
    <li><strong>插卡選擇器</strong>：支援名稱搜尋與部位／等級篩選。</li>
   </ul>
  </details>
  <p className="combat-note">來源：HANS V0.18.0 公告（11/30）至 2026-12-15 更新公告與客戶端靜態比對，未做實戰測試。</p>
 </div>;
}
