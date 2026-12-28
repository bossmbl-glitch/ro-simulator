import {useMemo,useState} from 'react';
import {CURRENT_MODEL,PREVIEW_MODEL,catalogTierRange,itemComparisonOptions,modelDifficulty,compareEquipmentModel} from './equipment-comparison.ts';
import {GEAR_DIFFICULTIES,gearVersionKey,gearVersionLabel} from './equipment-difficulty.ts';
import {EQUIPMENT_QUALITIES,difficultyAffixValue} from './equipment-stats.ts';
import type {Equipment,Stage} from './types';

export function EquipmentDifficulty({items,stages}:{items:readonly Equipment[];stages:ReadonlyMap<string,Stage>}){
 const tiers=useMemo(()=>catalogTierRange(items,stages),[items,stages]);
 const [tier,setTier]=useState(10),[growthVersion,setGrowthVersion]=useState(CURRENT_MODEL);
 const [query,setQuery]=useState(''),[itemId,setItemId]=useState(items.find(item=>itemComparisonOptions(item,stages).some(o=>o.raid))?.id??items[0]?.id);
 const item=items.find(i=>i.id===itemId)??items[0];
 const [a,setA]=useState(''),[b,setB]=useState(''),[versionA,setVersionA]=useState(CURRENT_MODEL),[versionB,setVersionB]=useState(CURRENT_MODEL);
 const [quality,setQuality]=useState(0),[affixKey,setAffixKey]=useState('str'),[customBase,setCustomBase]=useState('');
 const options=useMemo(()=>item?itemComparisonOptions(item,stages):[],[item,stages]);
 const optionA=options.find(o=>gearVersionKey(o)===a)??options[0],optionB=options.find(o=>gearVersionKey(o)===b)??options.at(-1);
 const base=customBase.trim()===''?undefined:Number(customBase);
 const left=item&&compareEquipmentModel(item,optionA,versionA,quality,affixKey,base),right=item&&compareEquipmentModel(item,optionB,versionB,quality,affixKey,base);
 const versionPicker=(label:string,value:string,onChange:(v:string)=>void)=><label>{label}<select aria-label={label} value={value} onChange={e=>onChange(e.target.value)}><option value={CURRENT_MODEL}>Jerry 預設｜現有模型（適用待核）</option><option value={PREVIEW_MODEL}>先行版｜資料未核</option></select></label>;
 const growth=GEAR_DIFFICULTIES.map(d=>({d,cell:modelDifficulty(growthVersion,d.id)}));
 const known=growth.flatMap(({d,cell})=>cell.status==='known'?[{...d,...cell.value}]:[]);
 const max=Math.max(1,...known.map(d=>d.multiplier));
 const number=(v:number|null|undefined)=>v==null?'待核':v.toLocaleString('zh-TW',{maximumFractionDigits:6});
 const value=(side:typeof left,key:'atk'|'matk'|'def')=>side?.status==='known'?side.values?.[key]??null:null;
 const delta=(x:number|null,y:number|null)=>x==null||y==null?'待核':number(y-x);
 return <div className="equipment-comparison">
  <section aria-labelledby="difficulty-growth-title">
   <h2 id="difficulty-growth-title">難度成長圖</h2>
   <p>整件倍率與額外詞綴倍率分開；地獄Ⅴ是掉落來源，擲骰裝備沿用Ⅳ，不能當成另一套裝備係數。來源：既有難度資料 0.20.0；遊戲現況適用性待核。</p>
   <div className="comparison-controls">{versionPicker('成長圖版本',growthVersion,setGrowthVersion)}<label>階級<select aria-label="階級" value={tiers.includes(tier)?tier:tiers.at(-1)} onChange={e=>setTier(Number(e.target.value))}>{tiers.map(t=><option key={t} value={t}>T{t}</option>)}</select></label></div>
   {known.length?<>
    <div className="difficulty-chart-scroll"><svg className="difficulty-chart" viewBox="0 0 600 130" role="img" aria-label="整件倍率與難度成長線圖">
     <polyline fill="none" stroke="currentColor" strokeWidth="3" points={known.map((d,i)=>`${40+i*125},${110-(d.multiplier/max)*80}`).join(' ')}/>
     {known.map((d,i)=><g key={d.id}><circle cx={40+i*125} cy={110-(d.multiplier/max)*80} r="4"/><text x={40+i*125} y="125" textAnchor="middle">{d.name}</text><text x={40+i*125} y={100-(d.multiplier/max)*80} textAnchor="middle">×{d.multiplier}</text></g>)}
    </svg></div>
    <div className="comparison-table"><table><caption>T{tiers.includes(tier)?tier:tiers.at(-1)} 的現有難度模型</caption><thead><tr><th>難度</th><th>整件倍率</th><th>較前級</th><th>額外詞綴倍率</th><th>單倍率 STR 詞綴</th></tr></thead><tbody>{known.map((d,i)=><tr key={d.id}><th>{d.name}</th><td>×{d.multiplier}</td><td>{i?number((d.multiplier/known[i-1].multiplier-1)*100)+'%':'—'}</td><td>×{d.affixMultiplier}</td><td>{difficultyAffixValue('str',tiers.includes(tier)?tier:tiers.at(-1)??1,d).displayValue??'待核'}</td></tr>)}</tbody></table></div>
   </>:<p role="status">先行版係數待核，未以 0 或 1 代替。</p>}
  </section>
  <section aria-labelledby="equipment-ab-title">
   <h2 id="equipment-ab-title">A/B 裝備版本比較</h2>
   <div className="comparison-controls"><label>搜尋裝備<input type="search" value={query} onChange={e=>setQuery(e.target.value)}/></label><label>比較裝備<select aria-label="比較裝備" value={item?.id} onChange={e=>{setItemId(Number(e.target.value));setA('');setB('');}}>{items.filter(i=>i.id===item?.id||i.name.includes(query)||String(i.id)===query).map(i=><option key={i.id} value={i.id}>{i.name}（{i.id}）</option>)}</select></label><label>品質<select aria-label="品質" value={quality} onChange={e=>setQuality(Number(e.target.value))}>{EQUIPMENT_QUALITIES.map((q,i)=><option key={q} value={i}>{q}</option>)}</select></label></div>
   <div className="comparison-controls">{versionPicker('A 規則版本',versionA,setVersionA)}{versionPicker('B 規則版本',versionB,setVersionB)}<label>A 裝備版本<select aria-label="A 裝備版本" value={optionA&&gearVersionKey(optionA)} onChange={e=>setA(e.target.value)}>{options.map(o=><option key={gearVersionKey(o)} value={gearVersionKey(o)}>{gearVersionLabel(o)}</option>)}</select></label><label>B 裝備版本<select aria-label="B 裝備版本" value={optionB&&gearVersionKey(optionB)} onChange={e=>setB(e.target.value)}>{options.map(o=><option key={gearVersionKey(o)} value={gearVersionKey(o)}>{gearVersionLabel(o)}</option>)}</select></label></div>
   <div className="comparison-controls"><label>額外詞綴<select aria-label="額外詞綴" value={affixKey} onChange={e=>setAffixKey(e.target.value)}><option value="str">STR</option><option value="hp">HP</option><option value="crit">暴擊率</option><option value="critDmg">暴擊傷害（原基值未核）</option></select></label><label>自訂基值（選填試算）<input type="number" min="0" step="any" value={customBase} onChange={e=>setCustomBase(e.target.value)} placeholder="空白沿用模型；未知不補值"/></label></div>
   <div className="comparison-table"><table><caption>同一裝備／品質，差值為 B − A</caption><thead><tr><th>項目</th><th>A</th><th>B</th><th>差值</th></tr></thead><tbody>
    {(['atk','matk','def'] as const).map(key=><tr key={key}><th>{key.toUpperCase()}</th><td>{number(value(left,key))}</td><td>{number(value(right,key))}</td><td>{delta(value(left,key),value(right,key))}</td></tr>)}
    {(['melee','ranged','magic'] as const).map(cls=>{const x=left?.status==='known'?left.gs?.values[cls]??null:null,y=right?.status==='known'?right.gs?.values[cls]??null:null;return <tr key={cls}><th>{({melee:'近戰',ranged:'遠程',magic:'魔法'})[cls]}本體 GS</th><td>{number(x)}</td><td>{number(y)}</td><td>{delta(x,y)}</td></tr>;})}
    <tr><th>額外詞綴顯示值</th><td>{left?.status==='known'?left.affix?.displayValue??'無此詞綴／待核':left?.reason}</td><td>{right?.status==='known'?right.affix?.displayValue??'無此詞綴／待核':right?.reason}</td><td>{delta(left?.status==='known'&&left.affix?.displayValue?parseFloat(left.affix.displayValue):null,right?.status==='known'&&right.affix?.displayValue?parseFloat(right.affix.displayValue):null)}</td></tr>
   </tbody></table></div>
   <p className="pending-note">GS 僅本體模型，不含卡片、自訂詞綴、精煉、升星；未解析效果仍可能缺項。自訂基值中 STR／HP 用點數，暴率／暴傷用小數（0.01＝1%）。比較不更動配裝、庫存或正式規則；未提供完整先行版資料時顯示待核。</p>
  </section>
 </div>;
}
