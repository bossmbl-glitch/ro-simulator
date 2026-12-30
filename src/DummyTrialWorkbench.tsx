import {useMemo,useState,type ReactNode} from 'react';
import type {CardOption,FitSlot} from './card-loadout';
import {legalTrialSlots,trialPartKey,trialPartName,trialSocketLabel} from './dummy-trial-placement';
import './dummy-trial-workbench.css';

export {legalTrialSlots,trialPlacement} from './dummy-trial-placement';

type PlacementMode='replace'|'insert';
export type DummyTrialWorkbenchProps={
 cardGroups:readonly (readonly [string,readonly CardOption[]])[];
 cardId:string;
 card:CardOption|undefined;
 versions:readonly CardOption[];
 slots:readonly FitSlot[];
 slotId:string;
 onCard:(id:string)=>void;
 onVersion:(key:string)=>void;
 onSlot:(id:string)=>void;
 onClear:()=>void;
 onScene?:()=>void;
 sceneLabel?:string;
 unavailableReason?:string;
 evidence?:ReactNode;
 /** Actual calculation and report supplied by the parent, never fabricated here. */
 results?:ReactNode;
};

const versionLabel=(version:CardOption)=>`${version.card.raidVariant?'副本卡':'一般卡'} · ${version.version} · ${version.gs==null?'GS 待確認':'GS '+version.gs.toLocaleString('zh-TW')}`;
const isPlacementMode=(slot:FitSlot,mode:PlacementMode)=>mode==='replace'?!!slot.current:!slot.current;

function WaitingComparison(){
 const rows=['每秒傷害 DPS','總傷害','主目標傷害','卡片特效傷害'];
 return <table className="dummy-trial-waiting" aria-label="試用傷害比較（尚無結果）">
  <thead><tr><th scope="col">傷害項目</th><th scope="col">原配裝</th><th scope="col">試用後</th><th scope="col">差異</th></tr></thead>
  <tbody>{rows.map(row=><tr key={row}><th scope="row">{row}</th>{['原配裝','試用後','差異'].map(label=><td key={label}><span className="dummy-trial-waiting-mobile" aria-hidden="true">{label}</span><span aria-label="尚未計算">—</span></td>)}</tr>)}</tbody>
 </table>;
}

/** UI-only read-only workbench. Parent owns the real simulation and exact version
 * binding; the component cannot persist characters, history, equipment or stock. */
