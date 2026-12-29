import {localizedSkillName} from './skills';
import {learningLabel,selectableDummySkills,type SkillLinkRow} from './current-dummy-skill';
import type {loadoutTalentEffects} from './loadout-talents';

type Props={rows:readonly SkillLinkRow[];skill:string;onSkill:(id:string)=>void;effects:ReturnType<typeof loadoutTalentEffects>;problem:string|null;picker:boolean};
const fmt=(n:number)=>n.toLocaleString('zh-TW',{maximumFractionDigits:3});
export function CurrentDummySkill({rows,skill,onSkill,effects,problem,picker}:Props){
 const row=rows.find(r=>r.id===skill),active=selectableDummySkills(rows),selected=rows.filter(r=>r.learning==='selected'&&!r.blocked);
 return <section className="dummy-box dummy-scene-card" aria-label="目前角色技能與被動">
  <h3>目前角色技能與被動</h3>
  <p>配裝職業與已選武器方案：{rows.length} 筆登錄技能 · {selected.length} 筆已選天賦學習節點 · {effects.applied.length} 筆可讀被動貢獻。</p>
  {problem&&<p role="status">{problem}；未知效益不填為零。</p>}
  {picker&&<label>目前角色技能<select aria-label="目前角色技能" value={skill} onChange={e=>onSkill(e.target.value)}>
   <option value="">選擇技能</option>{active.map(r=><option key={r.id} value={r.id} disabled={r.blocked&&r.id!==skill}>{localizedSkillName(r.skill!)} · {learningLabel(r)} · {r.model==='cutter'?'配裝推估':'需實測'}</option>)}
  </select></label>}
  {row&&<div data-current-skill={row.id} data-learning-state={row.learning} data-skill-model={row.model}>
   <strong>{row.skill?localizedSkillName(row.skill):row.id}</strong> · {learningLabel(row)} · 技能等級 {row.level??'未記錄'}
   <p>{row.blocked?'已明確未選／等級矛盾，不提供目前角色傷害。':row.model==='cutter'?'既有迴旋斬配裝推估；數值非遊戲實測，未確認已學時只是假設場景。':'缺完整同版傷害公式，請填不含特效的直傷與命中間隔；不套用別招倍率。'}</p>
   <p>專屬裝備與天賦增傷：{row.bonus?fmt(row.bonus.value)+'%（已登錄來源）':'未登錄精確專屬加成，不推定其他條件為零。'}{row.component?.value!=null?' · HANS 單段基礎參數 '+fmt(row.component.value)+'（非直傷）':''}</p>
   {row.paths.length>0&&<details><summary>已選進階技能路線（{row.paths.length}）</summary><ul>{row.paths.map(p=><li key={p.nodeId}>{p.label} · {p.rank} 點 · {p.summary}（條件效果未完整建模）</li>)}</ul></details>}
  </div>}
  <details><summary>已登錄技能與學習條件（{rows.length}）</summary><ul>{rows.map(r=><li key={r.id}>{r.skill?localizedSkillName(r.skill):r.id} · {r.passive?'被動':r.model==='cutter'?'配裝推估':'需實測'} · {learningLabel(r)} · Lv.{r.level??'待記錄'}</li>)}</ul></details>
  <details><summary>目前被動貢獻／未完整條件（{effects.applied.length}／{effects.conditional.length}）</summary>
   <p>已核對的通用被動已透過角色面板使用；專屬加成不重複加入實測直傷。條件機制不推算。</p>
   {effects.applied.length>0&&<ul>{effects.applied.map((e,i)=><li key={e.id+':'+i}>{e.name} · {e.key} {fmt(e.value)}</li>)}</ul>}
   {effects.conditional.length>0&&<ul>{effects.conditional.map((e,i)=><li key={e.id+':'+i}>{e.name} · {e.summary}（未完整建模）</li>)}</ul>}
  </details>
 </section>;
}
