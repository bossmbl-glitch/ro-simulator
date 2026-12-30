import type {SharedDummyScene} from './dummy-preferences';
import type {projectedPanel} from './loadout-attributes';
import {projectOldMageDummy} from './old-mage-dummy-projection';
import {projectOldRangedDummy} from './old-ranged-dummy-projection';
import {exactOldRangedDefinition} from './exact-old-ranged-scheduler';
import {OLD_SUMMON_SOURCE} from './exact-old-summon-scheduler';
import {projectOldMerchantDummy,hasMerchantScheduledSkill} from './old-merchant-dummy-projection';
import {projectOldRogueStarDummy,hasRogueStarScheduledSkill} from './old-rogue-star-dummy-projection';
import {projectOldSpecialDummy,hasSpecialScheduledSkill} from './old-special-dummy-projection';
import {scheduleExactOldMerchantSummon} from './exact-old-merchant-summons';
import {projectOldPriestMonkDummy,hasPriestMonkScheduledSkill} from './old-priest-monk-dummy-projection';
import {projectOldMeleeDummy,hasMeleeScheduledSkill} from './old-melee-dummy-projection';
import {projectIndependentBounceZone} from './old-conditional-bounce-zone-projection';
import {projectIndependentSkillBleed} from './old-conditional-skill-bleed';
import type {TalentCatalog} from './talents';
import {CompactNumber} from './CompactNumber';
const mageSkills=new Set(['lightning','firebolt','coldbolt','soul_strike','napalm','frost_diver','thunderstorm','fire_wall','sight']);
const summonOwner=(job:string,skill:string)=>['call_homunculus','summon_flora'].includes(skill)&&['alchemist','genetic'].includes(job)||skill==='silver_sniper'&&job==='mechanic'||skill==='shadow_warrior'&&job==='kagerou_rank3'||skill==='warg_strike'&&job==='ranger'||skill==='hells_plant'&&job==='genetic';
export function hasScheduledSkillModel(job:string,skill:string){
 if(summonOwner(job,skill)||hasMeleeScheduledSkill(job,skill)||hasPriestMonkScheduledSkill(job,skill)||hasMerchantScheduledSkill(job,skill)||hasRogueStarScheduledSkill(job,skill)||hasSpecialScheduledSkill(job,skill))return true;
 if(['mage','wizard','sage','warlock','sorcerer'].includes(job)&&mageSkills.has(skill))return true;
 const q=exactOldRangedDefinition(skill);
 return !!q&&(['archer','hunter','ranger','bard','minstrel'].includes(job))&&(q.owner==='archer'||q.owner==='hunter'&&['hunter','ranger'].includes(job)||q.owner==='ranger'&&job==='ranger');
}
export function OldMageDummyBattleReport({job,skill,name,scene,panel,skillBonus,advanced,talentCatalog,packedTalent}:{job:string;skill:string;name:string;scene:SharedDummyScene;panel:ReturnType<typeof projectedPanel>;skillBonus:number;advanced:boolean;talentCatalog?:TalentCatalog|null;packedTalent?:string}){
 const input={job,skill,scene,panel:{matk:panel.matk,meleeAtk:panel.meleeAtk,rangedAtk:panel.rangedAtk,damageBonus:panel.damageBonus,bossUndead:panel.bossUndead,bossElite:panel.bossElite,areaSkillDmgPct:0,hybridDmgPct:0,skillBonusPct:Math.max(0,skillBonus)},timing:{hastePct:panel.haste,skillCooldownHastePct:0,buffHastePct:0,dex:panel.stats.dex,castHasteRatio:panel.castHaste/100,skillCastHasteRatio:0,buffCastHasteRatio:0,endlessMultiplier:1,projectileSpeedMultiplier:1+panel.projectileSpeed/100,skillProjectileSpeedRatio:0},advanced};
 const mage=projectOldMageDummy(input),ranged=mage?null:projectOldRangedDummy(input),melee=mage||ranged?null:projectOldMeleeDummy(input),priest=mage||ranged||melee?null:projectOldPriestMonkDummy(input),merchant=mage||ranged||melee||priest?null:projectOldMerchantDummy(input),rogueStar=mage||ranged||melee||priest||merchant?null:projectOldRogueStarDummy(input),special=mage||ranged||melee||priest||merchant||rogueStar?null:projectOldSpecialDummy(input);
 type SummonInput=Parameters<typeof scheduleExactOldMerchantSummon>[0];
 const summon=!mage&&!ranged&&!melee&&!priest&&!merchant&&!rogueStar&&!special&&summonOwner(job,skill)?scheduleExactOldMerchantSummon({version:'0.28.31',mainSha:OLD_SUMMON_SOURCE.mainSha,soulSha:OLD_SUMMON_SOURCE.soulSha,job:job as SummonInput['job'],skill:skill as SummonInput['skill'],level:1,mode:scene.mode,duration:scene.duration,timing:input.timing,modifiers:{countBonus:0,durationRatio:0,homunHasteRatio:0},panel:input.panel,targets:[{id:'target:0',category:scene.primaryBoss?'boss':'normal',undead:false,primary:true}],casts:[],checks:[],contactMode:'hypothetical-single-static-dummy',scenario:'unmodified-direct-midpoint',cb:1,advanced}):null;
 const r=mage??ranged??melee??priest??merchant??rogueStar??special??(summon?{schedule:summon,spatialUnknown:false}:null);
 if(!r)return null;
 const {schedule}=r,rows=schedule.ledger.filter(e=>e.damage!==null&&e.damage>0),a=schedule.aggregate,first=rows[0]?.time??null,peak=rows.reduce((max,e)=>Math.max(max,e.damage??0),0);
 const extra=packedTalent&&talentCatalog?projectIndependentBounceZone({catalog:talentCatalog,packedTalent,job,skill,scene,advanced,damageBonus:panel.damageBonus,bossUndead:panel.bossUndead,bossElite:panel.bossElite,ledger:schedule.ledger}):null;
 const bleed=packedTalent&&talentCatalog?projectIndependentSkillBleed({talentCatalog,packedTalent,job,skill,duration:scene.duration,dotBonusPercent:panel.dot,ledger:schedule.ledger}):null;
 return <section className="dummy-box" aria-label="固定木樁技能戰報" data-fixed-skill-model={skill}>
  <h4>{name}・固定木樁戰報</h4>{summon&&<p>召喚物只計算始終在攻擊範圍內的一個主目標；其他目標、召喚數量強化、額外暴擊及濺射不計入。</p>}{melee?.rollingStacks===0&&<p>本次只施放十字撕裂斬，未先累積迴旋層數。</p>}{melee&&<p>單次基礎係數：{melee.schedule.definition.base.toFixed(2)}</p>}{merchant&&<p>單次基礎係數：{merchant.schedule.definition.base}；金錢、標記、毒及其他命中狀態不累積於此基礎戰報。</p>}{rogueStar&&<p>單次基礎係數：{rogueStar.schedule.definition.base}；動態落點、印記及自傷條件須另行確認。</p>}{special&&<p>歷史同源基礎係數：{special.schedule.definition.base}；技能移動、印記、詛咒、靈魂數及自我強化條件未確認時不推定傷害。</p>}{priest&&<p>單次基礎係數：{priest.schedule.definition.base}</p>}{ranged&&<p>單次基礎係數：{ranged.schedule.definition.base}</p>}
  <p>以目前角色、選定的木樁命中數、普通命中及固定冷卻估算。不含暴擊、雙重施放、額外特效與實戰移動。</p>
  <p>預計施放 {schedule.nominalCasts.length} 次，詠唱 {mage?.schedule.timing.cast.toFixed(2)??ranged?.schedule.timing.castTime.toFixed(2)??priest?.schedule.timing.cast.toFixed(2)??special?.schedule.timing.castTime.toFixed(2)??'0.00'} 秒，冷卻 {mage?.schedule.timing.cooldown.toFixed(2)??ranged?.schedule.timing.cd.toFixed(2)??melee?.schedule.timing.cd.toFixed(2)??priest?.schedule.timing.cd.toFixed(2)??merchant?.schedule.timing.cooldown.toFixed(2)??rogueStar?.schedule.timing.cd.toFixed(2)??special?.schedule.timing.cooldown.toFixed(2)??summon?.definition.cd.toFixed(2)} 秒。</p>
  {r.spatialUnknown?<p>此技能需判斷實際接觸、移動或狀態重疊，暫不推定命中傷害。</p>:<>
    <dl className="dummy-source-summary"><div><dt>{a.allDamage===null?'已估累計傷害':'基礎累計傷害'}</dt><dd><CompactNumber value={a.knownDamage}/></dd></div>
    <div><dt>基礎 DPS</dt><dd>{first===null||a.allDamage===null?'—':<CompactNumber value={a.allDamage/Math.max(1,scene.duration-first)}/>}</dd></div>
    <div><dt>最高一擊</dt><dd>{rows.length?<CompactNumber value={peak}/>: '—'}</dd></div>
    <div><dt>首擊時間</dt><dd>{first===null?'—':first.toFixed(2)+' 秒'}</dd></div>
    <div><dt>主目標傷害</dt><dd>{a.primaryDamage===null?'—':<CompactNumber value={a.primaryDamage}/>}</dd></div>
    <div><dt>命中次數</dt><dd>{rows.length}</dd></div><div><dt>已計傷害占比</dt><dd>{a.allDamage!==null&&a.allDamage>0?'100%':'—'}</dd></div></dl>
    {a.unknownEvents>0&&<p>另有 {a.unknownEvents} 筆無法確定的命中，未計入傷害。</p>}
    <details><summary>逐筆傷害（{rows.length} 筆）</summary><ul>{rows.slice(0,120).map(e=><li key={e.id}>{e.time.toFixed(2)} 秒　目標 {Number(e.target?.split(':').at(-1))+1}　<CompactNumber value={e.damage!}/></li>)}</ul>{rows.length>120&&<p>僅顯示前120筆，合計仍含全數。</p>}</details>
  </>}
 {extra&&<section className="dummy-box" aria-label="獨立天賦傷害試算"><h4>{name}・{extra.label}</h4><p>限定普通命中的固定木樁場景，依原傷害重新結算；不含其他特效、額外暴擊或遊戲實測，不併入現行總傷害。</p><dl className="dummy-source-summary"><div><dt>累計試算傷害</dt><dd>{extra.modelTotal===null?'—':<CompactNumber value={extra.modelTotal}/>}</dd></div><div><dt>基礎 DPS 試算</dt><dd>{extra.modelDps===null?'—':<CompactNumber value={extra.modelDps}/>}</dd></div><div><dt>最高一擊</dt><dd>{extra.rows[0]?.highestModelHit==null?'—':<CompactNumber value={extra.rows[0].highestModelHit}/>}</dd></div><div><dt>首次命中</dt><dd>{extra.rows[0]?.firstCandidateTime==null?'—':extra.rows[0].firstCandidateTime.toFixed(2)+' 秒'}</dd></div><div><dt>命中次數</dt><dd>{extra.events.length}</dd></div></dl></section>}
 {bleed&&<section className="dummy-box" aria-label="天賦出血獨立試算"><h4>{name}・出血</h4><p>依上方普通命中傷害、每半秒結算的固定場景試算，其他出血/暴擊未納入，不併入現行總傷害。</p><dl className="dummy-source-summary"><div><dt>累計出血試算</dt><dd><CompactNumber value={bleed.total}/></dd></div><div><dt>出血 DPS 試算</dt><dd><CompactNumber value={bleed.dps}/></dd></div><div><dt>最高一擊</dt><dd><CompactNumber value={bleed.maxHit}/></dd></div><div><dt>首次出血</dt><dd>{bleed.first.toFixed(2)} 秒</dd></div><div><dt>出血次數</dt><dd>{bleed.hits}</dd></div></dl></section>}
 </section>;
}
