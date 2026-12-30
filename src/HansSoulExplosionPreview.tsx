import {useEffect,useState} from 'react';
import type {SkillCatalog} from './skills.ts';
import {hansPublicSoulExplosionBase,hansPublicMagicSkillConditionReference} from './hans-public-magic-skill-conditions.ts';
import {formatCompactNumber,fullNumber} from './compact-number.ts';

type Props={catalog:SkillCatalog;job:string;skill:string;contextKey?:string};
type Values={souls:string;target:string};
const empty=():Values=>({souls:'',target:''});

/** Public reference only. Neither zero souls nor a primary target is
 * implied by an empty control; never modify the selected role or report. */
export function resolveHansSoulExplosionPreview(catalog:SkillCatalog,job:string,skill:string,values:Values){
 if(skill!=='soul_explosion'||!/^(?:[0-9]|10)$/.test(values.souls))return null;
 return hansPublicSoulExplosionBase(catalog,job,Number(values.souls),values.target);
}
export function HansSoulExplosionPreview({catalog,job,skill,contextKey=''}:Props){
 const identity=JSON.stringify([catalog.source.sha256,catalog.source.version,job,skill,contextKey]);
 const [state,setState]=useState<{identity:string;values:Values}>({identity,values:empty()});
 useEffect(()=>{setState(old=>old.identity===identity?old:{identity,values:empty()});},[identity]);
 const values=state.identity===identity?state.values:empty();
 const supported=skill==='soul_explosion'&&hansPublicMagicSkillConditionReference(catalog,job,skill);
 if(!supported)return null;
 const result=resolveHansSoulExplosionPreview(catalog,job,skill,values);
 const update=(key:keyof Values,value:string)=>setState(old=>({identity,values:{...(old.identity===identity?old.values:empty()),[key]:value}}));
 return <section className="dummy-box" aria-label="HANS 靈魂爆炸條件基傷" data-hans-soul-explosion="reference">
  <h4>HANS 先行版 · 靈魂爆炸基傷</h4>
  <div className="loadout-fields dummy-fields">
   <label>目前靈魂數<select aria-label="先行版目前靈魂數" value={values.souls} onChange={e=>update('souls',e.target.value)}>
    <option value="">未指定</option>
    {Array.from({length:11},(_,n)=><option key={n} value={String(n)}>{n}</option>)}
   </select></label>
   <label>命中目標<select aria-label="先行版命中目標" value={values.target} onChange={e=>update('target',e.target.value)}>
    <option value="">未指定</option>
    <option value="primary">主目標</option>
    <option value="nearby">周圍目標</option>
   </select></label>
  </div>
  {result?<p role="status">條件基傷 <strong data-hans-soul-base={result.base} title={fullNumber(result.base)}>{formatCompactNumber(result.base)}</strong></p>:<p role="status">請選擇靈魂數與命中目標。</p>}
  <small>逐格核對的 Lv.1 基傷，已含先行版基傷調整。未套角色素質、職業增幅或實際戰鬥條件；不是最終傷害或 DPS。</small>
  <p className="loadout-effects"><a href="https://ro-hans-calculator.pages.dev/#damage" target="_blank" rel="noreferrer">公開技能試算器</a> · 2026-12-30（頁首公告 V0.39.0）</p>
 </section>;
}
