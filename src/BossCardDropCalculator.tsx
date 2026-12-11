import {useState} from 'react';
import {BOSS_DROP_FIELDS,calculateBossCardDrop} from './boss-card-drop';

const presets = [
 {label:'全最低',values:[100,100,100,100,100,1]},
 {label:'附件範例',values:[2000,2000,2000,360,250,1]},
 {label:'三滿三低',values:[2000,2000,2000,100,100,1]},
 {label:'全滿',values:[2000,2000,2000,2000,2000,20]},
] as const;

const fields = [
 ...BOSS_DROP_FIELDS.map(({id,label})=>({id,label:label+'（%）',min:100,max:2000})),
 {id:'level',label:'刷關等級',min:1,max:20},
];
const ranges = ['G ≤ 5','5 < G ≤ 10','10 < G ≤ 20'] as const;
const bounded = (value:string,min:number,max:number) => Math.min(max,Math.max(min,Number(value)||min));
const times = (value:number,digits=2) => '×'+value.toFixed(digits);

export function BossCardDropCalculator() {
 const [inputs,setInputs] = useState(()=>presets[1].values.map(String));
 const [rate,setRate] = useState('0.1');
 const values = fields.map(({min,max},index)=>Math.round(bounded(inputs[index],min,max)));
 const baseChance = bounded(rate,0.001,100);
 const level = values[5];
 const result = calculateBossCardDrop(values,level,baseChance);
 const setInput = (index:number,value:string) => setInputs(current=>current.map((input,i)=>i===index?value:input));

 return <div className="combat-tool boss-card-drop">
  <div className="combat-tool-heading">
   <h2 id="boss-card-drop-title">王卡掉落率計算機</h2>
   <p>輸入遠征的六項難度與基礎掉率，查看一般掉寶倍率、王卡倍率和每次擊殺的預估掉率。</p>
  </div>
  <div className="combat-tool-results" aria-live="polite">
   <div className="combat-tool-result"><span>預估王卡掉落率</span><strong>{result.chance.toFixed(result.chance>=1?2:4)}%</strong>
    <small>平均約 {Math.round(100/result.chance).toLocaleString('zh-TW')} 隻王怪出 1 張</small></div>
   <div className="combat-tool-result"><span>王卡倍率</span><strong>{times(result.boss)}</strong><small>{ranges[result.band-1]}</small></div>
   <div className="combat-tool-result"><span>一般掉寶倍率</span><strong>{times(result.normal)}</strong><small>上限 ×20</small></div>
   <div className="combat-tool-result"><span>幾何平均 G</span><strong>{result.geometricMean.toFixed(2)}</strong><small>六項難度倍數的幾何平均</small></div>
  </div>
  <div className="combat-jump" role="group" aria-label="難度預設">
   {presets.map(({label,values})=><button type="button" key={label} onClick={()=>setInputs(values.map(String))}>{label}</button>)}
  </div>
  <div className="combat-tool-fields">
   {fields.map(({id,label,min,max},index)=><div key={id} className="boss-drop-field">
    <label className="combat-field">{label}
     <input type="number" min={min} max={max} step="1" inputMode="numeric" value={inputs[index]}
      onChange={event=>setInput(index,event.target.value)} onBlur={()=>setInput(index,String(values[index]))}/>
    </label>
    <input type="range" min={min} max={max} step="1" aria-label={label+'滑桿'} value={values[index]}
     onChange={event=>setInput(index,event.target.value)}/>
   </div>)}
   <label className="combat-field">王卡基礎掉率（%）
    <input type="number" inputMode="decimal" min="0.001" max="100" step="0.001" value={rate}
     onChange={event=>setRate(event.target.value)} onBlur={()=>setRate(String(baseChance))}/>
   </label>
  </div>
  <details className="combat-tool-advanced">
   <summary>一般掉寶倍率明細</summary>
   <div className="boss-drop-table" tabIndex={0} role="region" aria-label="一般掉寶倍率拆解">
    <table>
     <thead><tr><th scope="col">難度</th><th scope="col">目前倍數</th><th scope="col">分界值</th><th scope="col">基礎加成</th><th scope="col">超額乘數</th></tr></thead>
     <tbody>{result.rows.map(row=><tr key={row.id}><th scope="row">{row.label}</th>
      <td>{times(row.multiple)}</td><td>{times(row.threshold,1)}</td>
      <td>+{row.bonus.toFixed(3)}</td><td>{times(row.excess)}</td></tr>)}</tbody>
    </table>
   </div>
   <p>基礎倍率 {times(result.base,4)} × 超額倍率 {result.excess.toFixed(4)} 的 0.37 次方，超額倍率從刷關等級 {level} 開始累乘，最後套用 20 倍上限。</p>
  </details>
  <details className="combat-tool-advanced">
   <summary>王卡倍率分段公式</summary>
   <ul>
    <li>G ≤ 5，沿用一般掉寶倍率。</li>
    <li>5 &lt; G ≤ 10，取一般掉寶倍率與 20 + 30 × log₂(G ÷ 5) 的較大值。</li>
    <li>10 &lt; G ≤ 20，取一般掉寶倍率與 50 + 25 × log₂(G ÷ 10) 的較大值，王卡倍率最高 ×75。</li>
   </ul>
   {result.band===1&&<p>六項難度乘積還需超過目前的 {((5/result.geometricMean)**6).toFixed(2)} 倍，才會進入王卡專用倍率區間。</p>}
   <p>最終掉率 = 基礎掉率 × 王卡倍率，最高 100%。</p>
  </details>
  <p className="combat-note">依 HANS 客戶端 RO_LCF.Bc 公式試算，實際掉落以遊戲伺服器為準。<a href="#discovery">尋寶率與掉落</a></p>
 </div>;
}
