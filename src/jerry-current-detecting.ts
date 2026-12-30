import type {SkillCatalog} from './skills.ts';
import {jobSkillReference} from './job-skill-reference.ts';

const SHA='111e988304356175eb7f1e45e7903b2ff90e9162b23f264e687796612e77178c';
const DESCRIPTION='你的獵鷹標記視野內最強的 3 名敵人：6 秒內受到的傷害提高 20%。';

/** Exact archived source. This establishes the target-side condition, not
 * actual target selection, uptime, stacking or autonomous damage events. */
export function jerryDetectingReference(catalog:SkillCatalog,job:string){
 if(catalog.server!=='hans'||catalog.schemaVersion!==1||catalog.source?.sha256!==SHA||catalog.source.version!=='0.28.31')return null;
 const hunter=catalog.jobs.filter(j=>j.id==='hunter');
 if(hunter.length!==1||hunter[0].skills.filter(s=>s==='detecting').length!==1)return null;
 const matches=jobSkillReference(catalog,job)?.flatMap(g=>g.entries.filter(e=>g.job.id==='hunter'&&e.id==='detecting'&&e.skill).map(e=>e.skill!))??[];
 const [s]=matches;
 if(matches.length!==1||s.description!==DESCRIPTION||s.descriptionSource!=='hans-registered'||s.type!=='control'||s.cooldown!==15||s.baseDamage!==null)return null;
 return {kind:'target-mark' as const,targets:3,duration:6,cooldown:15,multiplier:1.2,sourceVersion:'0.28.31',directDamage:null,dps:null};
}
