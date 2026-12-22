import type {RefObject} from 'react';
import rulesData from './data/hans-raids.json';
import {RAID_DIFFICULTIES,raidHpText,raidMultiplierText} from './raid-difficulties';
import {raidFeeNote,raids} from './raids';
import {V0221} from './v0220';
import {gameSite} from './game-notes';
import {PendingBadge} from './PendingBadge';
import v0282 from './data/hans-v0282.json' with {type:'json'};
import './raid-rules.css';

const R = rulesData.difficultyRules;

export function RaidRulesDrawer({detailsRef}: {detailsRef?: RefObject<HTMLDetailsElement | null>}) {
 return <details ref={detailsRef} className="stage-lap-note raid-rules-drawer">
  <summary className="raid-rules-summary">
   <strong>團隊副本規則</strong>
   <small>人數・次數・入場費・難度倍率・8 關王血總表・擲骰與刻印</small>
  </summary>
  <div className="raid-rules-body">
   <p>到廣場找「遠征副本管理員」。每團 {rulesData.v0270.minPlayers.normal}～{rulesData.v0270.minPlayers.max} 人（人數下限依難度：普通 {rulesData.v0270.minPlayers.normal}、惡夢 {rulesData.v0270.minPlayers.nightmare}、地獄 {rulesData.v0270.minPlayers.hell} 人；V0.27.0 前一律 6 人。配對池湊滿 {rulesData.v0270.matchmakingAutoStart} 人才自動開團，{rulesData.v0270.minPlayers.normal}～{rulesData.v0270.matchmakingAutoStart-1} 人要手動開團）<PendingBadge/>，須 Base Lv 50 且達到該關個人 GS。普通每天可挑戰次數：第 1～3 個副本各 3 次、第 4～5 個各 2 次、第 6～8 個各 1 次，失敗也計次。</p>
   <p><strong>每日次數</strong>　{R.dailyNote}</p>
   <p><strong>邀請公會</strong>　團長每 {R.roll.inviteCooldown} 秒可邀請一次，最多 {R.roll.inviteLimit} 位在線且符合副本資格的公會成員。</p>
   <p><strong>擲骰結算</strong>　每件物品列出全員選擇與點數，包含放棄者，並標出得主。打倒首領且擲骰結束後，{R.roll.autoSeconds} 秒自動結算。<a href="?page=combat#reforge">地獄Ⅲ～Ⅴ洗鍊礦石</a></p>
   <p>補師（服事、祭司、大主教）有 ×1.3 加成。</p>
   <p>一般怪裝備拾取上限為 {V0221.gearPickupCap.raid} 件 × 隊伍人數，首領裝備與卡片另計。{V0221.raidDamageHint}</p>
   <p><strong>承傷</strong>　一般預警王招依最大 HP 比例乘上傷害倍率直接扣血（上限 95%；「世界樹的詛咒」不套用王招倍率；「冥界之鐘」為致死判定，顯示 999），不吃護甲、減傷、DEF、閃避與護盾，只有無敵擋得住。光環每秒依最大 HP 比例直接扣血，且無上述無敵判斷、倍率與 95% 上限。BOSS 本體接觸傷害為 0；副本雜兵仍適用護甲與減傷。<a href="?page=combat#defense">承傷與減傷說明</a></p>
   <p><strong>傷害顯示（V0.28.41）</strong>　結算畫面與排名上的個人傷害改依實際扣血量顯示；只改變顯示方式，不影響實際傷害。</p>
   <p><strong>入場費（V0.18.0）</strong>　{raidFeeNote.announcement}各副本費用見副本列表。<strong>V0.27.0 公告入場費減半</strong>：{rulesData.v0270.entryFeeNote}<PendingBadge/></p>
   <p><strong>地獄與惡夢（V0.19.1）</strong>　已開放：通關普通後可挑戰惡夢，之後每通關一級解鎖下一級。每個副本、每個難度都有隊長戰力門檻（7,050 起，越難越高），以開團畫面為準。</p>
   <details className="raid-rules-sub">
    <summary>各難度倍率與 8 副本王血總表</summary>
    {R.hell5 && <p>{R.hell5}</p>}
    <p>下表裝備倍率為客戶端預覽，難度裝備附加 1 條隨機難度詞綴。</p>
    <div className="table-scroll">
     <table className="combat-table">
      <thead>
       <tr><th>難度</th><th>卡片效果</th><th>整件裝備</th><th>額外詞綴</th><th>小怪與精英血</th><th>怪物傷害</th><th>全隊倒地上限</th></tr>
      </thead>
      <tbody>
       {RAID_DIFFICULTIES.map((d, index) => {
        const hardIdx = index - 1;
        return <tr key={d.id}>
         <th scope="row">{d.name}</th>
         <td>×{d.cardMultiplier}</td>
         <td>{d.gearMultiplier ? '×' + d.gearMultiplier : '原始'}</td>
         <td>{d.affixMultiplier ? '×' + d.affixMultiplier : '—'}</td>
         <td>{hardIdx >= 0 ? raidMultiplierText(R.minionHp[hardIdx]) : '原始'}</td>
         <td>{hardIdx >= 0 ? raidMultiplierText(R.damage[hardIdx]) : '原始'}</td>
         <td>{hardIdx >= 0 ? (R.wipeCap[hardIdx] ?? '待確認') : '—'}</td>
        </tr>;
       })}
      </tbody>
     </table>
    </div>
    <h4>8 副本惡夢～地獄Ⅴ王血與新增機制</h4>
    <div className="table-scroll">
     <table className="combat-table raid-hp-matrix">
      <thead>
       <tr>
        <th>副本</th>
        <th>普通／日</th>
        <th>高難時限</th>
        <th>地獄Ⅴ新增機制</th>{R.names.map(name => <th key={name}>{name}</th>)}
       </tr>
      </thead>
      <tbody>
       {raids.map(r => <tr key={r.id}>
        <th scope="row">{r.name}</th>
        <td>{r.hard.dailyNormal} 次</td>
        <td>{r.hard.minutes} 分</td>
        <td>{r.hell5Extra ?? '—'}</td>{R.names.map((name,i)=><td key={name}>{raidHpText(r.hard.bossHpYi[i])}</td>)}
       </tr>)}
      </tbody>
     </table>
    </div>
    <p>入場費：首次通關前免費；惡夢 ×{R.feeMultiplier.nightmare}、地獄以上 ×{R.feeMultiplier.hell}（一場最多 {R.feeMultiplier.maxFee.toLocaleString('zh-TW')} 點）。{R.unlock}{R.firstDrop}</p>
    <p className="raid-detail-meta">來源：遊戲內遠征副本管理員視窗（{R.verifiedAt}），地獄Ⅴ依 V0.28.37 公告與 V0.28.40 機制提示。</p>
   </details>
   <details className="raid-rules-sub">
    <summary>擲骰、勳章兌換與刻印規則</summary>
    <ul>
     <li>首領和精英的戰利品以「需要／蕭貪／放棄」擲骰分配。通關另得遠征勳章。</li>
     <li>V0.28.3 起遠征勳章每週上限提高至 2,500 枚，副本通關勳章增加，一般關卡過關也掉 1～8 枚。</li>
     <li>V0.28.6 起「快速加入」可選難度，並顯示剩餘次數與入場費。第 6～8 個副本的通關獎勵由鋁更正為神之金屬。</li>
     <li>V0.28.0 起，這一場沒有造成傷害的人不能參加擲骰。</li>
     <li>11/30 夜間版：卡片選「需要」多 40 點，與選「蕭貪」的人一起比，不再一定贏；裝備仍需要優先。</li>
     <li>另有單人的「個人副本（試煉洞窟）」與裝備「打孔」，見遊戲機制「背包、上鎖與卡片合成」。</li>
     <li>對王傷害達 5% 或攻擊時間足夠，其中一項達標才能選「需要」，否則只能選「蕭貪」（V0.17.2 起；舊版需兩項都達標）。攻擊時間的分鐘數官方未公開，補師的現行條件也未再公告。</li>
     <li>遠征勳章可兌換材料、刻印、副本品級裝備箱及卡片。卡片須首通對應副本。裝備箱須首通任一副本，依最高首通副本決定 Tier，可自選部位。</li>
     <li>V0.28.2 起「兌換」分頁有「{v0282.holePunch.name}」：每個 {v0282.holePunch.medalPrice} 枚遠征勳章，不限每週次數（一次 {v0282.holePunch.perPurchase.join('～')} 個，直接入帳），打 1 孔用 1 個。</li>
     <li>通關可獲遠征刻印（第 1～3 關每次 1 顆，後面的副本較多），第 4 關起首通另有加發。傳說裝備可二選一追加職業適用詞條，之後可重洗，刻印後裝備綁定帳號（V0.18.9：刻印裝無法交易，解除刻印且沒有其他綁定原因才解除）。副本首通拿到的裝備永久綁定。</li>
     <li>隊長分配已在 11/30 維修後移除，改回一般擲骰分配（公告、客戶端設定已關閉）。</li>
     <li>解除刻印：花 12 顆遠征刻印可拿掉裝備上的刻印詞綴（公告）。</li>
     <li>遊戲介面說明首通勳章為 3 倍，加發部分不計入每週上限。實際兌換價格、每週限額與伺服器調整以遊戲內為準。</li>
    </ul>
    <a href={gameSite}>漢斯服最新消息</a>
   </details>
  </div>
 </details>;
}
