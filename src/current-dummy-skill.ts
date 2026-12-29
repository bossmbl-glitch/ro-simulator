import {jobSkillReference,roleTalentSkillLinks} from './job-skill-reference.ts';
import {hansSkillComponent} from './hans-skill-components.ts';
import {skillBonusRows,type GearSkillBonus} from './job-skill-bonuses.ts';
import type {SkillCatalog,Skill} from './skills.ts';
import type {TalentCatalog} from './talents.ts';
import type {loadoutTalentEffects} from './loadout-talents.ts';

export type Learning='selected'|'not-selected'|'unrecorded'|'unknown'|'conflict';
export type SkillLinkRow={id:string;skill:Skill|null;jobId:string;learning:Learning;level:number|undefined;passive:boolean;blocked:boolean;
 model:'cutter'|'measured'|'passive'|'unknown';bonus:ReturnType<typeof skillBonusRows> extends Map<string,infer R>?R|undefined:never;
 component:ReturnType<typeof hansSkillComponent>;paths:ReturnType<typeof roleTalentSkillLinks>['rows'][number]['selectedPaths']};
/** Preserve explicit unlearned vs unknown. A level is a hand-entered observation,
 * not proof of a live game skill. No numeric HANS base component is converted to damage. */
export function currentDummySkills(catalog:SkillCatalog,job:string,talents:TalentCatalog|null,packed:string,levels:Readonly<Record<string,number>>,gear:readonly GearSkillBonus[],effects:ReturnType<typeof loadoutTalentEffects>){
 const groups=jobSkillReference(catalog,job);
 const links=talents?roleTalentSkillLinks(catalog,talents,job,packed):null;
 const bonuses=skillBonusRows(gear,effects.applied);
 if(!groups)return {rows:[] as SkillLinkRow[],problem:'職業／技能圖鑑無法核對'};
 const rows=groups.flatMap(g=>g.entries.map(({id,skill}):SkillLinkRow=>{
  const exact=links?.rows.filter(r=>r.skillId===id)??[];
  const states=[...new Set(exact.map(r=>r.state))];
  let learning:Learning=states.length===1?states[0]:states.length?'unknown':packed?'unknown':'unrecorded';
  const level=levels[id];
  if(level===0&&learning==='selected'||level!==undefined&&level>0&&learning==='not-selected')learning='conflict';
  const blocked=learning==='not-selected'||learning==='conflict'||level===0;
  const passive=!!skill?.tags.includes('passive');
  return {id,skill,jobId:g.job.id,learning,level,passive,blocked,model:!skill?'unknown':passive?'passive':job==='guillotine_cross'&&id==='rolling_cutter'?'cutter':'measured',
   bonus:bonuses.get(id),component:skill?hansSkillComponent(id,catalog.source?.sha256,level):null,paths:exact.flatMap(r=>r.selectedPaths)};
 }));
 return {rows,problem:effects.error??links?.problem??(packed&&!talents?'天賦配點正在載入／待核':null)};
}
export const learningLabel=(row:SkillLinkRow)=>row.learning==='conflict'?'等級與天賦矛盾':row.level===0?'手填等級 0（未學調查）':row.learning==='selected'?'已選天賦學習節點':row.learning==='not-selected'?'未選天賦學習節點':row.learning==='unrecorded'?'未保存學習配點':'學習狀態待核';
export function selectableDummySkills(rows:readonly SkillLinkRow[]){
 return rows.filter(r=>r.skill&&!r.passive).sort((a,b)=>Number(a.blocked)-Number(b.blocked)||Number(b.learning==='selected')-Number(a.learning==='selected'));
}
