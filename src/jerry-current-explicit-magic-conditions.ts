import type {SkillCatalog} from './skills.ts';
import {jobSkillReference} from './job-skill-reference.ts';
import {jerryCurrentMagicReference} from './jerry-current-magic-reference.ts';
import type {JerryCurrentDescriptor} from './jerry-current-hit.ts';

const SOURCE_VERSION='0.28.31';
const SHA='111e988304356175eb7f1e45e7903b2ff90e9162b23f264e687796612e77178c';
export type MagicConditionInput={souls?:unknown;target?:unknown;frozen?:unknown;undead?:unknown;cursed?:unknown;orbEvent?:unknown};
export type MagicConditionField='souls'|'target'|'frozen'|'undead'|'cursed'|'orbEvent';
type Rule={owner:string;source:'hans-registered'|'wiki-review';fields:readonly MagicConditionField[];fragment:string;notes:string};
const undead=(owner:string,fragment:string,notes:string,source:Rule['source']='hans-registered'):Rule=>({owner,source,fields:['undead'],fragment,notes});
const rules:Readonly<Record<string,Rule>>={
 soul_explosion:{owner:'soul_reaper',source:'hans-registered',fields:['souls','target'],fragment:'基礎 30 傷害，每個靈魂 +7，旁邊的敵人吃一半。',notes:'本次靈魂數 0–10；主目標或旁邊單一目標，不自動假設滿魂。'},
 jack_frost:{owner:'warlock',source:'hans-registered',fields:['frozen'],fragment:'對冰凍中的敵人傷害 ×2',notes:'只計當次單一冰霜打擊；凍結與三次實際命中需另行確認。'},
 espa:{owner:'soul_reaper',source:'hans-registered',fields:['cursed'],fragment:'對被詛咒的敵人傷害 +30%',notes:'只計當次已明示詛咒狀態，不推定詛咒持續或命中。'},
 curse_explosion:{owner:'soul_reaper',source:'hans-registered',fields:['cursed'],fragment:'被詛咒的敵人傷害 +60%',notes:'有明確條件倍率，舊圖鑑無可核對基傷；不產生傷害數值。'},
 soul_strike:undead('mage','對不死系 x2','舊圖鑑無可核對基傷；只提供不死系傷害倍率。'),
 holy_light:undead('acolyte','對不死系 x2','舊圖鑑無可核對基傷；只提供不死系傷害倍率。'),
 heal:undead('acolyte','對不死系造成 2 倍傷害','只提供不死系傷害倍率，不等同治療量、恩典或全場輸出。','wiki-review'),
 ruwach:undead('acolyte','對不死系 x2','只提供不死系倍率；近戰／MATK 取較高，缺少精確基傷，不產生傷害數值。'),
 sanctuary:undead('priest','對不死系造成 2 倍傷害','只提供不死系傷害倍率，不等同治療量或持續傷害。','wiki-review'),
 benedictio:undead('priest','對不死系 x2','本次聖傷的種族條件，不自動套五秒承傷標記。'),
 magnus_exorcismus:undead('priest','對不死系 x2','本次單一聖十字傷害；不推定六次全部命中。'),
 adoramus:undead('arch_bishop','不死系 ×2','本次單一聖光；不推定四次全部命中。'),
 judex:{owner:'arch_bishop',source:'hans-registered',fields:['target','undead'],fragment:'每一道也會波及周圍的敵人（50%，不死系 ×2）',notes:'單一道審判之光；主目標／周圍目標及不死系須逐項明示。'},
 epiclesis:undead('arch_bishop','不死系 ×2','只提供不死系倍率；缺少精確直接基傷，不推定每秒事件或治療量。'),
 highness_heal:undead('arch_bishop','不死系 ×2','治療基數 30 HP 並非直接傷害；不使用它作傷害基數。'),
 summon_spheres:{owner:'warlock',source:'hans-registered',fields:['orbEvent'],fragment:'時間到時，法球會射向最強的敵人，造成 150% 傷害',notes:'一次法球接觸爆裂或結束發射，明示事件；不推定重生時點、法球數與實際碰撞。'}
};

