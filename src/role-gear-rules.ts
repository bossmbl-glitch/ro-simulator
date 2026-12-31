import type {ReleaseBundle} from './game-release-data.ts';
import type {GearTierOption} from './tier.ts';
import type {Equipment} from './types.ts';
import {archivedRaidRawRoll,archivedSpecialGearTerms} from './current-equipment-versions.ts';
import {releaseEquipmentRules,releaseT11Sources} from './game-release-rules.ts';
import {raidGearDifficulty,gearVersionKey} from './equipment-difficulty.ts';
import {difficultyAffixOptions,difficultyAffixValue,gearRecord,type OneHandGrip} from './equipment-stats.ts';
export type LinkedGearRule={whole:number;extra:number|null;source:'raid'|'enhanced'|'t11';difficulty:number|null};
/** Same frozen rule rows used by EquipmentDifficulty: no override or duplicate hard-coded multipliers. */
export function linkedRoleGearRule(v:GearTierOption|undefined,bundle:ReleaseBundle|undefined):LinkedGearRule|null{
 if(!v||!bundle)return null;
 if(v.t11){const row=archivedSpecialGearTerms(bundle).find(r=>r.key===gearVersionKey(v));return row?{whole:row.whole,extra:row.affix,source:'t11',difficulty:null}:null;}
 if(v.observedT11){
  const key=v.observedT11;
  if(key==='obsgear:8:6'||key==='obsgear:10:4')return linkedRoleGearRule({tier:v.tier,raid:true,difficulty:key==='obsgear:8:6'?6:4,...(key==='obsgear:8:6'?{hell5:true as const}:{})},bundle);
  if(key==='obsgear:10:60')return linkedRoleGearRule({tier:10,raid:false,enhanced:true,enhancedChapter:60},bundle);
  const canonical=key==='obs11:11:1'?'gacha:11':key==='obs11:11:2'?'raid:11:6':key==='obs11:11:3'?'gacha:11:6':null;
  const row=canonical?archivedSpecialGearTerms(bundle).find(r=>r.key===canonical):null;
  return row?{whole:row.whole,extra:row.affix,source:'t11',difficulty:null}:null;
 }
 if(v.enhanced){const row=releaseT11Sources('0.38.0',bundle).find(r=>r.name==='T10・第五章／無際精良品');return row?{whole:row.whole,extra:row.extraAffix,source:'enhanced',difficulty:null}:null;}
 if(v.raid){if(!v.difficulty)return {whole:1,extra:null,source:'raid',difficulty:0};const d=v.hell5?6:v.difficulty;const row=releaseEquipmentRules('0.38.0',bundle).find(r=>r.name===(d===6?'地獄Ⅴ':raidGearDifficulty(d)?.name));return row?.whole!=null?{whole:row.whole,extra:row.affix,source:'raid',difficulty:d}:null;}
 return null;
}
export function linkedRoleDifficultyChoices(item:Equipment,v:GearTierOption|undefined,bundle:ReleaseBundle|undefined,grip:OneHandGrip){
 const rule=linkedRoleGearRule(v,bundle);if(!v||!bundle||!rule||rule.extra===null||rule.source==='t11'||!gearRecord(item))return [];
 const exemplar=raidGearDifficulty(5);if(!exemplar)return [];
 // Eligibility/list uses the same attribute categories as the normal picker. Raw reference matches difficulty-table values; never multiply whole a second time.
 const sourceRows=difficultyAffixOptions(item,{tier:v.tier,raid:true,difficulty:5},grip,1);
 return ['主屬性','攻擊','防禦'].map(label=>({label,choices:sourceRows.filter(x=>x.group===label).flatMap(x=>{
  const raw=rule.source==='raid'?archivedRaidRawRoll(v.tier,rule.difficulty!,x.key,bundle):difficultyAffixValue(x.key,v.tier,{...exemplar,affixMultiplier:rule.extra!,multiplier:1},1).rawValue;
  if(raw===null)return [];const unit=['crit','area','pierce','spd','flee'].includes(x.key)?'%':'';
  return [{key:x.key,name:x.name,value:String(Number((unit?raw*100:raw).toFixed(4))),unit}];
 })})).filter(group=>group.choices.length);
}
