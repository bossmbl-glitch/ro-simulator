import type {SkillCatalog} from './skills.ts';
import {jobSkillReference} from './job-skill-reference.ts';
import {hansPublicMeleeSkillConditionReference} from './hans-public-melee-skill-conditions.ts';
import {hansPublicSpecialSkillConditions} from './hans-public-special-skill-conditions.ts';
import {hansPublicMagicSkillConditionReference} from './hans-public-magic-skill-conditions.ts';

const archiveSha='111e988304356175eb7f1e45e7903b2ff90e9162b23f264e687796612e77178c';
/** Visible third-party HANS skill cards, source observed 2026-12-30.
 * V0.39.0 is the site announcement, NOT proof every line matches that game build.
 * These descriptors are explanatory only; no JERRY or automatic damage use. */
export const HANS_PUBLIC_CONDITION_SOURCE=Object.freeze({
 url:'https://ro-hans-calculator.pages.dev/#jobs',
 frame:'https://ro-hans-calculator.pages.dev/jobs?ui=9d8e1fac3179',
 checkedDate:'2026-12-30',
 sourceVersion:'HANS 公開職業技能參考（2026-12-30；頁首公告 V0.39.0）',
 channel:'hans-preview' as const
});
type Flag=boolean|null;
type NamedBase={label:string;value:number};
type Fact={
 owner:string;critical:Flag;double:Flag;pierce:Flag;cast:Flag;
 mainBase:number|null;secondaryBase:number|null;additionalBases:readonly NamedBase[];
 description:string;conditions:readonly string[];
};
const common=(owner:string,mainBase:number|null,description:string,conditions:readonly string[]=[],secondaryBase:number|null=null,additionalBases:readonly NamedBase[]=[],pierce=false):Fact=>
 ({owner,critical:true,double:true,pierce,cast:false,mainBase,secondaryBase,additionalBases,description,conditions});
const no=(owner:string,description:string,conditions:readonly string[]=[],additionalBases:readonly NamedBase[]=[]):Fact=>
 ({owner,critical:false,double:false,pierce:false,cast:false,mainBase:null,secondaryBase:null,additionalBases,description,conditions});
