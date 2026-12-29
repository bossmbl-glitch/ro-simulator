/** User-entered game observations, separate from either simulated DPS report. */
export type ObservedDps=Readonly<{all:number|null;primary:number|null}>;
const valid=(x:unknown):x is number|null=>x===null||typeof x==='number'&&Number.isFinite(x)&&x>=0&&x<=1e30;
export function isObservedDps(value:unknown):value is ObservedDps{
 if(!value||typeof value!=='object'||Array.isArray(value)||Object.keys(value).length!==2)return false;
 const v=value as ObservedDps;
 return valid(v.all)&&valid(v.primary)&&(v.all!==null||v.primary!==null)&&
  (v.all===null||v.primary===null||v.primary<=v.all);
}
/** null = both empty, undefined = invalid; explicit zero is a real observation. */
export function parseObservedDps(all:string,primary:string):ObservedDps|null|undefined{
 if(!all.trim()&&!primary.trim())return null;
 const parse=(x:string)=>{const t=x.trim();return t===''?null:/^[+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:e[+-]?\d+)?$/i.test(t)?Number(t):NaN;};
 const value={all:parse(all),primary:parse(primary)};
 return isObservedDps(value)?value:undefined;
}
export function observedDpsDifference(estimate:number,observed:number){
 if(!Number.isFinite(estimate)||estimate<0||typeof observed!=='number'||!valid(observed))throw Error('Invalid DPS comparison');
 const delta=estimate-observed;
 const relative=observed===0?null:100*(delta/observed);
 return {delta,relativePct:relative!==null&&Number.isFinite(relative)?relative:null};
}
