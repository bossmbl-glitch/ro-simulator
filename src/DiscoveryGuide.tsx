import {useState} from 'react';
import {Bars} from './components/visual/Bars';
import {Curve} from './components/visual/Curve';
import {Steps} from './components/visual/Steps';
import {V0221} from './v0220';
import {
 BOSS_DROP_ANCHORS,
 BOSS_DROP_PRESETS,
 DIFFICULTY_SLIDERS,
 bossDropChance,
 bossDropFromSliders,
 discoveryProbabilities,
 qualityNames,
 sliderDisplayValue,
 sliderMultiplierFromDisplay,
} from './discovery';
const fmt=(p:number)=>(100*p).toFixed(2)+'%';
const fmtAnchor=(p:number)=>(100*p).toFixed(1).replace(/\.0$/,'')+'%';
const fmtBoss=(p:number)=>Number.isFinite(p)?(100*p).toLocaleString('zh-TW',{minimumFractionDigits:2,maximumFractionDigits:3})+'%':'—';
const [displayMax,displayChance]=BOSS_DROP_ANCHORS[BOSS_DROP_ANCHORS.length-1];
const officialPoints=BOSS_DROP_ANCHORS.map(([x,y])=>({x,y,tone:'official' as const}));
const curvePoints=[1,1.5,2,2.5,3,3.5,4,4.5,5,6,7,8,9,10,12,13.2,15,17.5,20].map(x=>({x,y:bossDropChance(x).chance}));

