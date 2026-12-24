import {CHAPTER4_T10_TEXT,CHAPTER4_ENHANCED_TEXT,CHAPTER5_T10_TEXT} from './equipment-difficulty';
import {AdvancedThirdGuide} from './AdvancedThirdGuide';
import {HeroModeGuide} from './HeroModeGuide';
import {CHAPTER4_V0220_TEXT,FESTIVAL_V0220_TEXT} from './v0220';
import {rulesUpdate,mercenary,guildUpgrades} from './data/hans-v02824.json';
import v0260 from './data/hans-v0260.json';
import v0270 from './data/hans-v0270.json';
import twoHanded from './data/hans-two-handed.json' with {type:'json'};
import shieldRules from './data/hans-shield-onehand.json' with {type:'json'};
import fusionRules from './data/hans-card-fusion.json' with {type:'json'};
import v0282 from './data/hans-v0282.json' with {type:'json'};
import {mergeThresholds} from './monster-merge';
import {THORNS} from './thorns-bosses';
import {PendingBadge} from './PendingBadge';
import bd1 from './data/hans-bd1.json';

const lostDragon=bd1.worldBossLostDragon;

export const gameSite='https://ro.hans-webgametw.com/';

const festivalStages:Record<string,{cardNote?:string;duo?:string;intruder:string;mvp:string;length:number;points?:number;exclusiveCards?:string;poolName?:string}>={
 louyang:{duo:'5:30 豬婆龍、紙妖',intruder:'8:00 墨蛇君',mvp:'13:30 白素貞',length:16,points:13},
 xmas:{duo:'8:40 卡崙、卡崙寶寶',intruder:'7:10 冰暴騎士',mvp:'12:30 安東尼奧',length:15,points:12},
 c4f_dongzhi:{intruder:'8:00 冰暴騎士（掉冬至・冰暴騎士卡片 #4993）',mvp:'12:30 卡崙（掉冬至・卡崙卡片 #4992）',length:15,exclusiveCards:'冬至・卡崙卡片、冬至・冰暴騎士卡片（成套【冬至長夜】）',poolName:'冬至'},
 c4f_newyear:{intruder:'8:00 白素貞（掉新年・白素貞卡片 #4995）',mvp:'12:30 豬婆龍（掉新年・豬婆龍卡片 #4994）',length:15,exclusiveCards:'新年・豬婆龍卡片、新年・白素貞卡片（成套【龍蛇賀歲】）',poolName:'新年'},
 c5f_frost:{intruder:'8:00 不死的柯謝伊',mvp:'12:30 硬石猛瑪',length:15,exclusiveCards:'硬石猛瑪、不死的柯謝伊、藤獅卡片',cardNote:'節慶卡掉落由伺服器開啟時，MVP 與闖入首領的卡擲骰寄至信箱；藤獅卡片只能在節慶 NPC 抽到（V0.26.0 公告，機率由伺服器設定）。'},
 c5f_lunar:{intruder:'8:00 讓特',mvp:'12:30 嗒妮小姐',length:15,exclusiveCards:'嗒妮小姐、讓特、新年娃娃卡片',cardNote:'節慶卡掉落由伺服器開啟時，MVP 與闖入首領的卡擲骰寄至信箱；新年娃娃卡片只能在節慶 NPC 抽到（V0.26.0 公告，機率由伺服器設定）。'},
};

export function FestivalNotes({id}:{id:string}){
 const event=festivalStages[id];
 if(!event)return null;
 return <div className="stage-lap-note">
  <strong>活動流程</strong>
  <ul>
   {event.duo&&<li>雙王 {event.duo}。靠近時互相回血，擊倒一隻後另一隻會強化並召怪。</li>}
   <li>闖入首領 {event.intruder}{event.exclusiveCards?'。':'（10% 機率）。遇到時須擊倒才能通關，擊倒後額外獲得 1 點節慶點數。'}</li>
   <li>MVP {event.mvp}。全關 {event.length} 分鐘{event.points?`，至少撐過 ${event.points} 分鐘才能獲得節慶點數`:'（撐到 MVP 出場通關可累積該關獨立節慶點數）'}。</li>
   {event.cardNote&&<li>戰力門檻為用戶端內建值（比照次元裂縫同週目換算），伺服器可調整，以遊戲內顯示為準。</li>}
   {event.cardNote&&<li>專屬卡片：{event.exclusiveCards}。{event.cardNote}</li>}
   {event.exclusiveCards&&!event.cardNote&&<li>專屬卡片與抽獎池：{event.exclusiveCards}。MVP 與闖入首領掉落由伺服器開關控制、擲骰後寄至信箱；依 V0.24.0 公告，節慶司儀「{event.poolName}」獎池亦有小機率抽到這 2 張專屬卡（實際機率由伺服器設定）。</li>}
  </ul>
  活動開放狀態依遊戲內為準。
 </div>;
}

