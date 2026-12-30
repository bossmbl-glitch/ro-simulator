import type {SkillCatalog} from './skills.ts';

const SOURCE_SHA='111e988304356175eb7f1e45e7903b2ff90e9162b23f264e687796612e77178c';
const SOURCE_VERSION='0.28.31';
const FAMILY_JOBS=new Set(['swordsman','knight','crusader','rune_knight','royal_guard',
 'thief','assassin','rogue','guillotine_cross','shadow_chaser',
 'merchant','blacksmith','alchemist','mechanic','genetic']);
/** The archived catalog lacks type tags on basic first-job entries. The legacy
 * equipment catalog assigns these three jobs to melee/STR scaling. Only
 * clearly described physical strike/weapon attacks may use that class-default
 * reference; it is not a verified per-skill attack-power registration. */
const basicMelee:Readonly<Record<string,string>>={
 bash:'狂擊是劍士武器系重擊；使用舊版職業近戰面板的基礎估算。',
 magnum:'怒爆屬劍士武器天賦系攻擊；使用舊版職業近戰面板，火屬性、範圍命中待另核。',
 envenom:'施毒包含直接刺擊及毒狀態；僅估算直接刺擊，毒跳不計。',
 fan_of_knives:'刀扇是兩輪武器攻擊；單一基礎命中估算，不自動乘兩輪。',
 mammonite:'金錢攻擊使用商人舊版職業近戰面板作基礎估算，金幣雨標記及條件增益另計。',
 cart_revolution:'手推車攻擊為撞擊敵人的攻擊；使用商人舊版職業近戰面板，目標數另核。'
};
const basicOwner:Readonly<Record<string,string>>={
 bash:'swordsman',magnum:'swordsman',envenom:'thief',fan_of_knives:'thief',
 mammonite:'merchant',cart_revolution:'merchant'
};
/** These cannot be interpreted as a neutral base direct hit without the
 * accompanying condition/trigger, or already have a dedicated current model. */
const excluded:Readonly<Record<string,string>>={
 rolling_cutter:'現有 JERRY 迴旋斬專用模型，不走通用孤立基礎估算。',
 cross_ripper_slasher:'取決於消耗的迴旋計數及命中分配；無已確認的條件輸入。',
 auto_counter:'受擊事件與反擊天賦才觸發，且主副目標傷害有差異。',
 genesis_ray:'周圍敵數增傷／不死條件會影響基礎命中；需要明確條件。'
};
const conditionalNotes:Readonly<Record<string,string>>={
 brandish_spear:'騎乘為施放條件；未核實是否騎乘。',
 pierce:'連續突刺多段：僅一份基礎參數，不當整招，不宣稱實際每段相同。',
 spear_boomerang:'貫穿與回程事件、每個目標計數另核。',
 holy_cross:'僅未套用不死係數的基礎參考；不死額外 ×2 和兩道光未計入。',
 grand_cross:'僅未套用不死係數的基礎參考；HP 消耗/返還及卡片觸發沒有計入。',
 shield_boomerang:'需要盾牌；未核實裝備資格、回程與目標分配。',
 sonic_blow:'描述八刀；僅估算單一已知基礎參數，不當八刀總傷。',
 venom_knife:'僅直接毒刃基礎參數；毒狀態、穿透及二次命中另核。',
 raid:'致盲及 4 秒受傷增益不計，不推定增益於首擊生效。',
 axe_tornado:'描述三圈；每圈實際事件與全招傷害另核。',
 axe_boomerang:'回程及貫穿事件另核。',
 ore_discovery:'礦石分散及重疊命中另核。',
 acid_terror:'腐蝕造成的受傷加成不計；首擊是否受腐蝕影響待核。',
 cart_tornado:'描述三圈；不將基礎數值乘三視為總傷。',
 spore_explosion:'延遲爆炸與副目標另核。',
 acid_demonstration:'描述五瓶；分段及受傷增益觸發順序另核。',
 cross_impact:'描述七道斬擊；不將基礎參數 ×7 視為總傷。',
 dark_claw:'描述多道／多目標與受傷增益；不當整招，不推定首擊加成。',
 arms_cannon:'炮彈範圍、副目標與命中事件另核。',
 vulcan_arm:'描述五發；不將基礎參數 ×5 視為總傷。',
 shield_press:'盾牌與技能學習等資格仍未驗證。',
 earth_drive:'描述震地三次；不將基礎參數 ×3 視為總傷。',
 hundred_spear:'描述五槍及鄰敵一半傷害；只提供基礎參數，副目標/命中數未計。',
 triangle_shot:'註冊為 melee/physical；箭數及貫穿目標另核，不假設 DEX 或單敵全中。'
};
export type JerryCurrentMeleeReference={kind:'melee'|'ranged'|'magic';base:number;sourceVersion:string;notes:string};

/** Provides a single isolated base scalar and the archived damage kind for the
 * legacy JERRY estimator. This is deliberately NOT the current active engine,
 * actual total damage, attack event scheduling, legal level or critical
 * eligibility. Runtime condition values cannot be inferred from descriptions. */
export function jerryCurrentMeleeReference(catalog:SkillCatalog|null|undefined,job:string,skill:string):JerryCurrentMeleeReference|null{
 if(catalog?.server!=='hans'||catalog.source?.sha256!==SOURCE_SHA||catalog.source?.version!==SOURCE_VERSION||
  !FAMILY_JOBS.has(job)||Object.hasOwn(excluded,skill))return null;
 // Resolve exactly this career ancestry; never substitute the same skill name
 // from a different profession or accept malformed/duplicate identity rows.
 const jobs=catalog.jobs;
 const byId=new Map(jobs.map(row=>[row.id,row]));
 if(byId.size!==jobs.length)return null;
 let current=byId.get(job),owner:string|null=null;
 const seen=new Set<string>();
 while(current){
  if(seen.has(current.id)||!FAMILY_JOBS.has(current.id))return null;
  seen.add(current.id);
  if(current.skills.includes(skill)){if(owner!==null)return null;owner=current.id;}
  if(current.base===null)break;
  const parent=byId.get(current.base);
  if(!parent||parent.rank>=current.rank)return null;
  current=parent;
 }
 if(owner===null)return null;
 const candidates=catalog.skills.filter(s=>s.id===skill);
 if(candidates.length!==1)return null;
 const row=candidates[0],base=row.baseDamage;
 if(typeof base!=='number'||!Number.isFinite(base)||base<=0||row.tags.includes('passive')||row.tags.includes('heal')||row.tags.includes('hybrid'))return null;
 const explicit=row.tags.includes('melee')&&row.tags.includes('physical')&&!row.tags.includes('ranged')&&!row.tags.includes('magic');
 const fallback=Object.hasOwn(basicMelee,skill)&&basicOwner[skill]===owner&&row.tags.length===0;
 if(!explicit&&!fallback)return null;
 const note=fallback?basicMelee[skill]:(conditionalNotes[skill]??'依既有圖鑑的近戰物理技能分類及單一基礎數值；未核實特殊加成或傷害事件。');
 return {kind:'melee',base,sourceVersion:SOURCE_VERSION,notes:'JERRY 舊版單一基礎參數試算（不是整招或實測）；'+note};
}
