import {hansSkillComponent} from './hans-skill-components.ts';

export const meleeCatalogSha='111e988304356175eb7f1e45e7903b2ff90e9162b23f264e687796612e77178c';
/** Audited skill identities from the HANS 0.28.31 catalog; not a whitelist of
 * learned skills, not a claim of a complete damage model. */
export const meleeJobSkills={
 swordsman:['bash','magnum','sword_dance','shield_bash','provoke','demoralizing_shout','endure','hp_recovery'],
 knight:['brandish_spear','charge_attack','pierce','spear_boomerang','auto_counter','bowling_bash'],
 crusader:['spear_quicken','shield_charge','holy_cross','grand_cross','shield_boomerang','auto_guard'],
 rune_knight:['ignition_break','giant_growth','dragon_breath','dragon_howling','hundred_spear','wind_cutter'],
 royal_guard:['cannon_spear','inspiration','shield_press','prestige','earth_drive','genesis_ray'],
 thief:['envenom','sand_attack','hiding','throw_stone','poison_bomb','shadowstep','fan_of_knives','caltrops'],
 assassin:['sonic_blow','grimtooth','enchant_poison','venom_dust','cloaking','venom_knife'],
 rogue:['back_stab','raid','divest_weapon','intimidate','steal_coin','graffiti'],
 guillotine_cross:['rolling_cutter','cross_ripper_slasher','cross_impact','dark_claw','poison_smoke','hallucination_walk'],
 shadow_chaser:['triangle_shot','masquerade','fatal_menace','feint_bomb','reproduce','auto_shadow_spell'],
 merchant:['mammonite','cart_revolution','zeny_rain','cart_rush','vending','crazy_uproar','enlarge_weight'],
 blacksmith:['axe_tornado','axe_boomerang','weapon_perfection','rush_quake','greed','ore_discovery'],
 alchemist:['acid_terror','demonstration','call_homunculus','summon_flora','potion_pitcher','chemical_protection'],
 mechanic:['arms_cannon','cold_slower','flame_launcher','neutral_barrier','silver_sniper','vulcan_arm'],
 genetic:['cart_cannon','cart_tornado','hells_plant','mandragora_howl','spore_explosion','acid_demonstration']
} as const;
type Job=keyof typeof meleeJobSkills;
type Skill=(typeof meleeJobSkills)[Job][number];
const jobBySkill=new Map<string,Job>(Object.entries(meleeJobSkills).flatMap(([job,skills])=>skills.map(id=>[id,job as Job])));
const schedule:Partial<Record<Skill,string>>={
 sword_dance:'三波斬擊，半徑逐波增加；近身敵人可以三波均命中。',
 pierce:'對最近敵人三次突刺。',
 charge_attack:'依衝鋒距離加傷，最高 2 倍；缺距離曲線與基礎係數。',
 spear_boomerang:'貫穿後返回；返回是否另算命中待核。',
 auto_counter:'被敵人擊中才反擊，附近敵人受較低傷害。',
 bowling_bash:'主目標兩次；後方敵人受每次打擊 60% 傷害。',
 holy_cross:'對最近敵人兩道聖光；不死系 ×2。',
 grand_cross:'不死系 ×2；施放消耗目前 HP 8% 並立刻補回，扣血事件是否可觸發卡片待核。',
 shield_boomerang:'擲出盾牌後返回；需盾牌，回程是否另算傷害待核。',
 hundred_spear:'最強目標五次；每次附近敵人承受一半傷害。',
 dragon_breath:'滿血 +30% 傷害；缺基礎係數與 HP 曲線。',
 earth_drive:'周圍震地三次。',
 genesis_ray:'五道光；不死系 ×2；身旁每敵 +1.5%，上限 +15%；升級 +1 道光。',
 poison_bomb:'毒藥瓶直傷與 6 秒嚴重中毒分開；毒跳間隔與係數待核。',
 envenom:'刺擊直傷後中毒；毒跳間隔、持續時間與係數待核。',
 fan_of_knives:'兩輪刀扇命中附近目標。',
 caltrops:'踩中才受傷；鐵蒺藜數量、持續時間隨升級，重複判定待核。',
 sonic_blow:'對最近敵人八刀。',
 enchant_poison:'12 秒期間物理攻擊附加中毒；說明為每秒 5 點、持續 3 秒且隨 ATK 增加；ATK 函式、事件計時及堆疊待核。',
 venom_dust:'6 秒嚴重中毒區域，毒跳與重疊待核。',
 venom_knife:'穿透一名敵人並使其嚴重中毒；第二命中倍率及毒跳待核。',
 rolling_cutter:'迴旋 +1 計數，最多 5；下次十字撕裂斬每層 +12%。',
 cross_ripper_slasher:'朝視野內四敵甩四刀，每刀也掃鄰敵；消耗全部迴旋計數，不可直接視為同一敵人四次。',
 cross_impact:'對最強目標七道十字斬。',
 dark_claw:'最強兩敵、三道爪；附加 6 秒受到所有傷害 +20%，作用時點待核。',
 poison_smoke:'跟隨角色的 6 秒毒雲；毒跳/延長/堆疊待核。',
 triangle_shot:'一次三支箭，每支穿透一名敵人；不可直接假設單敵命中三箭。',
 reproduce:'隨機法術六下；各法術係數、事件率與狀態待核。',
 auto_shadow_spell:'10 秒內每次技能命中有 20% 追加隨機法術；追加事件係數待核。',
 zeny_rain:'三波金幣；對一般敵人額外金錢傷害 50%／首領所有傷害 +30% 持續 10 秒；生效時點待核。',
 vending:'吸引 2 秒後爆炸。',
 axe_tornado:'周圍三圈，每圈造成傷害。',
 axe_boomerang:'貫穿後返回；返回是否另算命中待核。',
 ore_discovery:'六顆石頭，升級 +1；每顆命中數和重疊待核。',
 demonstration:'6 秒燃燒地面；燃燒傷害與事件排程待核。',
 call_homunculus:'召喚 18 秒，每秒撲向最近敵人；第一次/最後一次施擊時間待核。',
 summon_flora:'召喚 14 秒；啃咬間隔與係數待核。',
 cart_tornado:'推車三圈，每圈攻擊周圍敵人。',
 hells_plant:'持續 12 秒，每 0.8 秒啃咬一敵並波及鄰敵；第一擊時間與鄰敵倍率待核。',
 spore_explosion:'1 秒後最強目標與附近敵人受爆炸傷害。',
 acid_demonstration:'對最強敵人五瓶，附加 3 秒受傷 +10%；附加效果生效時點待核。',
 flame_launcher:'直線三段火焰。',
 silver_sniper:'持續10秒，每0.8秒射最近敵人；首末事件時間與係數待核。',
 vulcan_arm:'朝最近敵人五發子彈。'
};
const poison=new Set<Skill>(['envenom','poison_bomb','enchant_poison','venom_dust','venom_knife','poison_smoke']);
const nondamage=new Set<Skill>(['provoke','endure','hp_recovery','spear_quicken','auto_guard','giant_growth','inspiration','prestige','hiding','shadowstep','enchant_poison','cloaking','divest_weapon','hallucination_walk','masquerade','auto_shadow_spell','crazy_uproar','enlarge_weight','weapon_perfection','potion_pitcher','chemical_protection','neutral_barrier']);
/** Exact isolated V0.28.31 description arithmetic only. Runtime ordering,
 * ATK/MATK, bonuses and DPS remain unverified. Do not feed 12/29 values into
 * this function as though the sources were the same client build. */
