import {useState} from 'react';
import type {SkillCatalog} from './skills';
import type {projectedPanel} from './loadout-attributes';
import {CompactNumber} from './CompactNumber';
import {hansPublicSkillConditionReference} from './hans-public-skill-condition-reference';
import {HANS_PREVIEW_EXPLICIT_TARGET_LIMIT} from './hans-preview-explicit-events';
import {hansExplicitMechanics,hansExplicitEventInput,hansExplicitCharacterPreview} from './hans-explicit-event-character-preview';

export type HansExplicitEventPreviewProps={
 version:'hans-preview';
 catalog:SkillCatalog;job:string;skill:string;panel:ReturnType<typeof projectedPanel>;
 targetCount:number;mode:'expedition'|'raid';boss:boolean;skillBonus?:number;signatureSelected?:boolean;
};
const emptyHits=(targetCount:number)=>Array<string>(targetCount).fill('');
export function HansExplicitEventPreview(props:HansExplicitEventPreviewProps){
 const {catalog,version,job,skill,targetCount}=props;
 if(version!=='hans-preview'||!Number.isInteger(targetCount)||targetCount<1||targetCount>HANS_PREVIEW_EXPLICIT_TARGET_LIMIT||
  !hansExplicitMechanics(skill).length||!hansPublicSkillConditionReference(catalog,job,skill))return null;
 return <ExplicitPreview key={job+':'+skill+':'+targetCount} {...props}/>;
}
function ExplicitPreview(props:HansExplicitEventPreviewProps){
 const {catalog,job,skill,targetCount,panel,mode,boss,skillBonus,signatureSelected}=props;
 const [mechanic,setMechanic]=useState(''),[hits,setHits]=useState(()=>emptyHits(targetCount));
 const mechanics=hansExplicitMechanics(skill),selected=mechanics.find(m=>m.id===mechanic);
 const input=hansExplicitEventInput(job,skill,mechanic,targetCount,hits);
 const result=input?hansExplicitCharacterPreview(catalog,input,{panel,mode,boss,skillBonus,signatureSelected}):null;
 return <section className="dummy-box" aria-label="HANS 多目標明確命中試算" data-hans-explicit-events={skill}>
  <details>
   <summary>多目標技能試算（HANS 先行）</summary>
   <p>指定本次觸發與各目標命中次數；不自動假設全中、冷卻或額外觸發。</p>
   <div className="loadout-fields">
    <label>觸發方式<select aria-label="HANS 觸發方式" value={mechanic} onChange={e=>{setMechanic(e.target.value);setHits(emptyHits(targetCount));}}>
     <option value="">請選擇</option>{mechanics.map(m=><option key={m.id} value={m.id}>{m.label}</option>)}
    </select></label>
    {selected&&hits.map((hit,i)=>{
     const name=i===0?'主目標':`副目標 ${i}`;
     return <label key={i}>{name}<select aria-label={name+'命中次數'} value={hit} onChange={e=>setHits(prev=>prev.map((v,j)=>i===j?e.target.value:v))}>
      <option value="">未指定</option>{Array.from({length:selected.maxHits+1},(_,n)=><option key={n} value={String(n)}>{n} 次</option>)}
     </select></label>;
    })}
   </div>
   {!result?<p role="status">請指定所有目標的命中次數；沒有命中請選 0 次。</p>:<>
    <div className="dummy-metrics loadout-fields" aria-live="polite">
     {result.character?<>
      <span>主目標普通傷害估算 <CompactNumber value={result.character.primaryTotal}/></span>
      <span>副目標合計 <CompactNumber value={result.character.secondaryTotal}/></span>
      <span>本次合計 <CompactNumber value={result.character.allTotal}/></span>
     </>:<>
      <span>主目標基傷 <CompactNumber value={result.base.primaryBaseTotal}/></span>
      <span>副目標合計基傷 <CompactNumber value={result.base.secondaryBaseTotal}/></span>
      <span>本次合計基傷 <CompactNumber value={result.base.allBaseTotal}/></span>
     </>}
    </div>
    {result.reason&&<p role="status">{result.reason}</p>}
    <div className="equipment-comparison-scroll"><table aria-label="各目標命中試算"><thead><tr><th>目標</th><th>命中</th><th>單次基傷</th>{result.character&&<th>普通單擊估算</th>}<th>{result.character?'普通傷害合計':'基傷合計'}</th></tr></thead><tbody>
     {result.base.targets.map((row,i)=>{
      const estimated=result.character?.targets[i];
      return <tr key={row.targetIndex}><th scope="row">{row.role==='primary'?'主目標':`副目標 ${row.targetIndex}`}</th><td>{row.hits}</td><td><CompactNumber value={row.basePerHit}/></td>{estimated&&<td><CompactNumber value={estimated.normalPerHit}/></td>}<td><CompactNumber value={estimated?.normalTotal??row.baseTotal}/></td></tr>;
     })}
    </tbody></table></div>
    <details><summary>來源及試算限制</summary>
     {result.character&&<p>Lv.1、一般遠征小怪，公開主命中係數 ×{result.character.publicFactor.toFixed(4)}；按同次技能已核對的主、副基傷比例計算普通命中，不推定暴擊或穿透。</p>}
     <p>{result.character?'未計額外卡片觸發、敵方減傷、完整技能時間或 DPS。':result.base.limitation}</p>
     <ul>{result.base.conditions.map(c=><li key={c}>{c}</li>)}</ul>
     <a href={result.base.source.url} target="_blank" rel="noreferrer">公開技能來源（{result.base.source.checkedDate}）</a>
    </details>
   </>}
  </details>
 </section>;
}
