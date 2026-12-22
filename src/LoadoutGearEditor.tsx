import {useState,type ReactNode} from 'react';
import {Check,Search,Shield} from 'lucide-react';
import type {Equipment,Stage} from './types';
import {equipmentVersionOptions,formatEquipmentTiers,TIER_FILTER_OPTIONS,type GearTierOption} from './tier';
import {dropOptions,dropPatch} from './equipment-drops';
import {sourceChapterMatches} from './stage-chapter';
import {equipmentMatchesSlot,weaponLabel,weaponOptions} from './weapon-filters';
import {gearDifficultyMultiplier,gearVersionKey,gearVersionLabel} from './equipment-difficulty';
import {EQUIPMENT_QUALITIES,equipmentAffixChoices,fixedEquipmentEffects,gearAffixMultiplier,gearRecord,scaleEquipmentEffect,unscaleEquipmentAffixValue,type OneHandGrip} from './equipment-stats';
import {evaluateLoadoutGear,canRefineEquipment,loadoutGearVersions,loadoutGearScores,updateGearPanelGs,OPTIONAL_GEAR_AFFIX_SOURCES,readGearAffix,type GearAffixSource,type GearPanelGsField,type LoadoutGear} from './loadout-equipment';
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
const affixSectionLabels:Record<GearAffixSource,string> = {
 ordinary:'基礎詞綴',seal:'刻印詞綴',difficulty:'難度詞綴',total:'面板合計',
};
const affixLine = (choice:AffixGroups[number]['choices'][number],amount:string) =>
 choice.name+' '+(amount.startsWith('-')?'':'+')+amount+choice.unit;
const affixNumber = (line:string) => /^(.+?) ([+-]\d+(?:\.\d+)?)(%| HP\/s)?$/.exec(line);
const decimal = (number:number) => String(Number(number.toFixed(6)));

function GearAffixFields({source,groups,affixes,multiplier,rawMultiplier,onChange}:{
 source:GearAffixSource;groups:AffixGroups;affixes:string[];multiplier:number;rawMultiplier:number;onChange:(affixes:string[])=>void;
}){
 const [selection,setSelection]=useState('');
 const [amount,setAmount]=useState('');
 const [editing,setEditing]=useState<number|null>(null);
 const choices=groups.flatMap(group=>group.choices);
 const selected=choices.find(choice=>choice.key===selection);
 const rows=affixes.map((entry,index)=>({...readGearAffix(entry),index}));
 const sectionRows=rows.filter(row=>row.source===source&&row.line);
 const fromPanel=source==='total';
 const sectionLabel=affixSectionLabels[source];
 const validAmount=/^-?\d+(?:\.\d+)?$/.test(amount)&&Number.isFinite(Number(amount));
 const overlaps=!!selected&&rows.some(row=>row.index!==editing&&(fromPanel||row.source==='total')&&affixNumber(row.line)?.[1]===selected.name);
 const inputAmount=(line:string)=>{
  const shown=affixNumber(fromPanel?scaleEquipmentEffect(line,multiplier):line);
  return shown?decimal(Number(shown[2])/(fromPanel?1:rawMultiplier)):'';
 };
 const reset=()=>{
  setSelection('');
  setAmount('');
  setEditing(null);
 };
 const save=()=>{
  if(!selected||!validAmount||overlaps)return;
  const base=fromPanel?unscaleEquipmentAffixValue(selected.key,Number(amount),multiplier):decimal(Number(amount)*rawMultiplier);
  const line=affixLine(selected,base);
  const entry=fromPanel?line:source+'|'+line;
  if(editing===null)onChange([...affixes,entry]);
  else {
   const current=rows[editing].line;
   if(affixNumber(current)?.[1]!==selected.name||Number(inputAmount(current))!==Number(amount))
    onChange(affixes.map((value,index)=>index===editing?entry:value));
  }
  reset();
 };
 return <>
  {sectionRows.length>0&&<ul>{sectionRows.map(({line,index})=>{
   const match=affixNumber(line);
   const choice=match&&choices.find(option=>option.name===match[1]&&option.unit===(match[3]??''));
   const panelLine=scaleEquipmentEffect(line,multiplier);
   return <li key={index}>
    <span>{panelLine}</span>
    {choice&&<button type="button" aria-label={'編輯'+sectionLabel+' '+panelLine} onClick={()=>{
     setSelection(choice.key);setAmount(inputAmount(line));setEditing(index);
    }}>編輯</button>}
    <button type="button" aria-label={'移除'+sectionLabel+' '+panelLine} onClick={()=>{
     onChange(affixes.filter((_,position)=>position!==index));reset();
    }}>移除</button>
   </li>;
  })}</ul>}
  {groups.length>0&&(editing!==null||!fromPanel&&(source==='ordinary'||!sectionRows.length))&&
   <div className="loadout-fields">
    <label>屬性<select aria-label={sectionLabel+'屬性'} value={selection} onChange={event=>{
     setSelection(event.currentTarget.value);setAmount('');
    }}>
     <option value="">選擇屬性</option>
     {groups.map(group=><optgroup label={group.label} key={group.label}>
      {group.choices.map(choice=><option value={choice.key} key={choice.key}>{choice.name}</option>)}
     </optgroup>)}
    </select></label>
    <label>{fromPanel?'面板數值':'原始數值'}{selected?.unit&&'（'+selected.unit.trim()+'）'}
     <input type="number" inputMode="decimal" step="any" aria-label={sectionLabel+'數值'} disabled={!selected} value={amount}
      onChange={event=>setAmount(event.currentTarget.value)}/>
    </label>
    <button type="button" disabled={!selected||!validAmount||overlaps} onClick={save}>{editing===null?'加入':'儲存'}</button>
    {editing!==null&&<button type="button" onClick={reset}>取消</button>}
   </div>}
  {overlaps&&<p role="status">這項屬性已有{fromPanel?'分項詞綴':'面板合計'}，請先移除重複的資料。</p>}
 </>;
}