function matchRule(catalog:SkillCatalog,job:string,skillId:string){
 if(catalog.server!=='hans'||catalog.schemaVersion!==1||catalog.source?.version!==SOURCE_VERSION||catalog.source.sha256!==SHA||!Object.hasOwn(rules,skillId))return null;
 const rule=rules[skillId],groups=jobSkillReference(catalog,job);
 const matches=groups?.flatMap(g=>g.entries.filter(e=>e.id===skillId&&e.skill?.id===skillId).map(e=>({owner:g.job.id,skill:e.skill!})))??[];
 if(matches.length!==1||matches[0].owner!==rule.owner||matches[0].skill.descriptionSource!==rule.source||!matches[0].skill.description?.includes(rule.fragment))return null;
 return rule;
}
/** Conditions require explicit user input; options do not imply that a target
 * is frozen/cursed/undead, the nearby unit was hit, or souls are maxed. */
export function jerryCurrentMagicConditionOptions(catalog:SkillCatalog,job:string,skillId:string){
 const rule=matchRule(catalog,job,skillId);
 return rule?{fields:rule.fields,sourceVersion:SOURCE_VERSION,descriptionSource:rule.source,notes:rule.notes}:null;
}
export type ExplicitMagicConditionResult={
 base:number|null; // Unmultiplied nominal Lv1 single-hit base; soul base is explicit count only.
 factors:{key:string;multiplier:number}[];
 conditionalBase:number|null; // Independent base * explicit condition factors only.
 descriptor:JerryCurrentDescriptor|null; // Optional shared-kernel input, already condition-adjusted.
 sourceVersion:string;catalogSha256:string;descriptionSource:Rule['source'];notes:string;dps:null;
};

/** JERRY legacy only. Description conditions, not a full event engine.
 * Invalid, absent or unrelated condition inputs fail closed, rather than
 * silently assuming false or zero. The computed descriptor is optional: a
 * condition can be confirmed while the game's damage base is unknown.
 */
export function jerryCurrentExplicitMagicConditions(catalog:SkillCatalog,job:string,skillId:string,input:MagicConditionInput):ExplicitMagicConditionResult|null{
 const rule=matchRule(catalog,job,skillId);
 if(!rule||!input||typeof input!=='object'||Array.isArray(input))return null;
 // Avoid accidentally carrying a stale condition when switching skill.
 if(Object.keys(input).some(key=>!rule.fields.includes(key as MagicConditionField)))return null;
 for(const field of rule.fields){
  const value=input[field];
  if(field==='souls'){
   if(typeof value!=='number'||!Number.isSafeInteger(value)||value<0||value>10)return null;
  }else if(field==='target'){
   if(value!=='primary'&&value!=='nearby')return null;
  }else if(field==='orbEvent'){
   if(value!=='contact'&&value!=='launch')return null;
  }else if(typeof value!=='boolean')return null;
 }
 const factors:ExplicitMagicConditionResult['factors']=[];
 if(rule.fields.includes('target'))factors.push({key:'target',multiplier:input.target==='nearby'?.5:1});
 if(rule.fields.includes('frozen'))factors.push({key:'frozen',multiplier:input.frozen?2:1});
 if(rule.fields.includes('undead'))factors.push({key:'undead',multiplier:input.undead?2:1});
 if(rule.fields.includes('cursed'))factors.push({key:'cursed',multiplier:input.cursed?(skillId==='curse_explosion'?1.6:1.3):1});
 if(rule.fields.includes('orbEvent'))factors.push({key:'orbEvent',multiplier:input.orbEvent==='launch'?1.5:1});
 const baseReference=jerryCurrentMagicReference(catalog,job,skillId);
 // The old description, not the later calculator value, gives 30 + 7*souls.
 const base=skillId==='soul_explosion'?30+7*(input.souls as number):baseReference?.base??null;
 const conditionalBase=base===null?null:factors.reduce((n,f)=>n*f.multiplier,base);
 const kind=skillId==='soul_explosion'?'magic':baseReference?.kind;
 const notes=rule.notes+' JERRY 舊圖鑑 Lv.1 名義單次條件參考；不含實際傷害事件、暴擊、雙重、冷卻或 DPS。';
 const descriptor=conditionalBase!==null&&kind?{kind,base:conditionalBase,sourceVersion:SOURCE_VERSION,notes}:null;
 return {base,factors,conditionalBase,descriptor,sourceVersion:SOURCE_VERSION,catalogSha256:SHA,descriptionSource:rule.source,notes,dps:null};
}
