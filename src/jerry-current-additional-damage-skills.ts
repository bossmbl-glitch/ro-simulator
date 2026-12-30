import type {SkillCatalog} from './skills.ts';
import type {JerryCurrentDescriptor} from './jerry-current-hit.ts';
import {jobSkillReference} from './job-skill-reference.ts';

const SHA='111e988304356175eb7f1e45e7903b2ff90e9162b23f264e687796612e77178c';
const rows:Readonly<Record<string,{owner:string;base:number;description:string;notes:string}>>={
 metallic_sound:{owner:'minstrel',base:170,description:'對視野內最強的敵人連打兩段金屬聲波；對暈眩中的敵人傷害 +50%。',notes:'遠程打擊／物理標籤，未暈眩普通命中的單一基礎參考；不假設兩段都命中或暈眩。'},
 hammer_of_god:{owner:'rebellion_rank3',base:1200,description:'一道巨大的雷砸在視野內最強的敵人身上：重創、周圍吃 40%、暈眩 1 秒。對被標記的敵人傷害 ×1.5。',notes:'遠程打擊／物理標籤，未標記主目標的單一基礎參考；不套標記倍率或副目標。'}
};
/** Exact archived descriptors only. Returns a nominal Lv1 normal-target base
 * reference, not a new damage formula, verified runtime power selector or DPS. */
export function jerryCurrentAdditionalDamageSkill(catalog:SkillCatalog,job:string,skill:string):JerryCurrentDescriptor|null{
 if(catalog.server!=='hans'||catalog.schemaVersion!==1||catalog.source?.sha256!==SHA||catalog.source.version!=='0.28.31'||!Object.hasOwn(rows,skill))return null;
 const expected=rows[skill];
 const matches=jobSkillReference(catalog,job)?.flatMap(g=>g.entries.flatMap(e=>g.job.id===expected.owner&&e.id===skill&&e.skill?.id===skill?[e.skill]:[]))??[];
 const [entry]=matches;
 if(matches.length!==1||entry.baseDamage!==expected.base||entry.description!==expected.description||entry.descriptionSource!=='hans-registered'||!entry.tags.includes('ranged_strike')||!entry.tags.includes('physical')||entry.tags.some(tag=>['melee','magic','hybrid','passive','heal'].includes(tag)))return null;
 return {kind:'ranged',base:expected.base,sourceVersion:'0.28.31',notes:'JERRY 舊圖鑑基礎參考：'+expected.notes+' 角色遠程威力為既有模型估算，非實測或完整 DPS。'};
}
