import {PetGuide} from './PetGuide';
import {RunItemsGuide} from './RunItemsGuide';
import {CosmeticsGuide,LibraryTablesGuide,RefineGuide,WorldBossGuide} from './LibraryReferenceGuide';
import {ReforgeAffixGuide} from './SkillAffixGuide';
import {OverflowDamageGuide} from './OverflowDamageGuide';
import {mainTopics,moreTopics} from './combat-topics';
import {lazy, Suspense, useEffect, useId, useRef, useState} from 'react';
import compatibility from './combat-compatibility.json';
import './combat.css';
import {CooldownTool, CastTool, RangeTool, DefenseTool} from './CombatTools';
import {DiscoveryGuide} from './DiscoveryGuide';
import {BossCardDropCalculator} from './BossCardDropCalculator';
import {RecyclerGuide} from './RecyclerGuide';
import {TradingGuide} from './TradingGuide';
import {NewSystemsGuide} from './NewSystemsGuide';
import {PendingBadge} from './PendingBadge';
import {cardAbilityDetails,cardSets,chapterSets} from './card-abilities';
import {groupLayers,mergeThresholds} from './monster-merge';
import {TermsGuide} from './TermsGuide';
import {DamageGuide} from './DamageGuide';
import {OPENING_SKILL,PORING_ABILITY_TEXT,OPENING_SKILL_LIMIT_TEXT,openingSkillPicks,V0220,V0221} from './v0220';

const VERSION = `HANS V${compatibility.version}`;

const defenses = [
  ['自身減傷', '遞減至 85%', '原始減傷 R 以百分點加總，實際自身減傷為 85% × R ÷ (R + 40)，例如 R=40 時為 42.5%。'],
  ['加上暫時減傷後', 'PvE 85%／PvP 70%', '一般暫時減傷最多 80%；與自身減傷以剩餘傷害相乘，合計再套用玩法上限。'],
  ['護甲', '先扣固定值', '護甲 10，就先從這次傷害扣 10，再算百分比減傷。'],
  ['DEF', '剩下的再減', 'DEF 80 時，前面算完的傷害再減半。DEF 越高，每多一點帶來的差異越小。'],
] as const;

type CompatibilityRow = (typeof compatibility.skills)[keyof typeof compatibility.skills][number];
const compatibilityBySkill: Partial<Record<string, CompatibilityRow[]>> = compatibility.skills;
const sourcesByStat: Partial<Record<string, Record<string, string[]>>> = compatibility.namedSources;
type SourceDetail = (typeof compatibility.sourceDetails)[keyof typeof compatibility.sourceDetails];
const sourceDetails: Partial<Record<string, SourceDetail>> = compatibility.sourceDetails;
const deityBySkill: Partial<Record<string, {bonuses:string[];triggers:string[]}>> = compatibility.deities;

