import data from './data/old-client-all-skill-facts.json' with {type:'json'};
import type {SkillCatalog} from './skills.ts';
import {jobSkillReference} from './job-skill-reference.ts';
const byId=new Map(data.rows.map(r=>[r.id,r]));
export const exactOldSkillCounts=data.counts;
const powerMap={'melee':'melee','ranged':'ranged','magic':'magic','hybrid*(1+hybridDmg)':'hybrid','max(melee,magic)':'max-melee-magic','max(melee,ranged,magic)':'max-all','max(melee,ranged)':'max-melee-ranged'} as const;
export function exactOldSkillFact(catalog:SkillCatalog,job:string,skill:string){
 if(catalog.server!=='hans'||catalog.schemaVersion!==1||catalog.source?.version!==data.source.version||catalog.source.sha256!==data.source.sha256)return null;
 const row=byId.get(skill);if(!row)return null;
 const matches=jobSkillReference(catalog,job)?.flatMap(g=>g.entries.filter(e=>g.job.id===row.owner&&e.id===skill&&e.skill?.id===skill).map(e=>e.skill!))??[];
 if(matches.length!==1||(matches[0].baseDamage??null)!==row.sourceBase)return null;
 const power=row.power&&Object.hasOwn(powerMap,row.power)?powerMap[row.power as keyof typeof powerMap]:null;
 const descriptor=power&&typeof row.normalizedBase==='number'&&row.normalizedBase>0?{version:'0.28.31' as const,soulSha:data.source.sha256,skill,owner:row.owner,prePowerComponent:row.normalizedBase,powerSelection:power,area:row.area}:null;
 return {...row,descriptor};
}
