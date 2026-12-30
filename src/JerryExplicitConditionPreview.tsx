import {useEffect,useState} from 'react';
import type {SharedDummyScene} from './dummy-preferences';
import type {SkillCatalog} from './skills.ts';
import type {projectedPanel} from './loadout-attributes.ts';
import {formatCompactNumber,fullNumber} from './compact-number.ts';
import {estimateJerryCurrentHit,type JerryCurrentDescriptor,type JerryCurrentPanel} from './jerry-current-hit.ts';
import {jerryCurrentMagicConditionOptions,jerryCurrentExplicitMagicConditions,type MagicConditionInput,type MagicConditionField} from './jerry-current-explicit-magic-conditions.ts';
import {jerryCurrentExplicitHunterConditions} from './jerry-current-explicit-hunter-conditions.ts';
import {resolveJerryCurrentCrossRipper,resolveJerryCurrentUndeadCross} from './jerry-current-explicit-melee-conditions.ts';

import {jerryCurrentArchivedTriggerCandidate} from './jerry-current-archived-trigger-candidates.ts';
import {jerryCurrentMerchantMarkReference} from './jerry-current-merchant-mark-reference.ts';
import {jerryMetallicCondition} from './jerry-current-metallic-condition.ts';

type Field=MagicConditionField|'stacks'|'stunned'|'targetClass'|'receivedHit'|'counterTarget'|'nearbyEnemies'|'merchantTarget'|'merchantMark';
type Values=Partial<Record<Field,string>>;
type Kind='magic'|'hunter'|'melee'|'archived-trigger'|'merchant-mark'|'metallic-stun';
type Fields={kind:Kind;fields:readonly Field[]};
type Result={
 status:'unknown'|'estimate'|'factor-only'|'not-triggered';base:number|null;adjustedBase:number|null;
 factors:{label:string;multiplier:number}[];normal:number|null;notes:string;dps:null;
};
const labels:Record<Field,string>={souls:'目前靈魂數',target:'命中目標',frozen:'目標已冰凍',undead:'目標為不死系',cursed:'目標已受詛咒',orbEvent:'法球事件',stacks:'迴旋計數',stunned:'目標已暈眩',targetClass:'目標類型',receivedHit:'已受到敵人命中',counterTarget:'反擊目標',nearbyEnemies:'身邊敵人數量',merchantTarget:'目標類型',merchantMark:'撒錢術標記已生效'};
const boolOptions=[['yes','是'],['no','否']] as const;
const options=(field:Field):readonly (readonly [string,string])[]=>{
 if(field==='souls'||field==='stacks')return Array.from({length:field==='souls'?11:6},(_,n)=>[String(n),String(n)] as const);
 if(field==='nearbyEnemies')return Array.from({length:11},(_,n)=>[String(n),n===10?'10 隻以上（增傷上限）':String(n)] as const);
 if(field==='counterTarget')return [['primary','反擊主目標'],['splash','周圍副目標']];
 if(field==='target')return [['primary','主目標'],['nearby','周圍目標']];
 if(field==='merchantTarget')return [['normal','一般怪'],['boss','首領']];
 if(field==='targetClass')return [['normal','一般怪'],['elite','菁英'],['boss','首領']];
 if(field==='orbEvent')return [['contact','接觸爆裂'],['launch','結束發射']];
 return boolOptions;
};
/** Enumerate only options supported by the exact legacy source/ancestry.
 * Probe with documented explicit inputs to check melee eligibility, never to
 * set the user's starting conditions. */
export function jerryExplicitConditionFields(catalog:SkillCatalog,job:string,skill:string):Fields|null{
 const magic=jerryCurrentMagicConditionOptions(catalog,job,skill);
 if(magic)return {kind:'magic',fields:magic.fields};
 const hunter=jerryCurrentExplicitHunterConditions(catalog,job,skill,{});
 if(hunter)return {kind:'hunter',fields:skill==='beast_strafing'?['targetClass']:skill==='aimed_bolt'?['stunned']:[]};
 if(skill==='cross_ripper_slasher'&&resolveJerryCurrentCrossRipper(catalog,job,0))return {kind:'melee',fields:['stacks']};
 if(resolveJerryCurrentUndeadCross(catalog,job,skill,false))return {kind:'melee',fields:['undead']};
 if(skill==='auto_counter'&&jerryCurrentArchivedTriggerCandidate(catalog,job,skill,{kind:'received-hit',receivedHit:true,target:'primary'}))return {kind:'archived-trigger',fields:['receivedHit','counterTarget']};
 if(skill==='genesis_ray'&&jerryCurrentArchivedTriggerCandidate(catalog,job,skill,{kind:'genesis',nearbyEnemies:0,undead:false}))return {kind:'archived-trigger',fields:['nearbyEnemies','undead']};
 if(skill==='metallic_sound'&&jerryMetallicCondition(catalog,job,false))return {kind:'metallic-stun',fields:['stunned']};
 if(skill==='mammonite'&&jerryCurrentMerchantMarkReference(catalog,job,{mode:'expedition',target:'normal',markedActive:false,basis:'unmarked-archived-base'}))return {kind:'merchant-mark',fields:['merchantTarget','merchantMark']};
 return null;
}
function unknown():Result{return {status:'unknown',base:null,adjustedBase:null,factors:[],normal:null,notes:'請先明確設定本招所需條件。未設定不等於未觸發。',dps:null};}

