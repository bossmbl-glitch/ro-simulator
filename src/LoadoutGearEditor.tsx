import {useState,type ReactNode} from 'react';
import {Check,Search,Shield} from 'lucide-react';
import type {Equipment,Stage} from './types';
import {equipmentVersionOptions,formatEquipmentTiers,TIER_FILTER_OPTIONS,type GearTierOption} from './tier';
import {dropOptions,dropPatch} from './equipment-drops';
import {sourceChapterMatches} from './stage-chapter';
import {equipmentMatchesSlot,weaponLabel,weaponOptions} from './weapon-filters';
import {gearVersionKey,gearVersionLabel} from './equipment-difficulty';
import {EQUIPMENT_QUALITIES,equipmentAffixChoices,fixedEquipmentEffects,gearRecord,type OneHandGrip} from './equipment-stats';
import {evaluateLoadoutGear,canRefineEquipment,loadoutGearVersions,loadoutGearScores,updateGearPanelGs,type GearPanelGsField,type LoadoutGear} from './loadout-equipment';
import {MAX_STARS,REFINE_STEPS} from './equipment-upgrade';
import {entryMatches} from './search';
import type {GsClass} from './equipment-gs';

type Props = {
 label:string; choices:Equipment[]; gear?:LoadoutGear; item?:Equipment; stages:Map<string,Stage>;
 job:GsClass; grip:OneHandGrip; scores:ReturnType<typeof loadoutGearScores>; cardGs:number; artwork:(item:Equipment)=>ReactNode; onChange:(next:LoadoutGear|undefined)=>void;
};
const preferredVersion = (versions:GearTierOption[]) => versions.filter(version=>!version.enhanced).at(-1)??versions.at(-1);
const levels = (max:number,prefix:string) => Array.from({length:max+1},(_,index)=>
 <option value={index} key={index}>{prefix}{index}</option>);

type AffixGroups = ReturnType<typeof equipmentAffixChoices>;

function GearAffixPicker({groups,affixes,onChange}:{groups:AffixGroups;affixes:string[];onChange:(affixes:string[])=>void}) {
 const [selection,setSelection]=useState('');
 const [amount,setAmount]=useState('');
 const [editing,setEditing]=useState<number|null>(null);
 const choices=groups.flatMap(group=>group.choices);
 const selected=choices.find(choice=>choice.key===selection);
 const rows=affixes.map(line=>line.trim()).filter(Boolean);
 const validAmount=/^-?\d+(?:\.\d+)?$/.test(amount)&&Number.isFinite(Number(amount));

 const reset=()=>{
  setSelection('');
  setAmount('');
  setEditing(null);
 };
 const save=()=>{
  if(!selected||!validAmount)return;
  const line=selected.name+' '+(amount.startsWith('-')?'':'+')+amount+selected.unit;
  if(editing===null)onChange([...rows,line]);
  else onChange(rows.map((row,index)=>index===editing?line:row));
  reset();
 };

 return <fieldset className="loadout-gear-affixes">
  <legend>強化前詞綴</legend>
  {rows.length>0&&<ul>{rows.map((line,index)=>{
   const match=/^(.+?) ([+-]\d+(?:\.\d+)?)(%| HP\/s)?$/.exec(line);
   const choice=match&&choices.find(entry=>entry.name===match[1]&&entry.unit===(match[3]??''));
   return <li key={index}>
    <span>{line}</span>
    {match&&choice&&<button type="button" aria-label={'編輯 '+line} onClick={()=>{
     setSelection(choice.key);setAmount(match[2].replace(/^\+/,''));setEditing(index);
    }}>編輯</button>}
    <button type="button" aria-label={'移除 '+line} onClick={()=>{
     onChange(rows.filter((_,position)=>position!==index));reset();
    }}>移除</button>
   </li>;
  })}</ul>}
  {groups.length>0&&<div className="loadout-fields">
   <label>詞綴屬性<select aria-label="詞綴屬性" value={selection} onChange={event=>{
    const key=event.currentTarget.value;
    setSelection(key);
    setAmount(choices.find(choice=>choice.key===key)?.value??'');
   }}>
    <option value="">選擇詞綴</option>
    {groups.map(group=><optgroup label={group.label} key={group.label}>
     {group.choices.map(choice=><option value={choice.key} key={choice.key}>{choice.name}</option>)}
    </optgroup>)}
   </select></label>
   <label>詞綴數值{selected?.unit&&'（'+selected.unit.trim()+'）'}
    <input type="number" inputMode="decimal" step="any" aria-label="詞綴數值" disabled={!selected} value={amount}
     onChange={event=>setAmount(event.currentTarget.value)}/>
   </label>
   <button type="button" disabled={!selected||!validAmount} onClick={save}>{editing===null?'加入詞綴':'儲存詞綴'}</button>
   {editing!==null&&<button type="button" onClick={reset}>取消編輯</button>}
  </div>}
 </fieldset>;
}

