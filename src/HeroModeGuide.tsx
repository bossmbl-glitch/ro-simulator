import hero from './data/hans-hero.json';
import v0260 from './data/hans-v0260.json';
import {PendingBadge} from './PendingBadge';
import {thornsStageNote} from './thorns-bosses';

const power=(n:number)=>n.toLocaleString('en-US');
const strength=[['王 HP','bossHp'],['小怪 HP','mobHp'],['王傷害','bossDamage'],['小怪傷害','mobDamage'],['怪物數量','count'],['王招冷卻','skillCooldown'],['王招傷害（再乘王傷害）','skillDamage']] as const;

export function HeroModeGuide(){
 return <section aria-labelledby="hero-mode">
  <h3 id="hero-mode">第四章英雄模式（V{hero.version}）</h3>
  <p>第四章四個關卡的加強版，分{hero.tiers.map(t=>t.name).join('、')}三級。公告沒有明寫第四章英雄模式的開放日：V0.25.0 預告「近期陸續開放」，V0.26.0 公告的英雄卡已涵蓋第四章英雄關卡，同版另開<a href="#hero-mode-c5">第五章英雄模式</a>。關卡視窗有沒有出現「英雄模式」按鈕，以遊戲內為準。</p>
  <ul>
   <li><strong>解鎖</strong>：「{hero.tiers[0].name}」需打倒該關第 {hero.unlockLap} 週目（・改⁵）MVP；「{hero.tiers[1].name}」「{hero.tiers[2].name}」需先通關同一關的前一級。帳號內任一角色達成即可。</li>
   <li><strong>組隊</strong>：2～4 人，每位隊員都要解鎖該級且戰力達標。難度滑桿固定。</li>
   <li><strong>復活</strong>：每人每場有次數上限，帶歐西里斯卡再多 {hero.osirisBonusRevives} 次（帶多張不疊加）。</li>
   <li><strong>保底</strong>：每個帳號每天 1 件「T10・英雄」裝備（公告稱 T11 級），三級、四關共用，可交易，級別越高品質越好。當天拿過後，通關仍有一般掉落。V0.28.0 起每日獎勵保底傳說品質（遊戲內關卡說明會多一行「每日獎勵保底傳說」）。</li>
   <li><strong>通關獎勵</strong>：同一級四關全通，取得該級時裝與稱號。伺服器開啟排行時，另有通關時間排行榜（單人／組隊）。</li>
  </ul>

  <h4>各級戰力門檻與獎勵</h4>
  <table className="wiki-mini-table" aria-label="英雄模式戰力門檻與獎勵">
   <thead><tr><td/>{hero.tiers.map(t=><th scope="col" key={t.tier}>{t.name}</th>)}</tr></thead>
   <tbody>
    {hero.stages.map((s,i)=><tr key={s.id}><th scope="row">{s.name}</th>{hero.tiers.map(t=><td key={t.tier}>{power(t.gates[i])}</td>)}</tr>)}
    <tr><th scope="row">每場復活</th>{hero.tiers.map(t=><td key={t.tier}>{t.revives} 次</td>)}</tr>
    <tr><th scope="row">時裝</th>{hero.tiers.map(t=><td key={t.tier}>{t.costume.name}</td>)}</tr>
    <tr><th scope="row">稱號</th>{hero.tiers.map(t=><td key={t.tier}>{t.title}</td>)}</tr>
   </tbody>
  </table>

  <h4>相對第四章第 {hero.unlockLap} 週目的強度</h4>
  <table className="wiki-mini-table" aria-label="英雄模式強度倍率">
   <thead><tr><td/>{hero.tiers.map(t=><th scope="col" key={t.tier}>{t.name}</th>)}</tr></thead>
   <tbody>{strength.map(([label,key])=><tr key={key}><th scope="row">{label}</th>{hero.tiers.map(t=><td key={t.tier}>×{t[key]}</td>)}</tr>)}</tbody>
  </table>
  <p>倍率、上表的戰力門檻與復活次數都是遊戲程式的預設值，伺服器可以調整，以遊戲內顯示為準。王招傷害倍率疊在王傷害上，例如「{hero.tiers[0].name}」王招約為一般第 {hero.unlockLap} 週目的 {hero.tiers[0].bossDamage*hero.tiers[0].skillDamage} 倍。</p>

  <h4>英雄精英</h4>
  <p>局內定時出現帶詞綴的精英（剛好有其他公告時會稍微延後）：{hero.tiers.map(t=>`${t.name}每 ${t.eliteEvery} 秒、${t.eliteAffixes}詞綴`).join('；')}。</p>
  <ul>{hero.affixes.map(a=><li key={a.name}><strong>【{a.name}】</strong>{a.text}</li>)}</ul>

  <h4>各關機制（一般模式與英雄模式）</h4>
  {hero.stages.map(s=><details className="combat-details" key={s.id}>
   <summary>{s.name}</summary>
   <ul>
    <li>{s.mechanic}</li>
    <li><strong>英雄模式追加</strong>：{s.heroExtra}</li>
    {s.twinHealPct!==null&&<li>雙王靠近時每秒各回 {s.twinHealPct}% HP，需要拉開打。</li>}
    {s.bosses.map(b=><li key={b.id}><strong>{b.name}</strong>：{b.skills.join(' ')}</li>)}
    {thornsStageNote(s.id)&&<li><strong>反傷小王（V0.28.2，一般與英雄模式）</strong>：{thornsStageNote(s.id)}</li>}
   </ul>
  </details>)}
  <p><a href="?page=stages&ch=4">查看第四章關卡及掉落圖鑑</a></p>

  <h3 id="hero-mode-c5">第五章英雄模式（V{v0260.version}）</h3>
  <p>第五章四關也能挑戰{v0260.heroChapter5.tiers.map(t=>t.name).join('／')}，{v0260.heroChapter5.unlock}。以下依 V{v0260.version} 公告整理。</p>
  <table className="wiki-mini-table" aria-label="第五章英雄模式戰力門檻與獎勵">
   <thead><tr><td/>{v0260.heroChapter5.tiers.map(t=><th scope="col" key={t.name}>{t.name}</th>)}</tr></thead>
   <tbody>
    <tr><th scope="row">戰力門檻</th>{v0260.heroChapter5.tiers.map(t=><td key={t.name}>{power(t.minPower)} 起</td>)}</tr>
    <tr><th scope="row">時裝</th>{v0260.heroChapter5.tiers.map(t=><td key={t.name}>{t.costume}</td>)}</tr>
   </tbody>
  </table>
  <ul>
   <li><strong>英雄限定招式</strong>：每關多一招，公告依序列出{v0260.heroChapter5.heroMoves.map(m=>'「'+m+'」').join('、')}。</li>
   <li><strong>保底</strong>：每天保底一件「T10・英雄」裝備，帶「英雄詞綴」，而且算進<a href="?page=sets">沙之王朝套裝</a>。V0.28.0 起保底傳說品質。</li>
   <li><strong>通關獎勵</strong>：同一級四關全通送稱號和上表時裝，並有通關時間排行榜。</li>
   {thornsStageNote('c5h1_sograt')&&<li><strong>反傷小王（V0.28.2，索格拉特沙漠・沙暴）</strong>：{thornsStageNote('c5h1_sograt')}</li>}
  </ul>
  <p className="combat-note"><PendingBadge reason="announcement"/> 各關戰力門檻（公告只給最低值）、強度倍率、復活次數與英雄詞綴內容待用戶端核對。</p>

  <h4 id="hero-cards">英雄卡（第四、五章）</h4>
  <table className="wiki-mini-table" aria-label="英雄卡機率">
   <thead><tr><td/><th scope="col">張數</th>{hero.tiers.map(t=><th scope="col" key={t.tier}>{t.name}</th>)}</tr></thead>
   <tbody>{v0260.heroCards.map(card=><tr key={card.kind}><th scope="row">{card.kind}<br/><small>{card.scope}</small></th><td>{card.count}</td>{card.rates.map((rate,i)=><td key={i} style={{whiteSpace:'nowrap'}}>{rate}%</td>)}</tr>)}</tbody>
  </table>
  <ul>
   <li>英雄 MVP 卡的機制跟原卡相同、數值高一階；跟原卡一起裝只算較強的那張。主戰場、世界王、PVP 以原卡參數計算。</li>
   <li>都由伺服器擲骰、寄到信箱。組隊時每位隊員各自擲卡，機率依隊伍人數平分（跟王卡相同）。</li>
   <li>可以在卡片合成師合成；一般卡片回收員不收英雄卡（公告說「英雄回收」即將開放）。</li>
  </ul>
  <p><a href="?page=cards&q=英雄&hc=1&mode=gs">查看英雄卡的效果與 GS</a></p>
 </section>;
}
