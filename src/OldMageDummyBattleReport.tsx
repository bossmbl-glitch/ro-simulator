import type {SharedDummyScene} from './dummy-preferences';
import type {projectedPanel} from './loadout-attributes';
import {projectOldMageDummy} from './old-mage-dummy-projection';
import {projectOldRangedDummy} from './old-ranged-dummy-projection';
import {exactOldRangedDefinition} from './exact-old-ranged-scheduler';
import {scheduleExactOldSummon,OLD_SUMMON_SOURCE} from './exact-old-summon-scheduler';
import {CompactNumber} from './CompactNumber';
const mageSkills=new Set(['lightning','firebolt','coldbolt','soul_strike','napalm','frost_diver','thunderstorm','fire_wall','sight']);
const summonOwner=(job:string,skill:string)=>['call_homunculus','summon_flora'].includes(skill)&&['alchemist','genetic'].includes(job)||skill==='silver_sniper'&&job==='mechanic'||skill==='shadow_warrior'&&job==='kagerou_rank3'||skill==='warg_strike'&&job==='ranger';
export function hasScheduledSkillModel(job:string,skill:string){
 if(summonOwner(job,skill))return true;
 if(['mage','wizard','sage','warlock','sorcerer'].includes(job)&&mageSkills.has(skill))return true;
 const q=exactOldRangedDefinition(skill);
 return !!q&&(['archer','hunter','ranger','bard','minstrel'].includes(job))&&(q.owner==='archer'||q.owner==='hunter'&&['hunter','ranger'].includes(job)||q.owner==='ranger'&&job==='ranger');
}
export function OldMageDummyBattleReport({job,skill,name,scene,panel,skillBonus,advanced}:{job:string;skill:string;name:string;scene:SharedDummyScene;panel:ReturnType<typeof projectedPanel>;skillBonus:number;advanced:boolean}){
 const input={job,skill,scene,panel:{matk:panel.matk,meleeAtk:panel.meleeAtk,rangedAtk:panel.rangedAtk,damageBonus:panel.damageBonus,bossUndead:panel.bossUndead,bossElite:panel.bossElite,areaSkillDmgPct:0,hybridDmgPct:0,skillBonusPct:Math.max(0,skillBonus)},timing:{hastePct:panel.haste,skillCooldownHastePct:0,buffHastePct:0,dex:panel.stats.dex,castHasteRatio:panel.castHaste/100,skillCastHasteRatio:0,buffCastHasteRatio:0,endlessMultiplier:1,projectileSpeedMultiplier:1+panel.projectileSpeed/100,skillProjectileSpeedRatio:0},advanced};
 const mage=projectOldMageDummy(input),ranged=mage?null:projectOldRangedDummy(input);
 type SummonInput=Parameters<typeof scheduleExactOldSummon>[0];
 const summon=!mage&&!ranged&&summonOwner(job,skill)?scheduleExactOldSummon({version:'0.28.31',mainSha:OLD_SUMMON_SOURCE.mainSha,soulSha:OLD_SUMMON_SOURCE.soulSha,job:job as SummonInput['job'],skill:skill as SummonInput['skill'],level:1,mode:scene.mode,duration:scene.duration,timing:input.timing,modifiers:{countBonus:0,durationRatio:0,homunHasteRatio:0},panel:input.panel,targets:[{id:'target:0',category:scene.primaryBoss?'boss':'normal',undead:false,primary:true}],casts:[],checks:[],contactMode:'hypothetical-single-static-dummy',scenario:'unmodified-direct-midpoint',cb:1,advanced}):null;
 const r=mage??ranged??(summon?{schedule:summon,spatialUnknown:false}:null);
 if(!r)return null;
 const {schedule}=r,rows=schedule.ledger.filter(e=>e.damage!==null&&e.damage>0),a=schedule.aggregate,first=rows[0]?.time??null,peak=rows.reduce((max,e)=>Math.max(max,e.damage??0),0);
 return <section className="dummy-box" aria-label="固定木樁技能戰報" data-fixed-skill-model={skill}>
  <h4>{name}・固定木樁戰報</h4>{summon&&<p>召喚物只計算始終在攻擊範圍內的一個主目標；其他目標、召喚數量強化、額外暴擊及濺射不計入。</p>}{ranged&&<p>單次基礎係數：{ranged.schedule.definition.base}</p>}
  <p>以目前角色、選定的木樁命中數、普通命中及固定冷卻估算。不含暴擊、雙重施放、額外特效與實戰移動。</p>
  <p>預計施放 {schedule.nominalCasts.length} 次，詠唱 {mage?.schedule.timing.cast.toFixed(2)??ranged?.schedule.timing.castTime.toFixed(2)??'0.00'} 秒，冷卻 {mage?.schedule.timing.cooldown.toFixed(2)??ranged?.schedule.timing.cd.toFixed(2)??summon?.definition.cd.toFixed(2)} 秒。</p>
  {r.spatialUnknown?<p>此技能需判斷投射物、移動或範圍與敵人的實際接觸，暫不推定命中傷害。</p>:<>
    <dl className="dummy-source-summary"><div><dt>{a.allDamage===null?'已估累計傷害':'基礎累計傷害'}</dt><dd><CompactNumber value={a.knownDamage}/></dd></div>
    <div><dt>基礎 DPS</dt><dd>{first===null||a.allDamage===null?'—':<CompactNumber value={a.allDamage/Math.max(1,scene.duration-first)}/>}</dd></div>
    <div><dt>最高一擊</dt><dd>{rows.length?<CompactNumber value={peak}/>: '—'}</dd></div>
    <div><dt>首擊時間</dt><dd>{first===null?'—':first.toFixed(2)+' 秒'}</dd></div>
    <div><dt>主目標傷害</dt><dd>{a.primaryDamage===null?'—':<CompactNumber value={a.primaryDamage}/>}</dd></div>
    <div><dt>命中次數</dt><dd>{rows.length}</dd></div><div><dt>已計傷害占比</dt><dd>{a.allDamage!==null&&a.allDamage>0?'100%':'—'}</dd></div></dl>
    {a.unknownEvents>0&&<p>另有 {a.unknownEvents} 筆無法確定的命中，未計入傷害。</p>}
    <details><summary>逐筆傷害（{rows.length} 筆）</summary><ul>{rows.slice(0,120).map(e=><li key={e.id}>{e.time.toFixed(2)} 秒　目標 {Number(e.target?.split(':').at(-1))+1}　<CompactNumber value={e.damage!}/></li>)}</ul>{rows.length>120&&<p>僅顯示前120筆，合計仍含全數。</p>}</details>
  </>}
 </section>;
}
