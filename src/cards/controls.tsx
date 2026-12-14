import {ChevronDown} from 'lucide-react';
import type {ReactNode} from 'react';
import type {Card,LapRules} from '../types';
import {gsRepresentativeJob,gsScalingForJob,GS_SCALING_LABELS} from '../laps';

export const CARD_SLOTS:Record<string,string>={weapon:'武器',armor:'盔甲',shield:'盾牌',garment:'披肩',shoes:'鞋子',accessory:'飾品',headgear:'頭飾'};
export const cardSlot=(card:Card)=>CARD_SLOTS[card.equipSlot||'']||card.equipSlot||'部位未確認';

export function CatalogSelect({label,value,options,onChange}:{
 label:string;value:string;options:ReadonlyArray<readonly [string,string]>;onChange:(value:string)=>void;
}){
 return <label className="catalog-select"><span>{label}</span><select aria-label={label} value={value} onChange={event=>onChange(event.target.value)}>
  {options.map(([id,name])=><option key={id} value={id}>{name}</option>)}
 </select><ChevronDown aria-hidden="true" size={16}/></label>;
}

export function Chip({active,children,onClick}:{active:boolean;children:ReactNode;onClick:()=>void}){
 return <button type="button" className={'chip '+(active?'selected':'')} aria-pressed={active} onClick={onClick}>{children}</button>;
}

export function GsClassPicker({rules,gsJob,onChange}:{rules:LapRules;gsJob:string;onChange:(job:string)=>void}){
 const selected=gsScalingForJob(rules,gsJob);
 return <div className="gs-class-picker" role="group" aria-label="GS 計算類型">
  <span className="gs-class-label">GS 計算類型</span>
  <div className="gs-class-options">{GS_SCALING_LABELS.map(({id,label})=>{
   const representative=gsRepresentativeJob(rules,id);
   return representative&&<button type="button" key={id} className={'gs-class-choice'+(selected===id?' selected':'')}
    aria-pressed={selected===id} onClick={()=>onChange(representative)}>{label}</button>;
  })}</div>
  {!selected&&<small className="gs-unknown">請重新選擇計算類型。</small>}
 </div>;
}
