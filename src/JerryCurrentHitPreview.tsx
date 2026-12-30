import type {SkillCatalog} from './skills';
import type {SharedDummyScene} from './dummy-preferences';
import type {projectedPanel} from './loadout-attributes';
import {jerryCurrentJobReference} from './jerry-current-job-reference';
import {estimateJerryCurrentHit} from './jerry-current-hit';
import {CompactNumber} from './CompactNumber';
import {sameSourceSkillComponent,exactSkillClientSha} from './same-source-skill-components';
import {exactOldSkillFact} from './old-client-skill-facts';
import {conditionalSkillComponents} from './old-client-conditional-components';
import {exactOldMagicDescriptor,estimateExactOldClientHit} from './exact-old-hit';
import {jobSkillReference} from './job-skill-reference';
import oldMagic from './old-client-magic-values.json';
import oldLayers from './old-client-job-factors.json';
export function JerryCurrentHitPreview({catalog,job,skill,panel,skillBonus=0,scene,advanced=false}:{scene?:SharedDummyScene|null;advanced?:boolean;catalog:SkillCatalog;job:string;skill:string;panel:ReturnType<typeof projectedPanel>;skillBonus?:number}){
 const source=scene===undefined?null:sameSourceSkillComponent(catalog,job,skill);
 const ref=source?.descriptor??jerryCurrentJobReference(catalog,job,skill);
 const rank=catalog.jobs.find(j=>j.id===job)?.rank;
 const verifiedSource=catalog.source?.sha256===exactSkillClientSha&&catalog.source.version==='0.28.31';
 const magic=verifiedSource&&scene!==undefined?exactOldMagicDescriptor(skill):null;
 const fact=verifiedSource&&scene!==undefined?exactOldSkillFact(catalog,job,skill):null;
 const conditional=verifiedSource&&scene!==undefined?conditionalSkillComponents(catalog,job,skill):null;
 const desc=magic??fact?.descriptor??(source?{version:'0.28.31' as const,soulSha:exactSkillClientSha,skill,owner:source.owner,prePowerComponent:source.base,powerSelection:source.kind,area:false}:null);
 const owner=!!desc&&!!jobSkillReference(catalog,job)?.some(g=>g.job.id===desc.owner&&g.entries.some(e=>e.id===skill&&e.skill?.id===skill));
 const exact=desc&&scene&&owner&&[1,2,3].includes(rank??0)?estimateExactOldClientHit(desc,{meleeAtk:panel.meleeAtk,rangedAtk:panel.rangedAtk,matk:panel.matk,damageBonus:panel.damageBonus,bossUndead:panel.bossUndead,bossElite:panel.bossElite,areaSkillDmgPct:desc.area?0:undefined,hybridDmgPct:desc.powerSelection==='hybrid'?0:undefined,skillBonusPct:Math.max(0,skillBonus)},{version:'0.28.31',mainSha:oldLayers.sourceSHA,job,rank:rank as 1|2|3,mode:scene.mode,target:scene.primaryBoss?'boss':'normal',undead:false,scenario:'unmodified-direct-midpoint',cb:1,advanced,skillConditionMultiplier:1},owner):null;
 const exactMagic=magic&&oldMagic[skill as keyof typeof oldMagic];
 if(exact&&scene)return <section className="dummy-box" aria-label="基礎單次傷害估算" data-current-exact-component={skill}>
  <h4>基礎單次傷害估算</h4>
  <div className="dummy-metrics">普通命中　<CompactNumber value={exact.normal}/></div>
  <p>{scene.mode==='raid'?'團本':'一般遠征'} · {scene.primaryBoss?'首領':'一般怪'} · Lv.1</p>
  <p>技能基準冷卻 {exactMagic?exactMagic.runtimeCooldownBaseline:fact?.effectiveCD??source?.cd} 秒（未扣急速）</p>
  <p>已核對舊遊戲程式的單次分量試算；有觸發條件的技能須先成功觸發。未包含額外狀態、卡片、實戰亂數、{desc?.area?'範圍增傷、':''}{desc?.powerSelection==='hybrid'?'混合增傷、':''}其他未確認特效，不是完整戰報。</p>
  <details><summary>技能觸發條件與傷害來源</summary><p>{source?.event??fact?.eventNote??catalog.skills.find(s=>s.id===skill)?.description}</p>
   <p>單次基礎係數 {Number(exact.prePowerComponent.toFixed(4))} × 面板威力 <CompactNumber value={exact.factors.power} prefix="×"/> × 角色傷害 ×{Number(exact.factors.roleDamage.toFixed(4))} × 職業倍率 ×{exact.factors.jobGlobal} × 技能倍率 ×{exact.factors.jobSkill} × 首領及其他條件</p>
  </details>
 </section>;
 const result=ref&&rank?estimateJerryCurrentHit(ref,job,skill,rank,panel,Math.max(0,skillBonus)):null;
 if(!ref||!result)return conditional?<section className="dummy-box" aria-label="技能命中條件"><h4>技能命中條件</h4><p>{conditional.note}</p><p>基準冷卻 {conditional.cooldown} 秒（未扣急速）</p><ul>{conditional.components.map(c=><li key={c.label}>{c.label}：<CompactNumber value={c.base}/></li>)}</ul><p>{conditional.power==='status'?'以上是狀態輸入，不是傷害。':'以上是單次基礎係數，並非完整傷害；須依實際命中與條件計算。'}</p></section>:desc&&owner&&scene!==undefined?<section className="dummy-box"><h4>技能基礎資料</h4><p>單次基礎係數 {Number(desc.prePowerComponent.toFixed(4))}</p><p>基準冷卻 {exactMagic?exactMagic.runtimeCooldownBaseline:fact?.effectiveCD??source?.cd??'—'} 秒</p><p>本次角色或戰鬥條件未齊，暫時無法計算完整單次傷害。</p></section>:null;
 if(scene===null)return <p role="status">戰鬥環境尚待確認。</p>;
 const matches=scene===undefined||scene.mode==='expedition'&&!scene.primaryBoss;
 return <section className="dummy-box" aria-label="Jerry 現行版單次傷害估算" data-jerry-current-hit={matches?skill:undefined} data-jerry-current-hit-reference={!matches?skill:undefined}>
  <h4>{matches?'基礎單次傷害估算':'一般遠征・一般怪單次參考'}</h4>{!matches&&<p role="status">目前所選玩法或主目標的傷害係數待確認，以下僅供其他環境參考，不是本次戰報。</p>}
  <div className="dummy-metrics">普通命中　<CompactNumber value={result.normal}/></div>
  {result.theoreticalCritical!==null&&<p>若技能可暴擊　<CompactNumber value={result.theoreticalCritical}/></p>}
  <p>一般遠征 · 小怪 · Lv.1 · 不含未驗證條件與特效</p>{source&&<p>技能基準冷卻 {source.cd} 秒（未扣急速），{source.event}</p>}
  <details><summary>傷害來源及觸發條件</summary>
   <p>{ref.notes}</p>
   <p>{source?'經技能調整的單次基礎係數':'圖鑑基礎係數'} {Number(ref.base.toFixed(4))} × 面板威力 <CompactNumber value={result.power} prefix="×"/> × 傷害倍率 <CompactNumber value={result.damageFactor} prefix="×"/> × 已登錄職業 {result.jobFactor===null?'未登錄（未另加成）':'×'+result.jobFactor} × 技能係數 {result.skillFactor===null?'未登錄（未另加成）':'×'+result.skillFactor} × 專屬增傷倍率 {1+result.skillBonus/100}。</p>
   <small>既有 JERRY 參考模型：技能圖鑑 {result.evidence.skillCatalog}、威力曲線 {result.evidence.powerCurve}、職業層 {result.evidence.jobLayer}。不是遊戲實測，不含完整 DPS。</small>
  </details>
 </section>;
}
