import hero from './data/hans-hero.json';
import v0260 from './data/hans-v0260.json';
import {heroTiers,pressureRows} from './hero-pressure';
import {thornsStageNote} from './thorns-bosses';

const power=(n:number)=>n.toLocaleString('en-US');
const strength=[['王 HP','bossHp'],['小怪 HP','mobHp'],['王傷害','bossDamage'],['小怪傷害','mobDamage'],['怪物數量','count'],['王招冷卻','skillCooldown'],['王招傷害（再乘王傷害）','skillDamage']] as const;

const {pressure,ultimate,defaults,bonusLimit}=hero.plus;
const decimal=(n:number)=>Number(n.toFixed(3));

function HeroPressure(){
 return <>
  <h4 id="hero-pressure">第四、五章英雄壓力與大招</h4>
  <p>單人從壓力 0 開始，在同一關、同一英雄難度通關後，逐級解鎖至 {pressure.max}。組隊固定壓力 0。通關時間按壓力分榜，舊賽季紀錄封存。</p>
  <table className="wiki-mini-table" aria-label="英雄壓力各級倍率">
   <thead><tr><th scope="col">壓力</th><th scope="col">怪物 HP</th><th scope="col">王傷害</th><th scope="col">精英間隔</th></tr></thead>
   <tbody>{pressureRows.map(r=><tr key={r.level}><th scope="row">{r.level}</th><td>×{decimal(r.hp)}</td><td>×{decimal(r.bossDamage)}</td><td>×{decimal(r.eliteInterval)}</td></tr>)}</tbody>
  </table>
  <p>相對壓力 0，每級怪物 HP +{pressure.hp*100}%、王傷害 +{pressure.bossDmg*100}%，精英間隔乘 {pressure.elite}。一般掉落品質係數每級加 {pressure.qf}，件數不變。壓力 {pressure.midAt} 起再多一隻英雄中王。</p>
  <ul>
   <li><strong>英雄中王</strong>有機會額外掉王裝，每場最多 {bonusLimit} 件，實際機率由伺服器設定。</li>
   <li><strong>前哨 MVP</strong>是限時幻影，不掉裝備。英雄中王與前哨 MVP 都不掉卡片或寵物蛋。</li>
   <li><strong>英雄大招</strong>出現紅圈就離開。英雄改+2 命中會直接擊倒，免死與復活仍有效。</li>
  </ul>
  <details className="combat-details">
   <summary>大招時間、掉落品質與場上怪物上限</summary>
   <table className="wiki-mini-table" aria-label="英雄大招與怪物上限">
    <thead><tr><td/>{hero.tiers.map(t=><th scope="col" key={t.tier}>{t.name}</th>)}</tr></thead>
    <tbody>
     <tr><th scope="row">首次／間隔（秒）</th>{heroTiers.map(i=><td key={i}>{ultimate[i].first}／{ultimate[i].cd}</td>)}</tr>
     <tr><th scope="row">命中傷害</th>{heroTiers.map(i=><td key={i}>{ultimate[i].kill?'即死':'最大 HP '+ultimate[i].dmg*100+'%'}</td>)}</tr>
     <tr><th scope="row">單人上限</th>{[defaults.cap1,defaults.cap2,defaults.cap3].map(n=><td key={n}>{n}</td>)}</tr>
     <tr><th scope="row">組隊上限</th>{[defaults.capP1,defaults.capP2,defaults.capP3].map(n=><td key={n}>{n}</td>)}</tr>
    </tbody>
   </table>
   <p>大招時間可前後浮動 {ultimate.jit} 秒。壓力每升一級，預警縮短 {pressure.warn} 秒，最短 {pressure.warnMin} 秒。前哨 MVP 的練習招預警 {ultimate.pre.warn} 秒。</p>
   <table className="wiki-mini-table" aria-label="各壓力預警秒數與品質係數">
    <caption>預警秒數／一般掉落品質係數</caption>
    <thead><tr><th scope="col">壓力</th>{hero.tiers.map(t=><th scope="col" key={t.tier}>{t.name}</th>)}</tr></thead>
    <tbody>{pressureRows.map(r=><tr key={r.level}><th scope="row">{r.level}</th>{r.tiers.map((t,i)=><td key={i}>{decimal(t.warning)}／{decimal(t.quality)}</td>)}</tr>)}</tbody>
   </table>
   <p>一般怪另有 HP ×{defaults.mobHp}、經驗 ×{defaults.exp}。精英上限 {defaults.eliteMax} 隻，王上限 {defaults.bossMax} 隻。以上為客戶端預設，實際開放與數值以遊戲內為準。</p>
  </details>
 </>;
}

export function HeroModeGuide(){
 return <section aria-labelledby="hero-mode">
  <h3 id="hero-mode">第四章英雄模式（V{hero.version}）</h3>
  <p>第四章四關分{hero.tiers.map(t=>t.name).join('、')}三級。<a href="#hero-mode-c5">第五章英雄模式</a>也適用下列壓力與大招規則。</p>
  <HeroPressure/>
  <h4>第四章入場與獎勵</h4>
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
  <p>第五章四關也能挑戰{v0260.heroChapter5.tiers.map(t=>t.name).join('／')}，{v0260.heroChapter5.unlock}。<a href="#hero-pressure">查看英雄壓力與大招</a>。</p>
  <table className="wiki-mini-table" aria-label="第五章英雄模式戰力門檻與獎勵">
   <thead><tr><td/>{v0260.heroChapter5.tiers.map(t=><th scope="col" key={t.name}>{t.name}</th>)}</tr></thead>
   <tbody>
    {hero.plus.chapter5.map(s=><tr key={s.id}><th scope="row">{s.name}</th>{s.gates.map(n=><td key={n}>{power(n)}</td>)}</tr>)}
    <tr><th scope="row">每場復活</th>{hero.plus.revives5.map(n=><td key={n}>{n} 次</td>)}</tr>
    <tr><th scope="row">時裝</th>{v0260.heroChapter5.tiers.map(t=><td key={t.name}>{t.costume}</td>)}</tr>
   </tbody>
  </table>
  <ul>
   <li><strong>英雄限定招式</strong>：每關多一招，公告依序列出{v0260.heroChapter5.heroMoves.map(m=>'「'+m+'」').join('、')}。</li>
   <li><strong>保底</strong>：每天保底一件「T10・英雄」裝備，帶「英雄詞綴」，而且算進<a href="?page=sets">沙之王朝套裝</a>。V0.28.0 起保底傳說品質。</li>
   <li><strong>通關獎勵</strong>：同一級四關全通送稱號和上表時裝，並有通關時間排行榜。</li>
   {thornsStageNote('c5h1_sograt')&&<li><strong>反傷小王（V0.28.2，索格拉特沙漠・沙暴）</strong>：{thornsStageNote('c5h1_sograt')}</li>}
  </ul>
  <p className="combat-note">各關戰力門檻與復活次數為客戶端預設值，英雄詞綴及實際設定以遊戲內為準。</p>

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