export function LoadoutGearEditor({label,choices,gear,item,stages,job,grip,scores,cardGs,artwork,onChange}:Props) {
 const [query,setQuery]=useState('');
 const [weapon,setWeapon]=useState('all');
 const [tier,setTier]=useState('all');
 const [source,setSource]=useState('all');
 const [limit,setLimit]=useState(12);
 const weaponTypes=weaponOptions(choices,'all');
 const weaponFilter=weaponTypes.some(([key])=>key===weapon)?weapon:'all';
 const versions=item ? loadoutGearVersions(item,stages) : [];
 const result=item && gear ? evaluateLoadoutGear(item,gear,stages,job,grip) : null;
 const affixGroups=item ? equipmentAffixChoices(item,result?.version,grip) : [];
 const drop=dropPatch(source,'all');
 const matches=choices.filter(option=>equipmentMatchesSlot(option,weaponFilter)&&entryMatches(option,query,'all')).flatMap(option=>{
  const available=loadoutGearVersions(option,stages);
  const sourced=source==='all'?available:equipmentVersionOptions(option,stages,undefined,
   entry=>(drop.source==='all'||entry.sourceType===drop.source)&&sourceChapterMatches(entry,drop.stageChapter,stages),drop.raidDifficulty);
  const matching=sourced.filter(version=>tier==='all'||String(version.tier)===tier);
  return matching.length || !available.length&&source==='all'&&(tier==='all'||tier==='unknown')
   ? [{option,versions:matching}] : [];
 });
 const choose=(selected:Equipment,options:typeof versions)=>{
  if(selected.id===item?.id)return;
  const version=preferredVersion(options);
  onChange({itemId:selected.id,version:version ? gearVersionKey(version) : '',quality:4,refine:0,stars:0,affixes:[]});
 };
 return <section className="loadout-section loadout-gear-editor" aria-label={label+'設定'}>
  <h3>{label}</h3>
  <div className="loadout-gear-edit-grid">
   <div className="loadout-gear-catalog">
    <label className="loadout-gear-search"><Search size={17} aria-hidden="true"/>
     <input type="search" aria-label="搜尋裝備" placeholder="搜尋裝備名稱或屬性" value={query} onChange={event=>{
      setQuery(event.currentTarget.value);setLimit(12);
     }}/>
    </label>
    <div className="loadout-fields">
     {weaponTypes.length>0&&<label>武器類型<select aria-label="武器類型" value={weaponFilter} onChange={event=>{setWeapon(event.currentTarget.value);setLimit(12);}}>
      <option value="all">全部武器</option>
      {weaponTypes.map(([key,name])=><option key={key} value={key}>{name}</option>)}
     </select></label>}
     <label>裝備等級<select aria-label="裝備等級" value={tier} onChange={event=>{setTier(event.currentTarget.value);setLimit(12);}}>
      {TIER_FILTER_OPTIONS.map(([key,name])=><option key={key} value={key}>{name}</option>)}
     </select></label>
     <label>掉落來源<select aria-label="掉落來源" value={source} onChange={event=>{setSource(event.currentTarget.value);setLimit(12);}}>
      {dropOptions.map(([key,name])=><option key={key} value={key}>{name}</option>)}
     </select></label>
    </div>
    <p className="loadout-gear-result-count" aria-live="polite">{matches.length ? matches.length+' 件裝備' : '沒有符合篩選條件的裝備'}</p>
    <ul className="loadout-gear-results" aria-label="可選裝備">
     {matches.slice(0,limit).map(({option,versions:matching})=>{
      const selected=option.id===item?.id;
      const base=preferredVersion(matching);
      const meta=[weaponLabel(option),formatEquipmentTiers(matching)||'等級未確認'].filter(Boolean).join(' · ');
      const effects=fixedEquipmentEffects(option,base).slice(0,2);
      return <li key={option.id}>
       <button type="button" aria-pressed={selected} onClick={()=>choose(option,matching)}>
        <span className="loadout-gear-icon" aria-hidden="true">{artwork(option)}</span>
        <span className="loadout-gear-result-name"><strong>{option.name}</strong>
         <small>{meta}</small>
         {effects.length>0&&<small>{effects.join(' · ')}</small>}
        </span>
        {selected&&<Check size={17} aria-hidden="true"/>}
       </button>
      </li>;
     })}
     {matches.length>limit&&<li><button type="button" className="loadout-gear-more" onClick={()=>setLimit(limit+12)}>顯示更多裝備</button></li>}
    </ul>
   </div>
   <div className="loadout-gear-config">
    <div className="loadout-gear-config-heading">
     <span className="loadout-gear-icon" aria-hidden="true">{item ? artwork(item) : <Shield size={22} aria-hidden="true"/>}</span>
     <div><small>目前裝備</small><strong>{item?.name ?? '未裝備'}</strong>
      {item&&!choices.some(option=>option.id===item.id)&&<small>目前職業或武器搭配不可選</small>}
     </div>
     {item&&<button type="button" onClick={()=>onChange(undefined)}>卸下裝備</button>}
    </div>
    {!item&&<p className="loadout-effects">選擇裝備後即可調整版本與強化。</p>}
    {item && gear && <>
     <div className="loadout-fields">
      <label>裝備版本<select aria-label="裝備版本" value={gear.version} onChange={event=>onChange({...gear,actualGs:undefined,version:event.currentTarget.value})}>
       {!versions.length&&<option value="">版本未確認</option>}
       {versions.map(option=><option value={gearVersionKey(option)} key={gearVersionKey(option)}>{gearVersionLabel(option)}</option>)}
      </select></label>
      <label>品質<select aria-label="品質" value={gear.quality} onChange={event=>onChange({...gear,actualGs:undefined,quality:Number(event.currentTarget.value)})}>
       {EQUIPMENT_QUALITIES.map((quality,index)=><option value={index} key={quality}>{quality}</option>)}
      </select></label>
      {canRefineEquipment(item)&&<label>精煉<select aria-label="精煉" value={gear.refine} onChange={event=>onChange({...gear,actualGs:undefined,refine:Number(event.currentTarget.value)})}>
       {levels(REFINE_STEPS.length,'＋')}
      </select></label>}
      {!gearRecord(item)?.starter&&<label>星級<select aria-label="星級" value={gear.stars} onChange={event=>onChange({...gear,actualGs:undefined,stars:Number(event.currentTarget.value)})}>
       {levels(MAX_STARS,'★')}
      </select></label>}
     </div>
     {(affixGroups.length>0 || gear.affixes.some(line=>line.trim()))&&
      <GearAffixPicker key={gear.itemId+'-'+gear.version+'-'+grip} groups={affixGroups}
       affixes={gear.affixes} onChange={affixes=>onChange({...gear,actualGs:undefined,affixes})}/>}
     <div className="loadout-gear-score" aria-label="裝備 GS 明細">
      {([
       ['基礎 GS',scores.base],['插卡 GS',scores.cards],
       ['精煉／升星 GS',scores.upgrade],['最終 GS',scores.final],
      ] as const).map(([label,score])=><div key={label}><small>{label}</small>
       <strong>{score?.toLocaleString('zh-TW') ?? '待確認'}</strong></div>)}
     </div>
     <details className="loadout-gear-panel">
      <summary>填入遊戲面板 GS</summary>
      <div className="loadout-fields">
       {([
        ['base','面板基礎 GS',scores.base],['panelCardGs','面板插卡 GS',scores.cards],['final','面板最終 GS',scores.final],
       ] satisfies [GearPanelGsField,string,number|undefined][]).map(([field,label,score])=><label key={field}>{label}
        <input type="number" min="0" step="1" inputMode="numeric" aria-label={label}
         placeholder={String(score??'—')} value={gear.actualGs?.[field]===undefined?'':score??''}
         onChange={event=>{
          const input=event.currentTarget;
          const value=input.valueAsNumber;
          if(input.validity.badInput||input.value!==''&&(!Number.isSafeInteger(value)||value<0))return;
          onChange({...gear,actualGs:updateGearPanelGs(gear.actualGs,field,input.value===''?undefined:value,cardGs)});
         }}/>
       </label>)}
      </div>
      <p className="loadout-effects">填入目前配裝的面板值。之後在同一件裝備換卡，會按試算的卡片 GS 差額更新。</p>
     </details>
     <p className="loadout-effects">基礎包含已輸入的詞綴。缺少的難度或技能詞綴可能影響試算。</p>
     {result?.partial&&<p className="loadout-effects">部分詞綴尚未計入。</p>}
     {item.gender&&<p className="loadout-effects">限{item.gender==='m'?'男性':'女性'}</p>}
     {result?.version?.enhancedChapter===4&&<p className="loadout-effects">第四章強化版的取得方式待確認。</p>}
     {!!result?.effects.length&&<ul className="loadout-gear-effects">{result.effects.map((effect,index)=><li key={index}>{effect}</li>)}</ul>}
    </>}
   </div>
  </div>
 </section>;
}
