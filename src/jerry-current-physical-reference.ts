import type {SkillCatalog} from './skills.ts';
import {jobSkillReference} from './job-skill-reference.ts';

const catalogSha='111e988304356175eb7f1e45e7903b2ff90e9162b23f264e687796612e77178c';
const catalogVersion='0.28.31';
type Entry={owner:'archer'|'hunter'|'ranger';base:number;notes:string};
/** Frozen Lv.1 data from JERRY's already-bundled skill catalogue.
 * Type is the physical/ranged catalogue description or explicit ranged
 * physical tag. The first-job registration lacks machine-readable tags:
 * use only the unambiguous arrow projectile skills, not arcane or burning
 * hybrid skills. This classifies a direct-component estimate, never a
 * statement of runtime damage, target count, crit permission, or complete DPS. */
const entries:Readonly<Record<string,Entry>>={
 arrow_shower:{owner:'archer',base:22,notes:'圖鑑的扇形箭矢基傷；既有說明有多輪，不推定同一目標實際命中數。'},
 arrow_rain:{owner:'archer',base:12.5,notes:'圖鑑的落地箭矢基傷；落點、範圍及命中數未建模。'},
 arrow_repel:{owner:'archer',base:60,notes:'圖鑑的貫穿箭矢基傷；不推定副目標數或擊退效果。'},
 retreat:{owner:'archer',base:20,notes:'圖鑑的後跳貫穿箭矢基傷；不計位移或免傷時段。'},
 beast_strafing:{owner:'hunter',base:75,notes:'物理投射物基傷；僅普通目標獨立命中，不加入首領或菁英額外倍率及雙箭命中數。'},
 phantasmic_arrow:{owner:'hunter',base:102,notes:'物理投射物的念屬性箭矢基傷；不計元素克制或多目標。'},
 arrow_storm:{owner:'ranger',base:23,notes:'物理區域箭雨基傷；不推定每段都命中同一目標。'},
 cluster_bomb:{owner:'ranger',base:92,notes:'遠程物理爆炸基傷；不計範圍、濺射及元素克制。'},
 aimed_bolt:{owner:'ranger',base:184,notes:'物理投射物基傷；僅普通未暈眩目標，不套入暈眩時傷害倍率。'},
};
export function jerryCurrentHunterReference(catalog:SkillCatalog,job:string,skill:string):
 {kind:'ranged';base:number;sourceVersion:string;notes:string}|null{
 if(catalog.source?.sha256!==catalogSha||catalog.source.version!==catalogVersion||
  !['archer','hunter','ranger'].includes(job)||!Object.hasOwn(entries,skill))return null;
 const row=entries[skill];
 const exact=jobSkillReference(catalog,job)?.flatMap(group=>group.entries.filter(entry=>entry.id===skill).map(entry=>({owner:group.job.id,skill:entry.skill})));
 if(exact?.length!==1||exact[0].owner!==row.owner||exact[0].skill?.baseDamage!==row.base)return null;
 return {kind:'ranged',base:row.base,sourceVersion:catalogVersion,notes:row.notes+' 依 JERRY 現行既有模型估算減傷前 Lv.1 單段基傷。'};
}
