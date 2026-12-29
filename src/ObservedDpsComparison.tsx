import {observedDpsDifference,type ObservedDps} from './observed-dps';
const num=(value:number)=>value!==0&&Math.abs(value)<.0001?value.toExponential(3):value.toLocaleString('zh-TW',{maximumSignificantDigits:8});
const signed=(value:number)=>(value>0?'+':'')+num(value);
const text=(estimate:number,measurement:number)=>{
 const {delta,relativePct}=observedDpsDifference(estimate,measurement);
 return signed(delta)+' DPS（'+(relativePct===null?'不計相對差':signed(relativePct)+'%')+'）';
};
type Model={allDps:number;primaryDps:number};
/** Compare a user observation to the resolved model, never feed it into damage. */
export function ObservedDpsComparison({observed,jerry,reference,jerryLabel='Jerry 舊版',referenceLabel='參考新版'}:{observed:ObservedDps;jerry:Model;reference:Model;jerryLabel?:string;referenceLabel?:string}){
 return <section aria-label="手填實測 DPS 與模型差異" style={{overflowWrap:'anywhere'}}>
  <p className="loadout-effects">估算 − 手填實測：正數為高估，負數為低估。實測 0 不計相對差；手填值非獨立驗證，未建模特效也會造成差異。</p>
  {(['all','primary'] as const).map(scope=>{
   const value=observed[scope];if(value===null)return null;
   const key=scope==='all'?'allDps':'primaryDps';
   return <dl className="loadout-status-breakdown" key={scope}>
    <div><dt>{scope==='all'?'全場':'主目標'}手填實測</dt><dd>{num(value)} DPS</dd></div>
    <div><dt>{jerryLabel}誤差</dt><dd>{text(jerry[key],value)}</dd></div>
    <div><dt>{referenceLabel}誤差</dt><dd>{text(reference[key],value)}</dd></div>
   </dl>;
  })}
 </section>;
}
