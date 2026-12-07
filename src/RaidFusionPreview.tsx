import {useEffect,useState} from 'react';
import type {ReactNode} from 'react';
import {RAID_FUSION_PREVIEW, RAID_FUSION_SOURCE, RAID_PLUS_FEES, RAID_FUSION_COUNTS, RAID_DIFFICULTY_FEES, getRaidFusionPreview} from './raid-fusion-preview';
import type {RaidFusionKind} from './raid-fusion-preview';
import './raid-fusion-preview.css';
import {RAID_DIFFICULTIES} from './raid-difficulties';

const number = new Intl.NumberFormat('zh-TW', {maximumFractionDigits: 4});

export function FusionModes({children}: {children: ReactNode}) {
  const [mode, setMode] = useState<'normal'|'raid'>(()=>location.hash==='#raid-fusion'?'raid':'normal');
  useEffect(()=>{
    const sync=()=>setMode(location.hash==='#raid-fusion'?'raid':'normal');
    window.addEventListener('hashchange',sync);
    return ()=>window.removeEventListener('hashchange',sync);
  },[]);
  return <>
    <div className="segment fusion-modes" aria-label="合成模式" role="group">
      <button type="button" className={mode==='normal'?'on':''} aria-pressed={mode==='normal'} onClick={()=>setMode('normal')}>改⁵ 合成</button>
      <button type="button" className={mode==='raid'?'on':''} aria-pressed={mode==='raid'} onClick={()=>setMode('raid')}>副本卡預覽</button>
    </div>
    <div hidden={mode!=='normal'}>{children}</div>
    <div id="raid-fusion" hidden={mode!=='raid'}><RaidFusionPreview/></div>
  </>;
}

function RaidFusionPreview() {
  const [kind, setKind] = useState<RaidFusionKind>('mvp');
  const [level, setLevel] = useState(1);
  const config = RAID_FUSION_PREVIEW[kind];
  const values = getRaidFusionPreview(kind, level);
  return <section className="raid-fusion-preview" aria-label="副本卡倍率預覽">
    <div className="raid-fusion-controls">
      <label>卡片類型<select value={kind} onChange={event=>{
        const next = event.target.value as RaidFusionKind;
        setKind(next);
        setLevel(current=>Math.min(current,RAID_FUSION_PREVIEW[next].levels.length));
      }}>
        {Object.entries(RAID_FUSION_PREVIEW).map(([key, item])=><option key={key} value={key}>{item.label}</option>)}
      </select></label>
      <label>目標等級<select value={level} onChange={event=>setLevel(Number(event.target.value))}>
        {config.levels.map((_, i)=><option key={i} value={i+1}>副本 +{i+1}</option>)}
      </select></label>
    </div>
    {values&&<dl className="raid-fusion-values" aria-live="polite">
      <div><dt>相對未強化副本卡</dt><dd>{number.format(values.unenhancedRatio)} 倍</dd></div>
      <div><dt>相對原卡效果</dt><dd>{number.format(values.baseMultiplier)} 倍</dd></div>
      <div><dt>前一級同名卡</dt><dd>{RAID_FUSION_COUNTS[kind]} 張</dd></div>
      <div><dt>本次手續費</dt><dd>{number.format(RAID_PLUS_FEES[level-1])} 卡普拉點數</dd></div>
    </dl>}
    <p>難度升階從惡夢起算，每次需同名、上一難度的 {RAID_FUSION_COUNTS[kind]} 張卡。</p>
    <ul>{Object.entries(RAID_DIFFICULTY_FEES).map(([difficulty,fee]) => fee !== undefined &&
      <li key={difficulty}>升到{RAID_DIFFICULTIES[Number(difficulty)].name}需 {number.format(fee)} 卡普拉點數</li>)}</ul>
    <p className="raid-fusion-caution">效果倍率取自客戶端預設值，合成張數與費用取自遊戲內卡片合成師。</p>
    <details className="combat-details">
      <summary>適用範圍與來源</summary>
      <p>副本＋值與難度升階各用自己的材料。裝備孔裡的卡片須先拔下，才能當材料。<a href="https://ro.hans-webgametw.com/" target="_blank" rel="noreferrer">HANS 官網</a></p>
      <p>來源：<time dateTime={RAID_FUSION_SOURCE.verifiedAt}>{RAID_FUSION_SOURCE.verifiedAt}</time> 公開客戶端。</p>
    </details>
  </section>;
}
