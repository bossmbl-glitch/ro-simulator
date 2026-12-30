import type {SkillCatalog} from './skills.ts';
import type {JerryCurrentDescriptor} from './jerry-current-hit.ts';
import {jerryCurrentMeleeReference} from './jerry-current-melee-reference.ts';

const SOURCE_SHA='111e988304356175eb7f1e45e7903b2ff90e9162b23f264e687796612e77178c';
const SOURCE_VERSION='0.28.31';
type RollingCondition={kind:'rolling-stacks';stacks:number};
type UndeadCondition={kind:'undead-target';targetIsUndead:boolean};
export type JerryCurrentMeleeCondition=RollingCondition|UndeadCondition;
export type JerryCurrentExplicitMeleeReference=JerryCurrentDescriptor&{
 readonly rawBase:number;
 readonly multiplier:number;
 readonly condition:
  | {readonly kind:'rolling-stacks';readonly stacksBefore:number;readonly consumedStacks:number;readonly stacksAfter:0}
  | {readonly kind:'undead-target';readonly targetIsUndead:boolean};
};
const exactSource=(catalog:SkillCatalog|null|undefined):catalog is SkillCatalog=>
 catalog?.server==='hans'&&catalog.source?.sha256===SOURCE_SHA&&catalog.source?.version===SOURCE_VERSION;
function uniqueSkill(catalog:SkillCatalog,id:string){
 const matching=catalog.skills.filter(s=>s.id===id);
 return matching.length===1?matching[0]:null;
}

/** Resolve exactly the isolated cross-ripper base scalar from the archived
 * JERRY catalog. The player explicitly supplies 0–5 stacks; undefined is not
 * zero. This never advances the simulation state or creates extra hits/DPS. */
export function resolveJerryCurrentCrossRipper(catalog:SkillCatalog|null|undefined,job:string,stacks:unknown):JerryCurrentExplicitMeleeReference|null{
 if(!exactSource(catalog)||job!=='guillotine_cross'||typeof stacks!=='number'||!Number.isSafeInteger(stacks)||stacks<0||stacks>5)return null;
 const entries=new Map(catalog.jobs.map(j=>[j.id,j]));
 if(entries.size!==catalog.jobs.length)return null;
 const owner=entries.get(job),assassin=entries.get('assassin'),thief=entries.get('thief');
 // Exact archived ancestor chain and exact membership, no alternate class or
 // identical name substitution. No future branch can silently inherit it.
 if(owner?.rank!==3||owner.base!=='assassin'||assassin?.rank!==2||assassin.base!=='thief'||thief?.rank!==1||thief.base!==null||
  owner.skills.filter(id=>id==='rolling_cutter').length!==1||owner.skills.filter(id=>id==='cross_ripper_slasher').length!==1||
  [assassin,thief].some(j=>j.skills.includes('rolling_cutter')||j.skills.includes('cross_ripper_slasher')))return null;
 const cutter=uniqueSkill(catalog,'rolling_cutter'),ripper=uniqueSkill(catalog,'cross_ripper_slasher');
 if(!cutter||!ripper||ripper.baseDamage!==71||
  !cutter.description?.includes('每轉一圈累積 1 層迴旋計數（最多 5 層）：下一次十字撕裂斬每層 +12% 傷害')||
  !ripper.description?.includes('會用掉全部迴旋計數來加傷')||
  !ripper.tags.includes('melee')||!ripper.tags.includes('physical')||
  ['magic','ranged','hybrid','heal','passive'].some(tag=>ripper.tags.includes(tag)))return null;
 const multiplier=(100+12*stacks)/100;
 return {kind:'melee',base:71*multiplier,rawBase:71,sourceVersion:SOURCE_VERSION,multiplier,
  notes:'JERRY V0.28.31 圖鑑：以手動確認的迴旋計數計算單一基礎參數，消耗全部迴旋計數（歸零）；不計四刀、鄰敵重疊、暴擊資格或整招 DPS。',
  condition:{kind:'rolling-stacks',stacksBefore:stacks,consumedStacks:stacks,stacksAfter:0}};
}
/** Holy/Grand Cross have a precise archived ×2 undead condition. A false
 * value means the caller explicitly chose a non-undead target, not unknown.
 * A boss is not inherently undead; this is distinct from the legacy boss
 * multipliers and not a second application of the base coefficient. */
export function resolveJerryCurrentUndeadCross(catalog:SkillCatalog|null|undefined,job:string,skill:string,targetIsUndead:unknown):JerryCurrentExplicitMeleeReference|null{
 if(!exactSource(catalog)||typeof targetIsUndead!=='boolean'||!['holy_cross','grand_cross'].includes(skill))return null;
 const reference=jerryCurrentMeleeReference(catalog,job,skill);
 const row=uniqueSkill(catalog,skill),rawBase=skill==='holy_cross'?66:98;
 if(!reference||reference.kind!=='melee'||reference.base!==rawBase||
  !row?.description?.includes('對不死系 x2'))return null;
 const multiplier=targetIsUndead?2:1;
 return {kind:'melee',base:rawBase*multiplier,rawBase,multiplier,sourceVersion:SOURCE_VERSION,
  notes:'JERRY V0.28.31 圖鑑：依明確指定是否為不死系套用單一基礎倍率。兩道光、HP 消耗返還、卡片觸發、敵方減傷、整招傷害及 DPS 皆未計。',
  condition:{kind:'undead-target',targetIsUndead}};
}
/** Generic descriptor shape is assignable to the existing shared legacy
 * single-hit estimator; only the resolved isolated base is passed forward. */
export function jerryCurrentExplicitMeleeReference(catalog:SkillCatalog|null|undefined,job:string,skill:string,condition:JerryCurrentMeleeCondition|null|undefined):JerryCurrentExplicitMeleeReference|null{
 if(condition?.kind==='rolling-stacks'&&skill==='cross_ripper_slasher')return resolveJerryCurrentCrossRipper(catalog,job,condition.stacks);
 if(condition?.kind==='undead-target')return resolveJerryCurrentUndeadCross(catalog,job,skill,condition.targetIsUndead);
 return null;
}
