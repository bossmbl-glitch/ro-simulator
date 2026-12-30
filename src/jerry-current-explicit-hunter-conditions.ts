import type {SkillCatalog} from './skills.ts';
import {jobSkillReference} from './job-skill-reference.ts';

const source={version:'0.28.31',sha256:'111e988304356175eb7f1e45e7903b2ff90e9162b23f264e687796612e77178c',
 file:'public/data/skills.json',channel:'jerry-current-catalogue' as const};

type Scenario={target?:'normal'|'boss'|'elite';stunned?:boolean};
type Evidence={owner:'hunter'|'ranger';base:number|null;description:string};
const evidence:Readonly<Record<string,Evidence>>={
 beast_strafing:{owner:'hunter',base:75,description:'對附近最強的敵人射出兩支重箭：對頭目與菁英怪 +50% 傷害。'},
 aimed_bolt:{owner:'ranger',base:184,description:'射出一支重箭，貫穿 3 個敵人；對暈眩中的敵人傷害 ×2。'},
 blitz_beat:{owner:'hunter',base:null,description:'你的獵鷹對一名隨機敵人俯衝三次，同時傷及其周圍的敵人。'},
};
/** Conditional component facts already in JERRY's frozen catalogue. Never
 * infer a selected skill, a target hit, exact total damage, or per-cast DPS.
 * The caller must explicitly supply the applicable scenario, and must not
 * apply these factors if the same effect is already included in its basis. */
export function jerryCurrentExplicitHunterConditions(catalog:SkillCatalog,job:string,skill:string,scenario:Scenario){
 if(catalog.source?.sha256!==source.sha256||catalog.source.version!==source.version||
  !['hunter','ranger'].includes(job)||!Object.hasOwn(evidence,skill))return null;
 const expected=evidence[skill];
 const exact=jobSkillReference(catalog,job)?.flatMap(group=>group.entries.filter(entry=>entry.id===skill).map(entry=>({owner:group.job.id,skill:entry.skill})));
 if(exact?.length!==1||exact[0].owner!==expected.owner||!exact[0].skill||
  exact[0].skill.baseDamage!==expected.base||exact[0].skill.description!==expected.description)return null;
 if(skill==='beast_strafing'){
  const target=scenario.target;
  const applicable=target==='boss'||target==='elite'?true:target==='normal'?false:null;
  return {source,job,skill,base:expected.base,condition:'boss-or-elite' as const,applies:applicable,
   multiplier:applicable===null?null:applicable?1.5:1,declaredArrowCount:2,declaredDiveCount:null,
   notes:'圖鑑頭目／菁英加 50%；普通未加，未指定目標時待確認。兩支箭不等於保證同一目標命中兩次。'};
 }
 if(skill==='aimed_bolt'){
  const applicable=typeof scenario.stunned==='boolean'?scenario.stunned:null;
  return {source,job,skill,base:expected.base,condition:'target-stunned-before-hit' as const,applies:applicable,
   multiplier:applicable===null?null:applicable?2:1,declaredArrowCount:1,declaredDiveCount:null,
   notes:'暈眩目標 ×2；未暈眩不加，未指定狀態時待確認。貫穿三個敵人不等於同一目標命中三次。'};
 }
 return {source,job,skill,base:null,condition:'falcon-dives' as const,applies:null,multiplier:null,
  declaredArrowCount:null,declaredDiveCount:3,
  notes:'圖鑑只確認獵鷹俯衝三次；每擊基傷、周圍倍率及實際命中數未知，不計整招傷害。'};
}
