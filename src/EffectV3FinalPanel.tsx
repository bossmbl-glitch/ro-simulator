import {useState} from 'react';
import type {SkillCatalog} from './skills';
import type {SkillLinkRow} from './current-dummy-skill';
import {EFFECT_V3_FINAL_SCHEMA,EFFECT_V3_FINAL_IMPLEMENTED,simulateEffectV3FinalBatch,type FinalBatchEvent,type FinalTraceRow} from './effect-v3-final-batch';
import type {DamageLedger} from './damage-event-ledger';
import type {EffectV3Card,EffectV3CardInput,EffectV3Mode} from './effect-v3-event-contract';
import {EFFECT_V3_BOUNDLESS_THIRD_SCHEMA,EFFECT_V3_BOUNDLESS_THIRD_IMPLEMENTED,EFFECT_V3_BOUNDLESS_THIRD_KNOWN_UNSUPPORTED,simulateEffectV3BoundlessThird,type BoundlessThirdEvent,type BoundlessThirdTrace} from './effect-v3-boundless-third';
import {EFFECT_FINAL_REACTIVE_SCHEMA,EFFECT_FINAL_REACTIVE_IDS,replayFinalReactive,type FinalReactiveEvent,type FinalReactiveTrace} from './effect-v3-final-reactive';

