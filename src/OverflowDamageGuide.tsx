import latest from './data/hans-v02840.json';
import {fleeOverflow} from './data/hans-v02824.json';
import {useMemo,useState} from 'react';
import {computeOverflowDamage,OVERFLOW_RULES,type OverflowCastKind} from './overflow-damage';

const CAST_OPTIONS:[OverflowCastKind,string][]=[
 ['none','無詠唱技能'],
 ['single',`單體詠唱（需 DEX ≥ ${OVERFLOW_RULES.dexThreshold.single}）`],
 ['area',`範圍詠唱（需 DEX ≥ ${OVERFLOW_RULES.dexThreshold.area}）`],
];

const fmt2=(n:number)=>n.toFixed(2);
const fmt1=(n:number)=>Number(n.toFixed(1)).toString();

export function OverflowDamageGuide(){
 const [doublePct,setDoublePct]=useState('120');
 const [canDouble,setCanDouble]=useState(true);
 const [piercePct,setPiercePct]=useState('85');
 const [pierceBuffPct,setPierceBuffPct]=useState('0');
 const [archerBow,setArcherBow]=useState(false);
 const [canPierce,setCanPierce]=useState(true);
 const [castPts,setCastPts]=useState('50');
 const [dex,setDex]=useState('150');
 const [castKind,setCastKind]=useState<OverflowCastKind>('area');
 const [pvp,setPvp]=useState(false);

 const result=useMemo(()=>computeOverflowDamage({
  doubleChancePct:Number(doublePct)||0,
  canDouble,
  pierceChancePct:Number(piercePct)||0,
  pierceBuffPct:Number(pierceBuffPct)||0,
  archerBow,
  canPierce,
  castHastePts:Number(castPts)||0,
  dex:Number(dex)||0,
  castKind,
  pvp,
 }),[doublePct,canDouble,piercePct,pierceBuffPct,archerBow,canPierce,castPts,dex,castKind,pvp]);

 const pierceCapPct=Math.round(OVERFLOW_RULES.pierceCap*100);
 const bowPct=Math.round(OVERFLOW_RULES.archerBowBonus*100);
 const perPctMult=(OVERFLOW_RULES.critX/100).toFixed(2);

 return <div className="combat-section">
  <h2 id="overflow-title">溢出轉傷害</h2>
  <p className="combat-lead">
   和「暴擊率超過 100% 轉暴擊傷害」相同概念：在<strong>伺服器開啟此機制</strong>時，當<strong>雙重施放</strong>、<strong>穿透率</strong>、<strong>詠唱速度</strong>超過上限或詠唱歸零後，多出來的部分會換算成每次命中的額外傷害倍率（預設每 <strong>1% 有效溢出 → +{perPctMult} 倍率</strong>；PVP／公會戰減半；實際啟用與係數以遊戲角色面板為準）。
  </p>

  <p className="combat-note">V0.28.10 起角色面板直接顯示雙重施放溢出後的每下倍率。「詳細能力」列出雙重施放、穿透、施法速度與暴擊換算。Flee 超過 {fleeOverflow.selfCapPercent}% 上限的部分由伺服器控制，是否生效以遊戲內「詳細能力」為準。</p>
  <section className="combat-card" aria-label="溢出轉傷害試算器">
   {latest.damage.map(line=><p key={line}>{line}</p>)}
   <div className="overflow-header">
    <h3>快速試算</h3>
    <div className="overflow-mode" role="group" aria-label="計算模式">
     <button type="button" className={'chip'+(!pvp?' selected':'')} aria-pressed={!pvp} onClick={()=>setPvp(false)}>一般／遠征／副本</button>
     <button type="button" className={'chip'+(pvp?' selected':'')} aria-pressed={pvp} onClick={()=>setPvp(true)}>PVP／公會戰（減半）</button>
    </div>
   </div>

   <div className="overflow-result" role="region" aria-label="試算結果">
    <div className="overflow-result-main" aria-live="polite">
     <span>本次技能每下額外倍率</span>
     <strong>+{fmt2(result.totalMult)} 倍率</strong>
    </div>
    <p className="overflow-result-sub">
     未暴擊直接乘 <strong>×{fmt2(result.nonCritFactor)}</strong>；暴擊時加進暴擊倍率（暴傷 ＋ 暴擊溢出 ＋ {fmt2(result.totalMult)}）。
    </p>
    <div className="overflow-breakdown">
     <span className={result.doubleMult>0?'is-active':''}>雙重溢出 {fmt1(result.doubleOverflowPct)}% → <b>+{fmt2(result.doubleMult)}</b></span>
     <span className={result.pierceMult>0?'is-active':''}>穿透溢出 {fmt1(result.pierceOverflowPct)}% → <b>+{fmt2(result.pierceMult)}</b></span>
     <span className={result.castMult>0?'is-active':''}>詠唱換算（×{OVERFLOW_RULES.defaults.castHasteK}）{fmt1(result.castEffectivePct)}% → <b>+{fmt2(result.castMult)}</b></span>
    </div>
   </div>

   <div className="overflow-grid">
    <fieldset className="overflow-group">
     <legend>1. 雙重施放（上限 100%）</legend>
     <label className="combat-field">雙重施放總值（面板＋溢出，%）
      <input type="number" inputMode="decimal" min="0" step="1" value={doublePct} onChange={e=>setDoublePct(e.target.value)}/>
     </label>
     <label className="overflow-check">
      <input type="checkbox" checked={canDouble} onChange={e=>setCanDouble(e.target.checked)}/>
      <span>此技能可雙重施放（非增益／環繞／不可重複技）</span>
     </label>
    </fieldset>

    <fieldset className="overflow-group">
     <legend>2. 穿透率（上限 {pierceCapPct}%）</legend>
     <div className="overflow-inline">
      <label className="combat-field">穿透率總值（面板＋溢出，%）
       <input type="number" inputMode="decimal" min="0" step="1" value={piercePct} onChange={e=>setPiercePct(e.target.value)}/>
      </label>
      <label className="combat-field">局內穿透增益（%）
       <input type="number" inputMode="decimal" min="0" step="1" value={pierceBuffPct} onChange={e=>setPierceBuffPct(e.target.value)}/>
      </label>
     </div>
     <label className="overflow-check">
      <input type="checkbox" checked={archerBow} onChange={e=>setArcherBow(e.target.checked)}/>
      <span>弓箭手系拿弓（戰鬥中額外 +{bowPct}% 穿透）</span>
     </label>
     <label className="overflow-check">
      <input type="checkbox" checked={canPierce} onChange={e=>setCanPierce(e.target.checked)}/>
      <span>投射物技能有「穿透」強化詞條，且非必定全穿透</span>
     </label>
    </fieldset>

    <fieldset className="overflow-group">
     <legend>3. 詠唱速度（詠唱 0 秒後生效）</legend>
     <div className="overflow-inline">
      <label className="combat-field">詠唱速度（面板＋局內，點）
       <input type="number" inputMode="decimal" min="0" step="1" value={castPts} onChange={e=>setCastPts(e.target.value)}/>
      </label>
      <label className="combat-field">角色 DEX
       <input type="number" inputMode="numeric" min="0" step="1" value={dex} onChange={e=>setDex(e.target.value)}/>
      </label>
     </div>
     <div className="overflow-cast-chips" role="group" aria-label="技能詠唱類型">
      {CAST_OPTIONS.map(([id,label])=><button key={id} type="button" className={'chip'+(castKind===id?' selected':'')} aria-pressed={castKind===id} onClick={()=>setCastKind(id)}>{label}</button>)}
     </div>
     {result.dexRequired!==null&&!result.castActive&&<p className="combat-note">目前 DEX 未達 {result.dexRequired}（詠唱尚未歸零），詠唱速度不計入溢出。</p>}
    </fieldset>
   </div>
  </section>

  <section className="combat-card" aria-label="三項溢出規則對照">
   <h3>三項屬性怎麼算？</h3>
   <ul className="overflow-rule-cards">
    <li>
     <div className="overflow-rule-head"><strong>雙重施放</strong><span>超過 100% · 預設係數 ×{OVERFLOW_RULES.defaults.doubleK}</span></div>
     <p>以角色面板的雙重施放超過 100% 的部分計算；適用於非增益、非環繞、非不可重複的技能，每次命中皆生效。</p>
    </li>
    <li>
     <div className="overflow-rule-head"><strong>穿透率</strong><span>超過 {pierceCapPct}% · 預設係數 ×{OVERFLOW_RULES.defaults.pierceK}</span></div>
     <p>穿透率上限 {pierceCapPct}%；戰鬥中以面板穿透率加上局內穿透增益與弓箭手拿弓 +{bowPct}%，超過 {pierceCapPct}% 的部分轉為每下倍率。</p>
     <p>穿透率與穿透溢出只適用於強化詞條含「穿透」且非必定全穿透的投射物，例如瞄準射擊。不能只看名稱或說明中的「穿透／貫穿」字樣。連刺攻擊是近戰，幻影箭與衝鋒箭已全穿透，二連矢沒有穿透詞條，即使拿弓也不適用。<a href="?page=combat#terms">查看弓手技能說明</a></p>
    </li>
    <li>
     <div className="overflow-rule-head"><strong>詠唱速度（施法速度）</strong><span>DEX 100／150 達標後 · 預設係數 ×{OVERFLOW_RULES.defaults.castHasteK}</span></div>
     <p>單體詠唱需 DEX ≥ {OVERFLOW_RULES.dexThreshold.single}、範圍詠唱需 DEX ≥ {OVERFLOW_RULES.dexThreshold.area}（詠唱已 0 秒）後，身上全部詠唱速度點數（含局內詠唱增益）× {OVERFLOW_RULES.defaults.castHasteK} 換算為溢出百分比。</p>
    </li>
   </ul>
   <p className="combat-note">
    <strong>傷害乘區與開關說明</strong>：未暴擊時直接乘 <code>1 + 溢出倍率</code>；暴擊時直接加進暴擊倍率（<code>暴傷 + 暴擊溢出 + 溢出倍率</code>），PVP／公會戰減半。此機制由伺服器開關控制，實際是否啟用、即時換算係數與總上限以遊戲角色面板顯示為準（預設係數取自 2026-12-10 客戶端 <code>RO_SCAP</code>）。
   </p>
  </section>
 </div>;
}
