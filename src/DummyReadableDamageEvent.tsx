import type {DamageEvent} from './damage-event-ledger';
import {formatCompactNumber,fullNumber} from './compact-number';

const inputLabels:Record<string,string>={
 before:'增傷前傷害',hit:'原命中傷害',multiplier:'特效倍率',
 selectedInput:'採用的傷害',selectedValue:'單次命中傷害',critical:'是否暴擊',
 target:'命中目標',measuredCrit:'實測暴擊傷害',overflow:'溢出增傷',
 critMultiplier:'暴擊倍率',baseBeforeSignature:'招牌增幅前基礎傷害',
 signature:'招牌倍率',critFactor:'本次暴擊倍率',appliedBossFactor:'首領倍率',
};
const selectedLabels:Record<string,string>={
 primaryNormal:'主要目標普通命中',primaryCritical:'主要目標暴擊',
 otherNormal:'周圍目標普通命中',otherCritical:'周圍目標暴擊',
};
export function readableDamageTarget(target:string,mainTarget='target:0'){
 if(target===mainTarget)return '主要目標';
 const m=/^target:(\d+)$/.exec(target);
 return m&&Number(m[1])>0?'周圍目標 '+m[1]:'其他目標';
}
const short=(n:number)=>formatCompactNumber(n,{digits:3,smallScientific:.0001});
type Trace=NonNullable<NonNullable<DamageEvent['formula']>['trace']>;
function inputValue(key:string,value:unknown,unit?:string){
 if(key==='selectedInput'&&typeof value==='string')return selectedLabels[value]??'已登錄命中';
 if(key==='target'&&typeof value==='number')return readableDamageTarget('target:'+value);
 if(typeof value==='boolean')return value?'是':'否';
 if(typeof value==='number')return unit==='multiplier'?short(value)+' 倍':short(value);
 return null;
}
/** Only render formulas with verified, recognizable arithmetic. The underlying
 * ledger still stores full exact operands, event IDs and provenance. */
function displayFormula(trace:Trace){
 const f=trace.inputs;
 const n=(key:string)=>typeof f[key]==='number'?short(f[key] as number):null;
 const all=(keys:string[])=>keys.every(k=>n(k)!==null);
 if(trace.expression==='({before} * {multiplier}) - {before}'&&all(['before','multiplier']))
  return '(增傷前 '+n('before')+' × '+n('multiplier')+') − '+n('before');
 if(trace.expression==='{hit} * {multiplier}'&&all(['hit','multiplier']))
  return '命中 '+n('hit')+' × 特效倍率 '+n('multiplier');
 if(trace.expression==='{selectedValue}'&&all(['selectedValue']))return '採用單次命中 '+n('selectedValue');
 if(trace.expression==='{measuredCrit}'&&all(['measuredCrit']))return '採用實測暴擊 '+n('measuredCrit');
 if(trace.expression==='{measuredCrit} * (1 + {overflow}) / max(1, {critMultiplier} + {overflow})'&&all(['measuredCrit','overflow','critMultiplier']))
  return n('measuredCrit')+' × (1 + '+n('overflow')+') ÷ 最大值(1, '+n('critMultiplier')+' + '+n('overflow')+')';
 if(trace.expression==='{baseBeforeSignature} * {signature} * ({critFactor} + {overflow}) * {appliedBossFactor}'&&all(['baseBeforeSignature','signature','critFactor','overflow','appliedBossFactor']))
  return n('baseBeforeSignature')+' × '+n('signature')+' × ('+n('critFactor')+' + '+n('overflow')+') × '+n('appliedBossFactor');
 return null;
}
export function DummyReadableDamageEvent({event,mainTarget='target:0'}:{event:DamageEvent;mainTarget?:string}){
 const formula=event.formula,trace=formula?.status==='known'?formula.trace:null;
 const summary=trace?displayFormula(trace):null;
 return <>
  <strong>{short(event.time)} 秒 · {readableDamageTarget(event.targetId,mainTarget)} · {event.amount===null?'傷害未知':<span title={fullNumber(event.amount)}>{short(event.amount)} 傷害</span>}</strong>
  {trace?<><div>{summary&&formula?.value!==null&&formula?.value!==undefined?<>公式代入：{summary} = <b title={fullNumber(formula.value)}>{short(formula.value)}</b></>:'本次傷害已記錄，已知計算數值可展開查看。'}</div>
   <details><summary>傷害計算細節</summary><dl>{Object.entries(trace.inputs).flatMap(([k,v])=>{
    const label=inputLabels[k],shown=inputValue(k,v,trace.inputUnits[k]);return label&&shown!==null?[<div key={k}><dt>{label}</dt><dd title={typeof v==='number'?fullNumber(v):undefined}>{shown}</dd></div>]:[];
   })}</dl><small>以上是所選版本的模型推估，並非遊戲實測。</small></details>
  </>:<p>{['ifrit','areaBurn','pillarBurn'].includes(event.effectId??'')?'已計入燃燒傷害；這次燃燒的完整觸發和倍率仍待核對。':'已記錄本次傷害，詳細觸發條件與公式尚未確認。'}</p>}
 </>;
}
