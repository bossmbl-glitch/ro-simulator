import {useState,type ReactNode} from 'react';
import {Check,Search,Shield} from 'lucide-react';
import type {Equipment,Stage} from './types';
import type {ReleaseBundle} from './game-release-data';
import {isObservedT11Namespace,isObservedT11Key,OBSERVED_T11_LABELS,ownerObservedGearEvidence} from './owner-observed-t11';
import {OWNER_OBSERVED_T11} from './owner-observed-t11-overlay';
import {latestHellGearDisplay} from './latest-hell-gear-display';
import {equipmentVersionOptions,formatEquipmentTiers,TIER_FILTER_OPTIONS,type GearTierOption} from './tier';
import {BD1_NEW_SOURCE,dropOptions,dropPatch,isBoundlessNewEquipment} from './equipment-drops';
import {sourceChapterMatches} from './stage-chapter';
import {equipmentMatchesSlot,weaponLabel,weaponOptions} from './weapon-filters';
import {gearVersionKey,gearVersionLabel} from './equipment-difficulty';
import {EQUIPMENT_QUALITIES,fixedEquipmentEffects,gearRecord,scaleEquipmentEffect,type OneHandGrip} from './equipment-stats';
import {validObservedT11Affixes,switchObservedT11Version,evaluateLoadoutGear,canRefineEquipment,loadoutGearVersions,observedGearVersion,loadoutGearScores,loadoutAffixOptions,resolveLoadoutAffix,updateGearPanelGs,matchingGearPanelGs,gearPanelStatFields,totalGearMetrics,OPTIONAL_GEAR_AFFIX_SOURCES,readGearAffix,type GearAffixSource,type GearPanelGsField,type LoadoutGear} from './loadout-equipment';
import {formatValue,metricLabel,metricUnit} from './card-loadout';
import {MAX_STARS,REFINE_STEPS} from './equipment-upgrade';
import {entryMatches} from './search';
import type {GsClass} from './equipment-gs';
import {skillDamageAffixNames} from './skill-affix';

type Props = {
 latestMechanics?:ReleaseBundle;label:string; choices:Equipment[]; gear?:LoadoutGear; item?:Equipment; stages:Map<string,Stage>;
 job:GsClass; grip:OneHandGrip; scores:ReturnType<typeof loadoutGearScores>; cardGs:number; artwork:(item:Equipment)=>ReactNode; onChange:(next:LoadoutGear|undefined)=>void;
};
const preferredVersion = (versions:GearTierOption[]) => versions.filter(version=>!version.enhanced&&!version.observedT11).at(-1)??versions.filter(version=>!version.observedT11).at(-1)??versions.at(-1);
const levels = (max:number,prefix:string) => Array.from({length:max+1},(_,index)=>
 <option value={index} key={index}>{prefix}{index}</option>);
const skillDamageOptions = Object.entries(skillDamageAffixNames).sort((a,b)=>a[1].localeCompare(b[1],'zh-Hant'));

const affixSectionLabels:Record<GearAffixSource,string> = {
 ordinary:'基礎詞綴',seal:'刻印詞綴',difficulty:'難度詞綴',total:'面板合計',
};

