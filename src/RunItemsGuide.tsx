import {useState} from 'react';
import {categories,tiers,rules} from './data/hans-run-items.json';

const items=categories.flatMap(({id,name,items})=>items.map(item=>({...item,category:id,categoryName:name})));
const filters=[{id:'all',name:'全部',items},...categories];
const normalize=(text:string)=>text.normalize('NFKC').toLowerCase().replace(/\s+/g,'')
 .replaceAll('施法急速','詠唱速度').replaceAll('冷卻','急速').replaceAll('迴避','閃避')
 .replaceAll('金幣','zeny').replaceAll('經驗','exp').replaceAll('攻擊範圍','範圍');

export function RunItemsGuide(){
 const [category,setCategory]=useState('all');
 const [query,setQuery]=useState('');
 const [tier,setTier]=useState(0);
 const term=normalize(query);
 const visible=items.filter(item=>(category==='all'||category===item.category)
  && (normalize(item.name).includes(term)||item.effects.some(effect=>normalize(effect.label).includes(term))));

 return <>
  <h2 id="run-items-title">寶箱道具圖鑑</h2>
  <p>菁英怪會掉落寶箱。花費 Zeny 開箱後，從最多 {rules.choicesPerChest} 個不同類別的選項中選 1 個局內道具，只在該場有效。{categories.map(c=>c.name).join('、')}共 {items.length} 種。</p>
  <details className="combat-details">
   <summary>開箱與疊加規則</summary>
   <ul>
    <li>每次開箱通常提供 {rules.choicesPerChest} 個選項，各來自不同類別；可選的類別不足時會少於 {rules.choicesPerChest} 個。</li>
    <li>每類只有一格。選定道具後，該類別通常只會再出現同一道具（神格可透過交換更換）。重複選取時，數值相加，品質取較高者。</li>
    <li>品質基礎權重為{tiers.map(t=>t.name+' '+t.weight).join('、')}。尋寶率越高，越容易出現高品質。將尋寶率 d（以小數計，50% 代入 0.5）換算為 x = d/(1+d)，第 n 級的權重乘以 (1+x)<sup>n</sup>（普通到傳說的 n 為 0～4）。</li>
    <li>數值依品質線性內插，普通取下限，傳說取上限。</li>
    <li>通用神格每選一次獲得 {rules.deityRange.join('～')} 點，重複選取時先累加點數，再換算效果並四捨五入：暴擊率、閃避、護甲、STR、INT、DEX、詠唱速度取 25%，HP 恢復取 50%（因此兩次普通戰神的暴擊率是 +5%，不是 +6%）。</li>
    <li>神格欄還沒選定、且有符合條件的已學技能時，基礎有 {rules.skillDeityChance*100}% 機率改出技能神格，聚焦與交換能力會影響結果，詳見<a href="?page=skills">技能頁</a>。</li>
    <li>生命藥水、堅壁之神、生機之神的「最大 HP %」在寶箱道具效果中最後乘算。</li>
    <li>依遊戲原名，「廣域」系列增加範圍，「範圍藥水」與「範圍祝福」增加近戰距離。</li>
   </ul>
  </details>
  <div className="combat-tool combat-tool-controls">
   <div className="combat-jump" role="group" aria-label="道具類別">
    {filters.map(c=><button key={c.id} type="button" aria-pressed={category===c.id} onClick={()=>setCategory(c.id)}>{c.name} {c.items.length}</button>)}
   </div>
   <label className="combat-field">搜尋道具或效果<input type="search" placeholder="例如傷害、冷卻、金幣" value={query} onChange={e=>setQuery(e.target.value)}/></label>
   <div className="combat-jump" role="group" aria-label="道具品質">
    {tiers.map(t=><button key={t.index} type="button" aria-pressed={tier===t.index} onClick={()=>setTier(t.index)}>{t.name}</button>)}
   </div>
  </div>
  {visible.length===0?<p role="status">找不到符合條件的道具，請更換類別或關鍵字。</p>:
   <table className="combat-table" aria-label="寶箱道具效果">
    <thead><tr><th>類別</th><th>道具名稱</th><th>效果（{tiers[tier].name}）</th><th>範圍（普通～傳說）</th></tr></thead>
    {visible.map(item=><tbody key={item.id}>
     {item.effects.map(({stat,label,byTier},i)=><tr key={stat}>
      {i===0&&<><td rowSpan={item.effects.length}>{item.categoryName}</td><th scope="rowgroup" rowSpan={item.effects.length}>{item.name}</th></>}
      <td>{label} <strong>{byTier[tier]}</strong></td>
      <td><span>普通～傳說 </span>{byTier[0]}～{byTier[4]}</td>
     </tr>)}
    </tbody>)}
   </table>}
 </>;
}
