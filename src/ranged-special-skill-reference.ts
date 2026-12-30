import type {SkillCatalog} from './skills.ts';
import {jobSkillReference} from './job-skill-reference.ts';
import {hansSkillComponent} from './hans-skill-components.ts';

const CATALOG_SHA='111e988304356175eb7f1e45e7903b2ff90e9162b23f264e687796612e77178c';
export const RANGED_SPECIAL_REFERENCE_JOBS=['bard','minstrel','monk','sura','taekwon','star_gladiator','star_emperor','ninja','kagerou_rank3','gunslinger','rebellion_rank3','super_novice'] as const;
const owners:ReadonlySet<string>=new Set(RANGED_SPECIAL_REFERENCE_JOBS);
type Kind='direct'|'multi'|'persistent'|'conditional'|'support'|'hybrid';
type Pattern={kind:Kind;pattern:string;describedCount?:number;durationSeconds?:number;secondaryFraction?:number};
/**
 * Facts from the SHA-pinned 0.28.31 skill descriptions. A stated projectile,
 * wave or target count is not a confirmed damage event count. Dec29 numeric
 * components come from a different SHA and are deliberately kept separate.
 */
const facts:Readonly<Record<string,Pattern>>={
 arrow_vulcan:{kind:'multi',pattern:'朝最近敵人射出五箭；命中數待核',describedCount:5},
 dissonance:{kind:'multi',pattern:'四波音符傷害附近敵人',describedCount:4},
 lullaby:{kind:'support',pattern:'附近敵人暈眩 2.5 秒，首領時間減半'},
 lokis_veil:{kind:'support',pattern:'八秒地面帷幕，範圍內敵人傷害減半',durationSeconds:8},
 drum_battlefield:{kind:'support',pattern:'十二秒傷害 +12%、護甲 +1',durationSeconds:12},
 siegfried:{kind:'support',pattern:'十秒承傷降低 15%',durationSeconds:10},
 severe_rainstorm:{kind:'multi',pattern:'最大敵群十波範圍箭雨，每波小圓圈各自命中',describedCount:10},
 windmill_rush:{kind:'support',pattern:'十二秒自身及附近隊友增益傷害 10%、急速 10',durationSeconds:12},
 great_echo:{kind:'multi',pattern:'三道範圍聲波，承傷提高 10% 四秒',describedCount:3},
 frigg_song:{kind:'support',pattern:'回復 8% 最大 HP，十二秒每秒回 3 HP、承傷 -10%；附近隊友也回復',durationSeconds:12},
 reverberation:{kind:'multi',pattern:'兩次範圍聲波爆炸，首爆有機率暈眩',describedCount:2},
 metallic_sound:{kind:'conditional',pattern:'最強敵人兩段；對暈眩敵人傷害 +50%',describedCount:2},
 call_spirits:{kind:'persistent',pattern:'八秒環繞氣彈，接觸時傷害；升級增加一顆，初始顆數及命中間隔待核',durationSeconds:8},
 finger_offensive:{kind:'multi',pattern:'最近敵人連射三顆氣彈',describedCount:3},
 chain_combo:{kind:'multi',pattern:'最近敵人連打四下',describedCount:4},
 combo_finish:{kind:'direct',pattern:'最近敵人終結一擊爆裂並波及周圍敵人'},
 fury:{kind:'support',pattern:'十二秒暴擊 +10%、急速 +10',durationSeconds:12},
 asura_strike:{kind:'direct',pattern:'視野內最強敵人；近戰距離強化不作用；其他傷害因子待核'},
 skynet_blow:{kind:'multi',pattern:'三波周身拳擊，每波各自範圍命中',describedCount:3},
 raising_dragon:{kind:'hybrid',pattern:'十二秒急速 +15、傷害 +8%；已有蓄氣時立即補放，額外事件待核',durationSeconds:12},
 rampage_blaster:{kind:'conditional',pattern:'消耗全部氣彈投向最大敵群爆炸，氣彈計數與倍率待核'},
 howling_of_lion:{kind:'conditional',pattern:'周圍小量傷害、擊退、暈眩 1.4 秒（首領減半）'},
 tiger_cannon:{kind:'conditional',pattern:'消耗目前 HP 4%；最強敵人單擊，依已損 HP 增傷最多 50%，曲線待核'},
 knuckle_arrow:{kind:'direct',pattern:'最近敵人再貫穿兩名敵人並擊退，非保證三命中'},
 tornado_kick:{kind:'direct',pattern:'周身旋轉踢擊、擊退'},
 heel_drop:{kind:'conditional',pattern:'周圍傷害、Lv.1 暈眩約 1.2 秒，每升一級加 0.15 秒'},
 roundhouse:{kind:'direct',pattern:'周身旋轉踢擊、踢飛'},
 counter_kick:{kind:'conditional',pattern:'受擊反擊周圍目標；Lv.1 間隔 3.6 秒，每級減 0.4 秒最低一秒'},
 sprint:{kind:'support',pattern:'五秒移速提高 35%，每級再加 5 個百分點',durationSeconds:5},
 warmth_sun:{kind:'persistent',pattern:'八秒環繞灼燒、擊退；頻率待核',durationSeconds:8},
 solar_burst:{kind:'direct',pattern:'前方扇形火焰，命中敵人範圍傷害'},
 full_moon_kick:{kind:'direct',pattern:'周圍範圍踢擊與擊退'},
 new_moon_kick:{kind:'direct',pattern:'最強敵人落地衝擊，周圍一半傷害',secondaryFraction:0.5},
 falling_star:{kind:'multi',pattern:'四顆隨機敵人落星、周圍爆炸，每升一級再加一顆',describedCount:4},
 union:{kind:'support',pattern:'十五秒傷害 +20%、急速 +20、移速 +15%',durationSeconds:15},
 prominence_kick:{kind:'direct',pattern:'最大敵群範圍踢擊，周圍全額傷害',secondaryFraction:1},
 universe_stance:{kind:'support',pattern:'十二秒護甲 +1；每四秒輪替太陽傷害、月亮減傷、星星急速',durationSeconds:12},
 star_emperor_advent:{kind:'multi',pattern:'最大敵群六顆落星，各自範圍爆炸',describedCount:6},
 gravity_control:{kind:'conditional',pattern:'吸引非首領、暈眩及小量傷害；首領不受吸引不等同免疫傷害'},
 flash_kick:{kind:'conditional',pattern:'最強敵人初始踢擊，目標和附近兩名敵人留印記，每 1.5 秒落星三次',describedCount:3},
 nova_explosion:{kind:'conditional',pattern:'消耗目前 HP 6%，周身範圍爆炸及擊退'},
 shuriken:{kind:'direct',pattern:'穿透手裏劍，實際命中數待核'},
 kunai:{kind:'multi',pattern:'扇形苦無；投射物計數及命中待核'},
 huuma:{kind:'multi',pattern:'巨大手裏劍去回皆可穿透；重複命中待核'},
 flaming_petals:{kind:'multi',pattern:'敵群火炎花瓣；升級增加一片，初始數待核'},
 lightning_strike:{kind:'direct',pattern:'周身電擊'},
 swirling_petal:{kind:'multi',pattern:'最大敵群手裏劍迴旋五圈，每圈實際命中待核',describedCount:5},
 spirit_charm:{kind:'hybrid',pattern:'周身火符爆炸（半徑110）及十二秒傷害 +15%、急速 +10',durationSeconds:12},
 kunai_explosion:{kind:'direct',pattern:'最大敵群延遲範圍爆炸及擊飛'},
 kunai_splash:{kind:'multi',pattern:'八方向共十六把苦無，每把可貫穿一名敵人',describedCount:16},
 cross_slash:{kind:'multi',pattern:'最強敵人十字兩刀，五秒承傷 +15%',describedCount:2},
 shadow_warrior:{kind:'multi',pattern:'最強敵人影分身三刀，後續八秒暴擊 +10%',describedCount:3,durationSeconds:8},
 triple_action:{kind:'multi',pattern:'扇形三發，命中數待核',describedCount:3},
 rapid_shower:{kind:'multi',pattern:'最近敵人連射；每升一級多一發，初始數待核'},
 spread_attack:{kind:'direct',pattern:'周身霰彈攻擊'},
 desperado:{kind:'multi',pattern:'周身多方向射擊；每升一級多一輪，初始輪數待核'},
 ground_drift:{kind:'direct',pattern:'敵群榴彈爆炸'},
 tracking:{kind:'direct',pattern:'視野內最強敵人精準射擊'},
 fire_dance:{kind:'multi',pattern:'原地向四周連射兩輪',describedCount:2},
 round_trip:{kind:'multi',pattern:'十二發子彈去回，每發可貫穿一名敵人擊退；返回命中待核',describedCount:12},
 crimson_marker:{kind:'conditional',pattern:'最強敵人精準一槍並標記十秒，承傷 +15%、可被龍尾引爆',durationSeconds:10},
 dragon_tail:{kind:'conditional',pattern:'引爆最多三名標記敵人，各自周圍 40%；無標記時最強敵人 60%',describedCount:3,secondaryFraction:0.4},
 hammer_of_god:{kind:'conditional',pattern:'最強敵人重擊、周圍 40%、暈眩一秒；標記敵人 ×1.5',secondaryFraction:0.4},
 howling_mine:{kind:'multi',pattern:'三名隨機敵人地雷延遲爆炸，周圍各自傷害',describedCount:3},
 sn_limit_break:{kind:'support',pattern:'十秒所有技能傷害 +20%、急速 +10；升級開啟時額外傷害 +5%',durationSeconds:10},
 sn_breakthrough:{kind:'conditional',pattern:'視野內最強敵人；已學不同一轉技能種類每種 +8%，至多六種 +48%'}
};
const numeric=(x:unknown)=>typeof x==='number'&&Number.isFinite(x)&&x>=0?x:null;
export function rangedSpecialSkillReference(catalog:SkillCatalog,jobId:string,skillId:string,level:unknown){
 if(catalog.server!=='hans'||catalog.schemaVersion!==1||catalog.source.sha256!==CATALOG_SHA||catalog.source.version!=='0.28.31'||!Object.hasOwn(facts,skillId))return null;
 const matches=jobSkillReference(catalog,jobId)?.flatMap(g=>owners.has(g.job.id)?g.entries.filter(e=>e.id===skillId&&e.skill?.id===skillId).map(e=>({job:g.job,skill:e.skill!})):[])??[];
 if(matches.length!==1)return null;
 const {job,skill}=matches[0],pattern=facts[skillId];
 return {skillId,owner:job.id,requestedJob:jobId,classification:pattern.kind,
  catalog:{sourceVersion:catalog.source.version,sha256:catalog.source.sha256,descriptionSource:skill.descriptionSource,baseDamage:numeric(skill.baseDamage),baseCooldown:numeric(skill.cooldown),...pattern},
  preview:hansSkillComponent(skillId,catalog.source.sha256,level),
  fullDamage:null as null,dps:null as null,
  missing:['本版角色傷害與技能倍率結算','實際命中、場景及條件事件','有效冷卻、暴擊、天賦與配裝','JERRY 與 HANS 先行版對應核實'] as const};
}
/** The following old-catalog description facts are independent of Dec29
 * damage components. Never multiply them into a newer build's damage. */
