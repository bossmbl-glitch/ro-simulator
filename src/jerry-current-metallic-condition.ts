import type {SkillCatalog} from './skills.ts';
import {jerryCurrentAdditionalDamageSkill} from './jerry-current-additional-damage-skills.ts';

/** Exact archived description confirms stunned target +50%. The two-pulse
 * description does not establish damage allocation; preserve the existing
 * nominal base reference only, never multiply by two or infer uptime. */
export function jerryMetallicCondition(catalog:SkillCatalog,job:string,stunned:unknown){
 if(typeof stunned!=='boolean')return null;
 const ref=jerryCurrentAdditionalDamageSkill(catalog,job,'metallic_sound');
 if(!ref)return null;
 const multiplier=stunned?1.5:1;
 const notes='舊圖鑑記載暈眩目標傷害 +50%。只比較已確認條件的既有單一基礎估算；兩段實際傷害分配、命中與暈眩覆蓋率尚未驗證。';
 return {rawBase:ref.base,multiplier,descriptor:{...ref,base:ref.base*multiplier,notes},notes,dps:null};
}