/** Pure adapter: this composes the explicit preview and shared estimator once.
 * The old estimate supports the normal expedition panel only. When a hunter
 * specifically chooses boss/elite, retain the isolated skill condition and
 * do NOT label the normal-target kernel as boss damage. */
export function resolveJerryExplicitConditionPreview(catalog:SkillCatalog,job:string,skill:string,values:Values,panel:JerryCurrentPanel,skillBonus=0):Result|null{
 const schema=jerryExplicitConditionFields(catalog,job,skill);
 if(!schema)return null;
 if(Object.keys(values).some(k=>!schema.fields.includes(k as Field)))return unknown();
 // Explicitly no received hit is not an unknown condition. No target is
 // required to establish that this event cannot trigger a counterattack.
 if(schema.kind==='archived-trigger'&&skill==='auto_counter'&&values.receivedHit==='no'){
  if(values.counterTarget!==undefined&&values.counterTarget!==''&&!options('counterTarget').some(([v])=>v===values.counterTarget))return unknown();
  return {...unknown(),status:'not-triggered',notes:'已指定未受到敵人命中：反擊條件未成立。本次不產出傷害。'};
 }
 for(const field of schema.fields)if(!options(field).some(([v])=>v===values[field]))return unknown();
 let base:number|null=null,adjustedBase:number|null=null,notes='',factors:Result['factors']=[],desc:JerryCurrentDescriptor|null=null,unsupportedBoss=false;
 if(schema.kind==='magic'){
  const input:MagicConditionInput={};
  for(const f of schema.fields){
   if(f==='souls')input.souls=Number(values[f]);
   else if(f==='target'||f==='orbEvent')input[f]=values[f];
   else if(f==='frozen'||f==='undead'||f==='cursed')input[f]=values[f]==='yes';
  }
  const result=jerryCurrentExplicitMagicConditions(catalog,job,skill,input);
  if(!result)return unknown();
  base=result.base;adjustedBase=result.conditionalBase;desc=result.descriptor;notes=result.notes;
  factors=result.factors.map(f=>({label:labels[f.key as Field]??f.key,multiplier:f.multiplier}));
 }else if(schema.kind==='melee'){
  const result=skill==='cross_ripper_slasher'?resolveJerryCurrentCrossRipper(catalog,job,Number(values.stacks)):resolveJerryCurrentUndeadCross(catalog,job,skill,values.undead==='yes');
  if(!result)return unknown();
  base=result.rawBase;adjustedBase=result.base;desc=result;notes=result.notes;
  factors=[{label:skill==='cross_ripper_slasher'?labels.stacks:labels.undead,multiplier:result.multiplier}];
 }else if(schema.kind==='metallic-stun'){
  const result=jerryMetallicCondition(catalog,job,values.stunned==='yes');
  if(!result)return unknown();
  base=result.rawBase;desc=result.descriptor;adjustedBase=desc.base;notes=result.notes;
  factors=[{label:labels.stunned,multiplier:result.multiplier}];
 }else if(schema.kind==='merchant-mark'){
  const result=jerryCurrentMerchantMarkReference(catalog,job,{mode:'expedition',target:values.merchantTarget==='boss'?'boss':'normal',markedActive:values.merchantMark==='yes',basis:'unmarked-archived-base'});
  if(!result)return unknown();
  base=result.rawBase;adjustedBase=result.adjustedBase;desc=result.descriptor;notes=result.notes;factors=[{label:labels.merchantMark,multiplier:result.multiplier}];
 }else if(schema.kind==='archived-trigger'){
  const condition=skill==='auto_counter'?{kind:'received-hit' as const,receivedHit:values.receivedHit==='yes',target:values.counterTarget==='primary'?'primary' as const:'splash' as const}:
   {kind:'genesis' as const,nearbyEnemies:Number(values.nearbyEnemies),undead:values.undead==='yes'};
  const result=jerryCurrentArchivedTriggerCandidate(catalog,job,skill,condition);
  if(!result)return unknown();
  base=result.rawBase;desc=result.descriptor;adjustedBase=desc?.base??null;notes=result.notes;
  factors=Object.entries(result.factors).map(([key,multiplier])=>({label:key==='nearby'?labels.nearbyEnemies:key==='undead'?labels.undead:key,multiplier}));
 }else{
  const target=values.targetClass;
  const result=jerryCurrentExplicitHunterConditions(catalog,job,skill,skill==='beast_strafing'?{target:target==='normal'||target==='elite'||target==='boss'?target:undefined}:skill==='aimed_bolt'?{stunned:values.stunned==='yes'}:{});
  if(!result)return unknown();
  base=result.base;notes=result.notes;
  if(result.multiplier!==null){
   factors=[{label:skill==='aimed_bolt'?labels.stunned:labels.targetClass,multiplier:result.multiplier}];
   adjustedBase=base===null?null:base*result.multiplier;
  }
  unsupportedBoss=skill==='beast_strafing'&&(target==='boss'||target==='elite');
  if(adjustedBase!==null&&!unsupportedBoss)desc={kind:'ranged',base:adjustedBase,sourceVersion:result.source.version,notes};
  if(unsupportedBoss)notes+=' 此條件的首領／菁英面板、模式及其他倍率尚未由共用普通目標模型驗證，只列基礎條件，不生成最終命中。';
 }
 const rank=catalog.jobs.find(j=>j.id===job)?.rank;
 const estimated=desc&&rank?estimateJerryCurrentHit(desc,job,skill,rank,panel,skillBonus):null;
 // desc is already condition-adjusted. The estimator applies power, role
 // boosts and baseline job/skill multipliers exactly once; not condition again.
 return {status:estimated?'estimate':'factor-only',base,adjustedBase,factors,normal:estimated?.normal??null,notes,dps:null};
}

