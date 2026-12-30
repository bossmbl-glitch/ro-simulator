import {localizedSkillName} from './skills';
import {selectableDummySkills,type SkillLinkRow} from './current-dummy-skill';
import './dummy-observed-skill.css';

type SkillPickerProps={rows:readonly SkillLinkRow[];skill:string;onSkill:(id:string)=>void;label?:string;allowSelectedBlocked?:boolean;placeholder?:string};
const privateCurrent=import.meta.env.VITE_JERRY_PRIVATE_SITE==='1';
const statuses=[
 {id:'learned',symbol:'✓',label:'已選學習'},
 {id:'pending',symbol:'',label:privateCurrent?'其他技能':'其他可試算技能'},
 {id:'unlearned',symbol:'○',label:'未選學習'},
 {id:'conflict',symbol:'!',label:'配點不一致'},
] as const;
function statusOf(row:SkillLinkRow):typeof statuses[number]['id']{
 if(row.learning==='conflict')return 'conflict';
 if(row.blocked||row.learning==='not-selected')return 'unlearned';
 return row.learning==='selected'?'learned':'pending';
}
/** The native picker retains keyboard, touch and screen-reader operation. Status
 * symbols and labelled groups work even where OS option colors are overridden. */
export function DummyReadableSkillPicker({rows,skill,onSkill,label='目前角色技能',allowSelectedBlocked=false,placeholder='選擇技能'}:SkillPickerProps){
 const active=selectableDummySkills(rows);
 const current=active.find(row=>row.id===skill);
 const selected=current?statuses.find(s=>s.id===statusOf(current)):undefined;
 return <div className="dummy-readable-skill-picker">
  <div className="dummy-readable-skill-control">
   <label>
    <span className="dummy-skill-label">{label}{selected&&<span className="dummy-skill-status" data-skill-status={selected.id} aria-hidden="true">{selected.symbol?selected.symbol+' ':''}{selected.id==='pending'?(privateCurrent?'可查看資料':'可試算'):selected.label}</span>}</span>
    <select aria-label={label} data-skill-status={selected?.id} value={skill} onChange={e=>onSkill(e.target.value)}>
     <option value="">{placeholder}</option>
     {statuses.map(status=>{
      const group=active.filter(row=>statusOf(row)===status.id);
      if(!group.length)return null;
      return <optgroup key={status.id} label={status.label} data-skill-status={status.id}>
       {group.map(row=><option key={row.id} value={row.id} data-skill-status={status.id} disabled={row.blocked&&!(allowSelectedBlocked&&row.id===skill)}>{status.symbol?status.symbol+' ':''}{localizedSkillName(row.skill!)}</option>)}
      </optgroup>;
     })}
    </select>
   </label>
   {selected&&<span className="dummy-skill-status-accessible" role="status">{selected.label}</span>}
  </div>
 </div>;
}
