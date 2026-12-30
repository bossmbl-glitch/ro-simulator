import {useMemo,useState} from 'react';
import {CURRENT_MODEL,PREVIEW_MODEL,catalogTierRange,catalogDifficultyIdsByTier,itemComparisonOptions,modelDifficulty,compareEquipmentModel,comparisonRelative} from './equipment-comparison.ts';
import {GEAR_DIFFICULTIES,gearVersionKey,gearVersionLabel} from './equipment-difficulty.ts';
import {EQUIPMENT_QUALITIES,difficultyAffixValue} from './equipment-stats.ts';
import type {Equipment,Stage} from './types';
import {numericDirection,comparisonDirection} from './semantic-number';

export function EquipmentDifficulty({items,stages}:{items:readonly Equipment[];stages:ReadonlyMap<string,Stage>}){
 const tiers=useMemo(()=>catalogTierRange(items,stages),[items,stages]);
 const [tier,setTier]=useState(10),[growthVersion,setGrowthVersion]=useState(CURRENT_MODEL);
 const selectedTier=tiers.includes(tier)?tier:tiers.at(-1);
 const availableByTier=useMemo(()=>catalogDifficultyIdsByTier(items,stages),[items,stages]);
 const [query,setQuery]=useState(''),[itemId,setItemId]=useState(items.find(item=>itemComparisonOptions(item,stages).some(o=>o.raid))?.id??items[0]?.id);
 const item=items.find(i=>i.id===itemId)??items[0];
 const [a,setA]=useState(''),[b,setB]=useState(''),[versionA,setVersionA]=useState(CURRENT_MODEL),[versionB,setVersionB]=useState(CURRENT_MODEL);
 const [quality,setQuality]=useState(0),[affixKey,setAffixKey]=useState('str'),[customBase,setCustomBase]=useState('');
 const options=useMemo(()=>item?itemComparisonOptions(item,stages):[],[item,stages]);
 const optionA=options.find(o=>gearVersionKey(o)===a)??options[0],optionB=options.find(o=>gearVersionKey(o)===b)??options.at(-1);
 const base=customBase.trim()===''?undefined:Number(customBase);
 const left=item&&compareEquipmentModel(item,optionA,versionA,quality,affixKey,base),right=item&&compareEquipmentModel(item,optionB,versionB,quality,affixKey,base);
 const versionPicker=(label:string,value:string,onChange:(v:string)=>void)=><label>{label}<select aria-label={label} value={value} onChange={e=>onChange(e.target.value)}><option value={CURRENT_MODEL}>Jerry 預設｜現有模型（適用待核）</option><option value={PREVIEW_MODEL}>先行版｜資料未核</option></select></label>;
 const compareGrowth=growthVersion==='compare';
 const growth=GEAR_DIFFICULTIES.filter(d=>selectedTier!==undefined&&availableByTier.get(selectedTier)?.has(d.id))
  .map(d=>({d,cell:modelDifficulty(compareGrowth?CURRENT_MODEL:growthVersion,d.id)}));
 const known=growth.flatMap(({d,cell})=>cell.status==='known'?[{...d,...cell.value}]:[]);
 const number=(v:number|null|undefined)=>v==null||!Number.isFinite(v)?'待核':v.toLocaleString('zh-TW',{maximumFractionDigits:6});
 const value=(side:typeof left,key:'atk'|'matk'|'def')=>side?.status==='known'?side.values?.[key]??null:null;
 const modelMultiplier=(side:typeof left,key:'wholeMultiplier'|'extraAffixMultiplier')=>side?.status==='known'?side[key]:null;
 const delta=(x:number|null,y:number|null,unit='')=>x==null||y==null?'待核':number(y-x)+unit;
 const relative=(x:number|null,y:number|null)=>{const change=comparisonRelative(x,y);return change===null?'待核／不適用':number(change)+'%';};
 const invalidBase=base!==undefined&&(!Number.isFinite(base)||base<=0);
 const affixNumber=(side:typeof left)=>side?.status==='known'&&side.affix?.displayValue?parseFloat(side.affix.displayValue):null;
 const percentageAffix=affixKey==='crit'||affixKey==='critDmg';
 return <div className="equipment-comparison">
  <section aria-labelledby="difficulty-growth-title">
   <h2 id="difficulty-growth-title">難度倍率表</h2>
   <p>整件倍率與額外詞綴倍率分開；地獄Ⅴ是掉落來源，擲骰裝備沿用Ⅳ，不能當成另一套裝備係數。來源：既有難度資料 0.20.0；遊戲現況適用性待核。</p>
   <div className="comparison-controls"><label>倍率表版本<select aria-label="倍率表版本" value={growthVersion} onChange={e=>setGrowthVersion(e.target.value)}><option value={CURRENT_MODEL}>Jerry 預設｜現有模型（適用待核）</option><option value={PREVIEW_MODEL}>先行版｜資料未核</option><option value="compare">版本差異｜並列</option></select></label><label>階級<select aria-label="階級" value={selectedTier??''} onChange={e=>setTier(Number(e.target.value))}>{tiers.map(t=><option key={t} value={t}>T{t}</option>)}</select></label></div>
   {compareGrowth&&<p className="pending-note">Jerry 現有模型／先行版（待核，無數值）；未有完整同版係數，不能計算兩版差異。</p>}
   {known.length?<>
    <div className="comparison-table"><table><caption>T{selectedTier} 的已知副本裝備版本（其他版本未核）</caption><thead><tr><th>難度</th><th>整件倍率</th><th>額外詞綴倍率</th><th>STR 詞綴示例</th></tr></thead><tbody>{known.map(d=><tr key={d.id}><th>{d.name}</th><td>×{d.multiplier}</td><td>×{d.affixMultiplier}</td><td>{difficultyAffixValue('str',selectedTier??1,d).displayValue??'待核'}</td></tr>)}</tbody></table></div>
   </>:growth.length?<p role="status">先行版係數待核，未以 0 或 1 代替。</p>:<p role="status">此階級沒有已確認的副本額外難度裝備；未推估或列出不存在的版本。</p>}
  </section>
  <section aria-labelledby="equipment-ab-title">
   <h2 id="equipment-ab-title">A/B 裝備版本比較</h2>
   <div className="comparison-controls"><label>搜尋裝備<input type="search" value={query} onChange={e=>setQuery(e.target.value)}/></label><label>比較裝備<select aria-label="比較裝備" value={item?.id} onChange={e=>{setItemId(Number(e.target.value));setA('');setB('');}}>{items.filter(i=>i.id===item?.id||i.name.includes(query)||String(i.id)===query).map(i=><option key={i.id} value={i.id}>{i.name}（{i.id}）</option>)}</select></label><label>品質<select aria-label="品質" value={quality} onChange={e=>setQuality(Number(e.target.value))}>{EQUIPMENT_QUALITIES.map((q,i)=><option key={q} value={i}>{q}</option>)}</select></label></div>
   <div className="comparison-controls"><label>A 裝備版本<select aria-label="A 裝備版本" value={optionA&&gearVersionKey(optionA)} onChange={e=>setA(e.target.value)}>{options.map(o=><option key={gearVersionKey(o)} value={gearVersionKey(o)}>{gearVersionLabel(o)}</option>)}</select></label><label>B 裝備版本<select aria-label="B 裝備版本" value={optionB&&gearVersionKey(optionB)} onChange={e=>setB(e.target.value)}>{options.map(o=><option key={gearVersionKey(o)} value={gearVersionKey(o)}>{gearVersionLabel(o)}</option>)}</select></label></div>
   <details className="comparison-advanced"><summary>進階規則與額外詞綴試算</summary>
    <div className="comparison-controls">{versionPicker('A 規則版本',versionA,setVersionA)}{versionPicker('B 規則版本',versionB,setVersionB)}</div>
   <div className="comparison-controls"><label>額外詞綴<select aria-label="額外詞綴" value={affixKey} onChange={e=>setAffixKey(e.target.value)}><option value="str">STR</option><option value="hp">HP</option><option value="crit">暴擊率</option><option value="critDmg">暴擊傷害（原基值未核）</option></select></label><label>自訂基值（選填試算）<input type="number" min="0" step="any" value={customBase} onChange={e=>setCustomBase(e.target.value)} placeholder="空白沿用模型；未知不補值"/></label></div>
   {invalidBase&&<p role="alert">自訂基值必須大於 0；不使用 0 觸發主屬性最低值。不影響上方裝備本體試算。</p>}
    <div className="comparison-table"><table><thead><tr><th>項目</th><th>A</th><th>B</th><th>差值</th><th>B 相對 A 增減</th></tr></thead><tbody>
    <tr><th>額外詞綴顯示值</th><td>{left?.status==='known'?left.affix?.displayValue??'無此詞綴／待核':left?.reason}</td><td>{right?.status==='known'?right.affix?.displayValue??'無此詞綴／待核':right?.reason}</td><td data-change={comparisonDirection(affixNumber(left),affixNumber(right))}>{delta(affixNumber(left),affixNumber(right),percentageAffix?' 個百分點':'')}</td><td data-change={numericDirection(comparisonRelative(affixNumber(left),affixNumber(right)))}>{relative(affixNumber(left),affixNumber(right))}</td></tr>
    </tbody></table></div>
   </details>
   <div className="comparison-table"><table><caption>同一裝備／品質，差值為 B − A；相對增減為 (B/A − 1) × 100%</caption><thead><tr><th>項目</th><th>A</th><th>B</th><th>差值</th><th>B 相對 A 增減</th></tr></thead><tbody>
    {(['wholeMultiplier','extraAffixMultiplier'] as const).map(key=>{const x=modelMultiplier(left,key),y=modelMultiplier(right,key);return <tr key={key}><th>{key==='wholeMultiplier'?'整件倍率':'額外詞綴倍率'}</th><td>{x==null?'待核／不適用':'×'+number(x)}</td><td>{y==null?'待核／不適用':'×'+number(y)}</td><td data-change={comparisonDirection(x,y)}>{delta(x,y)}</td><td data-change={numericDirection(comparisonRelative(x,y))}>{relative(x,y)}</td></tr>;})}
    {(['atk','matk','def'] as const).filter(key=>value(left,key)!==0||value(right,key)!==0).map(key=><tr key={key}><th>{key.toUpperCase()}</th><td>{number(value(left,key))}</td><td>{number(value(right,key))}</td><td data-change={comparisonDirection(value(left,key),value(right,key))}>{delta(value(left,key),value(right,key))}</td><td data-change={numericDirection(comparisonRelative(value(left,key),value(right,key)))}>{relative(value(left,key),value(right,key))}</td></tr>)}
    {(['melee','ranged','magic'] as const).map(cls=>{const x=left?.status==='known'?left.gs?.values[cls]??null:null,y=right?.status==='known'?right.gs?.values[cls]??null:null;return <tr key={cls}><th>{({melee:'近戰',ranged:'遠程',magic:'魔法'})[cls]}本體 GS</th><td>{number(x)}</td><td>{number(y)}</td><td data-change={comparisonDirection(x,y)}>{delta(x,y)}</td><td data-change={numericDirection(comparisonRelative(x,y))}>{relative(x,y)}</td></tr>;})}

   </tbody></table></div>
   {(['atk','matk','def'] as const).some(key=>value(left,key)===0&&value(right,key)===0)&&<details className="comparison-advanced"><summary>雙方皆為 0 的屬性</summary><div className="comparison-table"><table><thead><tr><th>項目</th><th>A</th><th>B</th><th>差值</th><th>B 相對 A 增減</th></tr></thead><tbody>{(['atk','matk','def'] as const).filter(key=>value(left,key)===0&&value(right,key)===0).map(key=><tr key={key}><th>{key.toUpperCase()}</th><td>{number(value(left,key))}</td><td>{number(value(right,key))}</td><td data-change={comparisonDirection(value(left,key),value(right,key))}>{delta(value(left,key),value(right,key))}</td><td data-change={numericDirection(comparisonRelative(value(left,key),value(right,key)))}>{relative(value(left,key),value(right,key))}</td></tr>)}</tbody></table></div></details>}
   <p className="pending-note">GS 僅本體模型，不含卡片、自訂詞綴、精煉、升星；未解析效果仍可能缺項。自訂基值中 STR／HP 用點數，暴率／暴傷用小數（0.01＝1%）。比較不更動配裝、庫存或正式規則；未提供完整先行版資料時顯示待核。</p>
  </section>
 </div>;
}