function BossDropCalculator(){
 const [values,setValues]=useState<number[]>([1,1,1,1,1,1]);
 const [drafts,setDrafts]=useState<(string|null)[]>(()=>Array(6).fill(null));
 const result=bossDropFromSliders(values);
 const expectedKills=Math.round(1/result.chance).toLocaleString('zh-TW');
 const applyPreset=(preset:readonly number[])=>{setDrafts(Array(6).fill(null));setValues([...preset]);};
 const updateRow=(i:number,display:number)=>{
  const nextMult=sliderMultiplierFromDisplay(display,i);
  setValues(prev=>prev.map((x,j)=>j===i?nextMult:x));
 };
 const isPresetActive=(preset:readonly number[])=>preset.every((x,i)=>sliderDisplayValue(values[i],i)===sliderDisplayValue(x,i));
 return <div className="combat-tool">
  <div className="combat-tool-heading"><h3>首領卡／蛋掉落率計算機</h3><p>直接拉動六項難度滑桿即可試算（與遊戲難度視窗相同）。</p></div>
  <div className="combat-tool-results discovery-boss-results" aria-live="polite">
   <div className="combat-tool-result"><span>每次擊殺機率</span><strong>{fmtBoss(result.chance)}</strong><small>基礎 0.1% ×{result.multiplier.toFixed(2)} · 期望約 {expectedKills} 隻</small></div>
   <div className="combat-tool-result"><span>幾何平均難度</span><strong>{result.average.toFixed(2)} 倍</strong><small>{result.official?'官方公告值':'客戶端公式'}</small></div>
  </div>
  <div className="combat-jump">{BOSS_DROP_PRESETS.map(p=><button type="button" key={p.label} aria-pressed={isPresetActive(p.values)} onClick={()=>applyPreset(p.values)}>{p.label}</button>)}</div>
  <div className="discovery-diff-list">
   {DIFFICULTY_SLIDERS.map((spec,i)=>{
    const display=sliderDisplayValue(values[i],i);
    const draft=drafts[i];
    const clearDraft=()=>setDrafts(prev=>prev.map((d,j)=>j===i?null:d));
    const commitDraft=()=>{
     if(draft===null)return;
     const parsed=Number(draft.trim());
     if(draft.trim()!==''&&Number.isFinite(parsed))updateRow(i,parsed);
     clearDraft();
    };
    return <div className="discovery-diff-row" key={spec.key}>
     <span className="discovery-diff-name">{spec.label}</span>
     <input className="discovery-diff-range" aria-label={spec.label} aria-valuetext={spec.kind==='level'?`Lv ${display}`:`${display}%`} type="range" min={spec.min} max={spec.max} step={spec.step} value={display}
      onChange={e=>{clearDraft();updateRow(i,Number(e.target.value));}}/>
     <label className="discovery-diff-num">
      {spec.kind==='level'&&<span className="discovery-diff-unit" aria-hidden="true">Lv</span>}
      <input aria-label={spec.label+(spec.kind==='level'?'（Lv）':'（%）')} type="number" inputMode="numeric" min={spec.min} max={spec.max} step={spec.step}
       value={draft??String(display)}
       onChange={e=>{const raw=e.target.value;setDrafts(prev=>prev.map((d,j)=>j===i?raw:d));}}
       onBlur={commitDraft}
       onKeyDown={e=>{if(e.key==='Enter')commitDraft();else if(e.key==='Escape')clearDraft();}}/>
      {spec.kind==='percent'&&<span className="discovery-diff-unit" aria-hidden="true">%</span>}
     </label>
    </div>;
   })}
  </div>
  <details className="combat-tool-advanced"><summary>查看曲線、公式與適用範圍</summary>
   <Curve className="discovery-curve" label="平均難度與首領掉落率"
    summary={`六項難度幾何平均 ${result.average.toFixed(2)} 倍，首領卡／蛋機率 ${fmtBoss(result.chance)}。`}
    xTicks={officialPoints.map(({x})=>({value:x,label:x+'×'}))}
    yTicks={[0,displayChance/3,displayChance*2/3,displayChance].map(value=>({value,label:fmtAnchor(value)}))}
    series={[{points:curvePoints}]}
    markers={[{x:Math.min(result.average,displayMax),y:result.chance,tone:'current',guide:true,hollow:true},...officialPoints]}>
    <div className="visual-legend">
     <span data-tone="official">官方公告</span>
     <span data-tone="current">目前設定</span>
    </div>
    <dl className="discovery-anchors" aria-label="官方公告機率">{officialPoints.map(({x,y})=><div key={x}>
     <dt>{x} 倍</dt><dd>{fmtAnchor(y)}</dd>
    </div>)}</dl>
   </Curve>
   <p>六項滑桿（前五項 % ÷ 100 與刷關等級 Lv 1～20）取幾何平均 G。G ≤ 5 依各滑桿舊倍率計算（各滑桿分配不均時可能低於 2%）；5 &lt; G ≤ 10 為 20 + 30 × log₂(G ÷ 5)；10 &lt; G ≤ 20 為 50 + 25 × log₂(G ÷ 10)，上限 75 倍（7.5%）。</p>
   <p className="discovery-cap">劇情關與無限之塔不掉裝備、卡片；登入狀態下 MVP 卡由伺服器結算擲骰，此處依客戶端公式試算，非每張卡的保證機率。</p>
  </details>
 </div>;
}
export function DiscoveryGuide(){
 const [input,setInput]=useState('100');
 const [minimum,setMinimum]=useState(0);
 const value=Math.max(0,Math.min(100000,Number(input)||0));
 const current=discoveryProbabilities(value,minimum),base=discoveryProbabilities(0,minimum);
 return <>
  <h2 id="discovery-title">尋寶率與掉落機制</h2>
  <p className="combat-lead">首領卡／蛋看六項難度滑桿；尋寶率（舊稱發現率）影響品質，不直接增加卡片或蛋掉落。</p>
  <BossDropCalculator/>
  <div className="combat-jump"><a href="#boss-card-drop">王卡掉落率計算機</a></div>
  <div className="combat-tool">
   <div className="combat-tool-heading"><h3>尋寶率品質計算機</h3><p>填裝卡後的總尋寶率；王卡直接加百分點，多張只取最高。</p></div>
   <dl className="discovery-examples" aria-label="原本尋寶率 300% 的算例">
    <div><dt>原本尋寶率</dt><dd>300%</dd></div>
    <div><dt>特殊王卡 +3</dt><dd>303%</dd></div>
    <div><dt>加上封印王卡 +5</dt><dd>305%</dd></div>
   </dl>
   <div className="combat-tool-fields">
    <label className="combat-field">尋寶率總計（%）<input type="number" inputMode="decimal" min="0" max="100000" value={input} onChange={e=>setInput(e.target.value)} onBlur={()=>setInput(String(value))}/></label>
    <label className="combat-field">最低品質<select value={minimum} onChange={e=>setMinimum(Number(e.target.value))}>{qualityNames.map((name,i)=><option value={i} key={name}>{i===0?'不限（普通以上）':name+'以上'}</option>)}</select></label>
   </div>
   <div className="discovery-quality">
    <div className="visual-legend"><span data-tone="baseline">基準 0%</span><span>目前 {value}%</span></div>
    <Bars label="品質機率：基準與目前" domain={[0,1]} formatValue={fmt}
     rows={qualityNames.map((label,i)=>({label,value:current[i],baseline:base[i]}))}/>
   </div>
   <details className="combat-tool-advanced"><summary>公式、效益遞減及適用範圍</summary><p>影響技能強化、寶箱道具與掉落裝備品質；首領最低品質、難度保底、傳說降級與高章節／週目修正可能改變最終品質。</p><p>尋寶率 d = 額外尋寶率百分比 ÷ 100；第 n 階（普通 0～傳說 4）權重乘以 (1 + d ÷ (1 + d))ⁿ，原始權重為 55、25、13、6.6、1.5。</p></details>
  </div>
  <details className="combat-details"><summary>卡片與寵物蛋的掉落率</summary>
   <p>一般遠征王卡／蛋原始機率 0.1%，依六項難度滑桿計算倍率：公告值 5 倍 2%、10 倍 5%、20 倍 7.5%。一般怪卡、蛋另受怪量與事件供給修正；蛋受資格及週目限制。</p>
   <p>劇情關和無限之塔不掉裝備、卡片；特殊玩法與首領群組可能有獨立規則。</p>
  </details>
  <details className="combat-details discovery-gear"><summary>裝備件數與品質判定</summary>
   <Steps label="裝備掉落判定順序" items={[
    {id:'drop',label:'判定是否掉落',detail:'難度改變掉落倍率；尋寶率不直接改變此判定。'},
    {id:'quality',label:'判定裝備品質',detail:'尋寶率影響品質；難度改變傳說保底／保留規則。'},
   ]}/>
   <p>V0.22.1 起，每場一般怪裝備拾取上限（全隊共用）</p>
   <dl className="discovery-anchors discovery-gear-caps">
    <div><dt>一般遠征</dt><dd>{V0221.gearPickupCap.expedition} × 隊伍人數</dd></div>
    <div><dt>團本</dt><dd>{V0221.gearPickupCap.raid} × 隊伍人數</dd></div>
   </dl>
   <p className="discovery-cap">首領裝備、卡片與寵物蛋另計。</p>
  </details>
  <details className="combat-details"><summary>王卡加成與來源</summary><p>一般特殊王卡 +3 個百分點，封印王卡 +5 個百分點；多張只取最高，改造不改變加成。</p><p className="combat-note">來源：品質權重、難度倍率與拾取上限依 HANS 客戶端靜態核對，伺服器實際掉落以遊戲為準。<a href="https://github.com/hans-ro-fanwiki/hans-ro-fanwiki.github.io/blob/main/docs/HANS_DISCOVERY_20261127.md" target="_blank" rel="noopener noreferrer">查看來源與適用範圍</a>。</p></details>
 </>;
}