function ItemSources({groups, unaffected}: {groups: [string, string[]][]; unaffected: boolean}) {
  const panelId = useId();
  const container = useRef<HTMLDivElement>(null);
  const [hovered, setHovered] = useState<string>();
  const [focused, setFocused] = useState<string>();
  const [selected, setSelected] = useState<string>();
  const activeId = hovered ?? focused ?? selected;
  const active = activeId ? sourceDetails[activeId] : undefined;

  useEffect(() => {
    if (!selected) return;
    const closeOutside = (event: PointerEvent) => {
      if (event.target instanceof Node && !container.current?.contains(event.target)) setSelected(undefined);
    };
    document.addEventListener('pointerdown', closeOutside);
    return () => document.removeEventListener('pointerdown', closeOutside);
  }, [selected]);

  return <div ref={container} className="combat-item-sources" onKeyDown={event => {
    if (event.key === 'Escape') {
      setHovered(undefined);
      setFocused(undefined);
      setSelected(undefined);
    }
  }}>
    {unaffected && <p className="combat-source-exclusion">這些道具加的是其他效果：</p>}
    <dl aria-label={unaffected ? '不影響這項效果的道具' : '可用道具與神格'}>
      {groups.map(([group, ids]) => <div className="combat-source-group" key={group}>
        <dt>{group}</dt>
        <dd>{ids.map(id => {
          const item = sourceDetails[id];
          if (!item) return null;
          return <button key={id} type="button" className="combat-source-chip"
            data-group={item.group} aria-expanded={activeId===id} aria-controls={activeId===id ? panelId : undefined}
            onPointerEnter={event=>{if(event.pointerType==='mouse')setHovered(id);}}
            onPointerLeave={()=>setHovered(current=>current===id ? undefined : current)}
            onFocus={event=>{if(event.currentTarget.matches(':focus-visible'))setFocused(id);}}
            onBlur={()=>setFocused(current=>current===id ? undefined : current)}
            onClick={()=>{
              setFocused(undefined);
              setSelected(current=>current===id ? undefined : id);
            }}>{item.name}</button>;
        })}</dd>
      </div>)}
    </dl>
    {active && <div id={panelId} className={`combat-source-panel${selected?' is-pinned':''}`} role="region" aria-label={active.name+'的效果'}>
      <div className="combat-source-title"><strong>{active.name}</strong><span>{active.group}</span></div>
      <p className="combat-source-caption">首次取得，依品質</p>
      <ul>{active.effects.map(effect=><li key={effect}>{effect}</li>)}</ul>
      {active.changesRange && <p className="combat-source-caption">角色的範圍加成越高，實際增加的距離越少。</p>}
    </div>}
  </div>;
}

function CompatibilityRows({rows}: {rows: CompatibilityRow[]}) {
  return <ul className="combat-effects">{rows.map(({source, stat, statId, effect, status, condition, note}) => {
    const items = source === 'global' ? Object.entries(sourcesByStat[statId] ?? {}) : [];
    const unaffected = status === 'ineffective';
    return <li key={JSON.stringify([statId, stat, effect, status, condition, note])}>
      <strong>{statId === 'cd' ? '技能急速' : stat}</strong><span>{note ?? effect}{condition && `（${condition}）`}</span>
      {items.length > 0 && <ItemSources groups={items} unaffected={unaffected}/>}
    </li>;
  })}</ul>;
}

export function SkillCompatibility({skillId, skillName}: {skillId: string; skillName: string}) {
  const rows = Object.hasOwn(compatibilityBySkill, skillId) ? compatibilityBySkill[skillId] : undefined;
  const global = rows?.filter(row => row.source === 'global') ?? [];
  const local = rows?.filter(row => row.source === 'local') ?? [];
  const deity = rows?.filter(row => row.source === 'deity') ?? [];
  const deityInfo = Object.hasOwn(deityBySkill,skillId) ? deityBySkill[skillId] : undefined;
  const onlyTiming = !!rows?.length && rows.every(row => row.statId === 'haste' || row.statId === 'cd');
  const section = onlyTiming || skillId === 'ruwach' ? 'timing' : 'geometry';

  return <section className="combat-compat">
    <h3>哪些詞條會影響這招？</h3>
    {skillId === 'frost_diver' && <p className="pending-note"><strong>待驗證</strong>V0.18.0 起冰凍術會造成傷害（客戶端靜態解析），先前「只控場」的前提已不成立。下列詞條清單仍是 V0.17.3 的核對結果，傷害類詞條是否生效尚未重核。</p>}
    {!rows?.length && <p>這招還沒查到可確認的效果。</p>}
    {global.length > 0 && <CompatibilityRows rows={[
      ...global.filter(row=>row.status!=='ineffective'),
      ...global.filter(row=>row.status==='ineffective'),
    ]}/>}
    {local.length > 0 && <details className="combat-effect-group">
      <summary>這招自己的加成</summary>
      <CompatibilityRows rows={local}/>
    </details>}
    {deityInfo && <details className="combat-effect-group">
      <summary>{skillName}的神格效果</summary>
      {deityInfo.bonuses.length > 0 && <>
        <p className="combat-note">第 1 階加成</p>
        <ul className="combat-deity-list">{deityInfo.bonuses.map(bonus=><li key={bonus}>{bonus}</li>)}</ul>
      </>}
      {deityInfo.triggers.length > 0 && <>
        <p className="combat-note">拿到神格後追加的效果</p>
        <ul className="combat-deity-list">{deityInfo.triggers.map(effect=><li key={effect}>{effect}</li>)}</ul>
      </>}
      {deity.length > 0 && <details className="combat-effect-group">
        <summary>看加成用在這招的哪裡</summary>
        <CompatibilityRows rows={deity}/>
      </details>}
      <p className="combat-note">神格內容核對版本：HANS V{compatibility.deityVersion}（讀取遊戲程式，未做實戰測試）。</p>
      <p className="combat-note">上面是神格給的加成。實際增加的傷害、範圍或冷卻還會依這招的規則計算。</p>
      <p className="combat-note">這招的神格和禁錮之神等全域神格用同一個欄位，換上新的會取代原本的。</p>
    </details>}
    <p className="combat-note">{onlyTiming ? '目前查到的詞條效果：冷卻。' : '詞條清單只列已查證的項目。'} · {VERSION}</p>
    <a href={`?page=combat#${section}`}>查看遊戲機制</a>
  </section>;
}

