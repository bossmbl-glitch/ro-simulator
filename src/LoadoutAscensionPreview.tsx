import {useMemo,useState} from 'react';
import {jerryAscension} from './jerry-card-ascension';
import {levelCost} from './card-fusion';
import {previewLoadoutAscension,type AscensionTargets} from './loadout-ascension';
import {formatPrice} from './format-price';
import {LoadoutCardEffects} from './LoadoutCardEffects';
import {stageChapterLabels,stageChapterOrder} from './stage-chapter';
import type {CardOption,FitSlot} from './card-loadout';
import type {CostRecipe} from './loadout-cost';
import type {Stage} from './types';

type Props = {
 slots:(FitSlot&{name?:string})[];
 versions:ReadonlyMap<string,CardOption>;
 stages:ReadonlyMap<string,Stage>;
 stock:Record<string,number>;
 owned:Record<string,number>;
 recipes:CostRecipe[];
 targets:AscensionTargets;
 onTargetsChange:(targets:AscensionTargets)=>void;
 onEditStock:(key:string)=>void;
 initialGs?:number;
};
const number = (value:number)=>value.toLocaleString('zh-TW');
function version(card:CardOption) {
 if (card.lap===null) return card.version;
 return card.lap===1 ? '原卡' : '改'+'⁰¹²³⁴⁵'[card.lap-1];
}
const versionCounts = (cards:Map<CardOption,number>)=>
 [...cards].map(([card,count])=>version(card)+'\u00a0×'+count).join('、');

const sourceGroups = [...stageChapterOrder,'cross','raid','event','other'] as const;
const sourceGroupLabels:Record<string,string> = {...stageChapterLabels,cross:'跨章節',raid:'副本',event:'活動',other:'其他／未確認章節'};
const levels = jerryAscension.map((_,index)=>index+1);
const defaultGoalLabel = (goal:number)=>goal===0 ? '維持現況' : '＋'+goal;

