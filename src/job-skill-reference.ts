import type {Skill,SkillCatalog,SkillJob} from './skills.ts';
import {currentJobId} from './retired-jobs.ts';
import {decodeCareer,jobLineage,talentList,type TalentCatalog,type TalentJob} from './talents.ts';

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

export type TalentSkillNodeLink={jobId:string;nodeId:string;label:string;skillId:string|null};
/** A learning node is not a game skill level. Use the talent job's explicit
 * skill registry and exact icon/name back-reference to the official skill catalog.
 * Require unique identities and the skill's explicit job registration. */
export function talentSkillNodeLinks(catalog:SkillCatalog,talentJob:TalentJob):TalentSkillNodeLink[]{
 const job=catalog.jobs.filter(entry=>entry.id===talentJob.job);
 const nodes=talentList(talentJob).filter(node=>node.learn);
 return nodes.map(node=>{
  const refs=(talentJob.skills??[]).filter(ref=>!!node.icon&&ref.icon===node.icon);
  const matches=refs.flatMap(ref=>{
   const skills=catalog.skills.filter(s=>s.id===ref.id);
   const s=skills[0];
   return skills.length===1&&s.icon===node.icon&&!!node.originalName&&[s.name,s.originalName].includes(node.originalName)&&
    job.length===1&&job[0].skills.filter(id=>id===s.id).length===1?[s.id]:[];
  });
  return {jobId:talentJob.job,nodeId:node.id,label:node.name,skillId:matches.length===1&&nodes.filter(n=>n.id===node.id).length===1?matches[0]:null};
 });
}
export type TalentSkillPathLink={jobId:string;nodeId:string;skillId:string|null;path:string;label:string;summary:string};
/** The audited rank-three extractor explicitly assigns s1a/s1b to s1 and
 * s2a/s2b to s2 within the same branch. Do not infer from localized names,
 * generic passives, or anything outside the registered node structure. */
export function talentSkillPathLinks(catalog:SkillCatalog,job:TalentJob):TalentSkillPathLink[]{
 if(job.rank!==3)return [];
 const linked=talentSkillNodeLinks(catalog,job);
 return job.branches.flatMap(branch=>branch.talents.filter(node=>!!node.path).map(node=>{
  const path=node.path!,prefix=job.job+'.'+branch.id+'.';
  const target=/^s[12][ab]$/.test(path)&&node.id.startsWith(prefix+path)&&/^(?:[1-4]|f)$/.test(node.id.slice((prefix+path).length))?prefix+path.slice(0,2):null;
  const skill=target&&branch.talents.filter(n=>n.learn&&n.id===target).length===1?linked.filter(n=>n.nodeId===target):[];
  return {jobId:job.job,nodeId:node.id,skillId:skill.length===1?skill[0].skillId:null,path,label:node.name,summary:node.officialDesc??node.summary??'效果待核'};
 }));
}
export type RoleTalentSkillLink=TalentSkillNodeLink&{state:'selected'|'not-selected'|'unrecorded'|'unknown';rank:number|null;
 selectedPaths:ReadonlyArray<TalentSkillPathLink&{rank:number}>};
export function roleTalentSkillLinks(catalog:SkillCatalog,talents:TalentCatalog,requested:string,packed:string):{rows:RoleTalentSkillLink[];unlinkedPaths:TalentSkillPathLink[];problem:string|null}{
 const jobId=currentJobId(requested),chosen=talents.jobs.filter(j=>j.job===jobId);
 if(catalog.server!=='hans'||catalog.schemaVersion!==1||talents.server!=='hans'||chosen.length!==1||new Set(talents.jobs.map(j=>j.job)).size!==talents.jobs.length)return {rows:[],unlinkedPaths:[],problem:'職業天賦資料待核'};
 let chain:TalentJob[];
 try{chain=jobLineage(talents,chosen[0]);if(chain[0]?.base)throw Error('missing parent');}catch{return {rows:[],unlinkedPaths:[],problem:'職業天賦路線待核'};}
 const entries=chain.flatMap(job=>talentSkillNodeLinks(catalog,job));
 const decoded=packed?decodeCareer(talents,packed):null;
 const ids=new Set(chain.map(job=>job.job));
 const career=decoded?.career;
 const valid=career&&!decoded?.error&&career.jobs.includes(jobId)&&career.jobs.every(id=>ids.has(id));
 const paths=chain.flatMap(job=>talentSkillPathLinks(catalog,job));
 const rows=entries.map((e):RoleTalentSkillLink=>{
  if(!e.skillId)return {...e,state:'unknown',rank:null,selectedPaths:[]};
  if(!packed)return {...e,state:'unrecorded',rank:null,selectedPaths:[]};
  if(!valid||!career.jobs.includes(e.jobId))return {...e,state:'unknown',rank:null,selectedPaths:[]};
  const rank=career.builds[e.jobId]?.[e.nodeId]??0;
  const selectedPaths=paths.filter(path=>path.skillId===e.skillId&&path.jobId===e.jobId).flatMap(path=>{const rank=career.builds[e.jobId]?.[path.nodeId]??0;return rank?[{...path,rank}]:[]});
  return {...e,state:rank>0?'selected':'not-selected',rank,selectedPaths};
 });
 return {rows,unlinkedPaths:paths.filter(path=>!path.skillId),problem:packed&&!valid?'已保存天賦配點無法核對此職業；不推定學習狀態':null};
}

/** First-rank registered skills have no learning node in the archived
 * career tree. For a promoted role with a verified saved lineage, expose
 * exact matching basic registrations as a MODEL availability assumption.
 * This is not an observed skill bar, current game receipt or learned level. */
export function promotedBasicSkillCandidates(catalog:SkillCatalog,talents:TalentCatalog|null,requested:string,packed:string){
 if(!talents||!packed)return [];
 const groups=jobSkillReference(catalog,requested);
 if(!groups||groups.length<2)return [];
 const base=groups[0],job=talents.jobs.find(j=>j.job===base.job.id);
 if(base.job.rank!==1||!job||job.rank!==1||talentList(job).some(n=>n.learn))return [];
 const decoded=decodeCareer(talents,packed),career=decoded.career;
 if(decoded.error||!career||!career.jobs.includes(requested)||!career.jobs.includes(job.job))return [];
 return base.entries.flatMap(({id,skill})=>{
  const refs=job.skills?.filter(r=>r.id===id&&r.icon===skill?.icon)??[];
  return skill?.sourceType==='basic'&&refs.length===1?[id]:[];
 });
}