type Props={scene?:SharedDummyScene|null;catalog:SkillCatalog;job:string;skill:string;panel:ReturnType<typeof projectedPanel>;skillBonus?:number;contextKey?:string};
export function JerryExplicitConditionPreview({catalog,job,skill,panel,skillBonus=0,contextKey='',scene}:Props){
 const identity=JSON.stringify([catalog.source.sha256,catalog.source.version,job,skill,contextKey,scene]);
 const [state,setState]=useState<{identity:string;values:Values}>({identity,values:{}});
 // No stale selections when moving between characters, builds or skills.
 useEffect(()=>{setState(previous=>previous.identity===identity?previous:{identity,values:{}});},[identity]);
 const localValues=state.identity===identity?state.values:{};
 const schema=jerryExplicitConditionFields(catalog,job,skill);
 const fields=schema?.fields.filter(f=>scene===undefined||f!=='merchantTarget'&&f!=='targetClass')??[];
 const values:Values={...localValues,...(scene&&schema?.fields.includes('merchantTarget')?{merchantTarget:scene.primaryBoss?'boss':'normal'}:{}),...(scene&&schema?.fields.includes('targetClass')?{targetClass:scene.primaryBoss?'boss':'normal'}:{})};
 const parsed=schema?resolveJerryExplicitConditionPreview(catalog,job,skill,values,panel,skillBonus):null;
 const matches=scene===undefined||!!scene&&scene.mode==='expedition'&&!scene.primaryBoss;
 const result=parsed&&(!matches&&parsed.status==='estimate'?{...parsed,status:'factor-only' as const,normal:null}:parsed);
 if(!schema||!result)return null;
 return <section className="dummy-box" aria-label="Jerry 現行版條件試算" data-jerry-explicit-condition={skill}>
  <h4>條件傷害試算（選用）</h4>
  {scene!==undefined&&!matches&&<p role="status">本次玩法或主目標的最終傷害係數尚待確認，僅顯示已核對的技能條件參考。</p>}
  {!!fields.length&&<div className="loadout-fields dummy-fields">
   {fields.map(field=><label key={field}>{labels[field]}
    <select aria-label={labels[field]} value={values[field]??''} onChange={event=>setState(previous=>({identity,values:{...(previous.identity===identity?previous.values:{}),[field]:event.target.value}}))}>
     <option value="">未指定</option>
     {options(field).map(([v,label])=><option key={v} value={v}>{label}</option>)}
    </select>
   </label>)}
  </div>}
  {(result.status==='unknown'||result.status==='not-triggered')?<p role="status">{result.notes}</p>:<>
   <p>條件前基傷 <strong>{result.base===null?'待核':formatCompactNumber(result.base)}</strong>
    {result.factors.map(f=><span key={f.label}> · {f.label} ×{f.multiplier}</span>)}</p>
   {result.adjustedBase!==null&&<p>條件後基傷 <strong title={fullNumber(result.adjustedBase)}>{formatCompactNumber(result.adjustedBase)}</strong></p>}
   {result.normal===null?<p role="status">目前僅能核對條件，無完整單次傷害估算。</p>:<p className="dummy-metrics">條件單次命中　<strong data-jerry-explicit-hit={result.normal} title={fullNumber(result.normal)}>{formatCompactNumber(result.normal)}</strong></p>}
   <small>{result.notes}</small>
  </>}
  <p className="loadout-effects">JERRY 舊圖鑑 V0.28.31 · Lv.1。{schema.kind==='archived-trigger'&&'僅一般遠征、一般怪的減傷前單次基礎估算；非整招傷害。'}{schema.kind==='merchant-mark'&&'撒錢術標記來自舊版維基審閱文字；一般遠征參考，非實戰觸發。'}選定條件只供此區試算，不修改角色、一般戰報或庫存；不代表遊戲實測。</p>
 </section>;
}
