import {localizedSkillName} from './skills';
import {selectableDummySkills,type SkillLinkRow} from './current-dummy-skill';
import './dummy-observed-skill.css';

type SkillPickerProps={rows:readonly SkillLinkRow[];skill:string;onSkill:(id:string)=>void;label?:string;allowSelectedBlocked?:boolean;placeholder?:string};
/** The role simulation has one native, accessible picker. Diagnostic evidence
 * belongs in the result details, not in option labels. */
export function DummyReadableSkillPicker({rows,skill,onSkill,label='目前角色技能',allowSelectedBlocked=false,placeholder='選擇技能'}:SkillPickerProps){
 const active=selectableDummySkills(rows);
 return <div className="dummy-readable-skill-picker">
  <div className="dummy-readable-skill-control">
   <label>{label}<select aria-label={label} value={skill} onChange={e=>onSkill(e.target.value)}>
    <option value="">{placeholder}</option>
    {active.map(row=><option key={row.id} value={row.id} disabled={row.blocked&&!(allowSelectedBlocked&&row.id===skill)}>{localizedSkillName(row.skill!)}</option>)}
   </select></label>
  </div>
 </div>;
}
