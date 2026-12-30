import type {SkillCatalog} from './skills';
import {hansPublicSkillConditionReference} from './hans-public-skill-condition-reference';
export function HansSkillConditionDetails({catalog,job,skill}:{catalog:SkillCatalog;job:string;skill:string}){
 const info=hansPublicSkillConditionReference(catalog,job,skill);
 if(!info)return null;
 const flags=[['暴擊',info.critical],['雙重施放',info.double],['穿透',info.pierce],['施法速度',info.cast]] as const;
 return <section className="dummy-box" aria-label="HANS 技能相容性與觸發條件">
  <h4>HANS 技能相容性（先行參考）</h4>
  <p>{info.description}</p>
  <div className="dummy-skill-compatibility">{flags.map(([name,on])=><span key={name} data-compatibility={on===null?'unknown':on?'yes':'no'}>{on===null?'？':on?'✓':'×'} {name}{on===null?' 待確認':on?' 適用':' 不適用'}</span>)}</div>
  {(info.mainBase!==null||info.secondaryBase!==null||info.additionalBases.length>0)&&<p>{info.mainBase!==null&&'基礎命中 '+info.mainBase+'　'}{info.secondaryBase!==null&&'周圍基傷 '+info.secondaryBase+'　'}{info.additionalBases.map(b=><span key={b.label}>{b.label} {b.value}　</span>)}</p>}
  {info.conditions.length>0&&<ul>{info.conditions.map(c=><li key={c}>{c}</li>)}</ul>}
  <small>公開技能頁的相容性與基傷，不代表實戰觸發或完整 DPS 已驗證。<a href={info.source.url} target="_blank" rel="noreferrer">查看來源</a></small>
 </section>;
}