function GearAffixPicker({options,gear,multiplier,hasDifficulty,onChange}:{
 options:ReturnType<typeof loadoutAffixOptions>;gear:LoadoutGear;multiplier:number;hasDifficulty:boolean;onChange:(next:LoadoutGear)=>void;
}){
 const {affixes,disabledAffixSources=[]}=gear;
 const [enabledEmpty,setEnabledEmpty]=useState<GearAffixSource[]>([]);
 const rows=affixes.map((entry,index)=>({...readGearAffix(entry),entry,index}));
 const setAffixes=(next:string[])=>onChange({...gear,actualGs:undefined,affixes:next});
 const choose=(source:Exclude<GearAffixSource,'total'>,key:string,index?:number)=>{
  if (!key) return;
  const entry=source+'|@'+key;
  const resolved=resolveLoadoutAffix(entry,options);
  if(rows.some(row=>row.index!==index&&(row.entry===entry||
   (row.source===source||row.source==='total')&&row.line.startsWith(resolved.name+' '))))return;
  setAffixes(index===undefined?[...affixes,entry]:affixes.map((old,position)=>position===index?entry:old));
 };
 const renderRows=(source:GearAffixSource)=>{
  const saved=rows.filter(row=>row.source===source);
  const groups=source==='total'?[]:options[source];
  const dropdown=(value:string,index?:number)=><select aria-label={affixSectionLabels[source]+'屬性'} value={value}
   onChange={event=>source!=='total'&&choose(source,event.currentTarget.value,index)}>
    <option value="">選擇屬性</option>
    {groups.map(({label,choices})=><optgroup key={label} label={label}>{choices.map(choice=>
     <option key={choice.key} value={choice.key} disabled={rows.some(row=>row.index!==index&&
      (row.entry===source+'|@'+choice.key||(row.source===source||row.source==='total')&&row.line.startsWith(choice.name+' ')))}>
      {choice.name}{choice.value?' +'+choice.value+choice.unit:'（待確認）'}
     </option>)}</optgroup>)}
   </select>;
  return <>
   {saved.length>0&&<ul>{saved.map(({entry,index,line})=>{
    const {name,text}=resolveLoadoutAffix(entry,options);
    return <li key={index}>
     {line.startsWith('@')&&groups.some(group=>group.choices.some(choice=>choice.key===line.slice(1)))&&dropdown(line.slice(1),index)}
     <span>{text?scaleEquipmentEffect(text,multiplier):name+' · 數值待確認'}</span>
     <button type="button" aria-label={'移除'+affixSectionLabels[source]+' '+name}
      onClick={()=>setAffixes(affixes.filter((_,position)=>position!==index))}>移除</button>
    </li>;
   })}</ul>}
   {groups.length>0&&(source==='ordinary'||!saved.length)&&dropdown('')}
   {!groups.length&&!saved.length&&<small>此版本的詞綴資料待確認。</small>}
  </>;
 };
 return <div className="loadout-gear-affixes">
  <fieldset><legend>{affixSectionLabels.ordinary}</legend>{renderRows('ordinary')}</fieldset>
  {OPTIONAL_GEAR_AFFIX_SOURCES.filter(source=>source!=='difficulty'||hasDifficulty||rows.some(row=>row.source===source)).map(source=>{
   const hasSaved=rows.some(row=>row.source===source);
   const enabled=!disabledAffixSources.includes(source)&&(hasSaved||enabledEmpty.includes(source));
   return <fieldset key={source}>
    <legend><label className="loadout-check"><input type="checkbox" checked={enabled} onChange={event=>{
     const checked=event.currentTarget.checked;
     setEnabledEmpty(previous=>checked?[...previous,source]:previous.filter(value=>value!==source));
     const disabled=disabledAffixSources.filter(value=>value!==source);
     if(!checked&&hasSaved)disabled.push(source);
     if(hasSaved)onChange({...gear,actualGs:undefined,disabledAffixSources:disabled});
    }}/>有{affixSectionLabels[source]}</label></legend>
    {enabled&&renderRows(source)}
   </fieldset>;
  })}
  {rows.some(row=>row.source==='total')&&<details><summary>舊存檔的面板合計</summary>{renderRows('total')}</details>}
 </div>;
}

function ManualObservedT11Affixes({gear,onChange}:{gear:LoadoutGear;onChange:(next:LoadoutGear)=>void}){
 const sources=['ordinary','difficulty','seal'] as const;
 type Source=typeof sources[number];
 const [values,setValues]=useState<Record<Source,string>>(()=>Object.fromEntries(sources.map(source=>[source,gear.affixes.filter(entry=>readGearAffix(entry).source===source).map(entry=>readGearAffix(entry).line).join('\n')])) as Record<Source,string>);
 const entries=sources.flatMap(source=>values[source].split(/\r?\n/).map(line=>line.trim()).filter(Boolean).map(line=>source+'|'+line));
 const valid=validObservedT11Affixes(entries);
 return <fieldset className="loadout-gear-panel"><legend>實物詞綴（手動實測）</legend>
  <p className="loadout-effects">逐條輸入已確認的詞綴數值，每列一項，例如 VIT +12、護甲 +3.4；同來源同屬性合計後輸入。不乘難度、精煉或升星。下方實測裝備合計會取代相同屬性，避免重算。</p>
  {sources.map(source=><label key={source}>{affixSectionLabels[source]}<textarea rows={2} aria-label={'實物'+affixSectionLabels[source]} value={values[source]} onChange={event=>{const value=event.currentTarget.value;setValues(previous=>({...previous,[source]:value}));}}/></label>)}
  {!valid&&<p role="alert">請核對詞綴名稱、數值格式，同來源同屬性不可重複。</p>}
  <button type="button" disabled={!valid} onClick={()=>onChange({...gear,affixes:entries,disabledAffixSources:undefined})}>套用本件實測詞綴</button>
 </fieldset>;
}

