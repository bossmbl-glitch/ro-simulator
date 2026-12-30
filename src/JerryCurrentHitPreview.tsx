import type {SkillCatalog} from './skills';
import type {projectedPanel} from './loadout-attributes';
import {jerryCurrentJobReference} from './jerry-current-job-reference';
import {estimateJerryCurrentHit} from './jerry-current-hit';
import {CompactNumber} from './CompactNumber';
export function JerryCurrentHitPreview({catalog,job,skill,panel,skillBonus=0}:{catalog:SkillCatalog;job:string;skill:string;panel:ReturnType<typeof projectedPanel>;skillBonus?:number}){
 const ref=jerryCurrentJobReference(catalog,job,skill);
 const rank=catalog.jobs.find(j=>j.id===job)?.rank;
 const result=ref&&rank?estimateJerryCurrentHit(ref,job,skill,rank,panel,Math.max(0,skillBonus)):null;
 if(!ref||!result)return null;
 return <section className="dummy-box" aria-label="Jerry 現行版單次傷害估算" data-jerry-current-hit={skill}>
  <h4>Jerry 現行版 · 基礎單次傷害估算</h4>
  <div className="dummy-metrics">普通命中　<CompactNumber value={result.normal}/></div>
  {result.theoreticalCritical!==null&&<p>若技能可暴擊　<CompactNumber value={result.theoreticalCritical}/></p>}
  <p>一般遠征 · 小怪 · Lv.1 · 不含未驗證條件與特效</p>
  <details><summary>傷害來源及觸發條件</summary>
   <p>{ref.notes}</p>
   <p>舊圖鑑基傷 {ref.base} × 面板威力 <CompactNumber value={result.power} prefix="×"/> × 傷害倍率 <CompactNumber value={result.damageFactor} prefix="×"/> × 已登錄職業 {result.jobFactor===null?'未登錄（未另加成）':'×'+result.jobFactor} × 技能係數 {result.skillFactor===null?'未登錄（未另加成）':'×'+result.skillFactor} × 專屬增傷倍率 {1+result.skillBonus/100}。</p>
   <small>既有 JERRY 參考模型：技能圖鑑 {result.evidence.skillCatalog}、威力曲線 {result.evidence.powerCurve}、職業層 {result.evidence.jobLayer}。不是遊戲實測，不含完整 DPS。</small>
  </details>
 </section>;
}