export default function DummyTrialWorkbench({cardGroups,cardId,card,versions,slots,slotId,
 onCard,onVersion,onSlot,onClear,onScene,sceneLabel,unavailableReason,evidence,results}:DummyTrialWorkbenchProps){
 const [query,setQuery]=useState('');
 const [preferredMode,setPreferredMode]=useState<PlacementMode|null>(null);
 const [preferredPart,setPreferredPart]=useState('');
 const queryText=query.trim().toLocaleLowerCase('zh-TW');
 const matching=useMemo(()=>cardGroups.filter(([id,options])=>id===cardId||!queryText||
  options.some(option=>[option.name,option.card.name,option.version,...option.card.nameAliases??[],...option.special,...option.lines].some(text=>text.toLocaleLowerCase('zh-TW').includes(queryText)))),
  [cardGroups,cardId,queryText]);
 const available=legalTrialSlots(slots,card);
 const selected=available.find(slot=>slot.id===slotId);
 const replacement=available.filter(slot=>!!slot.current);
 const empty=available.filter(slot=>!slot.current);
 // An available part may be preselected for convenience, but a hole is never
 // chosen automatically (an empty slotId is the explicit not-yet-selected state).
 const mode:PlacementMode=selected?(selected.current?'replace':'insert'):
  preferredMode&&available.some(slot=>isPlacementMode(slot,preferredMode))?preferredMode:replacement.length?'replace':'insert';
 const options=available.filter(slot=>isPlacementMode(slot,mode));
 const parts=[...new Map(options.map(slot=>[trialPartKey(slot),slot])).entries()];
 const part=selected?trialPartKey(selected):parts.some(([key])=>key===preferredPart)?preferredPart:parts[0]?.[0]??'';
 const holes=options.filter(slot=>trialPartKey(slot)===part);
 const resetPlacement=()=>{setPreferredMode(null);setPreferredPart('');onSlot('');};
 const chooseMode=(next:PlacementMode)=>{if(next===mode)return;setPreferredMode(next);setPreferredPart('');onSlot('');};
 const clear=()=>{setQuery('');setPreferredMode(null);setPreferredPart('');onClear();};
 const currentResult=!!selected&&!!card&&!unavailableReason&&results!==undefined&&results!==null;
 const otherLines=card?.lines.filter(line=>!card.special.includes(line))??[];

 return <section className="dummy-trial-workbench dummy-trial-v18" aria-label="試用卡片工作區">
  <div className="dummy-trial-toolbar">
   <div><p className="dummy-trial-context">{sceneLabel||'沿用目前角色與木樁設定'}</p>
    <p className="dummy-trial-help">只做傷害試算，不會改變配裝、庫存或歷史。</p></div>
   <div className="dummy-trial-toolbar-actions">{onScene&&<button type="button" onClick={onScene}>調整戰鬥設定 ↗</button>}
    <button type="button" disabled={!cardId&&!slotId&&!query} onClick={clear}>清除試用</button></div>
  </div>
  <div className="dummy-trial-steps">
   <section className="dummy-trial-step" aria-label="選擇試用卡片">
    <h3>1　選擇想試用的卡片</h3>
    <label>搜尋卡片<input type="search" value={query} onChange={event=>setQuery(event.target.value)} placeholder="輸入卡名或效果"/></label>
    <label>卡片<select aria-label="試用卡片" value={cardId} onChange={event=>{resetPlacement();onCard(event.target.value);}}>
     <option value="">請選擇卡片</option>{matching.map(([id,versions])=>versions[0]&&<option value={id} key={id}>{versions[0].card.name}</option>)}
    </select></label>
    {!matching.length&&<p role="status" className="dummy-trial-help">沒有符合搜尋的卡片。</p>}
    {!!versions.length&&<label>版本<select aria-label="試用卡片階級" value={card?.key??''} onChange={event=>{resetPlacement();onVersion(event.target.value)}}>
      <option value="" disabled>請選擇卡片版本</option>
      {versions.map(version=><option key={version.key} value={version.key}>{versionLabel(version)}</option>)}
     </select></label>}
    {card&&<>
     <section className="dummy-trial-card-preview" aria-label="試用卡片效果">
      <h4>卡片效果</h4><p className="dummy-trial-help">{versionLabel(card)}</p>
      {card.card.raidVariant&&card.plus>0&&<p className="dummy-trial-help">副本＋值的效果與 GS 為試算。</p>}
      {card.special.length>0?<ul>{card.special.map((line,index)=><li key={index}>{line}</li>)}</ul>:<p>此卡沒有獨立觸發特效，仍可能透過面板能力影響傷害。</p>}
      {otherLines.length>0&&<details><summary>查看卡片能力</summary><ul>{otherLines.map((line,index)=><li key={index}>{line}</li>)}</ul></details>}
      {evidence&&<details><summary>進階：來源與限制</summary>{evidence}</details>}
     </section>
    </>}
   </section>
   <section className="dummy-trial-step" aria-label="選擇試用孔位">
    <h3>2　選擇要插到哪裡</h3>
    {!card?<p className="dummy-trial-help">請先選擇卡片及版本。</p>:
     !available.length?<p className="dummy-trial-help" role="status">目前配裝沒有能放入這張卡片的孔位。</p>:<>
      <div className="dummy-trial-locations" role="group" aria-label="試用方式">
       <button type="button" disabled={!replacement.length} aria-pressed={mode==='replace'} onClick={()=>chooseMode('replace')}>替換已有卡片</button>
       <button type="button" disabled={!empty.length} aria-pressed={mode==='insert'} onClick={()=>chooseMode('insert')}>空孔插入</button>
      </div>
      <label>裝備部位<select aria-label="試用裝備部位" value={part} onChange={event=>{setPreferredPart(event.target.value);setPreferredMode(mode);onSlot('');}}>
       {parts.map(([key,slot])=><option key={key} value={key}>{trialPartName(slot)}</option>)}
      </select></label>
      <label>選擇孔位<select aria-label="試用孔位" value={selected?.id??''} onChange={event=>onSlot(event.target.value)}>
       <option value="">請選擇孔位</option>{holes.map(slot=><option key={slot.id} value={slot.id}>{trialSocketLabel(slot)}</option>)}
      </select></label>
      {selected&&<div className="dummy-trial-card-preview dummy-trial-change" aria-label="卡片替換前後">
       <span>原卡片</span><p>{selected.current?selected.current.name+' · '+versionLabel(selected.current):'空孔位'}</p>
       <p className="dummy-trial-arrow">↓ {selected.current?'換成':'插入'} {card.name} · {versionLabel(card)}</p>
      </div>}
      <p className="dummy-trial-help">只列出目前可使用的孔位，不開新孔，也不超出裝備上限。</p>
     </>}
   </section>
  </div>
  <section className="dummy-trial-step dummy-trial-comparison" aria-label="比較試用傷害">
   <h3>3　比較傷害</h3>
   {currentResult?results:<>
    <WaitingComparison/>
    <p className="dummy-trial-help" role="status">{!card?'先選擇要試用的卡片。':!selected?'請先選擇插入或替換的孔位。':unavailableReason||'尚未試算。完成後會顯示可計算的傷害差異。'}</p>
   </>}
  </section>
 </section>;
}
