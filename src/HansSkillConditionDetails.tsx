import type {SkillCatalog} from './skills';
import {hansPublicSkillConditionReference} from './hans-public-skill-condition-reference';
export function HansSkillConditionDetails({catalog,job,skill}:{catalog:SkillCatalog;job:string;skill:string}){
 const info=hansPublicSkillConditionReference(catalog,job,skill);
 if(!info)return null;
 const flags=[['暴擊',info.critical],['雙重施放',info.double],['穿透',info.pierce],['施法速度',info.cast]] as const;
 const castDex='castDexThreshold' in info?info.castDexThreshold:'castDex' in info?info.castDex:null;
 const stat='mainStat' in info?info.mainStat:'primaryStat' in info?info.primaryStat:'powerType' in info?(info.powerType==='ranged'?'遠程威力':info.powerType==='ranged-plus-magic'?'遠程＋魔法（合成待核）':null):null;
 const element='element' in info?info.element.value:'attackElement' in info?info.attackElement:null;
 const elementText=element?({weapon:'武器屬性',fire:'火',water:'水',wind:'風',earth:'地',holy:'聖',ghost:'念'} as Record<string,string>)[element]??element:null;
 const elementScope='element' in info?info.element.source:'elementSource' in info?info.elementSource:null;
 return <section className="dummy-box" aria-label="HANS 技能相容性與觸發條件">
  <h4>HANS 技能相容性（先行參考）</h4>
  <p>{info.description}</p>
  {(stat||elementText||castDex)&&<p>{stat&&`威力：${stat}　`}{elementText&&`屬性：${elementText}${elementScope==='fallback'?'（站方推定）':elementScope==='dynamic'?'（依實際輪替）':''}　`}{castDex&&`施法溢出門檻：DEX ${castDex}`}</p>}
  <div className="dummy-skill-compatibility">{flags.map(([name,on])=><span key={name} data-compatibility={on===null?'unknown':on?'yes':'no'}>{on===null?'？':on?'✓':'×'} {name}{on===null?' 待確認':on?' 適用':' 不適用'}</span>)}</div>
  {(info.mainBase!==null||info.secondaryBase!==null||info.additionalBases.length>0)&&<p>{info.mainBase!==null&&'基礎命中 '+info.mainBase+'　'}{info.secondaryBase!==null&&'周圍基傷 '+info.secondaryBase+'　'}{info.additionalBases.map(b=><span key={b.label}>{b.label} {b.value}　</span>)}</p>}
  {info.conditions.length>0&&<ul>{info.conditions.map(c=><li key={c}>{c}</li>)}</ul>}
  {'links' in info&&info.links.length>0&&<details><summary>技能連動與限制</summary><ul>{info.links.map(link=><li key={link.name}><strong>{link.name}</strong>：{link.notes}</li>)}</ul></details>}
  {'branches' in info&&info.branches.length>0&&<details><summary>命中分支與條件</summary><ul>{info.branches.map(branch=><li key={branch.id}>{branch.label}：{branch.base===null?'基傷待核':branch.base}（{branch.condition}）</li>)}</ul></details>}
  <small>公開技能頁的相容性與基傷，不代表實戰觸發或完整 DPS 已驗證。<a href={info.source.url} target="_blank" rel="noreferrer">查看來源</a></small>
 </section>;
}
