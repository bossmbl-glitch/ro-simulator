import {CHAPTER4_T10_TEXT,CHAPTER4_ENHANCED_TEXT} from './equipment-difficulty';
import {CHAPTER4_V0220_TEXT,FESTIVAL_V0220_TEXT} from './v0220';

export const gameSite='https://ro.hans-webgametw.com/';

const festivalStages:Record<string,{duo:string;intruder:string;mvp:string;length:number;points:number}>={
 louyang:{duo:'5:30 豬婆龍、紙妖',intruder:'8:00 墨蛇君',mvp:'13:30 白素貞',length:16,points:13},
 xmas:{duo:'8:40 卡崙、卡崙寶寶',intruder:'7:10 冰暴騎士',mvp:'12:30 安東尼奧',length:15,points:12},
};

export function FestivalNotes({id}:{id:string}){
 const event=festivalStages[id];
 if(!event)return null;
 return <div className="stage-lap-note">
  <strong>活動流程</strong>
  <ul>
   <li>雙王 {event.duo}。靠近時互相回血，擊倒一隻後另一隻會強化並召怪。</li>
   <li>闖入首領 {event.intruder}（10% 機率）。遇到時須擊倒才能通關，擊倒後額外獲得 1 點節慶點數。</li>
   <li>MVP {event.mvp}。全關 {event.length} 分鐘，至少撐過 {event.points} 分鐘才能獲得節慶點數。</li>
  </ul>
  活動開放狀態依遊戲內為準。
 </div>;
}

export function GameNotes({standalone=false}:{standalone?:boolean}){
 const Wrap=standalone?'div':'details';
 return <Wrap className="stage-lap-note">
  {!standalone&&<summary>世界王與其他活動</summary>}
  <section aria-labelledby="chapter-4">
   <h3 id="chapter-4">第四章・禁忌的實驗</h3>
   <p><strong>12/5 第四章已開放。</strong> V0.21.0 更新第四章卡片、裝備與戰力門檻。{CHAPTER4_T10_TEXT} {CHAPTER4_ENHANCED_TEXT}</p>
   <p>{CHAPTER4_V0220_TEXT}</p>
   <p>{FESTIVAL_V0220_TEXT}</p>
   <p><a href="?page=stages&ch=4">查看第四章關卡及掉落圖鑑</a>：已依 V0.22.0 客戶端重新核對四圖、六週目門檻、怪物、雙頭目、卡片與裝備掉落。</p>
  </section>
  <section aria-labelledby="battlefield">
   <h3 id="battlefield">主戰場</h3>
   <p>公告開放時間為每日 21:00～22:00（台灣時間），從第三主城進入。蒼鷹軍與赤獅軍爭奪三個據點，參戰滿 5 分鐘可獲禮包。</p>
   <p>依 12/5 公告，活動首場入場送 1 張獸人英雄卡片。卡片等級依已通關的週目發放，最高改⁵。</p>
   <p>V0.22.1 公告指出，主戰場誤判造成的帳號限制已解除，並改善連線。<a href="?page=notes">查看遊戲公告</a></p>
  </section>
  <h3>世界王</h3>
  <p>11/22 公告為暫停維修，當前狀態以遊戲內為準。11/21 規則為每場 10 個戰場、每個戰場 400 人，全服共 4,000 席，設參加獎與傷害排名獎。</p>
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
