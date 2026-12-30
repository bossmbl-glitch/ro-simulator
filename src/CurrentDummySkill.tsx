import {localizedSkillName} from './skills';
import {learningLabel,type SkillLinkRow} from './current-dummy-skill';
import {DummyReadableSkillPicker} from './DummyReadableSkillPicker';
import type {loadoutTalentEffects} from './loadout-talents';

type Props={rows:readonly SkillLinkRow[];skill:string;onSkill:(id:string)=>void;effects:ReturnType<typeof loadoutTalentEffects>;problem:string|null;picker:boolean;details?:boolean};
const fmt=(n:number)=>n.toLocaleString('zh-TW',{maximumFractionDigits:3});
export function CurrentDummySkill({rows,skill,onSkill,effects,problem,picker,details=false}:Props){
 const row=rows.find(r=>r.id===skill);
 return <section className="dummy-box dummy-scene-card" aria-label={picker?'目前角色技能與被動':'目前角色技能詳細資料'}>
  {picker&&<DummyReadableSkillPicker rows={rows} skill={skill} onSkill={onSkill} label="目前角色技能" allowSelectedBlocked placeholder="選擇技能"/>}
  {picker&&problem&&<p role="status">部分角色技能資料尚未載入。</p>}
  {details&&<div className="dummy-skill-details" aria-label="技能與被動詳細資料">
   {problem&&<p role="status">{problem}；未知效益不填為零。</p>}
   {row&&<div data-current-skill={row.id} data-learning-state={row.learning} data-skill-model={row.model}>
    <strong>{row.skill?localizedSkillName(row.skill):row.id} · Lv.1</strong>
    <p>{row.learning==='selected'?'已選天賦學習節點。':row.learning==='not-selected'?'未選天賦學習節點。':'尚未確認實際學習狀態。'}等級預設為 1，不代表角色已學。</p>
    <details><summary>技能增傷與基礎參數</summary><p>專屬裝備與天賦增傷：{row.bonus?fmt(row.bonus.value)+'%（已登錄來源）':'未登錄精確專屬加成，不推定其他條件為零。'}{row.component?.component?.base!=null?' · HANS 單段基礎參數 '+fmt(row.component.component.base)+'（Lv.1，非直傷）':''}</p></details>
    {row.paths.length>0&&<details><summary>已選進階技能路線（{row.paths.length}）</summary><ul>{row.paths.map(p=><li key={p.nodeId}>{p.label} · {p.rank} 點 · {p.summary}（條件效果未完整建模）</li>)}</ul></details>}
   </div>}
   <details><summary>已登錄技能與學習條件（{rows.length}）</summary><ul>{rows.map(r=><li key={r.id}>{r.skill?localizedSkillName(r.skill):r.id} · {r.passive?'被動':r.model==='cutter'?'配裝推估':'公式待補'} · {learningLabel(r)} · 預設 Lv.1</li>)}</ul></details>
   <details><summary>目前被動貢獻／未完整條件（{effects.applied.length}／{effects.conditional.length}）</summary>
    <p>已核對的通用被動已透過角色面板使用；專屬加成不重複加入實測直傷。條件機制不推算。</p>
    {effects.applied.length>0&&<ul>{effects.applied.map((e,i)=><li key={e.id+':'+i}>{e.name} · {e.key} {fmt(e.value)}</li>)}</ul>}
    {effects.conditional.length>0&&<ul>{effects.conditional.map((e,i)=><li key={e.id+':'+i}>{e.name} · {e.summary}（未完整建模）</li>)}</ul>}
   </details>
  </div>}
 </section>;
}
