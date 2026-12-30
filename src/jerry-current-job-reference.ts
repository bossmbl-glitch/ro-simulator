import type {SkillCatalog} from './skills.ts';
import {jerryCurrentHunterReference} from './jerry-current-physical-reference.ts';
import {jerryCurrentMagicReference} from './jerry-current-magic-reference.ts';
import {jerryCurrentMeleeReference} from './jerry-current-melee-reference.ts';
import {jerryCurrentSpecialReference} from './jerry-current-special-reference.ts';
import {jerryCurrentAdditionalDamageSkill} from './jerry-current-additional-damage-skills.ts';
import type {JerryCurrentDescriptor} from './jerry-current-hit.ts';
import {jobSkillReference} from './job-skill-reference.ts';

export function jerryCurrentJobReference(catalog:SkillCatalog,job:string,skill:string):JerryCurrentDescriptor|null{
 const results=[jerryCurrentHunterReference(catalog,job,skill),jerryCurrentMagicReference(catalog,job,skill),
  jerryCurrentMeleeReference(catalog,job,skill),jerryCurrentSpecialReference(catalog,job,skill),jerryCurrentAdditionalDamageSkill(catalog,job,skill)].filter((r):r is JerryCurrentDescriptor=>r!==null);
 if(!results.length)return isolatedLegacyBase(catalog,job,skill);
 const first=results[0];
 if(results.some(r=>r.base!==first.base||r.kind!==first.kind||r.sourceVersion!==first.sourceVersion))return null;
 return first;
}

// These are base-only reference estimates when the archived catalog does not
// identify the exact runtime power selector or complete conditional bonus.
// Explicitly disclose the assumption; never import the newer HANS max-power
// rule into JERRY, nor infer the number of learned job categories.
function isolatedLegacyBase(catalog:SkillCatalog,job:string,skill:string):JerryCurrentDescriptor|null{
 if(catalog.source.sha256!=='111e988304356175eb7f1e45e7903b2ff90e9162b23f264e687796612e77178c'||catalog.source.version!=='0.28.31')return null;
 const allowed:Readonly<Record<string,{owner:string;base:number;notes:string}>>={
  tornado_kick:{owner:'taekwon',base:31,notes:'舊圖鑑旋轉踢擊，先用角色近戰威力作基礎參考；實際選取威力方式未核。'},
  heel_drop:{owner:'taekwon',base:180,notes:'舊圖鑑腳跟踢擊，先用近戰威力作基礎參考；不計暈眩或未知威力選取。'},
  roundhouse:{owner:'taekwon',base:29,notes:'舊圖鑑迴旋踢擊，先用近戰威力作基礎參考；實際選取威力方式未核。'},
  sn_breakthrough:{owner:'super_novice',base:300,notes:'舊圖鑑近戰基礎傷害300；每類已學一轉技能 +8%（最多6類）須核對實際學習，未納入基礎估算。'}
 };
 const row=allowed[skill];if(!row)return null;
 const match=jobSkillReference(catalog,job)?.flatMap(g=>g.entries.filter(e=>g.job.id===row.owner&&e.id===skill&&e.skill?.baseDamage===row.base));
 if(match?.length!==1)return null;
 return {kind:'melee',base:row.base,sourceVersion:'0.28.31',notes:row.notes};
}