export function GameNotes({standalone=false}:{standalone?:boolean}){
 const Wrap=standalone?'div':'details';
 return <Wrap className="stage-lap-note">
  {!standalone&&<summary>世界王與其他活動</summary>}
  <section aria-labelledby="chapter-5">
   <h3 id="chapter-5">第五章・沙之王朝（V0.25.0）</h3>
   <p><strong>12/10 V0.25.0 第五章已開放。</strong>共 4 張地圖（索格拉特沙漠、螞蟻地獄、人面獅身像、次元裂縫），其中第 3、4 關為雙頭目（雙王靠近時每秒各回 1.5% HP），次元裂縫約 8:00 出現闖入 Boss 魔王莫洛克（是否出現由伺服器決定）。第一週目需通關第四章六週目「生體工學研究所・最深處」且戰力達 13,000 以上（各關、各週目門檻 13,000～16,600）。第二週目起，第 1 關改需通關第五章上一週目的「次元裂縫・魔王甦醒」；同週目其餘關卡需先通關前一關。</p>
   <p>{CHAPTER5_T10_TEXT}</p>
   <p>新增 17 張卡片（含 7 張王卡與【魔王之軀】套裝）、8 件新裝備、4 隻新寵物（泥人、黑蟻、帕莎納、半龍人）。<a href="?page=stages&ch=5">查看第五章關卡及掉落圖鑑</a> · <a href="?page=sets">查看沙之王朝套裝</a></p>
   <p><strong>第四章英雄模式</strong>：第四章各關的加強版，分三級。<a href="?page=events#hero-mode">查看解鎖條件、戰力門檻、獎勵與各關機制</a></p>
   <p><strong>第五章英雄模式（V{v0260.version}）</strong>：第五章六週目通關後開放，戰力門檻 {v0260.heroChapter5.tiers.map(t=>t.minPower.toLocaleString('en-US')).join('／')} 起。<a href="?page=events#hero-mode-c5">查看第五章英雄模式與英雄卡</a></p>
  </section>
  <section aria-labelledby="festival-c5">
   <h3 id="festival-c5">節慶關卡「{v0260.festivals.map(f=>f.name).join('」「')}」（V{v0260.version}）</h3>
   <p>在第五章分頁，標示「特殊關卡」，開放到 {v0260.festivalUntil}。第五章最後一關能打到第幾週目，節慶關就能打到第幾週目，兩關互不影響。</p>
   <ul>{v0260.festivals.map(f=><li key={f.name}><strong>{f.name}</strong>：由{f.host}坐鎮，闖入者是{f.intruder}。</li>)}</ul>
   <p>新增 {v0260.festivalNewCards} 張卡片：王和闖入者的卡由伺服器擲骰，2 張小王卡只能在節慶 NPC 抽到；另有「{v0260.festivalSets.join('」「')}」。</p>
   <p><a href="?page=stages&ch=5">查看節慶關卡、怪物與掉落</a> · <a href="?page=sets">查看套裝</a></p>
  </section>
  <section aria-labelledby="gacha">
   <h3 id="gacha">轉蛋機（V{v0260.version}）</h3>
   <p>廣場的轉蛋機，用「轉蛋代幣」抽獎。單抽 {v0260.gacha.single} 枚、十連抽 {v0260.gacha.ten.toLocaleString('en-US')} 枚，機率相同。</p>
   <ul>
    <li><strong>代幣來源</strong>：{v0260.gacha.tokenSources.join('、')}；全部合計每週最多 {v0260.gacha.tokenWeeklyCap.toLocaleString('en-US')} 枚。</li>
    <li><strong>獎池</strong>：{v0260.gacha.pool.join('、')}；V0.27.0 起另有神話 T11、極稀有時裝與精煉礦石、防爆道具。機率表和獎池一覽在轉蛋機裡。</li>
    <li><strong>保底</strong>：累積 {v0260.gacha.pity} 點可以自選獎品。抽到 {v0260.gacha.announceFrom} 會全服公告。</li>
    <li><strong>交易</strong>：代幣可以交易、拍賣、擺攤。V0.26.0 原本規定只能用 {v0260.gacha.tokenTradeHours} 小時前入帳的代幣；V0.27.0 起用戶端文字已拿掉 24 小時說明（錯誤訊息改為「暫時不能上架或轉出」），詳細規則以遊戲內為準。<PendingBadge reason="announcement"/></li>
   </ul>
   <p className="combat-note"><PendingBadge reason="announcement"/> 各獎品機率、保底點數怎麼累積、各來源給幾枚代幣，公告沒寫，以轉蛋機內顯示為準。</p>
  </section>
  <section aria-labelledby="v0332">
   <h3 id="v0332">V0.29.0～V0.33.2 新功能（12/22～12/23）</h3>
   <ul>
    <li><strong>屬性鍛造 +{bd1.eleForge.upgrade.maxLevel}</strong>：第一～五章也有效。<a href="?page=stages&ch=60#element-forge">看加成、手別倍率與生效範圍</a></li>
    <li><strong>暴擊系核心卡</strong>：<a href="?page=cards&detail=card:4430">烈焰之魂</a>、<a href="?page=cards&detail=card:4147">惡魔之鐮</a>、<a href="?page=cards&detail=card:4487">地獄火柱</a>、<a href="?page=cards&detail=card:4997">火山爆竹</a>、<a href="?page=cards&detail=card:4993">冬至・晝長</a>、<a href="?page=cards&detail=card:4485">永夜</a>依暴擊率加成，打單隻王也有傷害。插在傭兵身上時沒有新加成。</li>
    <li><strong>小王卡改版</strong>：<a href="?page=cards&detail=card:4392">監視者</a>改成常駐砲台，<a href="?page=cards&detail=card:4675">變異連射</a>、<a href="?page=cards&detail=card:4677">狼群</a>、<a href="?page=cards&detail=card:4682">孵化</a>、<a href="?page=cards&detail=card:4352">變異之軀</a>、<a href="?page=cards&detail=card:4679">巨像踐踏</a>增強。</li>
    <li><strong>卡片回收員</strong>：卡池加入 74 張無際篇章卡。<a href="?page=combat#recycler">看回收規則</a></li>
    <li><strong>轉移卡片</strong>：換裝時只會把卡移到能插的部位，盾牌卡只會移到盾牌。沒移過去的卡留在原裝備，不會消失。</li>
    <li><strong>背包「材料」分頁</strong>：可看屬性石與屬性材料的數量、用途與交易方式。</li>
    <li><strong>停用神格切換</strong>：到功績記錄者 →「強化」勾選，開寶箱就不再出現其他神格。</li>
    <li><strong>3 倍速</strong>：第一～五章與英雄關卡的入場滑桿全部拉滿，會自動開啟。</li>
    <li><strong>世界王</strong>：改為每週固定輪替。<a href="?page=combat#worldboss">看輪替表</a></li>
   </ul>
  </section>
  <section aria-labelledby="v02831">
   <h3 id="v02831">V0.28.28～V0.28.31 新規則與圖鑑（12/19～12/20）</h3>
   <ul>
    <li><a href="?page=cards&mode=sets">卡片套裝</a>與<a href="?page=items">第四、五章裝備</a>。變異的闇●劍士、電漿兩張卡只改名稱，效果不變。</li>
    <li><a href="#hero-pressure">英雄壓力與大招</a>、<a href="?page=combat&merc=1#newsys">傭兵技能與配點</a>、<a href="?page=combat#reforge">洗鍊礦石</a>。</li>
    <li><a href="?page=stages&raid=all&rules=1">團隊副本規則</a>、<a href="?page=combat&guild=1#newsys">公會戰與公會王</a>、<a href="?page=combat#trading">主城與回購</a>。</li>
   </ul>
  </section>
  <section aria-labelledby="v02827">
   <h3 id="v02827">V0.28.25～V0.28.27 對戰、公會與公開頻道（12/16）</h3>
   <ul>
    <li><strong>V0.28.27 公開頻道</strong>　{rulesUpdate.chat}</li>
    <li><strong>V0.28.26 卡片掉落</strong>　{rulesUpdate.cards}</li>
    <li><a href="?page=combat&merc=1#newsys">傭兵插卡</a>　{mercenary.cardPath}。</li>
    <li><a href="?page=combat&guild=1#newsys">公會</a>　{guildUpgrades.lastOnline}。{guildUpgrades.cleanup}{guildUpgrades.flag}</li>
    <li><strong>V0.28.25 對戰隱身</strong>　{rulesUpdate.stealth}</li>
   </ul>
  </section>
  <section aria-labelledby="v02824">
   <h3 id="v02824">V0.28.3～V0.28.24 大改版更新（12/13～12/15）</h3>
   <ul>
    <li><a href="?page=combat&merc=1#newsys">傭兵系統</a>開放 5 種職業，休息中也有 30% 傭兵戰力計入角色戰力。</li>
    <li>到<a href="?page=combat&idle=1#newsys">掛網場</a>按「開始挖礦」或「開始釣魚」才會收穫。</li>
    <li><a href="?page=combat&solo=1#newsys">個人副本</a>延伸至第四、五章，惡夢與地獄每日各 1 次。</li>
    <li><a href="?page=combat&dboss=1#newsys">每日個人王</a>全服同王，每日 1 次，勝利保底 1 件可交易裝備。</li>
    <li><a href="?page=combat&codex=1#newsys">套裝圖鑑</a>可淬鍊登錄 19 套，集滿一套全帳號永久加成。淬鍊後裝備無法還原。</li>
    <li><a href="?page=combat&guild=1#newsys">公會</a>新增點數、圖徽、戰旗與公會王，倉庫可查剩餘領取次數與批量清理。</li>
    <li><a href="?page=combat&solo=1#newsys">遠征勳章</a>每週上限提高至 2,500 枚，副本獎勵增加，一般關卡過關掉 1～8 枚。</li>
    <li><a href="?page=stages&raid=all">團隊副本</a>快速加入可選難度，第 6～8 個副本通關獎勵更正為神之金屬。</li>
    <li>角色面板顯示<a href="?page=combat#overflow">雙重施放溢出倍率</a>，詳細能力可查換算與 Flee 生效狀態。</li>
    <li><a href="?page=skills&sk=asura_strike">阿修羅霸凰拳</a>自己的喊招與傷害數字放大 6 倍，實際傷害略降。</li>
   </ul>
  </section>
  <section aria-labelledby="v0282">
   <h3 id="v0282">V0.28.1／V0.28.2 更新（12/13）</h3>
   <ul>
    <li><strong>打孔器</strong>：打孔改用道具「{v0282.holePunch.name}」，在背包點裝備按「打孔」，每打 1 孔消耗 {v0282.holePunch.perHole} 個（第 1～{v0282.holePunch.maxSlots.twoHand} 孔都一樣，一定成功）。在遠征副本管理員「兌換」分頁購買，每個 {v0282.holePunch.medalPrice} 枚遠征勳章，不限每週次數（一次 {v0282.holePunch.perPurchase.join('～')} 個，直接入帳）。可以面對面交易、上拍賣所、擺攤，不能存公會倉庫。跟以前的勳章價格比，第 1～4 孔變貴、第 5 孔相同、第 6 孔以後變便宜；已打好的孔不受影響，品質自帶的孔不用打。孔數上限不變：一般裝備 {v0282.holePunch.maxSlots.other} 孔、盾牌 {v0282.holePunch.maxSlots.shield} 孔、單手武器 {v0282.holePunch.maxSlots.oneHand} 孔、雙手武器 {v0282.holePunch.maxSlots.twoHand} 孔。<a href="?page=combat#newsys">看打孔新舊價格對照</a></li>
    <li><strong>盾牌卡片（V0.28.1）</strong>：盾牌的卡片效果由 ×{shieldRules.shieldCardMultiplierBefore} 調為 ×{shieldRules.shield.cardMultiplier}（盾牌詞綴 ×{shieldRules.shield.affixMultiplier} 不變）。換裝搬卡會檢查部位，只有單手劍／短劍適用副手盾牌卡，不合的卡留在原裝備上；左手拿武器（雙刀）不適用單手武器的補強。</li>
    <li><strong>能力點上限</strong>：STR／AGI／INT／DEX 單項分配上限由 {v0282.statCap.before} 提高到 {v0282.statCap.after}；自己分配超過 99 的點數對 ATK／MATK 貢獻減半的規則不變。AGI 冷卻縮短參考：{v0282.statCap.agiCooldownCut.map(x=>x.agi+' 點約 −'+x.percent+'%').join('、')}。<a href="?page=combat">看戰鬥機制</a></li>
    <li><strong>第五章怪物合體</strong>：第五章（含節慶關卡與英雄模式）的合體門檻改成跟第四章一樣，一般模式 {mergeThresholds.chapter5.normal} 隻、效能模式 {mergeThresholds.chapter5.perf} 隻（其他章節維持 {mergeThresholds.default.normal}／{mergeThresholds.default.perf} 隻）。擊殺數、經驗、掉落總量不變；合體怪單隻血量改為無條件捨去，總血量不會超過原本各隻加總。</li>
    <li><strong>反傷小王</strong>：{THORNS.bosses.map(b=>`「${b.name}」（${b.stageName}）`).join('、')}及對應英雄模式於 {THORNS.spawnAt} 出場，每次被打中反彈 {THORNS.damage} 點真實傷害（無視防禦，可能致死），同一隻怪觸發後冷卻 {THORNS.cooldownSeconds} 秒；{THORNS.excludedModes.join('、')}不觸發。<a href="?page=stages&amp;ch=4">第四章關卡</a> · <a href="?page=stages&amp;ch=5">第五章關卡</a></li>
    <li><strong>技能說明</strong>：八方苦無改為「向八個方向射出 16 把苦無（每個方向 2 把），每把都會貫穿一個敵人」。<a href="?page=skills&amp;sk=kunai_splash">查看八方苦無</a></li>
   </ul>
  </section>
  <section aria-labelledby="v0280">
   <h3 id="v0280">V0.28.0 更新（12/12）</h3>
   <ul>
    <li><strong>盾牌與單手武器</strong>：拿盾牌時，盾牌的詞綴（含技能詞綴）×{shieldRules.shield.affixMultiplier}，盾牌的卡片效果原為 ×{shieldRules.shieldCardMultiplierBefore}，<strong>V0.28.1 調為 ×{shieldRules.shield.cardMultiplier}</strong>；單手武器的卡片效果 ×{shieldRules.oneHandWithShield.cardMultiplier}（拿不拿盾牌都算）；單手武器不拿盾牌時，武器詞綴 ×{shieldRules.oneHandWithoutShield.affixMultiplier}；左手拿武器（雙刀）不適用單手武器的補強。盾牌最多 {shieldRules.shieldCardSlots} 孔（V0.28.2 起改用打孔器，見上方）。戰力重新計算，只升不降；盾牌與拿盾牌的單手武器戰力另 ×{shieldRules.shield.gsMultiplier}。V0.28.1 起換裝搬卡會檢查部位（只有單手劍／短劍適用副手盾牌卡），不合的卡留在原裝備上。<a href="?page=items&amp;slot=shield">查看盾牌</a></li>
    <li><strong>掉落</strong>：公告寫「第四～六章的小怪，全部部位的裝備都會掉」（目前開放到第五章）。用戶端掉落表同時調整了第四章 4 關、第五章 4 關與第五章節慶 2 關的首領與小怪裝備掉落，維基已依新表更新。<a href="?page=stages&amp;ch=5">查看關卡掉落</a></li>
    <li><strong>幸運商人</strong>：普隆德拉南邊大路、轉生師右邊。猜拳每天一場，押 1 萬～10 萬卡普拉點，贏了彩金翻倍，最多連勝 10 場（最高 1,024 倍），平手重猜，每局結束可驗證商人的出拳。樂透從 1～52 選 6 個號碼，一張 1,000 卡普拉點，每人每天最多 50 張，20:30 停售、21:00 開獎；彩池是當天銷售額的 90%，頭獎每天另有起始獎金 1,000 萬，沒開出就累積，獎金寄到信箱。參加資格：角色 Base Lv 30 以上、帳號建立滿 3 天，交易鎖定中不能參加。</li>
    <li><strong>公會</strong>：會長、副會長可以設定置頂公告（最多 5 行、200 字）；團長可以把副本招募卡「分享到公會」，公會成員一鍵加入。</li>
    <li><strong>英雄模式</strong>：每日獎勵保底傳說品質。</li>
    <li><strong>遠征副本</strong>：這一場沒有造成傷害的人不能參加擲骰。</li>
    <li><strong>排行</strong>：財富排行超過 1 億時顯示「1 億 up」。</li>
    <li><strong>介面與交易</strong>：黑暗模式（設定 → 畫面 → 外觀）；聊天頻道開關（聊天列的 👁 按鈕，密語和系統公告不能關）；不能交易的物品直接標示原因。</li>
   </ul>
  </section>
  <section aria-labelledby="v0270">
   <h3 id="v0270">V0.27.0／V0.27.1 更新（12/12）</h3>
   <ul>
    <li><strong>轉蛋</strong>：新增最高等級「{v0270.gacha.mythic.name}」（{v0270.gacha.mythic.difficulty}，機率 {v0270.gacha.mythic.chancePercent}%，抽到全服公告，不能用保底選）；一般 T11 整件能力 ×{v0270.gacha.t11.itemMultiplier}（原為 ×{v0270.gacha.t11.previousItemMultiplier}）。新增極稀有時裝 {v0270.gacha.ultraRareCostumes.count} 件（{v0270.gacha.ultraRareCostumes.note}，抽到全服公告，不能用保底選）；精煉礦石與防爆道具也進獎池。{v0270.gacha.duplicateRule}。</li>
    <li><strong>鐵匠的祝福</strong>：精煉 +{v0270.blacksmithBlessing.minRefine} 以上（精煉到 +9、+10）勾選使用，失敗時裝備不會損壞、精煉值不變；每次精煉消耗 {v0270.blacksmithBlessing.consumedPerRefine} 個，成功也消耗；可以交易、上拍賣所、擺攤，轉蛋可抽到。鑲的卡片照舊會先退回卡冊。</li>
    <li><strong>雙手武器</strong>：詞綴效果 ×{twoHanded.affixMultiplier}（主屬性、暴擊類、HP 類、技能詞綴都算）；最多 {twoHanded.cardSlots.twoHand} 孔（單手武器 {twoHanded.cardSlots.oneHand} 孔）；樂器、鞭子也算雙手武器，基本攻擊提高到與弓相同；戰力重新計算，不會比更新前低。<a href="?page=combat#newsys">看打孔價格</a></li>
    <li><strong>無限之塔</strong>：改成帳號共用（同帳號的角色共用進度）；塔代幣每局結算時發放；老玩家依更新前樓層補發代幣。</li>
    <li><strong>副本</strong>：人數下限依難度——普通 {v0270.raid.minPlayers.normal} 人、惡夢 {v0270.raid.minPlayers.nightmare} 人、地獄 {v0270.raid.minPlayers.hell} 人，入場費減半。</li>
    <li><strong>卡片合成師</strong>：一般卡手續費降低（約為原價的 1/{Math.round(1/fusionRules.feeMul.normal)}，改⁵→+1 為 8 萬）。<a href="?page=combat&fusion=1#newsys">看合成手續費</a></li>
    <li><strong>交易安全</strong>：交易視窗改顯示伺服器上的真實資料；雙方鎖定後任一方內容被改動，這次交易自動取消；交易時可以看對方的外觀。</li>
    <li><strong>修正</strong>：部分遠征副本取得的 T9／T10 裝備無法上架或交易（重新登入後生效）；轉蛋獎池的武器預覽位置、拍賣所時裝武器圖示顯示「?」、轉蛋機率顯示 0%；卡片回收「全部選取」、面對面交易無法放入轉蛋代幣；世界王時裝。</li>
   </ul>
   <p className="combat-note"><PendingBadge reason="announcement"/> 轉蛋各獎品機率（除公告的神話 0.01%）、神話 T11 詞綴 ×2.7 與整件 ×1.25（來自用戶端程式）、入場費減半後的金額、小王卡合成費倍率，都還沒在遊戲內核對。<a href="?page=notes">查看遊戲公告原文整理</a></p>
  </section>
  <section aria-labelledby="chapter-4">
   <h3 id="chapter-4">第四章・禁忌的實驗</h3>
   <p><strong>12/5 第四章已開放。</strong> V0.21.0 更新第四章卡片、裝備與戰力門檻。{CHAPTER4_T10_TEXT} {CHAPTER4_ENHANCED_TEXT}</p>
   <p>{CHAPTER4_V0220_TEXT}</p>
   <p>{FESTIVAL_V0220_TEXT}</p>
   <p><a href="?page=stages&ch=4">查看第四章關卡及掉落圖鑑</a>：已依 V0.22.0 客戶端重新核對四圖、六週目門檻、怪物、雙頭目、卡片與裝備掉落。</p>
  </section>
  <HeroModeGuide/>
  <AdvancedThirdGuide/>
  <section aria-labelledby="battlefield">
   <h3 id="battlefield">主戰場</h3>
   <p>公告開放時間為每日 21:00～22:00（台灣時間），從第三主城進入。蒼鷹軍與赤獅軍爭奪三個據點，參戰滿 5 分鐘可獲禮包。</p>
   <p>依 12/5 公告，活動首場入場送 1 張獸人英雄卡片。卡片等級依已通關的週目發放，最高改⁵。</p>
   <p>V0.22.1 公告指出，主戰場誤判造成的帳號限制已解除，並改善連線。<a href="?page=notes">查看遊戲公告</a></p>
  </section>
  <h3>世界王</h3>
  <p>11/22 公告為暫停維修，當前狀態以遊戲內為準。11/21 規則為每場 10 個戰場、每個戰場 400 人，全服共 4,000 席，設參加獎與傷害排名獎。</p>
  <p id="world-boss-lost-dragon"><strong>新世界王「{lostDragon.name}」（V0.29.0）</strong>：外觀獎勵頭飾「<a href={'?page=items&detail=item:'+lostDragon.headgear.id}>{lostDragon.headgear.name}</a>」（#{lostDragon.headgear.id}），另有 <a href={'?page=cards&detail=card:'+lostDragon.cardId}>{lostDragon.name}卡片</a>。開放時段與獎勵機率以遊戲內為準。</p>
  <h3>無限之塔</h3>
  <p>樓層隨第二章延伸。開放樓層依各角色進度；節慶關卡不列入塔的進度。</p>
  <p>樓層頭飾獎勵（V0.19.1 客戶端資料）：20 層 羽毛帽、50 層 大嘴鳥髮圈、100 層 飛行魔書帽、150 層 女武神羽毛髮圈、200 層 飛里樂之羽翼、300 層 月桂樹頭冠、400 層 黑暗頭盔、500 層 勝利之翼、700 層 皇帝的月桂冠、1000 層 王者之冠。領取條件與道具效果尚未核實。</p>
  <h3>闖入 Boss 的出現時間</h3>
  <p>依客戶端關卡腳本，闖入 Boss 排定在局內約 8:00 出現（聖誕關為 7:10）；是否出現由伺服器決定。客戶端第一次檢查時若已超過排定時間約 5 秒（例如中途重新連線），該局不再觸發。劇情關與無限之塔沒有闖入 Boss。以上為客戶端靜態解析，未經伺服器實測。</p>
  <h3>節慶司儀與卡片回收</h3>
  <p>公告列出元宵燈會裝備池 32 件，聖誕裝備池含燈會裝備共 119 件。卡片回收員已加入第二章卡片，各池的個別品項請以遊戲內為準。{FESTIVAL_V0220_TEXT}</p>
  <a href={gameSite}>漢斯服最新消息</a>
 </Wrap>;
}