const count=(value:unknown):value is number=>typeof value==='number'&&Number.isSafeInteger(value)&&value>=0;
export function specialConditionalReference(catalog:SkillCatalog,jobId:string,skillId:string,input:unknown){
 const r=rangedSpecialSkillReference(catalog,jobId,skillId,undefined);
 if(!r)return null;
 const source={sourceVersion:r.catalog.sourceVersion,sha256:r.catalog.sha256,fullDamage:null as null};
 if(skillId==='hammer_of_god'||skillId==='metallic_sound'){
  if(typeof input!=='boolean')return null;
  return {...source,kind:'damageMultiplier' as const,value:input?1.5:1};
 }
 if(skillId==='sn_breakthrough'){
  if(!count(input))return null;
  return {...source,kind:'damageMultiplier' as const,value:1+0.08*Math.min(6,input)};
 }
 if(skillId==='counter_kick'){
  if(!count(input)||input<1)return null;
  const interval=Math.max(1,Math.round((3.6-(input-1)*0.4)*10)/10);
  return {...source,kind:'triggerIntervalSeconds' as const,value:interval};
 }
 if(skillId==='dragon_tail'){
  if(!count(input))return null;
  return {...source,kind:'markedTargets' as const,value:Math.min(input,3),primaryFraction:input===0?0.6:1,secondaryFraction:input===0?null:0.4};
 }
 return null;
}
