import {useState} from 'react';
import type {CardOption} from './card-loadout';
import {cardAbilityLevel} from './raid-difficulties';
import type {EffectV3Mode,EffectV3Target} from './effect-v3-event-contract';
import type {CommonAssumptions,ExplicitSchedule} from './effect-v3-explicit-scenario';
import {repeatCanonicalId,repeatCompatibleChoices,repeatRunnerSupports,runRepeatReference,type RepeatChoice,type RepeatReferenceResult} from './effect-v3-repeat-scenario-ui';

type Props={card:CardOption;cardStep:number};
type Values=Record<string,string>;
type ScheduleKind='once'|'count'|'until-end';
const kindOptions:readonly [RepeatChoice,string][]=[
 ['ready-cast','定時就緒＋施法（每次成對）'],['move-hit','明確移動＋命中（每次成對）'],['poison-tick','明確毒傷 tick'],
 ['turret-shot','明確炮塔射擊'],['shield-grant','明確授盾'],['grant-break','明確授盾＋破盾（成對）'],
 ['bee-spawn','明確蜂隻生成'],['spawn-sting','明確蜂隻生成＋螫擊（成對）'],['cone-cast','明確扇形施放'],
 ['time-rift-cast','明確時間裂隙施放'],['holy-ray','明確聖光事件'],['hex-apply','明確詛咒套用'],
 ['rate-window','明確穩定狀態比率窗口'],['hurt-shield-break','明確受擊授盾＋破盾（成對）'],['dragon-opportunity','明確龍息機會'],['serpent-opportunity','明確火蛇循環'],['cycle-tick','明確火蛇循環＋單一 tick（成對）'], ['cast','施放技能'],['interval','定時機會'],['kill','明確擊殺'],
 ['hit','明確命中'],['revive','明確復活'],['hurt','明確受傷'],['dodge','明確閃避'],['basic-hit','明確普攻'],
 ['move','明確移動'],['main-attack','主攻事件'],['double-cast','雙重施放'],['health-check','血量檢查'],['fatal','致死判定'],
 ['movement-state','站定狀態'],['regen','回復事件'],['rage-start','狂暴起始'],['entry','進場'],['opening-choice','明確開場選擇'],
];
const kindText=Object.fromEntries(kindOptions) as Record<string,string>;
const types=[['normal','一般怪'],['elite','菁英'],['boss','首領']] as const;
const flags=[['yes','明確是'],['no','明確否']] as const;
const statuses={modeled:'參考有結果',eligible:'部分條件符合',unknown:'未知／待核',excluded:'未觸發／不適用'} as const;
const fmt=(n:unknown)=>typeof n==='number'?n.toLocaleString('zh-TW',{maximumFractionDigits:4}):'未知';
const reason=(r:unknown)=>{
 if(typeof r!=='string')return '條件尚待核對。';
 if(/first revival only|already.*reviv/i.test(r))return '僅首次復活有效。';
 if(/boss.*execut|cannot be executed/i.test(r))return '首領不適用斬殺。';
 if(/threshold met/i.test(r))return '血量門檻符合；未推定擊殺，須明確指定斬殺擊殺。';
 if(/threshold not met|threshold.*unmet/i.test(r))return '未符合血量門檻。';
 if(/explicit ready interval|ready.*interval/i.test(r))return '需先有明確定時就緒事件。';
 if(/missing|unknown|unresolved|unverified|required|not supplied/i.test(r))return '缺明確條件或規則未核對；保留未知。';
 if(/cooldown|earlier.*interval|phase/i.test(r))return '冷卻、事件間隔或起始相位尚待核對。';
 return '依已登記條件判定。';
};
function RowDetail({detail}:{detail:object}){
 const d=detail as Record<string,unknown>;
 switch(d.kind){
  case 'damage':case 'target-damage':return <>單次參考傷害：{String(d.targetId??'未知目標')}，{fmt(d.base)} × {fmt(d.multiplier)} = <strong>{fmt(d.amount)}</strong>{d.baseKind==='independent-observed-base'?'（獨立假設基準；非已核傷害公式）':''}（不加總）</>;
  case 'cooldown':return <>冷卻：{String(d.skillId??'未指定技能')}，參考縮減 <strong>{fmt(d.requestedSeconds)}</strong> 秒；依輸入可套用 {fmt(d.appliedSeconds)} 秒{d.factor!==undefined?'，剩餘倍率 '+fmt(d.factor):''}</>;
  case 'survival':return <>存活／治療：{d.mechanic==='immunity'?'免疫':d.mechanic==='heal'?'治療':d.mechanic==='mitigation'?'減傷':'保命'}{d.duration!==undefined?' '+fmt(d.duration)+' 秒':''}{d.until!==undefined?'（至 '+fmt(d.until)+' 秒）':''}{d.requestedHp!==undefined?' · 參考回復 '+fmt(d.requestedHp):''}{d.retainedHp!==undefined?' · 保留 HP '+fmt(d.retainedHp):''}{d.appliedHp!==undefined?' · 依輸入可回復 '+fmt(d.appliedHp):''}{d.candidatePreventedDamage!==undefined?' · 參考可能阻擋 '+fmt(d.candidatePreventedDamage):''}{d.rate!==undefined?' · 比率 '+fmt(Number(d.rate)*100)+'%':''}（非傷害）</>;
  case 'counter':return <>明確計數 {fmt(d.before)} → {fmt(d.after)}／門檻 {fmt(d.required)}{d.thresholdMet===true?'（已達條件）':''}（不生成額外事件）</>;
  case 'passive-rate':return <>已含於卡片面板的吸血率 {fmt(Number(d.rate)*100)}%，每秒上限 {fmt(Number(d.capRatePerSecond)*100)}%（不重複計算）</>;
  case 'proc-skill':return <>技能參考：{String(d.skillId)} × {fmt(d.factor)}{d.resultDamage!==undefined?'，獨立輸入 '+fmt(d.sourceDamage)+' → '+fmt(d.resultDamage):''}（不生成實戰施法或併入 DPS）</>;
  case 'target-control':return <>目標控制：{String(d.targetId)} · 緩速 {fmt(Number(d.rate)*100)}% · {fmt(d.duration)} 秒（非傷害）</>;
  case 'target-modifier':return <>目標 {String(d.targetId)} 受傷倍率 ×{fmt(d.factor)} · {fmt(d.duration)} 秒（不自動作用於其他傷害）</>;
  case 'penalty':return <>主人代價：{d.stat==='skill-cooldown'?'技能冷卻':d.stat==='natural-movement-regen'?'自然／移動回復':String(d.stat)} ×{fmt(d.factor)}{d.effectiveAmount!==undefined?' · 參考變動量 '+fmt(d.effectiveAmount):''}（非傷害；單卡不含套裝）</>;
  case 'shield':if(d.mechanic==='break'||d.mechanic==='end')return <>明確連結護盾{d.mechanic==='break'?'破盾':'結束'}（非傷害）</>;return <>主人護盾：{fmt(d.capacity??d.requestedHp??d.confirmedAmount)} HP{d.duration!==undefined?' · '+fmt(d.duration)+' 秒':''}（容量參考，非實際吸收）</>;
  case 'heal-rate':return <>治療率參考：每秒最大 HP 的 {fmt(Number(d.rate)*100)}% · {fmt(d.duration)} 秒（不生成治療 tick）</>;
  case 'charges':return <>明確充能 {fmt(d.before)} → {fmt(d.after)} · 連鎖上限 {fmt(d.bounceCap)}（不生成攻擊）</>;
  case 'dps-reference':return <>顯示比率參考：{String(d.targetId)} · 基準 {fmt(d.baseDps)} × {fmt(d.multiplier)} = {fmt(d.rate)}（來源文字四捨五入；非傷害 tick，不加總 DPS）</>;
  case 'stack':return <>明確目標毒層：{String(d.targetId)} {fmt(d.before)} → {fmt(d.after)} · 登記持續 {fmt(d.documentedDurationSeconds)} 秒（不推定刷新/失效）</>;
  case 'mark':return <>明確目標標記：{String(d.targetId)} · 至 {fmt(d.until)} 秒（不推定擊殺或連鎖）</>;
  case 'rate':return <>顯示比率窗口：{fmt(d.activeCount)} 個 × 基準 {fmt(d.dpsBase)} · 率參考 {fmt(d.referenceRate)} · {fmt(d.duration)} 秒（來源四捨五入；非已發生傷害，不加總 DPS）</>;
  case 'energy':return <>獨立儲能：{fmt(d.before)} + {fmt(d.candidateAdded)} → {fmt(d.candidateAfter)}／容量 {fmt(d.capacity)}（非減傷，不回寫或推定重置）</>;
  case 'summon':return <>明示召喚情境：{String(d.id)} · {fmt(d.lifeSeconds)} 秒 · 上限 {fmt(d.maxLive)}（非自動生成實體或攻擊）</>;
  case 'cycle':return <>明示循環：{fmt(d.cycleSeconds)} 秒 · 登記 {fmt(d.tickCount)} 次（未自動生成 tick）</>;
  case 'tick':return <>明確 tick 序次 {fmt(d.index)}／{fmt(d.count)}（使用者已明示時刻）</>;
  case 'deployment':return <>明確部署參考：{d.mechanic==='turret'?'炮塔':'蜂隻'} {fmt(d.count)}／{fmt(d.maximum)}{d.until!==undefined?' · 至 '+fmt(d.until)+' 秒':''}（非自動攻擊）</>;
  case 'periodic-budget':return <>獨立詛咒期間預算：{String(d.targetId)} · {fmt(d.amount)} ／ {fmt(d.duration)} 秒（非已發生傷害、不自動分配 tick）</>;
  case 'discovery':return <>卡片面板已列尋寶率 {fmt(Number(d.fraction)*100)}%（非傷害，不重複）</>;
  case 'spawn-opportunity':return <>生成機會（非實際生成）：{d.entity==='offering'?'祭品':d.entity==='lava'?'熔岩':d.entity==='ant'?'螞蟻':String(d.entity??d.mechanic??'未知實體')}{typeof d.chance==='number'?' · 登記機率 '+fmt(d.chance*100)+'%':''}{d.count!==undefined?' · 機會數 '+fmt(d.count):''}{d.lifetime!==undefined?' · 存續 '+fmt(d.lifetime)+' 秒':''}{d.cap!==undefined?' · 上限 '+fmt(d.cap):''}（未生成實體、拾取或攻擊）</>;
  case 'display-rate':return <>顯示公式比率參考：{String(d.mechanic)} · {Array.isArray(d.targetIds)?d.targetIds.join('、'):'未知目標'}{d.referenceRate!==undefined?' · 參考值 '+fmt(d.referenceRate):' · 缺明確操作數'}（來源文字四捨五入；不是傷害 tick 或可加總 DPS）</>;
  case 'reward-modifier':return <>掉落／尋寶參考 {fmt(Number(d.ratio)*100)}%（非傷害）</>;
  case 'state':return <>狀態參考：{d.mechanic==='gryphon movement only'?'移動速度':d.mechanic==='prototype decoy window'?'替身窗口':d.mechanic==='undying window'?'不死窗口':d.mechanic==='twin sync window'?'同步窗口':d.mechanic==='anger window'?'憤怒窗口':String(d.mechanic)}{d.factor!==undefined?' ×'+fmt(d.factor):''}{d.duration!==undefined?' · '+fmt(d.duration)+' 秒':''}{d.until!==undefined?'（至 '+fmt(d.until)+' 秒）':''}{d.lifestealRate!==undefined?' · 吸血率參考 '+fmt(Number(d.lifestealRate)*100)+'%':''}{d.hpThreshold!==undefined?' · 血量門檻 '+fmt(Number(d.hpThreshold)*100)+'%':''}（非傷害）</>;
  case 'count':return <>{d.count!==undefined?'命中計數':'明確計數'} {d.before!==undefined?fmt(d.before)+' → ':''}{fmt(d.count??d.after)}／{fmt(d.threshold)}{d.armed===true?'（下一次符合條件的命中已就緒）':''}（不生成額外事件）</>;
  case 'control':return <>控制：{String(d.targetId??'未知目標')} · {d.mechanic==='freeze'?'冰凍':d.mechanic==='stun'?'暈眩':d.mechanic==='charm'?'魅惑':d.mechanic==='sleep'?'睡眠':String(d.mechanic)} {fmt(d.duration)} 秒（非傷害）</>;
  case 'modifier':return <>{d.additiveRate!==undefined?<>攻速加成參考 +<strong>{fmt(Number(d.additiveRate)*100)}%</strong></>:<>倍率參考 ×<strong>{fmt(d.factor)}</strong></>}{d.stacks!==undefined?' · '+fmt(d.stacks)+' 層':''}{d.duration!==undefined?' · '+fmt(d.duration)+' 秒':''}{d.resultDamage!==undefined?' · 明確基準 '+fmt(d.base)+' → '+fmt(d.resultDamage):''}（不推定額外命中）</>;
  case 'guarantee-double':return <>施法計數 {fmt(d.counterBefore)} → {fmt(d.counterAfter)}／門檻 {fmt(d.required)}：<strong>{d.guaranteed===true?'本次符合必定雙重施放條件':'尚未達成'}</strong>（不生成施法或傷害事件）</>;
  case 'eligibility':return <>條件：{reason(d.reason)}<small> 原判定：{String(d.reason??'未知')}</small></>;
  default:return <>參考欄位：{String(d.kind??'未知')}（不加入 DPS）</>;
 }
}
export function EffectV3RepeatScenarioPanel({card,cardStep}:Props){
 const canonical=repeatCanonicalId(card.card.id),compatible=repeatCompatibleChoices(canonical);
 const [choice,setChoice]=useState<RepeatChoice|''>(''),[mode,setMode]=useState<EffectV3Mode|''>(''),[actor,setActor]=useState<'player'|'mercenary'|''>('');
 const [schedule,setSchedule]=useState<ScheduleKind>('count'),[timing,setTiming]=useState<Values>({}),[fields,setFields]=useState<Values>({});
 const [result,setResult]=useState<RepeatReferenceResult|null>(null),[error,setError]=useState('');
 const clear=()=>{setResult(null);setError('');};
 const change=(name:string,value:string,timingField=false)=>{(timingField?setTiming:setFields)(old=>({...old,[name]:value}));clear();};
 const text=(name:string)=>fields[name]?.trim()||undefined;
 const number=(name:string,timingField=false)=>{
  const raw=(timingField?timing:fields)[name]?.trim();if(!raw)return undefined;
  const value=Number(raw);if(!Number.isFinite(value)||value<0)throw Error('Invalid number');return value;
 };
 const requiredNumber=(name:string,timingField=false)=>{const value=number(name,timingField);if(value===undefined)throw Error('Missing number');return value;};
 const flag=(name:string)=>text(name)==='yes'?true:text(name)==='no'?false:undefined;
 const targetKind=(name:string):EffectV3Target['kind']|undefined=>{const v=text(name);return v==='normal'||v==='elite'||v==='boss'?v:undefined;};
 const numeric=(name:string,label:string,timingField=false,min=0,max?:number,step='any')=><label>{label}<input type="number" inputMode="decimal" value={(timingField?timing:fields)[name]??''}
  min={min} max={max} step={step} placeholder="未提供" onChange={e=>change(name,e.target.value,timingField)}/></label>;
 const string=(name:string,label:string,placeholder='未提供')=><label>{label}<input value={fields[name]??''} placeholder={placeholder} onChange={e=>change(name,e.target.value)}/></label>;
 const select=(name:string,label:string,opts:readonly (readonly [string,string])[])=><label>{label}<select value={fields[name]??''} onChange={e=>change(name,e.target.value)}><option value="">未提供</option>{opts.map(([value,label])=><option key={value} value={value}>{label}</option>)}</select></label>;
 const targetInputs=()=> <>{string('targetId','命中／擊殺目標 ID（擊殺可留空）')}{select('targetKind','目標類型',types)}</>;
 const exactReferenceTargetInputs=()=> <>{string('targetId','明確參考目標 ID')}{select('targetKind','參考目標類型',types)}{numeric('targetDistance','明確目標距離（公尺）')}{select('targetAlive','明確目標存活',flags)}{numeric('referenceDpsBasis','獨立假設顯示公式 DPS 基準')}{select('keyEffectActive','是否明確有啟用鑰匙特效',flags)}</>;
 const timedTargetInputs=()=> <>{string('targetId','明確事件目標 ID')}{select('targetKind','事件目標類型',types)}{numeric('targetDistance','明確目標距離（公尺）')}{select('targetAlive','明確目標存活',flags)}</>;
 const hpInputs=()=> <>{numeric('hpBefore','判定前 HP')}{numeric('maxHp','最大 HP',false,1)}</>;
 const radiusInputs=()=> <>{numeric('averageHit','平均單次命中（選填）')}{string('radiusId','範圍候選目標 ID（選填）')}{select('radiusKind','範圍目標類型',types)}{numeric('radiusDistance','實際假設距離（公尺）')}{select('radiusAlive','範圍目標是否存活',flags)}</>;
 const areaInputs=()=> <>{string('areaCenterId','明確效果中心／路徑起點 ID')}{radiusInputs()}</>;
 const independentBasisInputs=()=> <>{numeric('independentBasis','獨立假設傷害基準（非已核實際公式）')}{select('basisConfirmed','明確確認使用此獨立基準',flags)}</>;
 const chainInputs=()=> <>{string('radiusId','明確第一個連鎖目標 ID（選填）')}{select('radiusKind','連鎖目標類型',types)}{numeric('radiusDistance','連鎖跳躍距離（公尺）')}{select('radiusAlive','連鎖目標是否存活',flags)}</>;
 const explicitRadius=():EffectV3Target[]|undefined=>{
  if(!text('radiusId')&&!text('radiusKind')&&number('radiusDistance')===undefined&&flag('radiusAlive')===undefined)return undefined;
  const id=text('radiusId'),kind=targetKind('radiusKind'),distance=number('radiusDistance'),alive=flag('radiusAlive');
  if(!id||!kind||distance===undefined||alive===undefined)throw Error('Incomplete radius target');
  return [{id,kind,distance,alive}];
 };
 function calculate(){
  try{
   if(!choice||!mode||!actor)throw Error('Missing context');
   const at=requiredNumber('firstAt',true),duration=requiredNumber('duration',true);
   const sched:ExplicitSchedule=schedule==='once'?{kind:'once',at}:schedule==='count'?{kind:'count',firstAt:at,count:requiredNumber('count',true),every:requiredNumber('every',true)}:
    {kind:'until-end',firstAt:at,every:requiredNumber('every',true)};
   // Only visible, deliberate form operands are supplied. An input left
   // blank never becomes 0, true, assumed cooldown or random roll.
   let context:CommonAssumptions={};
   if(choice==='ready-cast'||choice==='cast'){
    context={skillId:text('skillId'),cooldownBeforeEffect:number('cooldown'),cooldownBeforePenalty:number('cooldown'),countsForNineLives:flag('countsForNineLives'),canDouble:flag('canDouble')};
   }else if(choice==='kill'){
    const kind=targetKind('targetKind'),cause=text('cause'),skill=text('cooldownSkill'),cd=number('cooldown');
    if((!!skill)!==(cd!==undefined))throw Error('Incomplete cooldown');
    const targets=explicitRadius();
    context={targetId:text('targetId'),targetKind:kind,cause:cause==='ordinary'||cause==='execute4357'||cause==='firecracker4994'||cause==='corpse4607'||cause==='lava4669'||cause==='ant4681'||cause==='servant4685'||cause==='unknown'?cause:undefined,
     ...(skill&&cd!==undefined?{cooldowns:{[skill]:cd}}:{}),averageHit:number('averageHit'),frozenAtDeath:flag('frozenAtDeath'),...(targets?{geometryFor:canonical,radiusTargets:targets,chainTargets:canonical===4146?targets:undefined}:{}),
     ...(number('roll')===undefined?{}:{rollByCard:{[canonical]:number('roll')!}}),
     ...(canonical===4607?{hpBefore:number('hpBefore'),maxHp:number('maxHp'),basisFor:canonical,damageBasis:number('corpseBasis')}: {}),...([4684,4407].includes(canonical)&&number('preCounter')!==undefined?{counterBeforeByCard:{[canonical]:number('preCounter')!}}:{}),eligible:flag('eligible'),areaCenterId:text('areaCenterId'),liveSummons:number('liveSummons'),summonConfirmed:flag('summonConfirmed')};
   }else if(choice==='hit'){
    context={targetId:text('targetId'),targetKind:targetKind('targetKind'),hpAtExecuteCheck:number('hpBefore'),maxTargetHp:number('maxHp'),eligible:flag('eligible'),damageBeforeEffect:number('damageBeforeEffect'),armor:number('armor'),frozenBefore:flag('frozenBefore'),
     averageHit:number('averageHit'),...(explicitRadius()?{geometryFor:canonical,radiusTargets:explicitRadius()}:{}),
     ...(number('roll')===undefined?{}:{rollByCard:{[canonical]:number('roll')!}}),...(number('shockBasis')===undefined?{}:{basisFor:canonical,damageBasis:number('shockBasis')}),
     countsForJudgment:flag('countsForJudgment'),countsForDrain:flag('countsForDrain'),confirmedHit:flag('confirmedHit'),
     ...(number('preCounter')!==undefined?{counterBeforeByCard:{[canonical]:number('preCounter')!}}:{}),...(flag('ready')===undefined?{}:{readyByCard:{[canonical]:flag('ready')!}}),
     areaCenterId:text('areaCenterId'),pathConfirmed:flag('pathConfirmed'),forwardTargetConfirmed:flag('forwardTargetConfirmed'),originConfirmed:flag('originConfirmed'),basisConfirmed:flag('basisConfirmed'),
     ...([4526,4529,4582,4698,27360].includes(canonical)?{basisFor:canonical,damageBasis:number('independentBasis')}: {}),
     ...(canonical===4367?{distance:number('targetDistance'),falconTargetHp:number('falconTargetHp')}:{}),
     ...(canonical===300148?{basisFor:canonical,damageBasis:number('independentBasis'),rangeStat:number('rangeStat'),rangeStatUnitConfirmed:flag('rangeStatUnitConfirmed'),keyEffectActive:flag('keyEffectActive')}:{}),
     ...(canonical===4590?{targetAlive:flag('targetAlive'),markActive:flag('markActive'),markStacks:number('markStacks')}:{}),
     ...(canonical===4674?{targetAlive:flag('targetAlive'),activeCharmIds:text('charmState')==='none'?[]:text('charmState')==='list'&&text('charmIds')?text('charmIds')!.split(',').map(v=>v.trim()).filter(Boolean):undefined}:{}),
     cause:text('markOrigin')==='ordinary'?'ordinary':text('markOrigin')==='servant4488'?'servant4488':undefined,
     ...(canonical===27209?{poisonStacks:number('poisonStacks'),stackStateConfirmed:flag('stackStateConfirmed')}:{}),
     ...(canonical===27304?{targetAlive:flag('targetAlive'),distance:number('targetDistance'),referenceDpsBasis:number('referenceDpsBasis'),keyEffectActive:flag('keyEffectActive'),previousHitConfirmed:flag('previousHitConfirmed'),penetrationRatio:number('penetrationRatio')}:{}),
     ...(canonical===4688?{hpBefore:number('hpBefore'),maxHp:number('maxHp')}:{}),
     ...(canonical===300272?{basisFor:canonical,damageBasis:number('judgmentBasis'),splashDamageBasis:number('splashBasis'),...(explicitRadius()?{geometryFor:canonical,splashTargets:explicitRadius()}: {})}:{})};
   }else if(['turret-shot','shield-grant','grant-break','bee-spawn','spawn-sting','cone-cast','time-rift-cast','holy-ray','hex-apply','dragon-opportunity','serpent-opportunity','cycle-tick'].includes(choice)){
    context={eligible:flag('confirmedEvent'),linkedConfirmed:flag('linkedConfirmed'),maxHp:number('maxHp'),targetId:text('targetId'),targetKind:targetKind('targetKind'),distance:number('targetDistance'),targetAlive:flag('targetAlive'),basisFor:canonical,damageBasis:number('independentBasis'),basisConfirmed:flag('basisConfirmed'),turretIndex:number('turretIndex'),hasteRatio:number('hasteRatio'),nearestConfirmed:flag('nearestConfirmed'),soleBlastConfirmed:flag('soleBlastConfirmed'),angleFromFacing:number('angleFromFacing'),recent3SecDamage:number('recent3SecDamage'),strongestConfirmed:flag('strongestConfirmed'),priorOpportunityGap:number('priorOpportunityGap'),firstTickDelay:number('firstTickDelay'),tickIndex:number('tickIndex'),originConfirmed:flag('originConfirmed'),forwardTargetConfirmed:flag('forwardTargetConfirmed'),averageHit:number('averageHit'),...(explicitRadius()?{geometryFor:canonical,radiusTargets:explicitRadius()}: {})};
   }else if(choice==='rate-window'){
    context={confirmedThroughout:flag('confirmedThroughout'),activeCount:number('activeCount'),windowDuration:number('windowDuration'),referenceDpsBasis:number('referenceDpsBasis'),statFraction:number('statFraction'),keyEffectActive:flag('keyEffectActive')};
   }else if(choice==='poison-tick'){
    context={targetId:text('targetId'),confirmedTick:flag('confirmedTick'),poisonStacks:number('poisonStacks'),stackStateConfirmed:flag('stackStateConfirmed'),basisFor:canonical,damageBasis:number('poisonBasis'),basisConfirmed:flag('basisConfirmed')};
   }else if(choice==='revive'){
    const targets=explicitRadius();context={averageHit:number('averageHit'),...(targets?{geometryFor:canonical,radiusTargets:targets}:{})};
   }else if(choice==='hurt'||choice==='hurt-shield-break'){
    context={hpBefore:number('hpBefore'),maxHp:number('maxHp'),confirmedHpLoss:number('hpLoss'),damageBeforeEffect:number('damageBeforeEffect'),
     confirmedHit:flag('confirmedHit'),confirmedHurt:flag('confirmedHurt'),eligible:flag('eligible'),averageHit:number('averageHit'),
     fatalCheckConfirmed:flag('fatalConfirmed'),activeCount:number('activeCount'),keyEffectActive:flag('keyEffectActive'),linkedConfirmed:flag('linkedConfirmed'),shieldGrantConfirmed:flag('shieldGrantConfirmed'),existingShield:flag('existingShield'),
     energyBefore:number('energyBefore'),energyBasisKind:text('energyBasisKind')==='actual-hp-loss'?'actual-hp-loss':text('energyBasisKind')==='damage-before-effect'?'damage-before-effect':text('energyBasisKind')==='independent-observed-base'?'independent-observed-base':undefined,dischargeConfirmed:flag('dischargeConfirmed'),shieldAmountConfirmed:number('shieldAmountConfirmed'),
     flameOwner:text('flameOwner')==='player'?'player':text('flameOwner')==='target'?'target':undefined,flameBasisAmount:number('flameBasisAmount'),basisConfirmed:flag('basisConfirmed'),
     ...([4342,4676,27224].includes(canonical)?{basisFor:canonical,damageBasis:number('independentBasis')}:{}),...([4690,4242].includes(canonical)&&number('preCounter')!==undefined?{counterBeforeByCard:{[canonical]:number('preCounter')!}}:{}),attackerId:text('attackerId'),attackerKind:targetKind('attackerKind'),armor:number('armor'),areaCenterId:text('areaCenterId'),
     ...(canonical===4683?{basisFor:canonical,damageBasis:number('reflectBasis')}:{}),
     ...(canonical===300249?{explicitTargetIds:text('explicitTargetIds')?.split(',').map(v=>v.trim()).filter(Boolean),referenceDpsBasis:number('referenceDpsBasis'),formulaHpOperand:number('formulaHpOperand')}:{}),...(flag('ready')===undefined?{}:{readyByCard:{[canonical]:flag('ready')!}}),
     ...(number('roll')===undefined?{}:{rollByCard:{[canonical]:number('roll')!}}),...(explicitRadius()?{geometryFor:canonical,radiusTargets:explicitRadius()}: {})};
   }else if(choice==='dodge'){
    context={successful:flag('successful'),eligible:flag('eligible'),activeCount:number('activeCount'),newBeeObserved:flag('newBeeObserved'),keyEffectActive:flag('keyEffectActive'),hpAtCheck:number('hpBefore'),maxHp:number('maxHp'),...(flag('ready')===undefined?{}:{readyByCard:{[canonical]:flag('ready')!}}),
     ...(number('roll')===undefined?{}:{rollByCard:{[canonical]:number('roll')!}}),...(explicitRadius()?{geometryFor:canonical,radiusTargets:explicitRadius()}: {}),
     ...(canonical===4516?{basisFor:canonical,damageBasis:number('bananaBasis')}: {})};
   }else if(choice==='basic-hit'||choice==='double-cast'){
    const learned=text('learnedSkillIds');
    context={skillId:text('skillId'),selectedSkillId:text('selectedSkillId'),learnedSkillIds:learned?learned.split(',').map(x=>x.trim()).filter(Boolean):undefined,
     hitDamage:number('damageBeforeEffect'),skillDamageBeforeEffect:number('skillDamage'),fromEcho:flag('fromEcho'),
     hpBefore:number('hpBefore'),maxHp:number('maxHp'),...(explicitRadius()?{geometryFor:canonical,chainTargets:explicitRadius()}:{}),
     ...(number('chainBasis')===undefined?{}:{basisFor:canonical,chainBaseDamage:number('chainBasis')}),...(number('roll')===undefined?{}:{rollByCard:{[canonical]:number('roll')!}})};
   }else if(choice==='interval'){
    const branch=text('intervalChoice');context={intervalSource:canonical,intervalChoice:branch==='damage'||branch==='heal'||branch==='next-main'?branch:undefined,
     hpBefore:number('hpBefore'),maxHp:number('maxHp'),eligible:flag('eligible'),...(explicitRadius()?{geometryFor:canonical,radiusTargets:explicitRadius()}: {}),
     targetId:text('targetId'),targetKind:targetKind('targetKind'),targetAlive:flag('targetAlive'),distance:number('targetDistance'),referenceDpsBasis:number('referenceDpsBasis'),keyEffectActive:flag('keyEffectActive'),nearestConfirmed:flag('nearestConfirmed'),hasteRatio:number('hasteRatio')};
   }else if(choice==='move'||choice==='move-hit'){
    context={continuousSeconds:number('continuousSeconds'),distanceSinceLastTrail:number('distanceSinceLastTrail'),moveSpeedBonus:number('moveSpeedBonus'),
     tigerReady:flag('ready'),tigerQualified:flag('eligible'),confirmedTrap:flag('confirmedTrap'),targetId:text('targetId'),targetKind:targetKind('targetKind'),referenceDpsBasis:number('referenceDpsBasis'),formulaMoveSpeedOperand:number('formulaMoveSpeedOperand'),
     eligibleForTiger:flag('eligibleForTiger'),damageBeforeEffect:number('damageBeforeEffect'),...(canonical===4123?{basisFor:canonical,splashDamageBasis:number('splashBasis'),...(explicitRadius()?{geometryFor:canonical,splashTargets:explicitRadius()}: {})}:{})};
   }else if(choice==='main-attack'){context={damageBeforeEffect:number('damageBeforeEffect')};}
   else if(choice==='health-check'){context={confirmedCheck:flag('confirmedHit'),hpAtCheck:number('hpBefore'),maxHp:number('maxHp'),averageHit:number('averageHit'),...(flag('ready')===undefined?{}:{readyByCard:{[canonical]:flag('ready')!}}),...(explicitRadius()?{geometryFor:canonical,radiusTargets:explicitRadius()}: {})};}
   else if(choice==='fatal'){context={fatalConfirmed:flag('confirmedHit'),eligible:flag('eligible'),hpBefore:number('hpBefore'),maxHp:number('maxHp'),damageBeforeEffect:number('damageBeforeEffect'),graceSelected:flag('graceSelected'),sharedCooldownRemaining:number('sharedCooldownRemaining'),...(flag('ready')===undefined?{}:{readyByCard:{[canonical]:flag('ready')!}})};}
   else if(choice==='movement-state'){context={ownerStationary:flag('ownerStationary'),stationaryCostApplies:flag('stationaryCostApplies')};}
   else if(choice==='regen'){const v=text('regenSource');context={regenSource:v==='natural'||v==='movement'||v==='other'?v:undefined,amountBeforePenalty:number('damageBeforeEffect')};}
   else if(choice==='rage-start'){context={ragePoints:number('ragePoints'),confirmedRage:flag('confirmedHit')};}
   else if(choice==='entry'){
    const om=text('openingMode'),ek=text('entryKind');
    context={openingMode:om==='expedition'||om==='raid'||om==='tower'||om==='world-boss'||om==='pvp'||om==='guild-war'||om==='battlefield'?om:undefined,
     entryKind:ek==='first'||ek==='reconnect'||ek==='tower-continuation'?ek:undefined,rebirth:number('rebirth'),roleJobId:text('roleJobId')};
   }else if(choice==='opening-choice'){const offered=text('offeredSkillIds');context={extraPick:flag('extraPick'),confirmedSelection:flag('confirmedHit'),selectedSkillId:text('selectedSkillId'),offeredSkillIds:offered?offered.split(',').map(x=>x.trim()).filter(Boolean):undefined};}
   setResult(runRepeatReference({duration,mode,actor,choice,schedule:sched,fields:context,castDelay:choice==='ready-cast'?requiredNumber('castDelay',true):undefined,hitDelay:choice==='move-hit'?requiredNumber('hitDelay',true):undefined,linkedDelay:['grant-break','spawn-sting','hurt-shield-break','cycle-tick'].includes(choice)?requiredNumber('linkedDelay',true):undefined,
    card:{slotId:'repeat-reference-only',catalogId:card.card.id,level:cardAbilityLevel(card.card.raidVariant?7:card.lap??6,card.card.raidDifficulty,card.plus,!!card.card.raidVariant)}},cardStep));setError('');
  }catch(e){setResult(null);setError('請確認場景期間、首次時間、次數／間隔等必要欄位，及任一已填的目標或基準是否完整。未計算、未採用預設值。');}
 }
 if(canonical===4001)return <details className="dummy-detail" data-v3-repeat-reference={canonical}><summary>開場選擇（單次專屬入口，非重複事件）</summary><p>4001 僅首次入場額外技能。請使用上方單事件參考的「首次進入／重連」及明確技能選擇，重連與塔續關不新增選擇。不提供重複進場試算，也不計入 DPS。</p></details>;
 return <details className="dummy-detail" data-v3-repeat-reference={canonical}>
  <summary>明確重複事件（情境假設／不加入總 DPS）</summary>
  <p>單張隔離參考，僅計算自行指定的事件；不取用 V2 直傷事件為實戰擊殺、施法或普攻，不改變配裝、存檔或戰報。未提供的操作數保留未知。</p>
  <p>{repeatRunnerSupports(canonical)?'此卡已有以下相容的重複事件參考：'+compatible.map(v=>kindText[v]).join('／')+'。':'此卡在本入口只提供明確事件投影預覽；不會聲稱已執行重複傷害模型，仍可使用原有事件參考入口。'}</p>
  <div className="loadout-fields dummy-fields">
   <label>重複事件類型<select value={choice} onChange={e=>{setChoice(e.target.value as RepeatChoice|'');setFields({});clear();}}><option value="">請選擇</option>
    {kindOptions.filter(([value])=>(value!=='ready-cast'||canonical===4145)&&(value!=='move-hit'||canonical===4123)&&(value!=='poison-tick'||canonical===27209)&&(!['turret-shot','shield-grant','grant-break','bee-spawn','spawn-sting','cone-cast','time-rift-cast','holy-ray','hex-apply','rate-window','hurt-shield-break','dragon-opportunity','serpent-opportunity','cycle-tick'].includes(value)||repeatRunnerSupports(canonical,value))).map(([value,label])=><option value={value} key={value}>{label}{repeatRunnerSupports(canonical,value)?'（相容試算）':'（僅投影預覽）'}</option>)}</select></label>
   <label>重複情境模式<select value={mode} onChange={e=>{setMode(e.target.value as EffectV3Mode|'');clear();}}><option value="">請選擇</option>
    {([['ordinary','一般 PVE'],['pvp','PVP'],['guild-war','公會戰'],['battlefield','主戰場'],['world-boss','世界王']] as const).map(([v,label])=><option key={v} value={v}>{label}</option>)}</select></label>
   <label>事件角色<select value={actor} onChange={e=>{setActor(e.target.value as 'player'|'mercenary'|'');clear();}}><option value="">請選擇</option><option value="player">玩家</option><option value="mercenary">傭兵</option></select></label>
   {numeric('duration','情境總期間（秒）',true,0.001,7200)}
   <label>事件時序<select value={schedule} onChange={e=>{setSchedule(e.target.value as ScheduleKind);clear();}}><option value="once">僅一次</option><option value="count">明確次數及間隔</option><option value="until-end">依明確間隔至期間結束前</option></select></label>
   {numeric('firstAt',choice==='ready-cast'?'首次就緒時間（秒）':choice==='move-hit'?'首次移動確認時間（秒）':'首次事件時間（秒）',true,0,7200)}
   {schedule==='count'&&numeric('count','重複次數',true,1,10000,'1')}
   {schedule!=='once'&&numeric('every','每次間隔（秒）',true,.001,7200)}
   {choice==='ready-cast'&&numeric('castDelay','每次就緒後施法延遲（秒）',true,0,7200)}
   {choice==='move-hit'&&numeric('hitDelay','每次明示移動後明示命中延遲（秒）',true,.001,7200)}
   {(['grant-break','spawn-sting','hurt-shield-break','cycle-tick'].includes(choice))&&numeric('linkedDelay','每次明示前事件後明示連結事件延遲（秒）',true,.001,7200)}
   {(choice==='ready-cast'||choice==='cast')&&<>{string('skillId','明確施放技能 ID')}{numeric('cooldown',canonical===4686?'施法原冷卻時間（秒，未加代價）':'效果前剩餘冷卻（秒）')}{canonical===4131&&<>{select('countsForNineLives','此次施法明確納入計數',flags)}{select('canDouble','該技能明確可以雙重施放',flags)}</>}</>}
   {choice==='kill'&&<>{targetInputs()}{select('cause','明確擊殺來源',[['ordinary','一般擊殺'],['execute4357','明確斬殺擊殺'],['firecracker4994','爆竹擊殺'],['corpse4607','屍爆擊殺（遞迴未核）'],['lava4669','熔岩擊殺（遞迴未核）'],['ant4681','螞蟻擊殺（遞迴未核）'],['servant4685','僕從擊殺（遞迴未核）'],['unknown','未知']])}
    {canonical===4403&&<>{string('cooldownSkill','剩餘冷卻的技能 ID（選填）')}{numeric('cooldown','該技能剩餘冷卻（秒）')}</>}
    {canonical===4318&&select('frozenAtDeath','擊殺時明確已冰凍',flags)}
    {canonical===4407&&<>{select('eligible','明確符合事件資格',flags)}{numeric('preCounter','明確每次擊殺前計數（同值假設）',false,0,undefined,'1')}{areaInputs()}</>}
    {canonical===27025&&<>{numeric('liveSummons','明確每次擊殺前存活召喚數',false,0,undefined,'1')}{select('summonConfirmed','明確確認此情境的召喚實例',flags)}</>}
    {canonical===4684&&numeric('preCounter','明確每次擊殺前計數（選填，同值假設）',false,0,undefined,'1')}
    {[4669,4681,4685,27025].includes(canonical)&&numeric('roll','指定隨機值 [0,1)',false,0,.999999999)}
    {canonical===4607&&<>{hpInputs()}{numeric('corpseBasis','獨立假設屍爆傷害基準（非已核實際公式）')}</>}
    {![4403,4357,4137,4376,4669,4681,4684,4685,4407,27025].includes(canonical)&&<>{canonical===4146?<>{numeric('averageHit','平均單次命中（選填）')}{chainInputs()}</>:radiusInputs()}{canonical!==4607&&numeric('roll','指定隨機值 [0,1)',false,0,.999999999)}</>}</>}
   {choice==='hit'&&canonical===27304&&<>{exactReferenceTargetInputs()}{select('previousHitConfirmed','明確先前已命中該目標',flags)}{numeric('penetrationRatio','明確穿透比率操作數（不換算）')}</>}
   {choice==='hit'&&canonical!==27304&&<>{targetInputs()}{hpInputs()}{select('eligible','明確符合事件資格',flags)}{numeric('damageBeforeEffect','效果前傷害（選填）')}
    {canonical===4458&&numeric('armor','效果前護甲（非零合成尚待核）')}
    {canonical===4318&&select('frozenBefore','命中前已冰凍（不自動延續）',flags)}
    {[4305,4318].includes(canonical)&&numeric('roll','指定隨機值 [0,1)',false,0,.999999999)}
    {[4305,4472].includes(canonical)&&radiusInputs()}
    {canonical===4472&&numeric('shockBasis','獨立假設震擊傷害基準（非已核實際公式）')}
    {canonical===300272&&<>{select('countsForJudgment','此次命中明確納入審判計數',flags)}{numeric('judgmentBasis','獨立假設審判主目標基準')}{numeric('splashBasis','獨立假設審判濺射基準')}{radiusInputs()}</>}
    {canonical===4688&&select('countsForDrain','此次命中明確納入吸血計數',flags)}
    {[4367,4526,4582,4592,4698,27298,300148].includes(canonical)&&numeric('preCounter','明確每次命中前計數（同值假設，選填）',false,0,undefined,'1')}
    {[4529,4592,27360].includes(canonical)&&select('ready','明確冷卻就緒',flags)}
    {[4529,27360].includes(canonical)&&numeric('roll','指定隨機值 [0,1)',false,0,.999999999)}
    {canonical===4367&&<>{numeric('targetDistance','主命中實際假設距離（公尺）')}{radiusInputs()}{numeric('falconTargetHp','明確唯一獵鷹候選目前HP')}</>}
    {[4526,4529,4582,4698].includes(canonical)&&<>{areaInputs()}{independentBasisInputs()}</>}
    {canonical===4698&&<>{select('pathConfirmed','明確確認有序前方路徑',flags)}{select('forwardTargetConfirmed','明確此單一目標在前方路徑',flags)}</>}
    {[27360,300148].includes(canonical)&&<>{radiusInputs()}{independentBasisInputs()}{select('originConfirmed','明確確認效果起點',flags)}</>}
    {canonical===300148&&<>{numeric('rangeStat','明確攻擊範圍公式操作數（不自行換算）')}{select('rangeStatUnitConfirmed','確認範圍操作數單位',flags)}{select('keyEffectActive','是否明確有啟用鑰匙特效',flags)}</>}
    {canonical===4590&&<>{select('targetAlive','明確目標存活',flags)}{numeric('markStacks','明確此目標命中前標記層數',false,0,undefined,'1')}{select('markActive','明確標記是否仍有效',flags)}</>}
    {canonical===4674&&<>{select('targetAlive','明確目標存活',flags)}{select('charmState','明確目前魅惑目標狀態',[['none','明確目前沒有任何魅惑目標'],['list','明確有魅惑目標清單']])}{text('charmState')==='list'&&string('charmIds','明確目前魅惑目標ID（逗號分隔）')}{numeric('roll','指定隨機值 [0,1)',false,0,.999999999)}</>}
    {canonical===27298&&<>{numeric('armor','明確護甲點數')}{select('basisConfirmed','明確確認上述效果前傷害為觸發基準',flags)}</>}
    {[4399,27209,27298,27360,300148,4674,4590].includes(canonical)&&select('confirmedHit','明確事件已命中',flags)}
    {canonical===4399&&select('markOrigin','明確命中來源',[['ordinary','一般命中'],['servant4488','僕從命中（配對未核）']])}
    {canonical===27209&&<>{numeric('poisonStacks','此次命中前明確毒層數',false,0,undefined,'1')}{select('stackStateConfirmed','明確確認目標當前毒層',flags)}</>}</>}
   {['turret-shot','shield-grant','grant-break','bee-spawn','spawn-sting','cone-cast','time-rift-cast','holy-ray','hex-apply','dragon-opportunity','serpent-opportunity','cycle-tick'].includes(choice)&&select('confirmedEvent','明確確認此事件（每次情境假設）',flags)}
   {['grant-break','spawn-sting','cycle-tick','hurt-shield-break'].includes(choice)&&select('linkedConfirmed','明確確認每次連結的後事件',flags)}
   {['shield-grant','grant-break'].includes(choice)&&numeric('maxHp','最大 HP',false,1)}
   {choice==='grant-break'&&radiusInputs()}
   {['turret-shot','spawn-sting','cone-cast','time-rift-cast','holy-ray','hex-apply'].includes(choice)&&timedTargetInputs()}
   {['turret-shot','spawn-sting','cone-cast','time-rift-cast'].includes(choice)&&independentBasisInputs()}
   {choice==='turret-shot'&&<>{numeric('turretIndex','明確炮塔索引（從0開始）',false,0,undefined,'1')}{numeric('hasteRatio','明確急速比率操作數')}{select('nearestConfirmed','確認該目標是實際最近目標',flags)}{select('soleBlastConfirmed','確認爆發只有此中心目標（中心距離0）',flags)}</>}
   {['cone-cast','time-rift-cast'].includes(choice)&&numeric('angleFromFacing','明確目標與朝向夾角絕對值（度）',false,0,180)}
   {['holy-ray','hex-apply'].includes(choice)&&numeric('recent3SecDamage','獨立輸入前三秒總輸出（非自動取戰報）')}
   {choice==='holy-ray'&&select('strongestConfirmed','明確確認最強目標',flags)}
   {['dragon-opportunity','serpent-opportunity','cycle-tick'].includes(choice)&&numeric('priorOpportunityGap','明確距前次機會時間差（每次假設，秒）')}
   {['dragon-opportunity','cycle-tick'].includes(choice)&&<>{radiusInputs()}{independentBasisInputs()}{select('originConfirmed','明確確認效果起點',flags)}</>}
   {choice==='dragon-opportunity'&&select('forwardTargetConfirmed','明確此目標位於前方',flags)}
   {choice==='cycle-tick'&&<>{numeric('tickIndex','明確此循環 tick 序次',false,1,undefined,'1')}{numeric('firstTickDelay','明確首次 tick 相對循環起點延遲（秒）')}</>}
   {choice==='rate-window'&&<>{select('keyEffectActive','是否明確有啟用相關鑰匙特效',flags)}{numeric('activeCount','全窗口明確有效堆疊／蜂數',false,0,undefined,'1')}{numeric('windowDuration','整個穩定窗口持續（秒）')}{numeric('referenceDpsBasis','獨立假設顯示公式 DPS 基準')}{numeric('statFraction','明確正規化持續傷害／閃避比率')}{select('confirmedThroughout','全窗口狀態與基準明確固定',flags)}</>}
   {choice==='poison-tick'&&<>{string('targetId','明確毒傷目標 ID')}{select('confirmedTick','明確確認毒傷 tick',flags)}{numeric('poisonStacks','此 tick 明確有效毒層數',false,0,undefined,'1')}{select('stackStateConfirmed','明確確認目標當前毒層',flags)}{numeric('poisonBasis','獨立假設毒傷基準（非已核實際公式）')}{select('basisConfirmed','明確確認使用此獨立基準',flags)}</>}
   {choice==='revive'&&radiusInputs()}
   {(choice==='hurt'||choice==='hurt-shield-break')&&<>{hpInputs()}{numeric('hpLoss','已確認 HP 損失')}{numeric('damageBeforeEffect','效果前來傷')}{select('confirmedHit','明確事件已命中',flags)}{select('confirmedHurt','明確受傷',flags)}{select('eligible','明確符合事件資格',flags)}{[4996,4525].includes(canonical)&&radiusInputs()}
    {[4197,4525,4690,27125,27224].includes(canonical)&&select('ready','明確冷卻就緒',flags)}
    {canonical===4197&&select('fatalConfirmed','已排除其他保護後確認致死判定',flags)}
    {canonical===4457&&<>{numeric('activeCount','明確此次受傷時有效堆疊數',false,0,undefined,'1')}{select('keyEffectActive','是否明確有啟用相關鑰匙特效',flags)}</>}
    {[4342,4676].includes(canonical)&&<>{numeric('energyBefore','明確此受擊前儲能量')}{select('energyBasisKind','明確儲能輸入來源',[['actual-hp-loss','已確認實際HP損失'],['damage-before-effect','效果前來傷'],['independent-observed-base','獨立假設基準']])}{independentBasisInputs()}{select('dischargeConfirmed','明確全滿後已釋放',flags)}{canonical===4676&&numeric('shieldAmountConfirmed','明確已取得護盾量（選填）')}{areaInputs()}</>}
    {canonical===27125&&<>{numeric('roll','指定隨機值 [0,1)',false,0,.999999999)}{select('flameOwner','明確最大HP基準歸屬',[['player','玩家'],['target','該唯一目標']])}{numeric('flameBasisAmount','明確該歸屬最大 HP')}{select('basisConfirmed','明確確認最大HP基準',flags)}{radiusInputs()}</>}
    {canonical===27224&&<>{select('existingShield','明確此受擊前是否已有護盾',flags)}{select('shieldGrantConfirmed','明確此情境授盾事件',flags)}{choice==='hurt-shield-break'&&<>{independentBasisInputs()}{radiusInputs()}</>}</>}
    {canonical===4525&&numeric('roll','指定隨機值 [0,1)',false,0,.999999999)}
    {canonical===4242&&<>{numeric('preCounter','明確每次受傷前計數（同值假設）',false,0,undefined,'1')}{numeric('armor','明確護甲點數')}{areaInputs()}</>}
    {canonical===4690&&numeric('preCounter','明確每次受傷前計數（同值假設）',false,0,undefined,'1')}
    {canonical===4683&&<>{string('attackerId','明確攻擊者 ID')}{select('attackerKind','攻擊者類型',types)}{numeric('reflectBasis','獨立假設反射傷害基準（非已核實際公式）')}</>}
    {canonical===300249&&<>{string('explicitTargetIds','明確目標 ID（逗號分隔，最多5個）')}{numeric('referenceDpsBasis','獨立假設顯示公式 DPS 基準')}{numeric('formulaHpOperand','明確 HP 公式操作數（不自動換算）')}</>}</>}
   {choice==='dodge'&&<>{hpInputs()}{select('successful','明確成功閃避',flags)}{select('eligible','明確符合事件資格',flags)}{select('ready','明確冷卻就緒',flags)}
    {canonical===4509&&<>{numeric('activeCount','明確此時有效蜂數',false,0,undefined,'1')}{select('newBeeObserved','明確此時新增蜂隻',flags)}{select('keyEffectActive','是否明確有啟用相關鑰匙特效',flags)}</>}
    {canonical===4516&&<>{numeric('roll','指定隨機值 [0,1)',false,0,.999999999)}{numeric('bananaBasis','獨立假設香蕉雨傷害基準（非已核實際公式）')}{radiusInputs()}</>}</>}
   {(choice==='basic-hit'||choice==='double-cast')&&<>{string('skillId','明確技能 ID')}{string('learnedSkillIds','明確已學技能 ID（逗號分隔）')}{string('selectedSkillId','明確已選定技能 ID')}{numeric('damageBeforeEffect','效果前命中傷害')}{numeric('skillDamage','技能效果前傷害')}{numeric('roll','明確隨機值 [0,1)',false,0,.999999999)}
    {canonical===4638&&select('fromEcho','此次雙重施放是否由回聲引起',flags)}
    {[4134,4991].includes(canonical)&&<>{hpInputs()}{chainInputs()}</>}
    {canonical===4991&&numeric('chainBasis','獨立假設連鎖傷害基準')}</>}
   {choice==='interval'&&[27310,27329].includes(canonical)&&<>{exactReferenceTargetInputs()}{canonical===27310&&hpInputs()}{canonical===27329&&<>{select('nearestConfirmed','明確確認最近目標',flags)}{numeric('hasteRatio','明確急速比率操作數（不換算）')}</>}</>}
   {choice==='interval'&&![27310,27329].includes(canonical)&&<>{hpInputs()}{select('intervalChoice','若有隨機分支，明確結果',[['damage','暫時增傷'],['heal','治療'],['next-main','下次主攻倍率']])}{select('eligible','明確符合定時機會',flags)}{canonical===300199&&radiusInputs()}</>}
   {choice==='move'&&canonical===300244&&<>{select('confirmedTrap','明確已觸發陷阱',flags)}{string('targetId','明確陷阱目標 ID')}{select('targetKind','陷阱目標類型',types)}{numeric('referenceDpsBasis','獨立假設顯示公式 DPS 基準')}{numeric('formulaMoveSpeedOperand','明確移速公式操作數（不自動換算）')}</>}
   {(choice==='move'||choice==='move-hit')&&canonical!==300244&&<>{numeric('continuousSeconds','持續移動時間（秒）')}{numeric('distanceSinceLastTrail','移動距離（公尺）')}{numeric('moveSpeedBonus','明確移速操作數')}{select('ready','明確冷卻就緒',flags)}{select('eligible','明確符合移動條件',flags)}{choice==='move-hit'&&<>{string('targetId','明確主命中目標 ID')}{select('eligibleForTiger','明確符合蓄力命中資格',flags)}{numeric('damageBeforeEffect','明確效果前命中傷害')}{numeric('splashBasis','獨立假設濺射傷害基準')}{radiusInputs()}</>}</>}
   {choice==='main-attack'&&numeric('damageBeforeEffect','主攻效果前傷害')}
   {choice==='health-check'&&<>{hpInputs()}{select('confirmedHit','明確血量檢查',flags)}
    {[4143,4372].includes(canonical)&&select('ready','明確冷卻就緒',flags)}{canonical===4372&&radiusInputs()}</>}
   {choice==='fatal'&&<>{hpInputs()}{numeric('damageBeforeEffect','效果前來傷')}{select('confirmedHit','明確致死判定',flags)}{canonical!==27308&&select('eligible','明確符合事件資格',flags)}
    {canonical===27308&&<>{select('graceSelected','明確選定此保命效果（非其他競爭效果）',flags)}{numeric('sharedCooldownRemaining','與4996共用剩餘冷卻（秒）')}</>}
    {canonical===4692&&select('ready','明確冷卻就緒',flags)}</>}
   {choice==='movement-state'&&<>{select('ownerStationary','主人明確站定',flags)}{canonical===4687&&actor==='mercenary'&&select('stationaryCostApplies','明確此傭兵配裝造成主人代價',flags)}</>}
   {choice==='regen'&&<>{select('regenSource','明確回復來源',[['natural','自然回復'],['movement','移動回復'],['other','其他']])}{numeric('damageBeforeEffect','效果前回復量')}</>}
   {choice==='rage-start'&&<>{numeric('ragePoints','明確狂氣點數')}{select('confirmedHit','明確狂暴起始',flags)}</>}
   {choice==='entry'&&<>{select('openingMode','明確進場模式',[['expedition','一般遠征'],['raid','團本'],['tower','無限塔'],['world-boss','世界王'],['pvp','PVP'],['guild-war','公會戰'],['battlefield','主戰場']])}
    {select('entryKind','進場類型',[['first','首次進場'],['reconnect','重新連線'],['tower-continuation','無限塔續關']])}{numeric('rebirth','明確轉生數',false,0,undefined,'1')}{string('roleJobId','角色職業 ID')}</>}
   {choice==='opening-choice'&&<>{string('selectedSkillId','明確選定技能 ID')}{string('offeredSkillIds','明確提供選項（逗號分隔）')}{select('extraPick','明確為額外選擇',flags)}{select('confirmedHit','明確確認選擇',flags)}</>}
  </div>
  <p>重複事件沿用本次明確輸入的操作數（例如每次都使用相同的 HP／冷卻假設）；不自動演進 HP 或已輸入的冷卻；模型本身明確的計數／冷卻門檻依時間判定。擊殺 ID 留空時建立不同的情境目標，不代表實際怪物。</p>
  <button type="button" onClick={calculate}>查看重複事件參考</button>
  {error&&<p role="status">{error}</p>}
  {result&&<section aria-label="明確重複事件結果">
   <h4>{result.runner==='executed'?'已執行隔離參考模型':'僅投影預覽（未執行處理器）'}</h4>
   <p>{result.note} 明確假設事件 {result.plan.events.length-1} 筆；本卡投影 {result.projection.events.length-1} 筆；省略 {result.projection.omissions.length} 筆。不加入 DPS。</p>
   <details><summary>明確時間線與投影</summary><ol>{result.projection.events.slice(0,25).map(e=><li key={e.id}>{fmt(e.time)} 秒 · {kindText[e.kind]??(e.kind==='start'?'情境開始':e.kind)} <small>（情境假設）</small></li>)}</ol>
    {result.projection.events.length>25&&<p>僅顯示前 25 筆；實際投影共 {result.projection.events.length} 筆。</p>}
    {result.projection.omissions.length>0&&<><h5>未代入的事件／條件</h5><ul>{result.projection.omissions.slice(0,20).map((o,i)=><li key={o.eventId+':'+i}>{o.eventId}：{o.reason.includes('not a verified')?'此事件未對應本卡的已核參考輸入。':o.reason.includes('no verified mercenary')?'此處理器未核傭兵情境，不當成玩家事件。':o.reason.includes('No standalone')?'本卡無獨立重複參考處理器。':'缺必要明確事件或操作數。'}<small> ({o.reason})</small></li>)}</ul>{result.projection.omissions.length>20&&<p>其餘 {result.projection.omissions.length-20} 筆未代入。</p>}</>}
   </details>
   {result.unresolved.length>0&&<p role="status">卡片精確階級未核對，未以其他版本代替。</p>}
   {canonical===4988&&result.runner==='executed'&&<p>只有進場免疫與窗口內的明確受擊有參考列；窗口外不額外計算。</p>}
   {canonical===4363&&result.runner==='executed'&&<p>僅參考受傷與減傷窗口，不自動生成治療 tick。</p>}
   {[4134,4146,4991].includes(canonical)&&result.runner==='executed'&&<p>僅輸入一個明確連鎖目標；不生成後續跳躍或實際施法。</p>}
   {[4686,4688].includes(canonical)&&result.runner==='executed'&&<p>單卡隔離主人代價，未套 S8 組合或回寫冷卻／血量。傭兵的主人代價不轉換為傭兵數值。</p>}
   {canonical===4143&&result.runner==='executed'&&<p>每秒治療率只作參考；未明示治療 tick，不估整段總回復。</p>}
   {[4490,4510,4672].includes(canonical)&&result.runner==='executed'&&<p>只參考閃避後充能／狀態窗口；不生成下一擊、連鎖或替身爆炸。</p>}
   {canonical===4607&&result.runner==='executed'&&<p>獨立屍爆基準係使用者假設，不是實戰已核公式；不生成屍爆後擊殺。</p>}
   {[4376,4669,4681,4684,4685,4407,27025].includes(canonical)&&result.runner==='executed'&&<p>僅處理明確擊殺曆程／計數和生成或變身機會，不生成拾取、實體、變身、攻擊或傷害。</p>}
   {[300244,300249].includes(canonical)&&result.runner==='executed'&&<p>來源顯示率四捨五入，基準與操作數由使用者獨立假設；未核定時、實際 tick 或每目標/總量分配。</p>}
   {canonical===27328&&result.runner==='executed'&&<p>明示定時窗口，不生成下一擊或濺射。</p>}
   {canonical===4692&&result.runner==='executed'&&<p>只參考明示致死後不死窗口；不生成治療、到期判定或倒下。</p>}
   {canonical===4123&&result.runner==='executed'&&<p>移動與命中均為明確指定事件，不自動生成下一擊或濺射；重疊蓄力未核時保留未知。</p>}
   {[4399,4354,4690,4685,4687].includes(canonical)&&result.runner==='executed'&&<p>只參考明示狀態、窗口、代價或生成機會，不生成連鎖、複製、僕從或後續攻擊。</p>}
   {[27304,27310,27329].includes(canonical)&&result.runner==='executed'&&<p>文字公式為精度有限比率參考，需明確鑰匙關閉與目標條件；不換算實際 tick、頻率或加總 DPS。</p>}
   {canonical===27209&&result.runner==='executed'&&<p>每次都沿用明示目標毒層（不自動疊加／刷新／失效），明示毒傷 tick 才計獨立參考傷害。</p>}
   {canonical===4367&&result.runner==='executed'&&<p>距離倍率獨立顯示；獵鷹只計唯一明示候選（含當前 HP），未填完整候選不猜最高 HP 目標。</p>}
   {canonical===4592&&result.runner==='executed'&&<p>只顯示明示命中計數與四咬觸發機會，未明示個別咬擊不生成傷害或時序。</p>}
   {[4526,4529,4582,4242,4407,4698,27298,27360].includes(canonical)&&result.runner==='executed'&&<p>計數及幾何皆由使用者指定；僅單一明示目標與獨立基準，不推定全場命中或自動回饋計數。</p>}
   {[4419,4508].includes(canonical)&&result.runner==='executed'&&<p>僅明示授盾／生成，以及自行明示連結的破盾／一次螫擊；未確認後事件不生傷害，重疊或到期未知保留。</p>}
   {canonical===4392&&result.runner==='executed'&&<p>單一明示中心目標炮擊假設，不自動選最近目標或推定其他爆發目標／射速。</p>}
   {[4591,27225,27306,300145].includes(canonical)&&result.runner==='executed'&&<p>只參考明示時刻、單一目標與獨立基準或前三秒輸入。詛咒預算非已實際傷害。</p>}
   {canonical===4674&&result.runner==='executed'&&<p>每次沿用明示魅惑前狀態與 roll；不自動進行目標AI或攻擊。</p>}
   {[4457,4509].includes(canonical)&&result.runner==='executed'&&<p>每次輸入的有效堆疊或蜂數與相關鑰匙狀態為明示情境；不自動生成堆疊、召喚或持續傷害。</p>}
   {[4342,4676].includes(canonical)&&result.runner==='executed'&&<p>每次儲能前狀態與個別來源均獨立手填；未明示釋放不生成爆發，不代表減傷或回寫歷史。</p>}
   {[27025,27125,27224,300019,300195,4590].includes(canonical)&&result.runner==='executed'&&<p>只計明示狀態、唯一情境身份、連結事件與基準，來源不明與重置／額外命中未確認均留未知。召喚重疊情境須分別確認，不推定前召喚消失；護盾若要重複授予請選成對破盾。</p>}
   {canonical===4995&&result.runner==='executed'&&<p>未填分支不抽取隨機結果；下次主攻選項僅顯示待消耗條件，不生成主攻事件。</p>}
   {result.runner==='executed'&&(result.rows.length===0?<p>本次沒有可判定的參考列；未知不是零傷害。</p>:<ul>{result.rows.slice(0,30).map(r=><li key={r.ordinal}><strong>{fmt(r.time)} 秒 · {statuses[r.status]}</strong><br/><RowDetail detail={r.detail}/></li>)}</ul>)}
   {result.rows.length>30&&<p>顯示前 30 個參考結果；共 {result.rows.length} 筆，均不加總至 DPS。</p>}
  </section>}
 </details>;
}
export default EffectV3RepeatScenarioPanel;
