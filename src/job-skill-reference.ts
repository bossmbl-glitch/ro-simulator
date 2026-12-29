import type {Skill,SkillCatalog,SkillJob} from './skills.ts';
import {currentJobId} from './retired-jobs.ts';

export type JobSkillReference = {job:SkillJob;entries:{id:string;skill:Skill|null}[]}[];
/** Registry ancestry, not the encyclopedia's terminal career route; never infer learned
 * skills, future promotions, or damage from the catalog. */
export function jobSkillReference(catalog:SkillCatalog,requestedJob:string):JobSkillReference|null {
 if(catalog.server!=='hans'||catalog.schemaVersion!==1)return null;
 const jobs=new Map(catalog.jobs.map(job=>[job.id,job])),skills=new Map(catalog.skills.map(skill=>[skill.id,skill]));
 if(jobs.size!==catalog.jobs.length||skills.size!==catalog.skills.length)return null;
 const jobId=currentJobId(requestedJob);
 if(!jobs.has(jobId))return null;
 const chain:SkillJob[]=[];const seen=new Set<string>();
 let job=jobs.get(jobId);
 while(job){
  if(seen.has(job.id))return null;
  seen.add(job.id);chain.unshift(job);
  if(!job.base)break;
  job=jobs.get(job.base);
  if(!job)return null;
 }
 const listed=new Set<string>();
 return chain.map(job=>({job,entries:job.skills.flatMap(id=>{
  if(listed.has(id))return [];
  listed.add(id);return [{id,skill:skills.get(id)??null}];
 })}));
}

/** Exact catalog reference only; do not treat missing fields as numeric zero or
 * use a different skill's parameters. This record is never a learned skill. */
export function referenceSkillFields(id:string,skill:Skill|null,sourceVersion:unknown){
 const version=typeof sourceVersion==='string'&&sourceVersion.trim()?sourceVersion:null;
 const valid=version!==null&&skill?.id===id;
 const numeric=(x:unknown)=>typeof x==='number'&&Number.isFinite(x)&&x>=0?x:null;
 return {version:valid?version:null,baseDamage:valid?numeric(skill?.baseDamage):null,
  cooldown:valid?numeric(skill?.cooldown):null,
  upgradeDescription:valid&&typeof skill?.upgradeDescription==='string'&&skill.upgradeDescription.trim()?skill.upgradeDescription:null};
}
export function unmatchedSkillIds(groups:JobSkillReference,ids:Iterable<string>){
 const matched=new Set(groups.flatMap(group=>group.entries.filter(entry=>entry.skill?.id===entry.id).map(entry=>entry.id)));
 return [...ids].filter(id=>!matched.has(id));
}
