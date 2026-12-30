import type {SkillCatalog} from './skills.ts';
import {jobSkillReference} from './job-skill-reference.ts';
import {hansSkillComponent} from './hans-skill-components.ts';

const CATALOG_SHA='111e988304356175eb7f1e45e7903b2ff90e9162b23f264e687796612e77178c';
export const MAGIC_REFERENCE_JOBS=['mage','wizard','warlock','sage','sorcerer','acolyte','priest','arch_bishop','soul_linker','soul_reaper'] as const;
const owners:ReadonlySet<string>=new Set(MAGIC_REFERENCE_JOBS);
type Kind='direct'|'multi'|'persistent'|'summon'|'conditional'|'hybrid'|'support'|'physical';
type Pattern={kind:Kind;pattern:string;describedCount?:number;durationSeconds?:number;undeadMultiplier?:number;secondaryFraction?:number};
/** Description facts refer ONLY to the pinned 0.28.31 catalog. Counts describe
 * opportunities or projectiles/pulses in the text, not actual hit events.
 * The Dec29 scalar is separately sourced and must never be multiplied by these
 * figures to imply a current-server cast total or DPS. */
const facts:Readonly<Record<string,Pattern>>={
 firebolt:{kind:'multi',pattern:'每升一級多一發；初始發數及命中待核'},
 coldbolt:{kind:'multi',pattern:'每升一級多一發；初始發數及凍結路徑待核'},
 lightning:{kind:'multi',pattern:'每升一級多一發；隨機選擇目標'},
 soul_strike:{kind:'multi',pattern:'每升一級多一道靈魂；不死系兩倍',undeadMultiplier:2},
 napalm:{kind:'direct',pattern:'最近敵人及周圍'},
 fire_wall:{kind:'persistent',pattern:'火牆持續傷害；重複命中與時間待核'},
 frost_diver:{kind:'direct',pattern:'冰痕命中與冰凍；命中幾何待核'},
 sight:{kind:'persistent',pattern:'兩個環繞火焰；接觸次數待核'},
 thunderstorm:{kind:'persistent',pattern:'敵群雷暴；段數待核'},
 meteor_storm:{kind:'multi',pattern:'每顆隕石範圍爆炸；隕石顆數與重疊待核'},
 fire_pillar:{kind:'multi',pattern:'連續灼燒四次',describedCount:4},
 frost_nova:{kind:'direct',pattern:'身邊冰霜範圍；冰凍兩秒'},
 storm_gust:{kind:'multi',pattern:'暴風雪多段，段數與重疊待核'},
 jupitel_thunder:{kind:'direct',pattern:'雷球可穿透一名敵人；不保證第二目標'},
 lord_of_vermilion:{kind:'multi',pattern:'多段範圍雷擊；段數待核'},
 comet:{kind:'direct',pattern:'彗星範圍爆炸；所有實際命中由場景決定'},
 crimson_rock:{kind:'direct',pattern:'巨岩範圍傷害'},
 summon_spheres:{kind:'summon',pattern:'三球八秒、1.5 秒重生；結束發射 150% 傷害',durationSeconds:8},
 tetra_vortex:{kind:'multi',pattern:'火、水、風、地四段，會波及旁邊敵人',describedCount:4},
 jack_frost:{kind:'multi',pattern:'三次冰霜打擊；冰凍中的敵人兩倍',describedCount:3},
 frost_misty:{kind:'conditional',pattern:'少量傷害；首領免疫冰凍，不等同免疫傷害'},
 volcano:{kind:'persistent',pattern:'領域八秒；領域內傷害增益 10%',durationSeconds:8},
 deluge:{kind:'persistent',pattern:'領域八秒，站在其中每秒回血 2% HP',durationSeconds:8},
 earth_spike:{kind:'multi',pattern:'每升一級多一根岩刺；初始數待核'},
 heavens_drive:{kind:'multi',pattern:'五次衝擊範圍擊退',describedCount:5},
 hindsight:{kind:'conditional',pattern:'十秒內普通攻擊 45% 機率施放三種元素箭；不是自行獨立施放',durationSeconds:10},
 abracadabra:{kind:'conditional',pattern:'隨機選六類法術；機率分佈與各式傷害待核'},
 elemental_spirit:{kind:'summon',pattern:'十二秒召喚；每秒攻擊最近敵人，鄰近傷害一半',durationSeconds:12,secondaryFraction:0.5},
 varetyr_spear:{kind:'multi',pattern:'三支雷矛，各有範圍碰撞',describedCount:3},
 psychic_wave:{kind:'persistent',pattern:'四秒八次範圍脈衝',durationSeconds:4,describedCount:8},
 vacuum_extreme:{kind:'conditional',pattern:'少量傷害；首領不被吸引，不等同免疫傷害'},
 fire_walk:{kind:'persistent',pattern:'四秒移動火徑；每團火焰三次，火焰數待核',durationSeconds:4},
 diamond_dust:{kind:'multi',pattern:'五次冰晶範圍打擊',describedCount:5},
 heal:{kind:'hybrid',pattern:'傷害、治療與恩典獨立；不死系傷害兩倍',undeadMultiplier:2},
 holy_light:{kind:'direct',pattern:'首領優先，無首領則敵群；不死系兩倍',undeadMultiplier:2},
 ruwach:{kind:'hybrid',pattern:'碰撞爆炸；ATK/MATK 取較高值；不死系兩倍',undeadMultiplier:2},
 decrease_agi:{kind:'conditional',pattern:'範圍緩速；光獵、神聖之光對緩速敵人增傷 30%'},
 signum_crucis:{kind:'persistent',pattern:'六秒聖圈，每秒傷害；不死系的標記效果三倍（非直接傷害三倍）',durationSeconds:6},
 aqua_benedicta:{kind:'persistent',pattern:'六秒水窪，每秒傷害、站在其中回血',durationSeconds:6},
 blessing:{kind:'support',pattern:'十二秒傷害與詠唱增益，不列作獨立傷害',durationSeconds:12},
 holy_smite:{kind:'physical',pattern:'物理傷害及武器祝福；後續普攻神聖波動需獨立事件'},
 sanctuary:{kind:'hybrid',pattern:'八秒地面治療及持續傷害；不死系兩倍',durationSeconds:8,undeadMultiplier:2},
 safety_wall:{kind:'support',pattern:'吸收三次攻擊，非傷害'},
 benedictio:{kind:'direct',pattern:'範圍傷害；不死系兩倍及五秒承傷提高 15%',undeadMultiplier:2},
 magnus_exorcismus:{kind:'multi',pattern:'六次聖十字範圍傷害；不死系兩倍',describedCount:6,undeadMultiplier:2},
 impositio:{kind:'support',pattern:'十五秒傷害提高 10%，非獨立傷害',durationSeconds:15},
 magnificat:{kind:'support',pattern:'十二秒急速 30；天賦回血可分享',durationSeconds:12},
 adoramus:{kind:'multi',pattern:'四道範圍聖光；不死系兩倍',describedCount:4,undeadMultiplier:2},
 lauda_ramus:{kind:'support',pattern:'十秒急速、暴擊與附近隊友增益',durationSeconds:10},
 judex:{kind:'multi',pattern:'三道審判之光，周圍傷害 50%；不死系兩倍',describedCount:3,secondaryFraction:0.5,undeadMultiplier:2},
 oratio:{kind:'conditional',pattern:'少量聖傷害；全來源承傷提高 20%，持續六秒'},
 epiclesis:{kind:'hybrid',pattern:'八秒光之樹每秒兩次灼燒，同時治療；不死系兩倍',durationSeconds:8,undeadMultiplier:2},
 highness_heal:{kind:'hybrid',pattern:'治療（MATK 成長）及周圍傷害；不死系兩倍',undeadMultiplier:2},
 esma:{kind:'multi',pattern:'每升一級多一道魂光；初始數待核'},
 estin:{kind:'direct',pattern:'對最近敵人及周圍造成傷害擊退'},
 estun:{kind:'direct',pattern:'攻擊最強敵人及暈眩'},
 kaizel:{kind:'support',pattern:'三十秒內一次復活',durationSeconds:30},
 kaahi:{kind:'support',pattern:'十五秒內被擊回復 2% 最大 HP',durationSeconds:15},
 kaupe:{kind:'support',pattern:'完全躲開接下來三次攻擊'},
 espa:{kind:'conditional',pattern:'最強敵人；詛咒目標傷害提高 30%'},
 eswhoo:{kind:'multi',pattern:'三波靈魂漩渦，各波範圍命中',describedCount:3},
 soul_curse:{kind:'conditional',pattern:'少量初始傷害及六秒承傷增益'},
 curse_explosion:{kind:'conditional',pattern:'範圍命中；詛咒目標傷害提高 60%'},
 soul_collect:{kind:'support',pattern:'取得靈魂及十二秒傷害增益，不列作獨立傷害',durationSeconds:12},
 soul_explosion:{kind:'conditional',pattern:'耗盡靈魂，基礎 30 + 每魂 7，最多 10 魂；旁邊敵人一半',secondaryFraction:0.5}
};
export function magicSkillModelReference(catalog:SkillCatalog,jobId:string,skillId:string,level:unknown){
 if(catalog.server!=='hans'||catalog.schemaVersion!==1||catalog.source.sha256!==CATALOG_SHA||catalog.source.version!=='0.28.31'||!Object.hasOwn(facts,skillId))return null;
 const groups=jobSkillReference(catalog,jobId);
 const matches=groups?.flatMap(g=>owners.has(g.job.id)?g.entries.filter(e=>e.id===skillId&&e.skill?.id===skillId).map(e=>({job:g.job,skill:e.skill!})):[])??[];
 if(matches.length!==1)return null;
 const {job,skill}=matches[0],pattern=facts[skillId];
 const numeric=(x:unknown)=>typeof x==='number'&&Number.isFinite(x)&&x>=0?x:null;
 const preview=hansSkillComponent(skillId,catalog.source.sha256,level);
 return {skillId,owner:job.id,requestedJob:jobId,classification:pattern.kind,
  catalog:{sourceVersion:catalog.source.version,sha256:catalog.source.sha256,descriptionSource:skill.descriptionSource,baseDamage:numeric(skill.baseDamage),baseCooldown:numeric(skill.cooldown),...pattern},
  preview,fullDamage:null as null,dps:null as null,
  missing:['本版實際 ATK/MATK 傷害路徑及係數','實際命中、雙重攻擊、暴擊及結算次序','有效冷卻、觸發與場景／首領倍率','JERRY 與 HANS 先行版對應核實'] as const};
}
/** 0.28.31 description-only base expression, NOT final event damage. Explicit
 * soul count must come from a scenario; no assumption of a full stack. */
export function soulExplosionBaseReference(catalog:SkillCatalog,jobId:string,souls:unknown){
 const ref=magicSkillModelReference(catalog,jobId,'soul_explosion',undefined);
 if(!ref||typeof souls!=='number'||!Number.isSafeInteger(souls)||souls<0||souls>10)return null;
 return {baseExpression:30+7*souls,souls,sourceVersion:ref.catalog.sourceVersion,sha256:ref.catalog.sha256,fullDamage:null as null};
}
