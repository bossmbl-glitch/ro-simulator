import data from './data/skill-condition-classification.json' with {type:'json'};
import type {SkillCatalog} from './skills.ts';
import {jobSkillReference} from './job-skill-reference.ts';
export const skillConditionAudit=data.summary;
const byId=new Map(data.rows.map(row=>[row.skillId,row]));
export function skillConditionSummary(catalog:SkillCatalog,job:string,skill:string){
 if(catalog.server!=='hans'||catalog.schemaVersion!==1||catalog.source.sha256!==data.source.skillSourceSha256||catalog.source.version!==data.source.actualSkillSourceVersion)return null;
 const row=byId.get(skill);if(!row)return null;
 const matches=jobSkillReference(catalog,job)?.flatMap(g=>g.entries.filter(e=>g.job.id===row.ownerJobId&&e.id===skill&&e.skill?.id===skill).map(e=>e.skill!))??[];
 if(matches.length!==1||(matches[0].baseDamage??null)!==row.archiveBaseDamage||matches[0].cooldown!==row.cooldownSeconds)return null;
 return row;
}
