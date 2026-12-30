import type {SkillCatalog} from './skills.ts';
import {jobSkillReference} from './job-skill-reference.ts';
import type {JerryCurrentDescriptor} from './jerry-current-hit.ts';
export const exactSkillClientSha='111e988304356175eb7f1e45e7903b2ff90e9162b23f264e687796612e77178c';
export const exactSkillClientUrl='https://ro.hans-webgametw.com/build/soul_linker-DllBVIRO.hz85ee6d4c.js';
type Row={owner:string;kind:JerryCurrentDescriptor['kind'];raw:number;rawCd:number|null;cd:number;scale:number;offset:number;registered:number|null;event:string};
const mage=(raw:number,rawCd:number,cd:number,scale:number,offset:number,registered:number|null,event:string):Row=>({owner:'mage',kind:'magic',raw,rawCd,cd,scale,offset,registered,event});
// Same SHA as the archived skill catalog. Distinguish constructor component,
// wrapper-normalized cooldown/scale and observed end-result, never mix versions.
const rows:Readonly<Record<string,Row>>={
 lightning:mage(41.382,2.2,7,1.5,3405346,null,'一個隨機目標，延遲 0.55 秒；每次落雷為一筆。'),
 firebolt:mage(39.51,1.3,6,1.5,3404336,null,'最近目標，一發；延遲 0.45 秒。'),
 coldbolt:mage(34.2,1.6,6,1.5,3404761,null,'兩個最近目標，各一發；緩速／凍結條件另計。'),
 soul_strike:mage(18.63,1.7,3.5,Math.sqrt(3.5/1.7),3405788,null,'一個最近目標，三道；不死系倍率、靈魂追加條件另計。'),
 napalm:mage(36,1.2,6,1.5,3406336,null,'主擊及附近敵人的濺射，濺射另計。'),
 fire_wall:mage(14.49,5,14,1.5,3406699,null,'每次火牆接觸傷害；不能假設所有格及所有跳數都命中。'),
 frost_diver:mage(36,2.4,7,1.5,3407426,20,'最近目標；接觸、冰凍、首領限制另計。'),
 sight:{owner:'mage',kind:'magic',raw:17.71,rawCd:null,cd:14,scale:1,offset:3408142,registered:null,event:'兩個環繞火球，8 秒；實際接觸次數另計。'},
 thunderstorm:mage(93.15,5,12,1.5,3408775,null,'雷暴七次名義脈衝，不假定每次均命中。'),
 throw_stone:{owner:'thief',kind:'melee',raw:24,rawCd:2.5,cd:6,scale:1.5,offset:3429641,registered:24,event:'一顆石頭，單一目標命中；碎裂與彈跳另外計算。'},
};
export function sameSourceSkillComponent(catalog:SkillCatalog,job:string,skill:string){
 if(catalog.server!=='hans'||catalog.schemaVersion!==1||catalog.source?.version!=='0.28.31'||catalog.source.sha256!==exactSkillClientSha||!Object.hasOwn(rows,skill))return null;
 const row=rows[skill],matches=jobSkillReference(catalog,job)?.flatMap(g=>g.entries.filter(e=>g.job.id===row.owner&&e.id===skill&&e.skill?.id===skill).map(e=>e.skill!))??[];
 if(matches.length!==1||matches[0].baseDamage!==row.registered||(row.rawCd!==null&&matches[0].cooldown!==row.rawCd))return null;
 // The raw imported base may be absent or incomplete, but its identity is exact.
 // Do not imply the old client is the live server or treat all scheduled hits as landed.
 const base=row.raw*row.scale;
 const descriptor:JerryCurrentDescriptor={kind:row.kind,base,sourceVersion:'0.28.31',notes:'同一來源的技能程式登錄。'+row.event+' 單次分量，不含完整實戰乘區。'};
 return {...row,base,descriptor,sourceSHA:exactSkillClientSha,actualDamage:null,dps:null};
}