export function LoadoutGearEditor({latestMechanics,label,choices,gear,item,stages,job,grip,scores,cardGs,artwork,onChange}:Props) {
 const [query,setQuery]=useState('');
 const [weapon,setWeapon]=useState('all');
 const [tier,setTier]=useState('all');
 const [source,setSource]=useState('all');
 const [limit,setLimit]=useState(12);
 const weaponTypes=weaponOptions(choices,'all');
 const weaponFilter=weaponTypes.some(([key])=>key===weapon)?weapon:'all';
 const versions=item ? loadoutGearVersions(item,stages,latestMechanics) : [];
 const result=item && gear ? evaluateLoadoutGear(item,gear,stages,job,grip,undefined,latestMechanics) : null;
 const currentPanelGs=matchingGearPanelGs(result,gear?.actualGs);
 const combined=totalGearMetrics(result ? [result.effects] : []);
 const pickupFactor=combined.get('pickupRadiusFactor');
 if (pickupFactor!==undefined) combined.set('pickupRadius%',pickupFactor*100);
 combined.delete('pickupRadiusFactor');
 const combinedStats=[...combined].filter(([,value])=>value!==0);
 const manualOnly=!!gear&&isObservedT11Namespace(gear.version);
 const manualRegistered=!!result?.version?.observedT11;
 const observedEvidence=gear&&manualRegistered?ownerObservedGearEvidence(gear.itemId,gear.version,OWNER_OBSERVED_T11):null;
 const affixOptions=item&&!manualOnly&&!result?.version?.hell5 ? loadoutAffixOptions(item,result?.version,grip) : null;
 const drop=dropPatch(source,'all');
 const matches=choices.filter(option=>equipmentMatchesSlot(option,weaponFilter)&&entryMatches(option,query,'all')&&
  (source!==BD1_NEW_SOURCE||isBoundlessNewEquipment(option.id))).flatMap(option=>{
  const available=loadoutGearVersions(option,stages,latestMechanics);
  const sourced=drop.raidDifficulty==='6'?available.filter(v=>v.hell5===true):source==='all'||source===BD1_NEW_SOURCE?available:equipmentVersionOptions(option,stages,undefined,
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
 const catalog=<div className="loadout-gear-catalog">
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
      {latestMechanics&&<option value="11">T11（已登錄實物）</option>}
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
      const effects=(base?.observedT11?[]:base?.hell5&&latestMechanics?latestHellGearDisplay(option,latestMechanics)?.fixed??[]:fixedEquipmentEffects(option,base)).slice(0,2);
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
 </div>;
 return <section className="loadout-section loadout-gear-editor" aria-label={label+'設定'}>
  <h3>{label}</h3>
  <div className="loadout-gear-edit-grid">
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
     <section className="loadout-gear-summary" aria-label="裝備屬性合計">
      <h4>總屬性</h4>
      {combinedStats.length>0||gear.skillDamage?.bonus!==undefined ? <dl>
       {combinedStats.map(([key,value])=><div key={key}>
        <dt>{gearPanelStatFields.find(([stat])=>stat===key)?.[1]??metricLabel(key)}</dt><dd>{value>0?'+':''}{formatValue(value)}{metricUnit(key)}</dd>
       </div>)}
       {gear.skillDamage?.bonus!==undefined&&<div>
        <dt>{skillDamageAffixNames[gear.skillDamage.id]} 傷害</dt><dd>+{formatValue(gear.skillDamage.bonus)}%</dd>
       </div>}
      </dl> : <p className="loadout-effects">目前無可加總的屬性。</p>}
     </section>
     <div className="loadout-fields">
      <label>裝備版本<select aria-label="裝備版本" value={gear.version} onChange={event=>{const next=event.currentTarget.value;if(next===gear.version)return;const crossing=manualOnly||isObservedT11Namespace(next);const hasData=!!gear.actualGs||gear.panelVit!==undefined||!!gear.panelStats||!!gear.affixes.length||!!gear.skillDamage;if(crossing&&hasData&&!window.confirm('切換實物版本會清除本件裝備的實測面板／詞綴／GS，其他角色、方案和已儲存資料不受影響。確定？'))return;const switched=switchObservedT11Version(gear,next);const evidence=ownerObservedGearEvidence(gear.itemId,next,OWNER_OBSERVED_T11);onChange(evidence?.quality===undefined?switched:{...switched,quality:evidence.quality});}}>
       {manualOnly&&!manualRegistered&&<option value={gear.version} disabled>{isObservedT11Key(gear.version)?OBSERVED_T11_LABELS[gear.version]:'實物版本'}（待登錄；原存檔保留）</option>}
       {!versions.length&&!manualOnly&&<option value="">版本未確認</option>}
       {versions.map(option=><option value={gearVersionKey(option)} key={gearVersionKey(option)}>{gearVersionLabel(option)}{observedGearVersion(item,option)&&!option.observedT11?"（Jerry 面板回報）":""}</option>)}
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
     {result?.version?.hell5&&<p className="loadout-effects">地獄Ⅴ：未確認的本體與詞綴以實際面板填寫；精煉、升星不自動套用舊規則。</p>}
     {!manualOnly&&result?.version&&observedGearVersion(item,result.version)&&<p className="loadout-effects">此版本依 Jerry 遊戲面板回報供角色模擬選擇；實際取得來源待核，不自動套用個人 GS 或強化數值。</p>}
     {manualOnly&&<p className="loadout-effects">{manualRegistered?'僅本件實物；不代表圖鑑通用取得來源。未核裝備數值、GS、套裝、精煉及升星不自動計算。':'此實物版本尚未在這個站點登錄；原存檔仍保留，不套入角色數值。'}</p>}
     {manualOnly&&manualRegistered&&<fieldset className="loadout-gear-panel"><legend>已確認詞綴</legend>
      {observedEvidence&&(observedEvidence.whole!==undefined||observedEvidence.affixMultiplier!==undefined)&&<p className="loadout-effects">{observedEvidence.whole!==undefined&&<>整件加成 ×{observedEvidence.whole}　</>}{observedEvidence.affixMultiplier!==undefined&&<>詞綴倍率 ×{observedEvidence.affixMultiplier}</>}</p>}
      {observedEvidence?.sourceLabel&&<p className="loadout-effects">{observedEvidence.sourceLabel}</p>}
      {observedEvidence?.difficultyAffix&&<label>難度／階級詞綴<select aria-label="已確認難度詞綴" value={gear.affixes.includes('difficulty|'+observedEvidence.difficultyAffix)?observedEvidence.difficultyAffix:''} onChange={event=>{const line=event.currentTarget.value;const other=gear.affixes.filter(entry=>readGearAffix(entry).source!=='difficulty');const next=line?[...other,'difficulty|'+line]:other;if(validObservedT11Affixes(next))onChange({...gear,actualGs:undefined,affixes:next,disabledAffixSources:gear.disabledAffixSources?.filter(x=>x!=='difficulty')});}}><option value="">選擇詞綴</option><option value={observedEvidence.difficultyAffix}>{observedEvidence.difficultyAffix}</option></select></label>}
      {gear.affixes.filter(entry=>readGearAffix(entry).source==='difficulty').length>0&&<p className="loadout-effects">目前詞綴：{gear.affixes.filter(entry=>readGearAffix(entry).source==='difficulty').map(entry=>readGearAffix(entry).line).join('、')}</p>}
      <details><summary>補充其他已實測詞綴</summary><ManualObservedT11Affixes key={gear.itemId+'-'+gear.version+'-'+JSON.stringify(gear.affixes)} gear={gear} onChange={onChange}/></details>
     </fieldset>}
     {affixOptions&&(affixOptions.ordinary.length>0 || gear.affixes.some(line=>line.trim()))&&
      <GearAffixPicker key={gear.itemId+'-'+gear.version+'-'+grip} options={affixOptions} multiplier={result?.multiplier ?? 1}
       hasDifficulty={!!(result?.version?.difficulty || result?.version?.enhanced)}
       gear={gear} onChange={onChange}/>}
     {(!manualOnly||manualRegistered)&&(gear.quality===EQUIPMENT_QUALITIES.length-1||gear.skillDamage)&&<fieldset className="loadout-gear-panel">
      <legend>技能傷害詞綴</legend>
      <div className="loadout-fields">
       <label>技能<select aria-label="技能傷害詞綴" value={gear.skillDamage?.id ?? ''} onChange={event=>{
        const id=event.currentTarget.value;
        onChange({...gear,skillDamage:id ? {id} : undefined});
       }}>
        <option value="">選擇技能</option>
        {skillDamageOptions.map(([id,name])=><option value={id} key={id}>{name}</option>)}
       </select></label>
       {gear.skillDamage&&<label>面板傷害加成（%）<input type="number" min="0" step="any" inputMode="decimal"
        aria-label="技能面板傷害加成（%）" value={gear.skillDamage.bonus ?? ''} onChange={event=>{
         const input=event.currentTarget;
         if(input.validity.badInput||input.value!==''&&(!Number.isFinite(input.valueAsNumber)||input.valueAsNumber<0))return;
         onChange({...gear,skillDamage:{id:gear.skillDamage!.id,bonus:input.value===''?undefined:input.valueAsNumber}});
        }}/></label>}
      </div>
     </fieldset>}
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
         disabled={manualOnly&&!manualRegistered} placeholder="選填" value={manualOnly?currentPanelGs?.[field]??'':currentPanelGs?.[field]===undefined?'':score??''}
         onChange={event=>{
          const input=event.currentTarget;
          const value=input.valueAsNumber;
          if(input.validity.badInput||input.value!==''&&(!Number.isSafeInteger(value)||value<0))return;
          onChange({...gear,actualGs:updateGearPanelGs(gear.actualGs,field,input.value===''?undefined:value,cardGs,result)});
         }}/>
       </label>)}
      </div>
      <p className="loadout-effects">{manualOnly?'只記錄你實測的 GS；不重算換卡差額。若插卡原始 GS 已變更，重新實測後填入。':'填入目前配裝的面板值。之後在同一件裝備換卡，會按試算的卡片 GS 差額更新。'}</p>
     </details>
    <details className="loadout-gear-panel">
     <summary>填入這件裝備的實測屬性</summary>
     <p className="loadout-effects">{manualOnly?'填入本件裝備的實測合計（含強化與詞綴，但不含插卡）；同屬性會取代上方個別詞綴。沒有實測值保持空白。':'填入單件裝備的數值，包含強化與詞綴，插卡在角色狀態中另計。更改裝備版本、強化或詞綴後會改用試算。'}</p>
     <div className="loadout-fields">
     <label>實測裝備 VIT<input type="number" min="0" step="1" inputMode="numeric" aria-label="實測裝備 VIT"
      disabled={manualOnly&&!manualRegistered} placeholder={manualOnly?'選填實測合計':'沿用裝備試算'} value={gear.panelVit ?? ''} onChange={event=>{
       const input=event.currentTarget;
       if(input.validity.badInput||input.value!==''&&(!Number.isSafeInteger(input.valueAsNumber)||input.valueAsNumber<0))return;
       onChange({...gear,panelVit:input.value===''?undefined:input.valueAsNumber});
      }}/></label>
      {gearPanelStatFields.map(([key,label])=><label key={key}>實測裝備 {label}
       <input type="number" min="0" step="any" inputMode="decimal" aria-label={'實測裝備 '+label}
        disabled={manualOnly&&!manualRegistered} placeholder={manualOnly?'選填實測合計':'沿用裝備試算'} value={gear.panelStats?.[key] ?? ''} onChange={event=>{
         const input=event.currentTarget;
         if(input.validity.badInput||input.value!==''&&(!Number.isFinite(input.valueAsNumber)||input.valueAsNumber<0))return;
         onChange({...gear,panelStats:{...gear.panelStats,[key]:input.value===''?undefined:input.valueAsNumber}});
        }}/>
      </label>)}
     </div>
    </details>
     <p className="loadout-effects">基礎包含已輸入的詞綴。缺少的難度或技能詞綴可能影響試算。</p>
     {result?.partial&&<p className="loadout-effects">部分詞綴尚未計入。</p>}
     {item.gender&&<p className="loadout-effects">限{item.gender==='m'?'男性':'女性'}</p>}
     {result?.version?.enhancedChapter===4&&<p className="loadout-effects">第四章強化版的取得方式待確認。</p>}
     {!!result?.effects.length&&<details className="loadout-gear-panel">
      <summary>裝備效果明細</summary>
      <ul className="loadout-gear-effects">{result.effects.map((effect,index)=><li key={index}>{effect.replace(/^(ATK|MATK) \+(\d+(?:\.\d+)?)$/,(_,label,value)=>label+' +'+formatValue(Number(value)))}</li>)}</ul>
     </details>}
    </>}
   </div>
   {catalog}
  </div>
 </section>;
}