function GearAffixPicker({groups,gear,multiplier,rawMultiplier,hasDifficulty,onChange}:{
 groups:AffixGroups;gear:LoadoutGear;multiplier:number;rawMultiplier:number;hasDifficulty:boolean;onChange:(next:LoadoutGear)=>void;
}){
 const {affixes,disabledAffixSources=[]}=gear;
 const savedSources=new Set(affixes.map(readGearAffix).filter(({line})=>line).map(({source})=>source));
 const [enabledEmpty,setEnabledEmpty]=useState<GearAffixSource[]>([]);
 const fieldProps={groups,affixes,multiplier,rawMultiplier,onChange:(next:string[])=>onChange({...gear,actualGs:undefined,affixes:next})};
 return <div className="loadout-gear-affixes">
  {groups.length>0&&<p className="loadout-effects">填入原始詞綴數值，系統會換算裝備加成。</p>}
  <fieldset>
   <legend>{affixSectionLabels.ordinary}</legend>
   <GearAffixFields source="ordinary" {...fieldProps}/>
  </fieldset>
  {OPTIONAL_GEAR_AFFIX_SOURCES.filter(source=>source!=='difficulty'||hasDifficulty||savedSources.has(source)).map(source=>{
   const hasSaved=savedSources.has(source);
   const enabled=!disabledAffixSources.includes(source)&&(hasSaved||enabledEmpty.includes(source));
   return <fieldset key={source}>
    <legend><label className="loadout-check"><input type="checkbox" checked={enabled} onChange={event=>{
     const checked=event.currentTarget.checked;
     setEnabledEmpty(previous=>checked?[...previous,source]:previous.filter(value=>value!==source));
     const disabled=disabledAffixSources.filter(value=>value!==source);
     if(!checked&&hasSaved)disabled.push(source);
     if(hasSaved)onChange({...gear,actualGs:undefined,disabledAffixSources:disabled});
    }}/>有{affixSectionLabels[source]}</label></legend>
    {enabled&&<GearAffixFields source={source} {...fieldProps}/>}
   </fieldset>;
  })}
  {savedSources.has('total')&&<details>
   <summary>舊存檔的面板合計</summary>
   <GearAffixFields source="total" {...fieldProps}/>
  </details>}
 </div>;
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
      <GearAffixPicker key={gear.itemId+'-'+gear.version+'-'+grip} groups={affixGroups} multiplier={result?.multiplier ?? 1}
       rawMultiplier={gearDifficultyMultiplier(result?.version)*gearAffixMultiplier(item,grip)}
       hasDifficulty={!!(result?.version?.difficulty || result?.version?.enhanced)}
       gear={gear} onChange={onChange}/>}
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
         placeholder="選填" value={gear.actualGs?.[field]===undefined?'':score??''}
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
