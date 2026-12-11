import {useMemo,useState} from 'react';
import {petData,petMultiplier,petEffectText,petGsContribution} from './pets';
import type {PetScaling} from './pets';

const SCALINGS:readonly {id:PetScaling;label:string}[]=[
 {id:'melee',label:'近戰系'},
 {id:'ranged',label:'遠程系'},
 {id:'magic',label:'魔法系'},
];

export function PetGuide(){
 const [filter,setFilter]=useState<'all'|'rare'|'c4'|'c5'>('all');
 const [query,setQuery]=useState('');
 const [id,setId]=useState(petData.pets[0].id);
 const [lap,setLap]=useState(1);
 const [intimacy,setIntimacy]=useState(910);
 const [accessory,setAccessory]=useState(false);

 const isChapter4Pet=(entry:typeof petData.pets[number])=>entry.stages.some(stage=>stage.id.startsWith('c4'));
 const isChapter5Pet=(entry:typeof petData.pets[number])=>entry.stages.some(stage=>stage.id.startsWith('c5_'));
 const c4Count=useMemo(()=>petData.pets.filter(isChapter4Pet).length,[]);
 const c5Count=useMemo(()=>petData.pets.filter(isChapter5Pet).length,[]);
 const visiblePets=useMemo(()=>{
  const q=query.trim().toLowerCase();
  return petData.pets.filter(entry=>{
   if(filter==='rare'&&!entry.rare)return false;
   if(filter==='c4'&&!isChapter4Pet(entry))return false;
   if(filter==='c5'&&!isChapter5Pet(entry))return false;
   if(!q)return true;
   return entry.name.toLowerCase().includes(q)||entry.id.toLowerCase().includes(q)||String(entry.egg).includes(q)
    ||entry.stages.some(stage=>stage.name.toLowerCase().includes(q));
  });
 },[filter,query]);

 const pet=visiblePets.find(entry=>entry.id===id)??visiblePets[0]??null;
 const from=pet?.from&&petData.pets.find(entry=>entry.id===pet.from);
 const mult=pet?petMultiplier(lap,intimacy,accessory&&pet.accessory!==null):1;
 const gsByScaling=pet?SCALINGS.map(s=>({...s,gs:petGsContribution(pet.effects,mult,s.id)})):[];
 const rareCount=petData.pets.filter(entry=>entry.rare).length;

 return <>
  <h2 id="pets-title">寵物圖鑑與改造試算（共 {petData.pets.length} 隻）</h2>
  <ul className="combat-key-points">
   <li><strong>改造</strong> · 取得更高週目的同種蛋（每改效果與 GS +25%，改⁵ 為 ×2.25）。</li>
   <li><strong>進化</strong> · 繼承原本的改造等級。</li>
   <li><strong>稀有蛋（{rareCount} 隻）</strong> · 2026-12-10 新增 8 隻稀有寵物，掉蛋率為一般寵物的 {petData.rareEggMultiplier}×（預設，以伺服器為準），且一般怪會再除以難度係數。</li>
  </ul>
  <div className="combat-tool">
   <div className="combat-tool-controls">
    <label className="combat-field">搜尋寵物／關卡<input type="search" placeholder="名稱、蛋 ID 或關卡" value={query} onChange={event=>setQuery(event.target.value)}/></label>
    <div className="combat-jump" role="group" aria-label="寵物分類篩選">
     <button type="button" aria-pressed={filter==='all'} onClick={()=>setFilter('all')}>全部（{petData.pets.length}）</button>
     <button type="button" aria-pressed={filter==='rare'} onClick={()=>setFilter('rare')}>12/10 稀有（{rareCount}）</button>
     <button type="button" aria-pressed={filter==='c4'} onClick={()=>setFilter('c4')}>第四章（{c4Count}）</button>
     <button type="button" aria-pressed={filter==='c5'} onClick={()=>setFilter('c5')}>第五章（{c5Count}）</button>
    </div>
    {pet&&<>
     <label className="combat-field">寵物<select aria-label="寵物" value={pet.id} onChange={event=>setId(event.target.value)}>{visiblePets.map(entry=>
      <option key={entry.id} value={entry.id}>{entry.name}{entry.rare?'（稀有）':''}</option>
     )}</select></label>
     <label className="combat-field">蛋的週目<select aria-label="蛋的週目" value={lap} onChange={event=>setLap(Number(event.target.value))}>{petData.lapMultipliers.map((factor,i)=>
      <option key={i} value={i+1}>{i+1} 週目{i>0?'（改'+i+'，×'+factor+'）':'（原版，×'+factor+'）'}</option>
     )}</select></label>
     <label className="combat-field">親密度<select aria-label="親密度" value={intimacy} onChange={event=>setIntimacy(Number(event.target.value))}>{petData.intimacy.map((row,index)=>
      <option key={row.min} value={row.min}>{['普通','親近','忠誠'][index]}（{row.min} 起，×{row.mult}）</option>
     )}</select></label>
     <label className="toggle"><input type="checkbox" checked={accessory&&pet.accessory!==null} disabled={pet.accessory===null} onChange={event=>setAccessory(event.target.checked)}/>裝備寵物飾品（×{petData.accessoryMultiplier}）</label>
    </>}
   </div>
   {pet?<>
    <h3>{pet.name} · 效果倍率 ×{mult}{pet.rare?` · 稀有蛋（${petData.rareEggMultiplier}×）`:''}</h3>
    <p>
     {from?`由 ${from.name} 進化`:`蛋 ID #${pet.egg}`}
     {pet.accessory!==null?' · 飾品 ID #'+pet.accessory:''}
     {pet.stages.length>0?' · 出現關卡：'+pet.stages.map(stage=>stage.name).join('、'):''}
    </p>
    <div className="bonus-list">{pet.effects.map(effect=><span key={effect.stat}>{petEffectText(effect,mult)}</span>)}</div>
    <div className="combat-tool-results" aria-label="寵物三系戰力 GS 試算">
     {gsByScaling.map(row=><div className="combat-tool-result" key={row.id}>
      <span>{row.label} GS</span><strong>+{row.gs}</strong><small>依遊戲 Dk 公式試算</small>
     </div>)}
    </div>
   </>:<p className="combat-note" role="status">找不到符合條件的寵物。</p>}
  </div>
  <details className="combat-details"><summary>全部 {petData.pets.length} 隻寵物總覽與升級規則</summary>
   <ul className="combat-key-points">
    <li>已有低週目寵物時，更高週目的同種蛋先做 {petData.upgradeEligibility*100}% 的資格判定，再按本來的掉落機率抽選。每場同種蛋最多掉一次。</li>
    <li>改造、親密度與飾品倍率相乘，同時作用於出戰效果與寵物 GS。首次裝備飾品需親密度 750。</li>
    <li>12/10 新增 8 隻稀有寵物（小巴風特、伊希斯、聖誕哥布靈、小青、邪骸浪人、小惡魔、傀儡娃娃、銀月魔女）均無飾品；客戶端預設掉蛋倍率 {petData.rareEggMultiplier}×，且一般關卡普通怪掉蛋會再除以難度綜合倍率。</li>
   </ul>
   <div className="card-upgrade-scroll" role="region" aria-label="全部寵物一覽表" tabIndex={0}>
    <table className="combat-table">
     <thead><tr><th>寵物</th><th>來源／關卡</th><th>基礎效果（忠誠原版）</th><th>改⁵ 忠誠 GS（近／遠／魔）</th></tr></thead>
     <tbody>{petData.pets.map(entry=>{
      const m5=petMultiplier(6,910,entry.accessory!==null);
      return <tr key={entry.id}>
       <th scope="row">{entry.name}{entry.rare?'（稀有）':''}</th>
       <td>{entry.from?`由 ${petData.pets.find(p=>p.id===entry.from)?.name??entry.from} 進化`:entry.stages.map(s=>s.name).join('、')||'—'}</td>
       <td>{entry.effects.map(e=>petEffectText(e,1)).join(' · ')}</td>
       <td>{petGsContribution(entry.effects,m5,'melee')} / {petGsContribution(entry.effects,m5,'ranged')} / {petGsContribution(entry.effects,m5,'magic')}{entry.accessory!==null?'（含飾品）':''}</td>
      </tr>;
     })}</tbody>
    </table>
   </div>
  </details>
 </>;
}
