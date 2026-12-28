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
