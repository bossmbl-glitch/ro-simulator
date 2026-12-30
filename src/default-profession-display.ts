import {loadReleaseIndex,loadReleasePack} from './game-release-data.ts';
import {frozenJerryReference} from './jerry-reference-checkpoint.ts';
import type {SkillCatalog} from './skills.ts';
import type {TalentCatalog} from './talents.ts';
export const defaultProfessionDisplayEnabled=import.meta.env.VITE_JERRY_PRIVATE_SITE==='1';
let pending:Promise<{skills:SkillCatalog;talents:TalentCatalog}>|undefined;
export function loadDefaultProfessionDisplay(){
 pending??=(async()=>{
  const snapshot=frozenJerryReference(await loadReleaseIndex());
  if(!snapshot)throw Error('職業資料載入失敗');
  const pack=await loadReleasePack(snapshot,'profession');
  const skills=pack['public/data/skills.json'] as SkillCatalog;
  const talents=pack['public/data/talents.json'] as TalentCatalog;
  if(skills?.server!=='hans'||skills.schemaVersion!==1||skills.jobs?.length!==40||skills.skills?.length!==246||talents?.server!=='hans'||talents.jobs?.length!==40)throw Error('職業資料不完整');
  return {skills,talents};
 })().catch(error=>{pending=undefined;throw error;});
 return pending;
}
