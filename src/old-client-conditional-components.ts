import data from './data/old-client-conditional-components.json' with {type:'json'};
import type {SkillCatalog} from './skills.ts';
import {jobSkillReference} from './job-skill-reference.ts';
type Row=[string,string,number,number,string,[string,number][],string];
const rows=data.rows as Row[];
export const conditionalSourceCounts={all:rows.length,direct:rows.filter(r=>r[4]!=='status').length,status:rows.filter(r=>r[4]==='status').length};
export function conditionalSkillComponents(catalog:SkillCatalog,job:string,skill:string){
 if(catalog.server!=='hans'||catalog.schemaVersion!==1||catalog.source?.version!==data.version||catalog.source.sha256!==data.sourceSHA)return null;
 const r=rows.find(x=>x[0]===skill);if(!r)return null;
 const [id,owner,offset,cooldown,power,components,note]=r;
 const found=jobSkillReference(catalog,job)?.flatMap(g=>g.entries.filter(e=>g.job.id===owner&&e.id===id&&e.skill?.id===id))??[];
 if(found.length!==1)return null;
 return {id,owner,offset,cooldown,power,components:components.map(([label,base])=>({label,base})),note,actualDamage:null as null};
}
