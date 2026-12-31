import {decodeCareer,jobLineage,talentList,type TalentCatalog} from './talents.ts';
import {localizedSkillName,type Skill,type SkillCatalog} from './skills.ts';
import {THIEF_AMBUSH_02831} from './hans-private-v02831-ambush-reference.ts';
type Entry={nodeId:string;skill:string|null;label:string;trigger:string;event:string};
const e=(nodeId:string,skill:string|null,label:string,trigger:string,event:string):Entry=>({nodeId,skill,label,trigger,event});
export const selectedTalentEventReferences=[
 e('thief.2.ambush',null,'伏擊','原傷害事件暴擊，2 公尺內其他存活目標','每位目標以父擊最終傷害 ×30% 送入第二次傷害結算；伏擊不能觸發自身。'),
 e('guillotine_cross.0.s2af','cross_ripper_slasher','彈跳','原技能有效命中，有另一個符合距離的存活目標','延遲 0.12 秒，父擊最終傷害 ×100% 重新結算；不重複觸發同一彈跳。'),
 e('guillotine_cross.0.s1a3','rolling_cutter','出血','迴旋斬命中，依天賦階級','每階 ×15% 父擊，3 秒出血；與其他出血來源重疊須另外結算。'),
 e('blacksmith.0.s2af','axe_boomerang','彈跳斧','原技能命中、另一近敵存活','父擊 ×100% 重新結算，延遲 0.12 秒，不自己連鎖。'),
 e('alchemist.0.s1af','acid_terror','連鎖反應','原技能命中、另一近敵存活','父擊 ×100% 重新結算，延遲 0.12 秒，不自己連鎖。'),
 e('rebellion_rank3.0.s2af','round_trip','彈跳','原技能命中、另一近敵存活','父擊 ×100% 重新結算，延遲 0.12 秒，不自己連鎖。'),
 e('soul_reaper.0.s1af','espa','彈跳','原技能命中、另一近敵存活','父擊 ×100% 重新結算，延遲 0.12 秒，不自己連鎖。'),
 e('assassin.0.s1a3','sonic_blow','出血','音速投擲每次實際命中','每階 ×15% 父擊，3 秒出血；多段逐擊疊加。'),
 e('assassin.0.s2a2','grimtooth','出血','無影之牙每次實際命中','每階 ×20% 父擊，3 秒出血；每次命中獨立疊加。'),
 e('monk.1.s1b3','chain_combo','出血','連環全身掌每次實際命中','每階 ×15% 父擊，3 秒出血；最高2階。'),
 e('hunter.0.steel_crow','blitz_beat','鋼爪出血','閃電衝擊命中、天賦階級','每階 ×15% 父擊，3 秒出血；重疊另外結算。'),
 e('genetic.0.s2b2','cart_tornado','推車龍捲風出血','原技能命中、天賦階級','每階 ×15% 父擊，3 秒出血；重疊另外結算。'),
 e('mechanic.1.s1a3','flame_launcher','火焰噴射器出血','原技能命中、天賦階級','每階 ×15% 父擊，3 秒出血；重疊另外結算。'),
 e('hunter.1.rearm','claymore_trap','重新設置','非大型陷阱再次被踩踏','每陷阱最多兩次引爆，觸發間隔 0.8 秒，不假定全命中。'),
 e('ranger.1.s1af','cluster_bomb','集束炸彈・火焰地帶','原技能命中產生區域','4 秒，每秒對實際範圍目標以父擊 ×20% 重新結算。'),
 e('wizard.0.s2af','fire_pillar','火柱・烈焰之地','原技能命中產生區域','4 秒，每秒對實際範圍目標以父擊 ×20% 重新結算。'),
 e('rune_knight.0.s1af','ignition_break','點火爆破・火焰區域','原技能命中產生區域','4 秒，每秒對實際範圍目標以父擊 ×20% 重新結算。'),
 e('archer.0.aa_storm',null,'齊射風暴','普通攻擊暴擊，40%機率；二連矢可施放','追加二連矢，基礎傷害 30%；不耗正常冷卻。'),
 e('assassin.0.s1af',null,'反應音速','普通攻擊、指定技能未被觸發間隔限制','12% 基礎機率（額外強化最高30%），追加音投分量14.7%。'),
 e('genetic.0.s2af',null,'推車龍捲風追加','普通攻擊、指定技能未被觸發間隔限制','12% 基礎機率（額外強化最高30%），追加技能分量39.5%。'),
 e('thief.2.shadow_fan','fan_of_knives','從陰影現身','解除隱匿時','額外刀扇；術式與兩輪命中各自結算。'),
 e('mage.0.meteor',null,'孿生之火','火系法術且存在另一個合法目標','向其他目標重複20%傷害，原觸發與命中另計。'),
 e('archer.1.convergence',null,'元素交融','奧術吸入燃燒中的非首領存活敵人','3 公尺基礎火爆，再施加燃燒；第二次傷害結算。'),
 e('merchant.2.maximize','mammonite','武器值最大化','金錢攻擊且有5 Zeny（終結塔另有條件）','主傷增加35%，附近50%命中傷；最後結算另計。'),
] as const;
export function selectedTalentEventFacts(catalog:TalentCatalog|null,job:string,packed:string,skill:string){
 if(!catalog||catalog.sourceCommit!==THIEF_AMBUSH_02831.talentCommit||catalog.sha256!==THIEF_AMBUSH_02831.talentSha||!packed||!skill)return [];
 const decoded=decodeCareer(catalog,packed);if(decoded.error||!decoded.career||decoded.career.active!==job)return [];
 const current=catalog.jobs.find(j=>j.job===job);if(!current)return [];
 const lineage=jobLineage(catalog,current);const nodes=new Map(lineage.flatMap(j=>talentList(j).map(n=>[n.id,{n,j}] as const)));
 return selectedTalentEventReferences.flatMap(row=>{
  const match=nodes.get(row.nodeId);if(!match||row.skill&&row.skill!==skill)return [];
  const rank=decoded.career!.builds[match.j.job]?.[row.nodeId];
  return Number.isInteger(rank)&&rank>0&&rank<=match.n.maxRank?[{...row,rank,source:'同源遊戲程式的條件，完整現行傷害尚無對照',finalDamage:null}]:[];
 });
}

/** Talent references can be ready before the asynchronously loaded skill catalog.
 * Keep selected effects visible without requiring either catalog or skill lookup. */
export function selectedTalentEventSkillLabel(trigger:string,chosenSkill:string,skill:Skill|null|undefined,catalog:SkillCatalog|null):string{
 if(trigger.startsWith('普通攻擊'))return '普攻';
 const resolved=skill??catalog?.skills.find(s=>s.id===chosenSkill);
 return resolved?localizedSkillName(resolved):chosenSkill==='rolling_cutter'?'迴旋斬':'目前技能';
}
