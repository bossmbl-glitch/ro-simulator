import type {SkillCatalog} from './skills.ts';
import {jobSkillReference} from './job-skill-reference.ts';
import {hansSkillComponent} from './hans-skill-components.ts';
import preview from './data/hans-20261229-skill-components.json' with {type:'json'};
import {hunterSkillRegistration} from './hunter-skill-model.ts';
import {magicSkillModelReference} from './magic-skill-model-reference.ts';
import {meleeSkillReference} from './melee-skill-model-reference.ts';
import {rangedSpecialSkillReference} from './ranged-special-skill-reference.ts';

export function allJobSkillReference(catalog:SkillCatalog,job:string,skillId:string,level:unknown){
 const registered=jobSkillReference(catalog,job)?.flatMap(g=>g.entries.filter(e=>e.id===skillId&&e.skill).map(e=>({job:g.job.id,skill:e.skill!})));
 if(!registered||registered.length!==1)return null;
 const {job:owner,skill}=registered[0],catalogSha=catalog.source.sha256;
 const hunter=hunterSkillRegistration({job:owner,skill:skillId,level,sourceSha:preview.source.sha256,catalogSha});
 const ranged=rangedSpecialSkillReference(catalog,job,skillId,level);
 const magic=magicSkillModelReference(catalog,job,skillId,level);
 const melee=meleeSkillReference(skillId,catalogSha,level);
 const common=hansSkillComponent(skillId,catalogSha,level);
 const base=hunter?.base??common?.component?.base??null;
 const event=magic?.catalog.pattern??ranged?.catalog.pattern??melee?.eventReference??null;
 const support=hunter?.kind==='support'||magic?.classification==='support'||ranged?.classification==='support'||skill.tags.includes('passive')||melee?.kind==='support-or-trigger';
 return {owner,skillId,base,cooldown:hunter?.cooldown??common?.cooldown??null,event,
  baseSource:base===null?null:'HANS 2026-12-29 登錄資料（非最終傷害）',
  eventSource:event?catalog.source.version??null:null,support,
  completeModel:job==='guillotine_cross'&&skillId==='rolling_cutter',
  fullDamage:null as null};
}