export function crossRipperCounterReference(catalogSha:unknown,stacks:unknown){
 if(catalogSha!==meleeCatalogSha||typeof stacks!=='number'||!Number.isSafeInteger(stacks)||stacks<0||stacks>5)return null;
 return {sourceVersion:'0.28.31' as const,stacksBefore:stacks,multiplier:(100+12*stacks)/100,stacksAfter:0 as const};
}
export function meleeSkillReference(id:string,catalogSha:unknown,level:unknown,stacks?:unknown){
 const job=jobBySkill.get(id);
 if(!job||catalogSha!==meleeCatalogSha)return null;
 const component=hansSkillComponent(id,catalogSha,level);
 return {job,skillId:id,catalogVersion:'0.28.31' as const,descriptionSourceSha:meleeCatalogSha,
  component,
  eventReference:schedule[id as Skill]??null,
  poisonDamage:'unknown' as const satisfies 'unknown',
  hasPoisonMechanic:poison.has(id as Skill),
  kind:poison.has(id as Skill)&&nondamage.has(id as Skill)?'conditional-status':nondamage.has(id as Skill)?'support-or-trigger': 'damage-or-status',
  counter:id==='cross_ripper_slasher'?crossRipperCounterReference(catalogSha,stacks):null,
  fullDamage:null,eligible:null,dps:null
 };
}
