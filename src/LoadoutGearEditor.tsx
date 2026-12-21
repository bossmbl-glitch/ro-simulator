import {useState} from 'react';
import type {Equipment,Stage} from './types';
import {equipmentVersionOptions} from './tier';
import {gearVersionKey,gearVersionLabel} from './equipment-difficulty';
import {EQUIPMENT_QUALITIES,gearRecord,type OneHandGrip} from './equipment-stats';
import {evaluateLoadoutGear,canRefineEquipment,loadoutGearVersions,type LoadoutGear} from './loadout-equipment';
import {MAX_STARS,REFINE_STEPS} from './equipment-upgrade';
import {entryMatches} from './search';
import type {GsClass} from './equipment-gs';

type Props = {
 label:string; choices:Equipment[]; gear?:LoadoutGear; item?:Equipment; stages:Map<string,Stage>;
 job:GsClass; grip:OneHandGrip; onChange:(next:LoadoutGear|undefined)=>void;
};
const levels = (max:number,prefix:string) => Array.from({length:max+1},(_,index)=>
 <option value={index} key={index}>{prefix}{index}</option>);

export function LoadoutGearEditor({label,choices,gear,item,stages,job,grip,onChange}:Props) {
 const [query,setQuery]=useState('');
 const versions=item ? loadoutGearVersions(item,stages) : [];
 const result=item && gear ? evaluateLoadoutGear(item,gear,stages,job,grip) : null;
 const matches=choices.filter(option=>option.id===item?.id || entryMatches(option,query,'all'));
 const choose=(id:string)=>{
  const selected=choices.find(option=>String(option.id)===id);
  if(!selected){onChange(undefined);return;}
  const version=equipmentVersionOptions(selected,stages).at(-1);
  onChange({itemId:selected.id,version:version ? gearVersionKey(version) : '',quality:4,refine:0,stars:0,affixes:[]});
 };
 return <section className="loadout-section loadout-gear-editor" aria-label={label+'設定'}>
  <h3>{label}{item && ' · '+item.name}</h3>
  <div className="loadout-fields">
   <label>搜尋裝備<input type="search" value={query} onChange={event=>setQuery(event.currentTarget.value)}/></label>
   <label>裝備名稱<select aria-label="裝備名稱" value={item?.id ?? ''} onChange={event=>choose(event.currentTarget.value)}>
    <option value="">未裝備</option>
    {item&&!matches.some(option=>option.id===item.id)&&<option value={item.id}>{item.name}（目前職業不可選）</option>}
    {matches.map(option=><option key={option.id} value={option.id}>{option.name}</option>)}
   </select></label>
  </div>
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
   <label className="loadout-backup">強化前詞綴（每行一條）
    <textarea rows={3} value={gear.affixes.join('\n')} placeholder={'STR +8\n傷害 +12%'}
     onChange={event=>onChange({...gear,actualGs:undefined,affixes:event.currentTarget.value.split('\n')})}/>
   </label>
   <p className="loadout-effects">預估裝備 GS <strong>{result?.gearGs ?? '待確認'}</strong>
    {result?.partial&&'（部分詞綴尚未計入）'}{item.gender&&' · 限'+(item.gender==='m'?'男性':'女性')}</p>
   {result?.version?.enhancedChapter===4&&<p className="loadout-effects">第四章強化版的取得方式待確認。</p>}
   {!!result?.effects.length&&<ul className="loadout-gear-effects">{result.effects.map((effect,index)=><li key={index}>{effect}</li>)}</ul>}
  </>}
 </section>;
}