const thirdIds=new Set<number>([...EFFECT_V3_BOUNDLESS_THIRD_IMPLEMENTED,...EFFECT_V3_BOUNDLESS_THIRD_KNOWN_UNSUPPORTED]);
const reactiveIds=new Set<number>(EFFECT_FINAL_REACTIVE_IDS);
const finalIds=new Set<number>(EFFECT_V3_FINAL_IMPLEMENTED);
export const hasFinalReference=(id:number)=>thirdIds.has(id)||reactiveIds.has(id)||finalIds.has(id);
type Run={key:'jerry'|'reference';label:string;primaryBoss:boolean;ledger?:DamageLedger};
export type FinalReferenceProps={registered:EffectV3Card;cards:EffectV3CardInput[];selected:Set<string>;cardStep:number;scope:string;isEquipped:boolean;runs:readonly Run[];roleJobId?:string;skillCatalog?:SkillCatalog|null;learningRows?:readonly SkillLinkRow[]};
type Event=BoundlessThirdEvent|FinalReactiveEvent|FinalBatchEvent;
type Row=BoundlessThirdTrace|FinalReactiveTrace|FinalTraceRow;
type Opt=readonly [string,string];
type Field={key:string;label:string;kind:'number'|'text'|'select'|'previous';options?:readonly Opt[];required?:boolean};
const n=(key:string,label:string,required=false):Field=>({key,label,kind:'number',required});
const t=(key:string,label:string,required=false):Field=>({key,label,kind:'text',required});
const s=(key:string,label:string,options:readonly Opt[],required=false):Field=>({key,label,kind:'select',options,required});
const prev=(key:string,label:string,required=false):Field=>({key,label,kind:'previous',required});
const bool=[['yes','是'],['no','否']] as const;
const kinds=[['normal','一般怪'],['elite','菁英'],['boss','首領']] as const;
const yn=(key:string,label:string,required=false)=>s(key,label,bool,required);
const eligible=yn('eligible','確認是符合條件的事件',true),time=n('time','明確事件時間（秒）',true);
const basis=[n('basisAmount','單一明確傷害基準'),s('basisKind','基準種類',[['average-hit','平均命中'],['triggering-hit','觸發命中'],['independent-observed-base','獨立確認基準']]),yn('basisConfirmed','已核對基準'),yn('originConfirmed','已核對實際效果中心')];
const targetMain=[t('targetId','事件目標 ID',true),s('targetKind','事件目標種類',kinds,true)];
const hp=[n('hpBefore','事件前 HP'),n('maxHp','最大 HP')];
const opportunity=[yn('observedOpportunity','確認本次定時機會'),n('lastOpportunityAt','上次機會時間（秒）')];
const keyState=s('keyEffectState','鑰匙效果當下狀態',[['inactive','未啟用'],['active','啟用'],['unknown','未知']]);
type Kind=Event['kind'];
type TargetMode='normal'|'forward'|'marked'|'splash';
type Spec={kind:Kind;label:string;fields:Field[];targets?:TargetMode};
const specs:Record<number,Spec[]>={
 300199:[{kind:'interval',label:'蛛網定時控場',fields:[],targets:'normal'}],
 300244:[{kind:'move',label:'移動留網（圖鑑 DPS 比率）',fields:[yn('confirmedTrap','確認陷阱實際啟用'),...targetMain,n('referenceDpsBasis','明確參考 DPS 基準'),n('formulaMoveSpeedOperand','已核對公式移速操作數（不自動換算單位）')]}],
 300249:[{kind:'hurt',label:'受傷熔岩外殼（圖鑑 DPS 比率）',fields:[yn('confirmedHurt','確認受傷事件'),yn('idsConfirmed','確認實際選中目標清單'),t('targetIds','選中目標 ID（逗號分隔）'),n('referenceDpsBasis','明確參考 DPS 基準'),n('formulaHpOperand','已核對公式 HP% 操作數（不自動換算單位）')]}],
 300272:[{kind:'hit',label:'審判命中計數與濺射',fields:[t('targetId','主目標 ID',true),yn('countsForJudgment','確認本次納入計數',true),n('judgmentCounterBefore','命中前精確計數',true),n('judgmentDamageBasis','主目標傷害基準'),n('splashDamageBasis','濺射傷害基準')],targets:'normal'}],
 4001:[{kind:'entry',label:'首次進入／重連（非傷害）',fields:[s('openingMode','實際開場模式',[['expedition','一般遠征'],['raid','副本'],['world-boss','世界首領'],['tower','塔'],['pvp','PVP'],['guild-war','公會戰'],['battlefield','戰場'],['unknown','未知']],true),s('entryKind','入場種類',[['first','首次入場'],['reconnect','重連'],['tower-continuation','塔續關'],['unknown','未知']],true),n('rebirth','已確認轉生數')]},
 {kind:'opening-choice',label:'額外開場選擇（不修改實際角色）',fields:[yn('extraPick','確認屬於額外選取'),yn('confirmedSelection','確認本人已選'),n('extraPicksAlreadyConsumed','已消耗額外選取數（如需校正）'),yn('offeredConfirmed','已核對遊戲實際提供的清單'),t('offeredSkillIds','實際供選技能 ID（逗號分隔）'),s('selectedSkillId','目前角色已核對學習的選取技能',[])]}],

 27360:[{kind:'scythe-hit',label:'煉獄鐮刃命中',fields:[yn('confirmedHit','明確符合命中'),yn('readyBefore','觸發前冷卻已就緒'),n('roll','明確機率擲值（0–1，不含1）'),yn('pairBonusConfirmed','確認精確配對效果適用'),...basis],targets:'normal'}],
 300019:[{kind:'dragon-opportunity',label:'龍息定時機會',fields:[...opportunity,yn('pairBonusConfirmed','確認精確配對效果適用'),...basis],targets:'forward'}],
 300195:[{kind:'serpent-opportunity',label:'火蛇纏繞啟動機會',fields:[...opportunity,t('cycleId','明確週期 ID')]},
 {kind:'serpent-tick',label:'火蛇明確傷害 tick',fields:[prev('activationEventId','先前火蛇啟動事件',true),t('cycleId','相同週期 ID',true),yn('confirmedTick','確認本次 tick'),n('tickIndex','tick 序號（1–4）'),n('firstTickAt','首個明確 tick 時點'),...basis],targets:'normal'}],
 300148:[{kind:'tidal-hit',label:'潮汐命中計數',fields:[yn('confirmedHit','明確符合命中'),n('counterBefore','命中前精確計數'),n('rangeStat','已確認範圍數值'),yn('rangeStatUnitConfirmed','確認範圍數值單位'),keyState,...basis],targets:'normal'}],
 300009:[{kind:'time-cast',label:'時間支配登錄規則（無數值傷害）',fields:[t('skillId','明確施放技能 ID',true),yn('confirmedCast','確認實際施放'),keyState,...targetMain,n('targetDistance','目標距離（公尺）'),yn('targetAlive','當下目標存活')]}],
 4590:[{kind:'hit',label:'夢魘標記命中',fields:[eligible,...targetMain,yn('targetAlive','當下目標存活',true),n('markStacks','命中前標記層數'),yn('markActive','確認標記當下生效')]},
 {kind:'kill',label:'S10 明確擊殺標記',fields:[eligible,...targetMain],targets:'marked'}],
 4674:[{kind:'hit',label:'魅惑命中',fields:[eligible,...targetMain,yn('targetAlive','當下目標存活',true),yn('charmStateConfirmed','確認當前魅惑目標清單（空白代表已確認無）'),t('activeCharmIds','當前魅惑目標 ID（逗號分隔）'),n('charmRoll','明確機率擲值（0–1，不含1）')]}],
 4676:[{kind:'hurt',label:'生命祝福受傷／能量',fields:[eligible,...hp,n('energyBefore','事前儲能量'),n('hurtAmount','明確受傷基準'),s('hurtKind','來傷基準種類',[['actual-hp-loss','實際 HP 損失'],['damage-before-effect','效果前傷害'],['independent-observed-base','獨立確認基準']]),yn('shieldDischargeConfirmed','已確認護盾／釋放事件'),n('shieldAmountConfirmed','已確認護盾實際容量'),t('centerId','明確釋放中心 ID')],targets:'normal'}],
 4690:[{kind:'hurt',label:'怒氣受傷計數',fields:[eligible,n('angerCountBefore','事前精確受傷計數'),yn('angerReadyBefore','確認冷卻已就緒')]},
 {kind:'basic-hit',label:'怒氣窗口普攻濺射',fields:[eligible,t('targetId','普攻主目標 ID',true),prev('triggerEventId','先前怒氣觸發事件',true),n('hitDamageBeforeEffect','普攻效果前基準')],targets:'splash'}],
 4692:[{kind:'s6-form',label:'S6 明確魔王型態',fields:[eligible,yn('confirmedActive','確認型態已生效',true)]},
 {kind:'fatal',label:'不死致死條件',fields:[eligible,yn('fatalConfirmed','確認本次致死判定',true),...hp,n('damageBeforeEffect','效果前來傷'),yn('undyingReadyBefore','確認不死冷卻已就緒'),prev('s6FormEventId','先前明確 S6 型態事件')]},
 {kind:'lifesteal-hit',label:'不死窗口吸血',fields:[eligible,prev('triggerEventId','先前不死觸發事件',true),...hp,n('hitDamage','明確符合條件傷害'),n('appliedHealConfirmed','已確認實際治療量')]},
 {kind:'undying-expire',label:'不死窗口到期',fields:[eligible,prev('triggerEventId','先前不死觸發事件',true),...hp,yn('fellConfirmed','明確確認是否倒地')]}],
};
type Values=Record<string,string>;
type TargetInput=Values;
const fmt=(v:unknown):string=>v===undefined||v===null?'未知':typeof v==='number'?v.toLocaleString('zh-TW',{maximumFractionDigits:6}):typeof v==='boolean'?v?'是':'否':Array.isArray(v)?v.map(fmt).join('／'):typeof v==='object'?JSON.stringify(v):String(v);
const status={modeled:'參考結果',eligible:'具備部分條件',unknown:'未知',excluded:'未觸發／不適用'};
const names:Record<string,string>={damage:'傷害參考',cooldown:'冷卻',survival:'存活條件',modifier:'倍率',control:'控場',eligibility:'條件',cycle:'週期',tick:'明確 tick',counter:'計數',discovery:'尋寶屬性（已在面板）','displayed-rule':'圖鑑參數（不計傷害）',count:'計數',energy:'儲能（非減傷）',shield:'已確認護盾',state:'時間窗','target-control':'目標控場','target-modifier':'目標修正','target-damage':'明確目標傷害','display-rate':'圖鑑參考倍率（非總 DPS）','opening-picks':'額外選取次數（非 DPS）','opening-choice':'額外技能選取記錄（非 DPS）',lifesteal:'吸血需求量（非自動治療）'};
const labels:Record<string,string>={mechanic:'機制',reason:'原始判定',base:'原基準',baseKind:'基準種類',basisKind:'基準種類',amount:'數值',multiplier:'倍率',targetId:'目標 ID',radius:'範圍（公尺）',duration:'持續（秒）',until:'有效至（秒）',factor:'倍率',before:'原值',after:'新值',threshold:'門檻',required:'門檻',triggers:'觸發',capacity:'儲能上限',candidateAdded:'候選新增儲能',candidateAfter:'候選累積儲能',storedFraction:'儲存比例',confirmedAmount:'已確認護盾量',storedCapacity:'儲能容量',damageBasis:'傷害基準',damageBase:'吸血傷害基準',requestedHp:'候選治療量',maxMissingHp:'最大可回 HP',appliedHpConfirmed:'已確認實際治療量',hp:'HP',maxHp:'最大 HP',hpRatio:'HP 比例',fellConfirmed:'確認倒地',tickCount:'tick 次數',intervalSeconds:'間隔（秒）',cycleSeconds:'週期（秒）',activationEventId:'啟動事件 ID',cycleId:'週期 ID',index:'序號',count:'總數',firstTickAt:'首個 tick 時點',coefficient:'圖鑑係數',baseRate:'基礎比率',targetCap:'目標上限',range:'範圍',skillId:'技能 ID',triggerEventId:'來源事件 ID'};
function Trace({row}:{row:Row}){
 const d=row.detail,fields=Object.entries(d).filter(([k])=>k!=='kind');
 return <li><strong>{fmt(row.time)} 秒 · {status[row.status]} · {names[d.kind]??d.kind}</strong>（{row.slotId}／{row.eventId}）
  {(d.kind==='damage'||d.kind==='target-damage')&&<p>{d.targetId}：{fmt(d.base)} × {fmt(d.multiplier)} = <strong>{fmt(d.amount)}</strong></p>}
  {d.kind==='display-rate'&&<p>圖鑑比例獨立參考：{fmt(d.referenceRate)}；無已確認 DPS 基準／操作數時為未知，不轉換整場傷害、頻率或目標合計。</p>}
  {d.kind==='opening-picks'&&<p>卡片額外選取 {fmt(d.cardAdditionalPicks)} 次 · 轉生額外 {fmt(d.rebirthAdditionalPicks)} 次 · 合計 {fmt(d.totalAdditionalPicks)} 次；選取機會不等於實際技能或傷害。</p>}
  <dl className="dummy-effect-params">{fields.map(([k,v])=><div key={k}><dt>{labels[k]??k}</dt><dd>{fmt(v)}</dd></div>)}</dl>
  {'precision' in row&&row.precision==='display-rounded'&&<small>依圖鑑顯示精度，非完整遊戲公式。</small>}
  {'relatedSources' in row&&row.relatedSources?.length? <small>精確配對來源：{row.relatedSources.map(c=>c.catalogId+' Lv.'+c.level+' '+c.slotId).join('／')}</small>:null}
 </li>;
}
const getNumber=(v:Values,k:string)=>v[k]?.trim()?Number(v[k]):undefined;
const getBool=(v:Values,k:string)=>v[k]==='yes'?true:v[k]==='no'?false:undefined;
function makeTarget(v:TargetInput,mode:TargetMode){
 const b=(k:string)=>getBool(v,k),n=(k:string)=>getNumber(v,k);
 if(!v.id?.trim()||b('alive')===undefined)throw Error('請核對目標 ID 與當下存活狀態。');
 if(mode==='splash'){
  if(b('confirmedEligible')===undefined)throw Error('請核對目標是否符合濺射條件。');
  return {id:v.id.trim(),alive:b('alive'),confirmedEligible:b('confirmedEligible')};
 }
 if(!v.kind||n('distance')===undefined)throw Error('請核對目標種類與距離。');
 const target={id:v.id.trim(),kind:v.kind,distance:n('distance'),alive:b('alive')};
 if(mode==='marked'){
  if(n('stacks')===undefined||b('active')===undefined)throw Error('需明確原標記層數及狀態。');
  return {...target,before:{stacks:n('stacks'),active:b('active')}};
 }
 return {...target,...(mode==='forward'?{forwardConfirmed:b('forwardConfirmed')}:{})};
}
function makeEvent(spec:Spec,v:Values,list:TargetInput[],index:number,props:FinalReferenceProps):Event{
 const n=(k:string)=>getNumber(v,k),b=(k:string)=>getBool(v,k),txt=(k:string)=>v[k]?.trim()||undefined;
 for(const f of [time,...spec.fields])if(f.required&&!txt(f.key))throw Error('請填寫：'+f.label);
 const common={id:'event-'+index,time:n('time'),evidence:v.evidence==='observed'?'observed':'scenario',kind:spec.kind};
 const damage={basis:n('basisAmount')!==undefined&&txt('basisKind')&&b('basisConfirmed')!==undefined?{amount:n('basisAmount'),kind:txt('basisKind'),confirmed:b('basisConfirmed')}:undefined,originConfirmed:b('originConfirmed')};
 const targets=spec.targets&&b('targetsConfirmed')===true?list.map(x=>makeTarget(x,spec.targets!)):undefined;
 let e:Record<string,unknown>;
 if(finalIds.has(props.registered.canonicalId)){
  switch(spec.kind){
   case 'interval':return {...common,source:300199,targets} as FinalBatchEvent;
   case 'move':return {...common,confirmedTrap:b('confirmedTrap'),targetId:txt('targetId'),targetKind:txt('targetKind'),referenceDpsBasis:n('referenceDpsBasis'),formulaMoveSpeedOperand:n('formulaMoveSpeedOperand')} as FinalBatchEvent;
   case 'hurt':return {...common,confirmedHurt:b('confirmedHurt'),targetIds:b('idsConfirmed')===true?(txt('targetIds')?.split(/[,，]/).map(x=>x.trim()).filter(Boolean)??[]):undefined,referenceDpsBasis:n('referenceDpsBasis'),formulaHpOperand:n('formulaHpOperand')} as FinalBatchEvent;
   case 'hit':return {...common,targetId:txt('targetId'),countsForJudgment:b('countsForJudgment'),judgmentCounterBefore:n('judgmentCounterBefore'),judgmentDamageBasis:n('judgmentDamageBasis'),splashDamageBasis:n('splashDamageBasis'),splashTargets:targets} as FinalBatchEvent;
   case 'entry':return {...common,openingMode:txt('openingMode'),entryKind:txt('entryKind'),roleJobId:props.roleJobId,rebirth:n('rebirth')} as FinalBatchEvent;
   case 'opening-choice':{
    const selected=props.learningRows?.find(r=>r.id===txt('selectedSkillId')&&!r.blocked&&r.skill&&(r.learning==='selected'||(r.level??0)>0));
    return {...common,extraPick:b('extraPick'),confirmedSelection:b('confirmedSelection'),extraPicksAlreadyConsumed:n('extraPicksAlreadyConsumed'),offeredSkillIds:b('offeredConfirmed')===true?(txt('offeredSkillIds')?.split(/[,，]/).map(x=>x.trim()).filter(Boolean)??[]):undefined,selectedSkillId:props.roleJobId&&selected?selected.id:undefined} as FinalBatchEvent;
   }
  }
 }
 switch(spec.kind){
  case 'scythe-hit':e={...common,...damage,targets,confirmedHit:b('confirmedHit'),readyBefore:b('readyBefore'),roll:n('roll'),pairBonusConfirmed:b('pairBonusConfirmed')};break;
  case 'dragon-opportunity':e={...common,...damage,targets,observedOpportunity:b('observedOpportunity'),lastOpportunityAt:n('lastOpportunityAt'),pairBonusConfirmed:b('pairBonusConfirmed')};break;
  case 'serpent-opportunity':e={...common,observedOpportunity:b('observedOpportunity'),lastOpportunityAt:n('lastOpportunityAt'),cycleId:txt('cycleId')};break;
  case 'serpent-tick':e={...common,...damage,targets,activationEventId:txt('activationEventId'),cycleId:txt('cycleId'),confirmedTick:b('confirmedTick'),tickIndex:n('tickIndex'),firstTickAt:n('firstTickAt')};break;
  case 'tidal-hit':e={...common,...damage,targets,confirmedHit:b('confirmedHit'),counterBefore:n('counterBefore'),rangeStat:n('rangeStat'),rangeStatUnitConfirmed:b('rangeStatUnitConfirmed'),keyEffectState:txt('keyEffectState')};break;
  case 'time-cast':e={...common,skillId:txt('skillId'),confirmedCast:b('confirmedCast'),keyEffectState:txt('keyEffectState'),target:n('targetDistance')!==undefined&&b('targetAlive')!==undefined?{id:txt('targetId'),kind:txt('targetKind'),distance:n('targetDistance'),alive:b('targetAlive')}:undefined};break;
  case 'hit':e={...common,eligible:b('eligible'),targetId:txt('targetId'),targetKind:txt('targetKind'),targetAlive:b('targetAlive'),nightmareBefore:n('markStacks')!==undefined&&b('markActive')!==undefined?{stacks:n('markStacks'),active:b('markActive')}:undefined,charmRoll:n('charmRoll'),activeCharmIds:b('charmStateConfirmed')===true?(txt('activeCharmIds')?.split(/[,，]/).map(x=>x.trim()).filter(Boolean)??[]):undefined};break;
  case 'kill':e={...common,eligible:b('eligible'),targetId:txt('targetId'),targetKind:txt('targetKind'),s10Targets:targets};break;
  case 'hurt':e={...common,eligible:b('eligible'),hpBefore:n('hpBefore'),maxHp:n('maxHp'),energyBefore:n('energyBefore'),damageBasis:n('hurtAmount')!==undefined&&txt('hurtKind')?{amount:n('hurtAmount'),kind:txt('hurtKind')}:undefined,shieldDischargeConfirmed:b('shieldDischargeConfirmed'),shieldAmountConfirmed:n('shieldAmountConfirmed'),blessingArea:targets!==undefined&&txt('centerId')?{centerId:txt('centerId'),targets}:undefined,angerCountBefore:n('angerCountBefore'),angerReadyBefore:b('angerReadyBefore')};break;
  case 'basic-hit':e={...common,eligible:b('eligible'),targetId:txt('targetId'),triggerEventId:txt('triggerEventId'),hitDamageBeforeEffect:n('hitDamageBeforeEffect'),splashTargets:targets};break;
  case 's6-form':e={...common,eligible:b('eligible'),confirmedActive:b('confirmedActive')};break;
  case 'fatal':e={...common,eligible:b('eligible'),fatalConfirmed:b('fatalConfirmed'),hpBefore:n('hpBefore'),maxHp:n('maxHp'),damageBeforeEffect:n('damageBeforeEffect'),undyingReadyBefore:b('undyingReadyBefore'),s6FormEventId:txt('s6FormEventId')};break;
  case 'lifesteal-hit':e={...common,eligible:b('eligible'),triggerEventId:txt('triggerEventId'),hitDamage:n('hitDamage'),hpBefore:n('hpBefore'),maxHp:n('maxHp'),appliedHealConfirmed:n('appliedHealConfirmed')};break;
  case 'undying-expire':e={...common,eligible:b('eligible'),triggerEventId:txt('triggerEventId'),hpBefore:n('hpBefore'),maxHp:n('maxHp'),fellConfirmed:b('fellConfirmed')};break;
  default:throw Error('未支援事件種類');
 }
 return e as Event;
}
type Report={rows:Row[];unresolved:string[]};
function calculate(props:FinalReferenceProps,mode:EffectV3Mode,events:Event[]):Report{
 const start={kind:'start' as const,id:'start',time:0,evidence:'scenario' as const};
 const out=finalIds.has(props.registered.canonicalId)?simulateEffectV3FinalBatch({schema:EFFECT_V3_FINAL_SCHEMA,mode,cards:props.cards,cardStep:props.cardStep,events:[start,...events as FinalBatchEvent[]],skillCatalog:props.skillCatalog??undefined}):thirdIds.has(props.registered.canonicalId)?simulateEffectV3BoundlessThird({schema:EFFECT_V3_BOUNDLESS_THIRD_SCHEMA,mode,cards:props.cards,cardStep:props.cardStep,events:[start,...events as BoundlessThirdEvent[]]}):
 replayFinalReactive({schema:EFFECT_FINAL_REACTIVE_SCHEMA,mode,cards:props.cards,events:[start,...events as FinalReactiveEvent[]]});
 return {rows:out.rows.filter(r=>props.selected.has(r.slotId)),unresolved:out.unresolved.filter(r=>props.selected.has(r.card.slotId)).map(r=>r.reason)};
}
export function EffectV3FinalPanel(props:FinalReferenceProps){
 const choices=specs[props.registered.canonicalId]??[];
 const [choice,setChoice]=useState<Kind>(choices[0]?.kind??'start'),[mode,setMode]=useState<EffectV3Mode>('ordinary'),[values,setValues]=useState<Values>({}),[targets,setTargets]=useState<TargetInput[]>([]),[events,setEvents]=useState<Event[]>([]),[report,setReport]=useState<Report|null>(null),[error,setError]=useState('');
 const spec=choices.find(c=>c.kind===choice);
 if(!spec)return null;
 const update=(k:string,v:string)=>{setValues(old=>({...old,[k]:v}));setReport(null);setError('')};
 const field=(f:Field,source:Values,change:(k:string,v:string)=>void)=>{
  const opts=f.key==='selectedSkillId'?props.learningRows?.filter(r=>r.skill&&!r.blocked&&(r.learning==='selected'||(r.level??0)>0)).map(r=>[r.id,r.skill!.name+' · '+r.id] as const):f.kind==='previous'?events.map(e=>[e.id,e.id+' · '+e.kind+' · '+e.time+' 秒'] as const):f.options;
  return <label key={f.key}>{f.label}{f.required?'（必填）':''}{f.kind==='select'||f.kind==='previous'?<select aria-label={f.label+(f.required?'（必填）':'')} value={source[f.key]??''} onChange={e=>change(f.key,e.target.value)}><option value="">未提供</option>{opts?.map(([v,l])=><option key={v} value={v}>{l}</option>)}</select>:<input aria-label={f.label+(f.required?'（必填）':'')} type={f.kind} min={f.kind==='number'?0:undefined} step={f.kind==='number'?'any':undefined} value={source[f.key]??''} onChange={e=>change(f.key,e.target.value)} placeholder="未提供"/>}</label>
 };
 const run=(next:Event[])=>{
  try{const result=calculate(props,mode,next);setEvents(next);setReport(result);setError('');return true;}catch(e){setError(e instanceof Error?e.message:'事件參數、版本或時序無法核對。');setReport(null);return false;}
 };
 const append=()=>{try{const event=makeEvent(spec,values,targets,events.length+1,props);if(run([...events,event])){setValues({});setTargets([])}}catch(e){setError(e instanceof Error?e.message:'事件資料無法核對。');setReport(null)}};
 const targetFields=[t('id','候選目標 ID',true),yn('alive','當下存活',true),...(spec.targets==='splash'?[yn('confirmedEligible','已確認符合濺射條件',true)]:[s('kind','候選目標種類',kinds,true),n('distance','距離（公尺）',true)]),...(spec.targets==='forward'?[yn('forwardConfirmed','已確認位於前方')]:[]),...(spec.targets==='marked'?[n('stacks','原標記層數',true),yn('active','原標記有效',true)]:[])];
 return <details className="dummy-detail" data-v3-reference={props.registered.canonicalId} aria-label="進階獨立事件參考"><summary>進階獨立事件參考（不計入 DPS）</summary>
  <p>{props.scope} · 只依已輸入的明確事件、操作數及精確卡片版本試算，未提供欄位保持未知。參考規則不等於實戰。</p>
  {props.registered.canonicalId===4001&&<p>開場額外技能屬輔助，不計入 DPS。角色：{props.roleJobId??'目前職業資料未接入'}；只有本機已點學習節點／正等級記錄的精確技能可選（仍需本人核對遊戲實際供選）。未確認學習或供選清單時保留未知。</p>}
  {props.registered.canonicalId===300009&&<p>時間支配目前只有登錄圖鑑參數與具體施放條件；缺傷害基準、單位與頻率，不輸出數值傷害。</p>}
  <div className="loadout-fields dummy-fields">
   <label>參考模式<select aria-label="參考模式" value={mode} onChange={e=>{setMode(e.target.value as EffectV3Mode);setEvents([]);setReport(null);setError('')}}><option value="ordinary">普通 PvE（獨立情境）</option><option value="pvp">PVP</option><option value="guild-war">公會戰</option><option value="battlefield">戰場</option><option value="world-boss">世界首領</option></select></label>
   <label>事件種類<select aria-label="事件種類" value={choice} onChange={e=>{setChoice(e.target.value as Kind);setValues({});setTargets([]);setReport(null);setError('')}}>{choices.map(c=><option key={c.kind} value={c.kind}>{c.label}</option>)}</select></label>
   {field(s('evidence','事件來源',[['scenario','獨立假設情境'],['observed','本人已觀測']]),values,update)}
   {[time,...spec.fields].map(f=>field(f,values,update))}
  </div>
  {spec.targets&&<details><summary>精確候選目標（{targets.length} 筆）</summary>
   {field(yn('targetsConfirmed','已確認完整候選目標清單（若零筆即明確無目標）'),values,update)}
   {targets.map((item,i)=><fieldset key={i}><legend>目標 {i+1}</legend><div className="loadout-fields dummy-fields">{targetFields.map(f=>field(f,item,(k,v)=>{setTargets(old=>old.map((x,j)=>j===i?{...x,[k]:v}:x));setReport(null)}))}</div><button type="button" onClick={()=>{setTargets(old=>old.filter((_,j)=>j!==i));setReport(null)}}>刪除此目標</button></fieldset>)}
   <button type="button" disabled={targets.length>=12} onClick={()=>{setTargets(old=>[...old,{}]);setReport(null)}}>新增指定目標</button>
  </details>}
  <p>加入順序即輸入事件時間順序；不自動產生冷卻、命中或後續 tick。</p>
  <button type="button" disabled={events.length>=40} onClick={append}>加入明確事件並計算</button>
  <button type="button" disabled={!events.length} onClick={()=>run(events.slice(0,-1))}>移除最後事件</button>
  <button type="button" disabled={!events.length} onClick={()=>{setEvents([]);setReport(null);setError('');setValues({});setTargets([])}}>清除事件</button>
  {events.length>0&&<ol>{events.map(e=><li key={e.id}>{e.id} · {choices.find(c=>c.kind===e.kind)?.label??e.kind} · {fmt(e.time)} 秒 · {e.evidence==='observed'?'本人已觀測':'獨立假設情境'}</li>)}</ol>}
  {error&&<p role="alert">{error}</p>}
  {report&&<section aria-label="獨立事件參考結果"><h4>事件結果（非總 DPS）</h4>{report.unresolved.map((r,i)=><p key={i}>精確卡片版本待核：{r}</p>)}{report.rows.length? <ul>{report.rows.slice(0,100).map((row,i)=><Trace row={row} key={i}/>)}</ul>:<p>提供的事件無相符判定（不是零傷害）。</p>}{report.rows.length>100&&<small>共 {report.rows.length} 筆，顯示前 100 筆。</small>}</section>}
 </details>;
}