const combatSections = [...mainTopics[0][1], ...mainTopics[1][1], ...moreTopics];
const ExperienceCalculator = lazy(() => import('./ExperienceCalculator').then(module => ({default: module.ExperienceCalculator})));
type CombatSection = typeof combatSections[number][0];
function readCombatSection(): CombatSection {
  return combatSections.find(([id]) => '#'+id === location.hash)?.[0] ?? 'timing';
}

export function CombatGuide() {
  const [active, setActive] = useState<CombatSection>(readCombatSection);
  const catalogRef=useRef<HTMLDetailsElement>(null);
  const quick=['timing','discovery','run-items'] as const;
  const currentLabel=combatSections.find(([id])=>id===active)?.[1];
  // Load the experience data only after the topic is opened, then keep its inputs while switching topics.
  const experienceOpened=useRef(false);
  if(active==='experience')experienceOpened.current=true;
  useEffect(() => {
    const sync = () => setActive(readCombatSection());
    window.addEventListener('popstate', sync);
    window.addEventListener('hashchange', sync);
    return () => {
      window.removeEventListener('popstate', sync);
      window.removeEventListener('hashchange', sync);
    };
  }, []);
  function selectSection(section: CombatSection) {
    setActive(section);
    // Keep a shareable deep link without triggering the app's history scroll restoration.
    history.replaceState(history.state, '', '#'+section);
  }
  function topicButtons(topics: readonly (typeof combatSections[number])[]) {
    return <div className="combat-nav-items">{topics.map(([id,label]) =>
      <button key={id} type="button" aria-pressed={active===id} aria-controls={id} onClick={()=>{
        selectSection(id);
        if(catalogRef.current){
          catalogRef.current.open=false;
          catalogRef.current.querySelector('summary')?.focus({preventScroll:true});
        }
      }}>{label}</button>)}</div>;
  }
  return <div className="combat-guide">
    <nav aria-label="遊戲機制目錄" className="combat-tool-nav combat-compact-nav">
      <div className="combat-quick-topics">
       {combatSections.filter(([id])=>(quick as readonly CombatSection[]).includes(id)).map(([id,label])=>
        <button key={id} type="button" aria-pressed={active===id} aria-controls={id} onClick={()=>selectSection(id)}>{label}</button>)}
      </div>
      <details className="combat-topic-catalog" ref={catalogRef}>
       <summary>全部主題 <small>{currentLabel}</small></summary>
       <div className="combat-topic-catalog-list">
        {mainTopics.map(([group,topics]) =>
         <div key={group} className="combat-nav-group">
          <span className="combat-nav-label">{group}</span>
          {topicButtons(topics)}
         </div>)}
        <details className="combat-more-topics">
          <summary>更多主題</summary>
          {topicButtons(moreTopics)}
        </details>
       </div>
      </details>
    </nav>
    <section id="timing" hidden={active !== 'timing'} aria-label="急速與冷卻"><CooldownTool renderCompatibility={skill=><SkillCompatibility skillId={skill.id} skillName={skill.name}/>}/></section>
    <section id="cast" hidden={active !== 'cast'} aria-label="詠唱速度"><CastTool/></section>
    <section id="merge" hidden={active !== 'merge'} aria-label="怪物合體">
      <h2>怪物合體</h2><p className="combat-lead">單人遠征效能改善，經驗與掉落不因合體少算。</p>
      <dl className="combat-defenses combat-facts">
        <div><dt>一般模式<strong>{mergeThresholds.default.normal} 隻</strong></dt><dd>第四章（含冬至／新年）{mergeThresholds.chapter4.normal} 隻；第五章（含節慶關卡與英雄模式）{mergeThresholds.chapter5.normal} 隻</dd></div>
        <div><dt>效能模式<strong>{mergeThresholds.default.perf} 隻</strong></dt><dd>第四章（含冬至／新年）{mergeThresholds.chapter4.perf} 隻；第五章（含節慶關卡與英雄模式）{mergeThresholds.chapter5.perf} 隻</dd></div>
        <div><dt>經驗與掉落<strong>逐隻結算</strong></dt></div>
      </dl>
      <details className="combat-details"><summary>觸發、結算與限制</summary><p>超過模式門檻時，畫面外同種普通怪可合體；是否啟用由伺服器控制。經驗、擊殺、卡片、寵物蛋與裝備按代表隻數結算，寶石、金幣、肉合併發放。V0.28.2 起合體怪的單隻血量無條件捨去，合體後總血量不會超過原本各隻加總。</p><p>菁英、小王、首領不合體；副本、世界王與塔不適用。V0.18.0 起組隊遠征也有怪物合體，組隊的門檻與層級公告沒寫，尚未確認是否與單人相同。<PendingBadge/></p></details>
      <details className="combat-details"><summary>合體階段與攻擊方式</summary><dl className="combat-defenses">{groupLayers.map(({name,threshold,attackMultiplier})=><div key={name}><dt>{name}<strong>{threshold.toLocaleString()} 隻門檻</strong></dt><dd>體型與攻擊倍率 ×{attackMultiplier}。</dd></div>)}</dl><p>範圍攻擊可傷害合體群，單體攻擊依序處理前方怪物。</p></details>
      <p className="combat-note">來源：HANS V0.17.3、V0.18.0、2026-12-10 與 V0.28.2 公告及客戶端靜態規則（第四章含冬至／新年、第五章含節慶關卡與英雄模式，門檻皆為 120／80 隻）。</p>
    </section>
    <section id="party" hidden={active !== 'party'} aria-label="組隊與掉落">
      <h2>組隊與掉落</h2>
      <details className="combat-details"><summary>跨大廳組隊（V0.22.0）</summary><p>點聊天中的玩家名稱可邀請組隊。收到其他大廳邀請可選擇{V0220.chat.crossLobbyPartyOptions.join('或')}。密語設定可以控制誰能邀請組隊：{V0220.chat.permissions.join('／')}。</p><a href="?page=combat#trading">查看聊天交易與邀請權限</a></details>
      <dl className="combat-defenses combat-facts combat-party-facts">
        <div><dt>一般遠征拾取上限<strong>{V0221.gearPickupCap.expedition} × 隊伍人數</strong></dt><dd>單人 {V0221.gearPickupCap.expedition} 件</dd></div>
        <div><dt>團本拾取上限<strong>{V0221.gearPickupCap.raid} × 隊伍人數</strong></dt><dd>一般怪裝備的全團共用名額</dd></div>
        <div><dt>副本「需要」資格<strong>傷害 5% 或攻擊時間足夠</strong></dt><dd>其中一項達標即可；沒資格只能選蕭貪</dd></div>
        <div><dt>隊友治療<strong>+25%</strong></dt><dd>治療及持續恢復 ×1.25</dd></div>
      </dl>
      <details className="combat-details"><summary>擲骰規則與限制</summary>
        <ul>
          <li>「需要」優先取得，「蕭貪」（舊稱貪婪）一般競骰，「放棄」不參與；骰點由伺服器擲，選擇時間 20 秒。</li>
          <li>V0.17.1 曾要求傷害 5% 與攻擊 5 分鐘都達標；V0.17.2 起改為其中一項即可。現行「攻擊時間足夠」是幾分鐘，官方未寫。</li>
          <li>遊戲提示：副本中活動不到 60 秒，連擲骰資格都沒有。補師條件只在 V0.17.1 寫過（在場 5 分鐘並有造成傷害），之後未再公告。</li>
          <li>名額由隊伍共用，拾取到的一般怪裝備才計入。首領裝備、卡片與寵物蛋另計。</li>
          <li>11/30 夜間版：卡片擲骰選「需要」多 40 點，與選「蕭貪」的人一起比，點數最高者得（需要不再一定贏蕭貪）；裝備仍是需要優先於蕭貪。</li>
          <li>需要與蕭貪的優先順序、實際骰點演算法，伺服器端未公開，不套用其他 RO 版本。</li>
        </ul>
        <p className="combat-note">核對：官方公告 V0.17.1–0.17.3 與 11/30 客戶端靜態比對，未做實戰測試。</p>
      </details>
    </section>

    <section id="defense" hidden={active !== 'defense'} aria-labelledby="combat-defense-title">
      <h2 id="combat-defense-title">承傷與減傷</h2>
      <p className="combat-lead">先扣護甲，再套百分比減傷，最後算 DEF。</p>
      <DefenseTool/>
      <details className="combat-details"><summary>護甲、減傷與 DEF 的分工</summary><dl className="combat-defenses">{defenses.map(([name, value, description]) => <div key={name}>
        <dt>{name}<strong>{value}</strong></dt>
        <dd>{description}</dd>
      </div>)}</dl></details>
      <details className="combat-details">
        <summary>承傷公式與算例</summary>
        <p>DEF 減傷比例 = DEF ÷ (DEF + 80)。傷害最後四捨五入，最低 1。</p>
        <p className="combat-formula">傷害 = max(1, round((輸入傷害 − 護甲) × (1 − 有效減傷) × (1 − DEF 減傷比例)))</p>
        <p>自身減傷 = 85% × R ÷ (R + 40)。有效減傷 = 1 − (1 − 自身減傷) × (1 − 暫時減傷)，再套用玩法上限。</p><p>輸入傷害 100、護甲 10、原始減傷 60%、暫時減傷 30%、DEF 80：自身減傷為 51%，合計 65.7%，<strong>90 × 0.343 × 0.5 ≈ 15.44，最後為 15 傷害</strong>。</p>
      </details>
      <details className="combat-details" open>
        <summary>特例：副本王招、光環、世界王與減傷上限</summary>
        <p>上面的公式不是只給 PVP 用；部分頭目招式與場地光環不走這套公式。</p>
        <ul className="combat-key-points">
          <li><strong>團隊副本預警王招</strong>　一般預警技（紅圈、直線、落雷等）按<strong>最大 HP 比例</strong>乘上傷害倍率直接扣血（單下上限 95%）；「世界樹的詛咒」直接按比例扣血（站進生命之光減半），<strong>不套用</strong>王招傷害倍率；未進「冥界之鐘」安全圈會觸發致死判定（HP 先設為 1，畫面顯示 999）。以上皆<strong>不吃護甲、百分比減傷、DEF、閃避與聖域護盾</strong>，只有「無敵」擋得住；因此在相同受擊前血量比例下，不論最大 HP 高低，中同一招剩下的血量比例幾乎相同（僅差四捨五入）。</li>
          <li><strong>團隊副本光環（瘴氣）</strong>　每秒按最大 HP 比例直接扣血，同樣不吃護甲、減傷、DEF、閃避與護盾，且<strong>沒有</strong>預警技的無敵判斷、傷害倍率與 95% 上限。</li>
          <li><strong>世界王預警技</strong>　按最大 HP 的 60% 直接扣血，不吃護甲、減傷、DEF、閃避與護盾，只有「無敵」擋得住。</li>
          <li><strong>護甲與減傷照常有效</strong>　一般關卡、無限塔、個人副本，以及團隊副本內的雜兵碰撞，都走上面的承傷公式，護甲／百分比減傷／DEF／閃避有效。團隊副本 BOSS 本體接觸傷害為 0。</li>
          <li><strong>減傷上限</strong>　特殊格擋可提高 PvE 減傷上限，PvP／公會戰維持 70%。</li>
        </ul>
      </details>
    </section>

    <section id="formula" hidden={active !== 'formula'} aria-label="傷害公式">
      <DamageGuide/>
      <details className="combat-details">
        <summary>V0.22.1 資料來源與實測範圍</summary>
        <p>一般遠征職業倍率、開場技能選擇與副本減傷提示取自客戶端靜態比對。實戰 DPS、伺服器結算與遊戲內操作仍待實測。</p>
      </details>
    </section>
    <section id="overflow" hidden={active !== 'overflow'} aria-labelledby="overflow-title"><OverflowDamageGuide/></section>
    <section id="terms" hidden={active !== 'terms'} aria-label="詞條說明"><TermsGuide/></section>
    <section id="geometry" hidden={active !== 'geometry'} aria-labelledby="combat-geometry-title">
      <h2 id="combat-geometry-title">範圍與近戰距離</h2>
      <p className="combat-lead"><strong>廣域藥水</strong>擴大技能範圍，<strong>範圍藥水</strong>增加近戰距離。全域範圍有遞減：例如 4 張巴風特卡片（範圍 +20%×4 = +80%），實際約 +57%；風之刃等環繞自身的技能吃的是全域範圍，不是近戰距離。</p>
      <RangeTool/>
      <details className="combat-details"><summary>範例技能</summary><div className="combat-jump">
        <a href="?page=skills&sj=sura">修羅技能</a>
        <a href="?page=skills&sk=triangle_shot">三角射擊</a>
        <a href="?page=skills&sk=rolling_cutter">迴旋斬</a>
        <a href="?page=skills&sk=storm_gust">暴風雪</a>
      </div></details>
    </section>

    <section id="discovery" hidden={active !== 'discovery'} aria-labelledby="discovery-title"><DiscoveryGuide/></section>
    <section id="boss-card-drop" hidden={active !== 'boss-card-drop'} aria-labelledby="boss-card-drop-title"><BossCardDropCalculator/></section>
    <section id="run-items" hidden={active !== 'run-items'} aria-labelledby="run-items-title"><RunItemsGuide/></section>
    <section id="recycler" hidden={active !== 'recycler'} aria-label="卡片回收員"><RecyclerGuide/></section>
    <section id="trading" hidden={active !== 'trading'} aria-label="交易與拍賣"><TradingGuide/></section>
    <section id="abilities" hidden={active !== 'abilities'} aria-labelledby="abilities-title">
      <h2 id="abilities-title">卡片特殊能力</h2>
      <h3>開場技能選擇（V0.22.1）</h3>
      <p>{PORING_ABILITY_TEXT}</p>
      <dl className="combat-defenses combat-facts">{[[0,0,'未達 10 轉且未裝卡'],[0,1,'裝備波利卡'],[10,0,'10 轉以上'],[10,1,'10 轉以上＋波利卡']].map(([reb,card,label])=><div key={label}><dt>{label}<strong>+{openingSkillPicks(Number(reb),Number(card))} 次</strong></dt></div>)}</dl>
      <p>{OPENING_SKILL_LIMIT_TEXT} <a href={`?page=cards&detail=card:${OPENING_SKILL.cardId}`}>查看波利卡片</a></p>
      <ul className="combat-key-points">
        <li><strong>{Object.keys(cardAbilityDetails).length} 張特殊能力卡</strong> · 可依命中、暴擊、閃避等條件篩選。</li>
        <li><strong>{cardSets.length} 組雙卡套裝、{chapterSets.length} 組多卡套裝</strong> · 依指定搭配或件數啟動。</li>
      </ul>
      <div className="combat-jump">
        <a href="?page=cards&attr=special">查特殊能力與改造效果</a>
        <a href="?page=cards&mode=sets">看卡片套裝</a>
        <button className="search-more" type="button" onClick={()=>selectSection('discovery')}>看尋寶率</button>
      </div>
    </section>
    <section id="newsys" hidden={active !== 'newsys'} aria-label="背包、傭兵與新系統"><NewSystemsGuide/></section>
    <section id="pets" hidden={active !== 'pets'} aria-labelledby="pets-title"><PetGuide/></section>
    <section id="cosmetics" hidden={active !== 'cosmetics'} aria-labelledby="cosmetics-title"><CosmeticsGuide/></section>
    <section id="reforge" hidden={active !== 'reforge'} aria-labelledby="reforge-title"><ReforgeAffixGuide/></section>
    <section id="refine" hidden={active !== 'refine'} aria-labelledby="refine-title"><RefineGuide/></section>
    <section id="worldboss" hidden={active !== 'worldboss'} aria-labelledby="worldboss-title"><WorldBossGuide/></section>
    <section id="library" hidden={active !== 'library'} aria-labelledby="library-title"><LibraryTablesGuide/></section>
    <section id="experience" hidden={active !== 'experience'} aria-labelledby="experience-title">
      <div className="combat-guide">
        <h2 id="experience-title">經驗值計算</h2>
        <p className="combat-lead">依 HANS 客戶端的怪物經驗、週目與地圖倍率，試算各關卡單場 Base／Job 經驗排行。</p>
        {experienceOpened.current&&<Suspense fallback={<p role="status">讀取中…</p>}><ExperienceCalculator/></Suspense>}
      </div>
    </section>
    <details className="combat-details"><summary>11/25 平衡更新：能力點（V0.28.2 上限 300）、閃避與暴擊</summary><ul><li>單項能力分配上限 300（STR／AGI／INT／DEX；11/25 時為 150，V0.28.2 調升至 300）；AGI 冷卻縮短參考：99 點約 −40%、150 點約 −50%、300 點約 −67%。自行分配的 STR／INT／DEX 超過 99 的點數對 ATK／MATK 的貢獻減半，不是全部面板屬性或施法 DEX 減半。</li><li>自身閃避上限 50%，含增益後 PvE 75%、PvP／公會戰 50%。</li><li>暴擊率超過 100% 時，每超過 1 個百分點，暴擊傷害增加 5 個百分點；PvP／公會戰增加 2.5 個百分點。例如 120% 暴擊率額外增加 100% 暴擊傷害（PvP 50%）。</li></ul><p><a href="?page=skills">查看技能平衡紀錄</a></p></details>
    <p className="combat-note">試算依已核對的 HANS 客戶端公式；召喚、持續傷害等可能有獨立計時（<a href="?page=skills&sk=ruwach">光獵例</a>）。</p>
  </div>;
}
