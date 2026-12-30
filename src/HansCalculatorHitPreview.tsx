import type {SkillCatalog} from './skills';
import type {projectedPanel} from './loadout-attributes';
import {attackPower} from './damage-formula';
import {estimatePublicCalculatorHit,supportedReferencePower,type PublicCalculatorCase} from './hans-public-calculator-model';
import source from './data/hans-calculator-initial-cases.json';
import hunter from './hans-calculator-hunter-cases.json';
import special from './hans-calculator-special-cases.json';
import magic from './hans-calculator-magic-cases.json';
import melee from './hans-calculator-melee-cases.json';
import {CompactNumber} from './CompactNumber';
import {hansSignatureOverlapReference} from './hans-signature-overlap-reference';
import {hansPublicSkillConditionReference} from './hans-public-skill-condition-reference';
const primary=[...hunter.cases,...magic.cases,...special.cases,...melee.cases] as PublicCalculatorCase[];
const cases:readonly PublicCalculatorCase[]=[...primary.filter((c,i)=>primary.findIndex(h=>h.job===c.job&&h.skill===c.skill)===i),...(source.cases as PublicCalculatorCase[]).filter(c=>!primary.some(h=>h.job===c.job&&h.skill===c.skill))];
/** This is an explicit cross-reference scenario using the role panel as input,
 * not a conversion of HANS values into JERRY or a new current-game DPS model. */
export function HansCalculatorHitPreview({catalog,job,skill,panel,skillBonus=0,signatureSelected=false}:{catalog:SkillCatalog;job:string;skill:string;panel:ReturnType<typeof projectedPanel>;skillBonus?:number;signatureSelected?:boolean}){
 const matches=cases.filter(c=>c.job===job&&c.skill===skill);
 const row=matches.length===1?matches[0]:null;
 const rank=catalog.jobs.find(j=>j.id===job)?.rank;
 if(!row||rank===undefined)return null;
 const kind=supportedReferencePower(row);
 if(!kind||row.cooldownCorrection!==undefined&&panel.haste!==0)return null;
 const atk=kind==='melee'?panel.meleeAtk:kind==='ranged'?panel.rangedAtk:kind==='magic'?panel.matk:kind==='max-all'?Math.max(panel.meleeAtk,panel.rangedAtk,panel.matk):Math.max(panel.meleeAtk,panel.matk);
 const powerPct=attackPower(atk,rank===1?1:2)*100;
 const damageMultiplier=1+panel.damageBonus/100;
 const result=estimatePublicCalculatorHit(row,{job,skill,level:1,mode:'expedition',target:'normal',signature:false,powerPct,damageMultiplier,
  skillBonusPct:Math.max(0,skillBonus),criticalMultiplier:panel.critMult});
 if(!result)return null;
 const selectedSignature=signatureSelected?hansSignatureOverlapReference({job,skill,mode:"expedition",target:"normal",selected:true}):null;
 const factor=selectedSignature?.incrementalFactor??1;
 const condition=hansPublicSkillConditionReference(catalog,job,skill);
 const secondary=condition?.mainBase===row.base&&condition.secondaryBase!==null&&row.base>0?result.normal*factor*condition.secondaryBase/row.base:null;
 return <section className="dummy-box" aria-label="HANS 先行版單次傷害參考" data-hans-hit-reference={skill}>
  <h4>HANS 先行版 · 單次傷害估算</h4>
  <div className="dummy-metrics">普通命中　<CompactNumber value={result.normal*factor}/></div>
  {secondary!==null&&<div className="dummy-metrics">周圍單次命中　<CompactNumber value={secondary}/></div>}
  {result.critical!==null&&<div className="dummy-metrics">暴擊命中　<CompactNumber value={result.critical*factor}/></div>}
  {result.allIfHit!==null&&<p>整招全中（{row.hitCount} 次）　<CompactNumber value={result.allIfHit*factor}/></p>}
  <p>一般遠征 · 小怪 · Lv.1 · {selectedSignature?"已選招牌（先行試算）":"未套招牌"}</p>
  {(row.scenario||row.condition||row.cooldownCorrection!==undefined)&&<p>{row.notes}</p>}
  <details><summary>計算來源</summary>
   <p>角色面板威力 <CompactNumber value={powerPct} suffix="%"/> × 傷害倍率 <CompactNumber value={damageMultiplier} prefix="×"/> × 技能基傷 {row.base} × 公開合計係數 {result.factor.toFixed(4)} × 專屬增傷 {skillBonus}%（換算為倍率）。</p>
   {selectedSignature&&<p>一般職業增幅 ×{selectedSignature.publicEnhancement}，招牌 ×{selectedSignature.signatureApplied}，取較大，不重複乘，增量 ×{factor.toFixed(4)}。</p>}
   <p>面板威力沿用本站既有配裝估算；職業係數屬公開參考站，不重複乘入角色職業倍率。未包含額外卡片觸發、敵方減傷和完整 DPS。</p>
   <a href={source.source.url} target="_blank" rel="noreferrer">來源試算器（2026-12-30）</a>
  </details>
 </section>;
}