export function LoadoutAscensionPreview({slots,versions,stages,stock,owned,recipes,targets,onTargetsChange,onEditStock,initialGs}:Props) {
 const [showAchieved,setShowAchieved] = useState(false);
 const [grouping,setGrouping]=useState<'chapter'|'card'|'stage'>('chapter');
 const {defaultGoal,byCard,bySlot,chapterFilter='all'} = targets;
 const base = targets.currentGs ?? initialGs?.toString() ?? '';
 const result = useMemo(()=>previewLoadoutAscension(slots,versions,stock,recipes,defaultGoal,byCard,bySlot),[slots,versions,stock,recipes,defaultGoal,byCard,bySlot]);
 if (!result.rows.length) return <p>目前沒有已插卡片。插卡後即可查看升階試算。</p>;
 const recipeOutputs = new Set(recipes.map(recipe=>recipe.output));
 const expeditionStages = [...stages.values()];
 const stageNumbers = new Map<string,string>();
 for (const chapter of stageChapterOrder) {
  if (chapter===60) continue;
  expeditionStages.filter(stage=>stage.chapter===chapter&&!stage.season&&!stage.story)
   .forEach((stage,index)=>stageNumbers.set(stage.id,chapter+'-'+(index+1)));
 }
 function setCardGoal(id:number,value:string) {
  const next = {...byCard};
  if (value==='default') delete next[id];
  else next[id] = Number(value);
  onTargetsChange({...targets,byCard:next});
 }
 function setSlotGoal(slotId:string,cardId:number,value:string) {
  const next = {...bySlot};
  if (value==='default') delete next[slotId];
  else next[slotId] = {cardId,goal:value==='replace'?'replace':Number(value)};
  onTargetsChange({...targets,bySlot:Object.keys(next).length?next:undefined});
 }
 const slotById = new Map(slots.map(slot=>[slot.id,slot]));
 const sourceRows = result.rows.map(row=>{
  const stageIds = new Set(row.card.sources.flatMap(source=>source.stageRefs.flatMap(ref=>ref.verified ? [ref.stageId] : [])));
  const dropStages = expeditionStages.filter(stage=>stageIds.has(stage.id));
  const chapters = stageChapterOrder.filter(chapter=>dropStages.some(stage=>stage.chapter===chapter));
  const fromEvent = row.card.sources.some(source=>source.sourceType==='event');
  const fallback = row.card.raidVariant ? 'raid' : fromEvent ? 'event' : 'other';
  const group = chapters.length>1 ? 'cross' : chapters[0] ?? fallback;
  const achieved = row.copies.some(copy=>copy.goal!=='replace'&&copy.goal>0) &&
   row.copies.every(copy=>copy.goal!=='replace'&&copy.current.plus>=copy.goal);
  return {...row,chapters,group,dropStages,achieved};
 });
 const filters = sourceGroups.filter(group=>sourceRows.some(row=>
  row.group===group || row.chapters.some(chapter=>chapter===group)));
 const visibleFilter = filters.some(group=>String(group)===chapterFilter) ? chapterFilter : 'all';
 const groups = sourceGroups.flatMap(group=>{
  if (visibleFilter!=='all' && String(group)!==visibleFilter) return [];
  const rows = sourceRows.filter(row=>(showAchieved||!row.achieved) && (row.group===group ||
   (visibleFilter!=='all' && row.chapters.some(chapter=>chapter===group))));
  return rows.length ? [{group,rows}] : [];
 });
 const displayGroups=grouping==='chapter'?groups.map(g=>({key:String(g.group),label:sourceGroupLabels[g.group],rows:g.rows})):(()=>{
  const grouped=new Map<string,{key:string;label:string;rows:typeof sourceRows}>();
  const unique=[...new Map(groups.flatMap(g=>g.rows.map(row=>[row.id,row] as const))).values()];
  for(const row of unique){
   const stage=row.dropStages[0],key=grouping==='card'?'card:'+row.id:stage?'stage:'+stage.id:'other:'+row.group;
   const group=grouped.get(key)??{key,label:grouping==='card'?row.name:stage?.name??sourceGroupLabels[row.group],rows:[]};
   group.rows.push(row);grouped.set(key,group);
  }
  return [...grouped.values()];
 })();
 const entered = Number(base);
 const inputGs = base.trim() && Number.isSafeInteger(entered) && entered>=0 ? entered : null;
 const projected = inputGs===null || result.delta===null ? null : inputGs+result.delta;
 const hasLimited = result.rows.some(row=>row.limited>0);
 const achievedCount = sourceRows.filter(row=>row.achieved).length;
 const {materials} = result;
 return <>
  <div className="loadout-fields">
   <label>需求分組<select aria-label="需求分組" value={grouping} onChange={e=>setGrouping(e.target.value as typeof grouping)}><option value="chapter">依章節</option><option value="card">依卡片</option><option value="stage">依關卡</option></select></label>
   <label>預設目標等級<select aria-label="預設目標等級" value={defaultGoal}
    onChange={event=>onTargetsChange({...targets,defaultGoal:Number(event.currentTarget.value)})}>
    <option value={0}>維持現況</option>
    {levels.map(level=><option key={level} value={level}>改⁵＋{level}</option>)}
   </select></label>
   <label>目前總 GS<input aria-label="目前總 GS" type="number" min="0" max={Number.MAX_SAFE_INTEGER} step="1" inputMode="numeric" value={base} placeholder="填遊戲面板總 GS"
    onChange={event=>{
     const {value,validity} = event.currentTarget;
     if (validity.valid) onTargetsChange({...targets,currentGs:value});
    }}/></label>
   <label>關卡章節<select aria-label="關卡章節" value={visibleFilter}
    onChange={event=>onTargetsChange({...targets,chapterFilter:event.currentTarget.value})}>
    <option value="all">全部章節</option>
    {filters.map(group=><option key={group} value={group}>{sourceGroupLabels[group]}</option>)}
   </select></label>
   <label className="loadout-check"><input type="checkbox" checked={showAchieved}
    onChange={event=>setShowAchieved(event.target.checked)}/>顯示已達目標（{number(achievedCount)}）</label>
  </div>
  <dl className="loadout-stats loadout-ascension-stats" aria-label="升階結果" aria-live="polite">
   <div><dt>預估總 GS</dt><dd>{projected===null ? '—' : number(projected)}</dd></div>
   <div data-ascension-total={result.delta!==null&&result.delta>0?'gain':undefined}><dt>GS 增加量</dt><dd>{result.delta===null ? '待確認' : (result.delta>0?'+':'')+number(result.delta)}</dd></div>
   <div data-ascension-total={materials.missingCount>0?'missing':'ready'}><dt>還缺材料</dt><dd>{number(materials.missingCount)} 張</dd></div>
  </dl>
  <p className="loadout-effects">升階後卡片 GS {result.projectedCardGs===null ? '待確認' : number(result.projectedCardGs)}。
   {inputGs===null ? ' 填目前遊戲總 GS 後可試算升階後總 GS。' : ' 總 GS 以目前輸入值加上卡片 GS 差額估算。'}
   {' '}缺卡已扣除卡冊及可用的已插卡，材料按各階已知配方計算。
   {result.replacementCount>0&&` ${number(result.replacementCount)} 孔設定為換掉，預估 GS 按空孔計算。`}
   {visibleFilter!=='all'&&' 上方 GS 與缺卡數為整套配裝合計。'}</p>
  {hasLimited&&<p className="loadout-effects">部分卡片只能試算到較低階。表內已列出這些卡片的預估等級。</p>}
  {grouping==='stage'&&<p className="loadout-effects">跨關卡卡片歸入首個已核對來源，其餘來源仍逐列保留；分組只改顯示，不重複計需求或重跑計算。</p>}
  {!displayGroups.length&&<p className="loadout-effects">這個章節的卡片都已達目標。</p>}
  <div className="loadout-ascension-list" aria-label="身上卡片、庫存與缺少材料">
   {displayGroups.map(({key,label,rows})=><section className="loadout-ascension-chapter-group" key={key} aria-label={label}>
    <h3 className="loadout-ascension-chapter">{label}</h3>
    <p className="loadout-effects">小計：{rows.reduce((n,row)=>n+row.copies.length,0)} 個模擬孔位；缺 {rows.reduce((n,row)=>n+row.missing.reduce((m,entry)=>m+entry.count,0),0)} 張材料。</p>
    {rows.map(row=>{
     const changed=row.current.size!==row.proposed.size||[...row.current].some(([card,count])=>row.proposed.get(card)!==count);
     const selectedGoal = byCard[row.id];
     const goal = selectedGoal ?? defaultGoal;
     const {achieved} = row;
     const replacements = row.copies.filter(copy=>copy.goal==='replace').length;
     const planned = [versionCounts(row.proposed),replacements ? '換掉 ×'+number(replacements) : ''].filter(Boolean).join('、');
     const overrideCount = row.copies.filter(copy=>bySlot?.[copy.slotId]?.cardId===row.id).length;
     const currentVersions = [...row.current.keys()];
     const effectVersions = [
      ...currentVersions.map(card=>({card,label:'目前 '+version(card)})),
      ...[...row.proposed.keys()].filter(card=>!row.current.has(card)).map(card=>({card,label:'升階後 '+version(card)})),
     ];
     const cardLevels = levels.flatMap(level=>{
      const option = versions.get(row.id+':'+level);
      return option && recipeOutputs.has(option.key) ? [{level,label:version(option)}] : [];
     });
     return <section className="loadout-ascension-row" key={row.id} aria-label={row.name}>
      <header>
       <div className="loadout-ascension-card">
        <strong><LoadoutCardEffects card={currentVersions[0]} fallback={row.name} label={row.name} versions={effectVersions}/></strong>
        {row.dropStages.length>0&&<ul className="loadout-ascension-stages" aria-label="掉落關卡">
         {row.dropStages.map(stage=>{
          const prefix = stageNumbers.get(stage.id) ?? (stage.season ? '節慶' : stage.story ? '劇情' : stageChapterLabels[stage.chapter]);
          return <li key={stage.id}>{prefix} · {stage.name}</li>;
         })}
        </ul>}
       </div>
       <div className="loadout-ascension-change">
        <span className="loadout-ascension-current">{versionCounts(row.current)}</span>
        {achieved ? <span className="loadout-ascension-ready">已達目標</span>
         : changed&&<span className="loadout-ascension-next" data-upgraded>→ {planned}</span>}
       </div>
       <label className="loadout-ascension-target">預計等級
        <select aria-label={row.name+'預計等級'} value={selectedGoal ?? 'default'}
         onChange={event=>setCardGoal(row.id,event.currentTarget.value)}>
         <option value="default">用預設（{defaultGoalLabel(defaultGoal)}）</option>
         <option value={0}>維持現況</option>
         {!!selectedGoal&&!cardLevels.some(({level})=>level===selectedGoal)&&
          <option value={selectedGoal}>＋{selectedGoal}（配方待確認）</option>}
         {cardLevels.map(({level,label})=><option key={level} value={level}>{label}</option>)}
        </select>
       </label>
       {row.limited>0 ? <small className="loadout-ascension-limited">目前配方無法讓所有已插卡達到目標</small>
        : changed&&row.proposed.size>0&&<small className="loadout-ascension-plan-status">{row.missing.length>0?'補齊材料後可達目標':'依試算可達目標'}</small>}
      </header>
      {(row.copies.length>1||overrideCount>0)&&<details className="loadout-ascension-copies">
       <summary>逐張設定（{row.copies.length} 張）{overrideCount>0&&' · 已個別設定 '+overrideCount+' 張'}</summary>
       <ul>
        {row.copies.map(({slotId,current})=>{
         const slot = slotById.get(slotId);
         const name = slot?.name && slot.socketIndex!==undefined ? slot.name+' 第 '+(slot.socketIndex+1)+' 孔' : slotId;
         const override = bySlot?.[slotId];
         const selected = override?.cardId===row.id ? override.goal : undefined;
         return <li key={slotId}>
          <label><span>{name} · {version(current)}</span>
           <select aria-label={row.name+' '+name+'預計等級'} value={selected ?? 'default'}
            onChange={event=>setSlotGoal(slotId,row.id,event.target.value)}>
            <option value="default">依整組設定（{defaultGoalLabel(goal)}）</option>
            <option value={0}>維持現況</option>
            <option value="replace">換掉</option>
            {typeof selected==='number'&&selected>0&&!cardLevels.some(({level})=>level===selected)&&
             <option value={selected}>＋{selected}（配方待確認）</option>}
            {cardLevels.map(({level,label})=><option key={level} value={level} disabled={level<current.plus}>{label}</option>)}
           </select>
          </label>
         </li>;
        })}
       </ul>
      </details>}
      {row.card.raidVariant&&row.card.raidDifficulty===0&&cardLevels.length<levels.length&&row.copies[0]?.current.raidTier&&<details>
       <summary>普通副本＋1～＋5 單張材料估算（不含庫存抵扣）</summary>
       <p>效果和戰力未核的階級只列材料／費用，未放入上方方案與材料缺口，不代表已可合成或裝備。</p>
       <ul>{levels.map(level=>{const cost=levelCost(level,row.copies[0].current.raidTier!);return <li key={level}>＋{level}：同一未強化普通副本卡 {number(cost.cards)} 張 · {formatPrice(cost.fee)} 點{!cardLevels.some(entry=>entry.level===level)&&'（僅材料）'}</li>})}</ul>
      </details>}
      {row.materials.length ? <dl>
       {row.materials.map(({key,missing,used})=>{
        const option=versions.get(key);
        return <div className="loadout-ascension-material" key={key}>
         <dt>{option ? version(option) : key}</dt>
         <dd>{option ? <button type="button" className="loadout-in-stock loadout-ascension-stock-edit"
          aria-label={'修改 '+row.name+' '+version(option)+' 庫存張數'} onClick={()=>onEditStock(key)}>
          庫存 {number(owned[key] ?? 0)} 張
         </button> : <span className="loadout-in-stock">庫存 {number(owned[key] ?? 0)} 張</span>}
          {missing>0 ? <span className="loadout-ascension-shortage">還缺 <strong>{number(missing)} 張</strong></span>
           : <span className="loadout-ascension-ready">已備齊</span>}
          {used>0&&<small>試算會用掉現有 {number(used)} 張（含可用的已插卡）</small>}
         </dd>
        </div>;
       })}
     </dl> : !achieved&&<span className="loadout-ascension-ready">無需材料</span>}
    </section>;
    })}
   </section>)}
  </div>
  <details className="loadout-stat-baseline loadout-ascension-fees">
   <summary>合成步驟與手續費</summary>
   <p>預估合成手續費 <strong>{materials.points ? formatPrice(materials.points)+' 點' : '0 點'}</strong>
    {materials.unknownFees>0&&'，另有 '+materials.unknownFees+' 次費用待確認'}。補卡價格另計。</p>
   {materials.steps.length>0&&<ol className="loadout-plan-actions">{materials.steps.map(step=>{
    const source = versions.get(step.source);
    const output = versions.get(step.output);
    return <li key={step.output}>{output?.card.name ?? step.output}：
     {source ? version(source) : step.source} {step.count*step.quantity} 張 → {output ? version(output) : step.output} {step.quantity} 張
     <small className="loadout-plan-fee">{step.fee===null ? '手續費待確認' : formatPrice(step.fee*step.quantity)+' 點'}</small>
    </li>;
   })}</ol>}
  </details>
 </>;
}