const facts:Readonly<Record<string,Fact>>={
 warmth_sun:common('star_gladiator',null,'太陽熱度形成周身持續光環。',['約 8 秒光環；基礎值為每跳，不是整段傷害。'],null,[{label:'每跳基傷',value:12}]),
 solar_burst:common('star_gladiator',72,'前方扇形火焰範圍攻擊。',['只計實際命中目標。']),
 full_moon_kick:common('star_gladiator',80,'周身範圍踢擊，附帶擊退。'),
 new_moon_kick:common('star_gladiator',440,'跳向最強敵人踢擊，落地衝擊波及附近敵人。',['主目標基傷 440；周圍基傷 220。','副目標不是額外打在同一目標上的第二擊。'],220),
 falling_star:common('star_gladiator',77,'落星分別命中選定敵人並造成範圍爆炸。',['描述為 4 顆落星；每顆實際碰撞、重疊仍待核。']),
 union:no('star_gladiator','角色增益，不是獨立傷害事件。'),
 prominence_kick:common('star_emperor',108,'踢向聚集敵群，附近命中也吃全額基傷。',['附近全額，不代表保證命中。'],108),
 universe_stance:no('star_emperor','輪替架式提供傷害、減傷或急速等增益。'),
 star_emperor_advent:common('star_emperor',26,'落星逐顆範圍爆炸。',['描述六顆星；每顆分開判定。']),
 gravity_control:common('star_emperor',10,'吸引敵群並暈眩，另有少量範圍傷害。',['首領不受吸引，暈眩時間減半。']),
 flash_kick:common('star_emperor',308,'踢擊後留下星印，延遲造成流星傷害。',['起始踢擊、流星直擊與濺射分開。','標記目標及附近兩敵，描述每 1.5 秒落星，共三次。'],null,[{label:'流星直擊基傷',value:78},{label:'流星濺射基傷',value:39}]),
 nova_explosion:common('star_emperor',268,'消耗目前 HP，形成周身爆炸。',['消耗目前 HP 6%；依近戰 ATK，非直接 VIT 係數。']),
 blitz_beat:common('hunter',33,'獵鷹連續俯衝，波及旁邊敵人。',['每次主目標 33、周圍 23.1；奪命俯衝是另列分支。','描述三次俯衝，實際命中待核。'],23.1,[{label:'奪命俯衝基傷',value:148.5}]),
 detecting:no('hunter','搜尋敵人的輔助招式。'),
 claymore_trap:common('hunter',69,'部署陷阱，觸發後範圍爆炸。',['一般及定時爆炸基傷分開；不是兩者必同時發生。'],null,[{label:'定時陷阱基傷',value:207}]),
 sandman:no('hunter','睡眠／控制類陷阱；公開卡片未給數值基傷。'),
 beast_strafing:common('hunter',75,'對強敵射出重箭。',['描述兩箭；頭目及菁英額外傷害 +50%，非全目標加成。'],null,[],true),
 phantasmic_arrow:common('hunter',102,'大箭穿過敵陣並推開敵人。',['技能本身可穿過敵人；卡片的穿透溢出標示為不適用。']),
 arrow_storm:common('ranger',23,'對敵群造成多波箭雨。',['描述三波，每波範圍命中分開。']),
 fear_breeze:no('ranger','角色增益，非獨立傷害事件。'),
 cluster_bomb:common('ranger',92,'向敵群投擲範圍炸彈。'),
 electric_shocker:common('ranger',12,'電擊陷阱造成小量傷害及暈眩。',['首領暈眩時間減半。']),
 warg_strike:common('ranger',168,'座狼撲咬主要敵人並波及周圍。',['每次主目標 168、周圍 84；描述兩次突襲。'],84),
 aimed_bolt:common('ranger',184,'重箭可穿過三名敵人。',['暈眩敵人 ×2；需確認命中前已暈眩。'],null,[],true),
 sonic_blow:common('assassin',37,'對最近敵人施放快速連斬。',['描述八刀，不等同實際八次命中。']),
 grimtooth:common('assassin',80,'直線暗影刀刃可傷害多名敵人。'),
 enchant_poison:no('assassin','施毒增益與後續效果；不是獨立直接命中。'),
 venom_dust:no('assassin','毒粉形成持續區域毒傷。',['每秒毒傷值單獨標示；重複施毒不在此值內。','公開說明已抵銷面板威力；不能直接再乘威力。'],[{label:'每秒毒傷基值',value:19}]),
 cloaking:no('assassin','偽裝。'),
 venom_knife:common('assassin',62,'投擲毒刃，可穿透敵人且施毒。',['顯示直擊參考；中毒另計。'],null,[],true),
 rolling_cutter:common('guillotine_cross',31,'周身迴旋斬擊。',['每圈增加一層迴旋計數，上限五層；供十字撕裂斬消耗。']),
 cross_ripper_slasher:common('guillotine_cross',71,'甩出刀刃攻擊敵群，消耗迴旋層數。',['依近戰 STR 威力分類，非因甩刀而改成遠程。','每層 +12% 傷害，最多五層，層數必須由場景決定。']),
 cross_impact:common('guillotine_cross',54,'對最強敵人瞬間連斬。',['描述七道斬擊；實際命中待核。']),
 dark_claw:common('guillotine_cross',32,'對強敵撕裂攻擊並施加承傷增加。',['描述兩名強敵、三道爪；承傷 +20% 維持六秒，非直接固定乘數。']),
 poison_smoke:no('guillotine_cross','跟隨角色的持續毒雲。',['描述六秒毒雲；每秒毒傷不含重複施毒。','公開說明已抵銷面板威力，不能再乘威力。'],[{label:'每秒毒傷基值',value:12}]),
 hallucination_walk:no('guillotine_cross','角色防禦或移動類增益，非獨立直接傷害。')
};
/** Return only source facts for exact skill identity/ancestry. Missing rows
 * stay null, including unknown compatibility. No inference from generic tags. */
export function hansPublicSkillConditionReference(catalog:SkillCatalog,job:string,skill:string){
 if(catalog.server!=='hans'||catalog.schemaVersion!==1||catalog.source.sha256!==archiveSha||catalog.source.version!=='0.28.31')return null;
 if(!Object.hasOwn(facts,skill))return hansPublicMeleeSkillConditionReference(catalog,job,skill)??hansPublicSpecialSkillConditions(catalog,job,skill)??hansPublicMagicSkillConditionReference(catalog,job,skill);
 const fact=facts[skill], groups=jobSkillReference(catalog,job);
 const matches=groups?.flatMap(g=>g.job.id===fact.owner?g.entries.filter(e=>e.id===skill&&e.skill?.id===skill):[])??[];
 if(matches.length!==1)return null;
 return {...fact,skillId:skill,jobId:job,source:HANS_PUBLIC_CONDITION_SOURCE};
}
