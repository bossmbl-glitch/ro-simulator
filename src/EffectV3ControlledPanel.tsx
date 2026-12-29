/** Shared guided form for independent reference handlers. No V2 mutation. */
import {useState} from 'react';
import type {EffectV3Card,EffectV3CardInput,EffectV3Mode,EffectV3Target} from './effect-v3-event-contract';
import type {DamageLedger} from './damage-event-ledger';
export type ReferenceUiRun={key:'jerry'|'reference';label:string;primaryBoss:boolean;ledger?:DamageLedger};
export type ReferenceUiProps={registered:EffectV3Card;cards:EffectV3CardInput[];selected:Set<string>;cardStep:number;scope:string;isEquipped:boolean;runs:readonly ReferenceUiRun[]};
export type RefRow={ordinal:number;eventId:string;time:number;slotId:string;status:'modeled'|'eligible'|'unknown'|'excluded';detail:object;formula?:{substituted:string;value:number;unit:string}};
export type RefResult={rows:readonly RefRow[];unresolved:readonly {card:EffectV3CardInput;reason:string}[]};
export type DisplayResult={label:string;rows:RefRow[];unresolved:string[];events:number;error?:string;targets?:Record<string,string>};
export const includes=(ids:readonly number[],id:number)=>ids.includes(id);
export const event=(id:string,time:number)=>({id,time,evidence:'scenario' as const});
export const start={...event('start',0),kind:'start' as const};
export const fmt=(n:unknown)=>typeof n!=='number'?'未知':n!==0&&Math.abs(n)<.005?n.toExponential(3):n.toLocaleString('zh-TW',{maximumFractionDigits:4});
export const ok=(props:ReferenceUiProps,label:string,result:RefResult,events:number,targets?:Record<string,string>):DisplayResult=>({label,events,targets,rows:result.rows.filter(r=>props.selected.has(r.slotId)),unresolved:result.unresolved.filter(x=>props.selected.has(x.card.slotId)).map(x=>x.reason)});
export const failed=(label:string):DisplayResult=>({label,events:0,rows:[],unresolved:[],error:'必要事件、操作數或事件順序無法核對；未代入假設。'});
export function modelHits(run?:ReferenceUiRun){
 if(!run?.ledger)return [];
 const l=run.ledger,hits=l.events.filter(e=>e.role==='damage'&&e.effectId===null&&e.amount!==null&&e.amount>0);
 if(hits.length>=10000)throw Error('Event limit');
 return hits.slice().sort((a,b)=>a.time-b.time).map(e=>({...event('model:'+e.id,e.time),targetId:e.targetId,
  knownKind:e.targetId===l.mainTargetId&&run.primaryBoss?'首領':'一般怪'}));
}
type Opt=readonly[string,string];
export type Field={key:string;label:string;kind:'number'|'text'|'select';options?:readonly Opt[];min?:number;max?:number;required?:boolean};
export const n=(key:string,label:string,required=false,min=0,max?:number):Field=>({key,label,kind:'number',required,min,max});
export const t=(key:string,label:string,required=false):Field=>({key,label,kind:'text',required});
export const select=(key:string,label:string,options:readonly Opt[],required=false):Field=>({key,label,kind:'select',options,required});
export const bool=[['yes','是'],['no','否']] as const,kinds=[['normal','一般怪'],['elite','菁英'],['boss','首領']] as const;
export const time=n('time','明確事件時間（秒）',true,0,7200),later=n('later','後續明確事件時間（秒）',false,0,7200);
export const eligible=select('eligible','已確認本次事件符合資格',bool,true);
export const ready=select('ready','已確認效果冷卻就緒',bool);
export const roll=n('roll','明確隨機結果 [0,1)',false,0,.999999999);
export const target=[t('targetId','單一明確候選目標 ID'),select('targetKind','候選目標類型',kinds),n('distance','距離（公尺）'),select('alive','候選當下是否存活',bool)];
export const damage=n('damage','效果前明確傷害'),average=n('average','平均單次傷害'),base=n('base','獨立傷害基準');
export const basis=select('basis','獨立傷害基準類型',[['average-hit','平均單次命中'],['triggering-hit','觸發命中'],['independent-observed-base','獨立確認基準']]);
export const confirmedBasis=select('basisConfirmed','已核對傷害基準',bool);
export const hp=[n('hp','判定前 HP'),n('maxHp','最大 HP',false,1)];
export type Spec={trigger:string;fields:Field[];replay?:boolean};
export function reader(values:Record<string,string>){
 const text=(k:string)=>values[k]?.trim()||undefined;
 const num=(k:string)=>{const raw=text(k);if(raw===undefined)return undefined;const v=Number(raw);if(!Number.isFinite(v)||v<0)throw Error('Invalid number');return v;};
 const flag=(k:string):boolean|undefined=>text(k)==='yes'?true:text(k)==='no'?false:undefined;
 const req=(k:string)=>{const v=text(k);if(!v)throw Error('Missing text');return v;};
 const reqNum=(k:string)=>{const v=num(k);if(v===undefined)throw Error('Missing number');return v;};
 const reqFlag=(k:string)=>{const v=flag(k);if(v===undefined)throw Error('Missing boolean');return v;};
 const kind=(k:string):EffectV3Target['kind']=>{const v=text(k);if(v==='normal'||v==='elite'||v==='boss')return v;throw Error('Missing target type');};
 const targets=():EffectV3Target[]|undefined=>{
  if(!text('targetId')&&!text('targetKind')&&!text('distance')&&!text('alive'))return undefined;
  return [{id:req('targetId'),kind:kind('targetKind'),distance:reqNum('distance'),alive:reqFlag('alive')}];
 };
 const damageBasis=():{amount:number;kind:'average-hit'|'triggering-hit'|'independent-observed-base'}|undefined=>{
  const amount=num('base'),k=text('basis');if(amount===undefined)return undefined;if(k!=='average-hit'&&k!=='triggering-hit'&&k!=='independent-observed-base')throw Error('Missing explicit basis');
  return {amount,kind:k};
 };
 const confirmedOperand=()=>{const v=damageBasis();return v?{amount:v.amount,basis:v.kind,confirmed:flag('basisConfirmed')===true}:undefined;};
 return {text,num,flag,req,reqNum,reqFlag,kind,targets,damageBasis,confirmedOperand};
}
const status={modeled:'參考結果',eligible:'具備部分條件',unknown:'未知',excluded:'未觸發／不適用'};
function explain(raw:string){
 const patterns:[RegExp,string][]=[
  [/roll.*failed|outside.*chance|outside.*trigger/i,'輸入機率結果未觸發。'],[/RNG|random|roll/i,'需明確機率結果，不推定隨機。'],[/duplicate|priority|stacking|overlap/i,'疊加、重複或優先級待核。'],
  [/cooldown|readiness|minimum.*interval|phase/i,'需確認冷卻、間隔及初始相位。'],[/counter|count|threshold/i,'需明確計數／門檻狀態。'],[/HP|fatal|health/i,'需確認血量、致死判定或實際 HP 狀態。'],
  [/basis|operand|composition/i,'需明確基準或合成方式。'],[/target|range|path|area/i,'需明確目標、距離、路徑或範圍。'],[/spawn|summon|entity|shield|parent/i,'需核對同一實體、護盾或來源事件。'],
  [/key|set|partner/i,'需核對套裝／鑰匙作用；不重複套用。'],[/mode|competitive|ordinary/i,'此模式係數或資格未核對。'],
 ];
 return patterns.find(([re])=>re.test(raw))?.[1]??'明確參考判定如下。';
}
/** Render only fields supplied by the typed handlers. Never derive an absent operand. */
function Detail({row}:{row:RefRow}){
 const d=row.detail as Record<string,unknown>,text=(k:string)=>typeof d[k]==='string'?String(d[k]):'未知',f=(k:string)=>fmt(d[k]),present=(k:string)=>d[k]!==undefined&&d[k]!==null;
 switch(d.kind){
  case 'damage':case 'target-damage':return <>傷害：{text('targetId')} · {f('base')} × {f('multiplier')} = <strong>{f('amount')}</strong>{present('radius')?' · 範圍 '+f('radius')+' 公尺':''}{present('forwardRange')?' · 前方路徑 '+f('forwardRange')+' 公尺':''}{d.radius===null||d.range===null?' · 距離規則未知':''}{present('basisKind')||present('baseKind')?' · '+(present('basisKind')?text('basisKind'):text('baseKind')):''}</>;
  case 'count':case 'counter':return <>明確計數：{f('before')} → {f('after')}／{present('threshold')?f('threshold'):f('required')}（不推定後續事件）</>;
  case 'energy':return <>能量候選：原 {f('before')} + {f('damageBasis')} × {f('storedFraction')}，上限 {f('capacity')} → {f('candidateAfter')}；溢出 {f('overflow')}（不是減傷）</>;
  case 'state':return <>條件視窗：{text('mechanic')} · {f('duration')} 秒 · 至 {f('until')} 秒（非傷害）</>;
  case 'modifier':return <>倍率 ×{f('factor')}{present('duration')?' · '+f('duration')+' 秒':''}{present('resultDamage')?' · 參考傷害 '+f('resultDamage'):''}（不推定額外命中）</>;
  case 'summon':return <>明確召喚：{text('id')} · 生命 {f('lifeSeconds')} 秒／上限 {f('maxLive')} · 間隔 {f('intervalSeconds')} 秒（不自動攻擊）</>;
  case 'shield':return <>護盾：{present('capacity')?f('capacity'):f('requestedHp')}{present('maxHp')?' = '+f('maxHp')+' × '+f('rate'):''}（不是實際吸收量）</>;
  case 'stack':return <>明確目標 {text('targetId')} 層數：{f('before')} → {f('after')}；敘述時間 {f('documentedDurationSeconds')} 秒，不推定刷新。</>;
  case 'discovery':return <>尋寶／發現率 +{typeof d.fraction==='number'?fmt(d.fraction*100):'未知'}%；已在面板，不重複加入傷害。</>;
  case 'reward-modifier':return <>尋寶率 +{typeof d.ratio==='number'?fmt(d.ratio*100):'未知'}%（非傷害）。</>;
  case 'dps-reference':return <>速率參考：{f('baseDps')} × {f('multiplier')} = {f('rate')}（不是傷害事件）{d.displayRounded?' · 敘述四捨五入精度':''}</>;
  case 'survival':return <>存活／治療：{({immunity:'免疫',mitigation:'減傷',heal:'治療','fatal-protection':'致死保護'} as Record<string,string>)[text('mechanic')]??text('mechanic')}{present('retainedHp')?' · 保留 HP '+f('retainedHp'):''}{present('duration')?' · '+f('duration')+' 秒':''}{present('requestedHp')?' · 參考回復 '+f('requestedHp'):''}{present('appliedHp')?' · HP 上限後 '+f('appliedHp'):''}{present('candidatePreventedDamage')?' · 候選避免傷害 '+f('candidatePreventedDamage'):''}</>;
  case 'penalty':return <>代價：{text('stat')} · 基礎比例 {f('baseFraction')}，有效比例 {f('effectiveFraction')}{present('factor')?' · 倍率 '+f('factor'):''}{present('effectiveAmount')?' · 參考數值 '+f('effectiveAmount'):''}{present('baseAmount')?'（基礎代價量 '+f('baseAmount')+'）':''}（不改變實際面板）</>;
  case 'rage':return <>狂怒視窗：{f('duration')} 秒 · 至 {f('until')} 秒；機率倍率 {f('chanceFactor')}、計數倍率 {f('counterFactor')}（不推定觸發）</>;
  case 'spawn-opportunity':return <>出現機會：{text('mechanic')} · 機率 {f('chance')}、數量 {f('count')}{present('cap')?' · 上限 '+f('cap'):''}；非實際生成。</>;
  case 'entity':return <>實體 {text('entityId')} · {text('state')}{present('until')?' · 至 '+f('until')+' 秒':''}{present('explodesAt')?' · 已知爆炸時點 '+f('explodesAt')+' 秒（仍須明確事件）':''}（明確來源事件）</>;
  case 'cooldown':return <>冷卻：{f('requestedSeconds')} 秒；可套用 {f('appliedSeconds')} 秒</>;
  case 'control':return <>控場：{text('targetId')} · {text('mechanic')} {f('duration')} 秒</>;
  case 'eligibility':{const r=text('reason');return <>條件：{explain(r)}<small>（原判定：{r}）</small></>;}
  default:return <>參考條件已回傳，但此列尚無專用顯示，不計為傷害。</>;
 }
}
function Show({x}:{x:DisplayResult}){
 return <section aria-label={x.label+' 參考事件結果'}><h4>{x.label}</h4><small>{x.events} 個明確場景事件 · 不計入木樁總 DPS</small>
 {x.error?<p role="status">{x.error}</p>:<>{x.unresolved.map((reason,i)=><p key={i}>版本、係數或重複規則待核：{reason}</p>)}
 {!x.rows.length&&<p>此事件組沒有相符判定，非零傷害或實戰未觸發。</p>}
 {x.rows.length>0&&<ul>{x.rows.slice(0,12).map(row=><li key={row.ordinal}>{fmt(row.time)} 秒 · <strong>{status[row.status]}</strong> · {row.slotId}{x.targets?.[row.eventId]&&' · '+x.targets[row.eventId]}<br/><Detail row={row}/>{row.formula&&<small>　公式：{row.formula.substituted} = {fmt(row.formula.value)}（{row.formula.unit}）</small>}</li>)}</ul>}
 {x.rows.length>12&&<small>共 {x.rows.length} 筆參考判定，快速查閱前 12 筆；未加總為 DPS。</small>}</>}
 </section>;
}
export type Executor=(props:ReferenceUiProps,label:string,mode:EffectV3Mode,values:Record<string,string>,run?:ReferenceUiRun)=>DisplayResult;
export function ControlledReferencePanel({props,spec,execute}:{props:ReferenceUiProps;spec:Spec;execute:Executor}){
 const {registered,scope,runs,isEquipped}=props;
 const [values,setValues]=useState<Record<string,string>>({}),[mode,setMode]=useState<EffectV3Mode>('ordinary'),[result,setResult]=useState<DisplayResult|null>(null),[trace,setTrace]=useState<{rows:DisplayResult[];ledgers:(DamageLedger|undefined)[]}|null>(null);
 const showLedger=!!spec.replay&&isEquipped;
 function replay(){const rows=[execute(props,'開場參考','ordinary',{})];if(showLedger)for(const r of runs)if(r.ledger)rows.push(execute(props,r.label+' · 直傷候選序列','ordinary',{},r));setTrace({rows,ledgers:runs.map(r=>r.ledger)});}
 function calculate(){if(spec.fields.some(f=>f.required&&!values[f.key]?.trim())){setResult({...failed('條件試算'),error:'請填寫標示＊的明確事件欄位。'});return;}setResult(execute(props,'條件試算',mode,values));}
 return <details className="dummy-detail" data-v3-reference={registered.canonicalId}>
 <summary>v3 參考事件處理（不計入總 DPS）</summary><p>精確 ID {registered.catalogId} · Lv.{registered.level}；{scope}。此卡種有獨立參考處理，精確階級與條件由核心核對，未驗證實戰。</p>
 <p><strong>觸發：</strong>{spec.trigger}</p>
 <p>{showLedger?'正值直接命中僅作明確情境中的候選事件；不推定資格、計數、就緒、HP、距離或其他效果操作數。':'固定木樁沒有此卡所需的明確狀態／事件；不由命中推定。'}</p>
 <button type="button" onClick={replay}>查看開場{showLedger?'與直傷候選序列':''}判定</button>
 {trace&&trace.ledgers.length===runs.length&&runs.every((r,i)=>r.ledger===trace.ledgers[i])&&trace.rows.map(x=><Show key={x.label} x={x}/>)}
 {showLedger&&runs.some(r=>!r.ledger)&&<p>尚無明確事件帳本；請先追蹤公式。</p>}
 <details><summary>條件試算（本人、單一明確情境）</summary><p>＊必填，其餘留空即未知；不自動生成任何事件、目標或 RNG。範圍只代表您明確指定的一個候選。</p>
 <div className="loadout-fields dummy-fields"><label>場景模式<select value={mode} onChange={e=>{setMode(e.target.value as EffectV3Mode);setResult(null);}}>{([['ordinary','一般 PVE'],['pvp','PVP'],['guild-war','公會戰'],['battlefield','戰場'],['world-boss','世界首領']] as const).map(([v,label])=><option key={v} value={v}>{label}</option>)}</select></label>
 {spec.fields.map(f=><label key={f.key}>{f.label}{f.required?'＊':''}{f.kind==='select'?<select value={values[f.key]??''} onChange={e=>{setValues(old=>({...old,[f.key]:e.target.value}));setResult(null);}}><option value="">未提供</option>{f.options?.map(([v,label])=><option key={v} value={v}>{label}</option>)}</select>:<input type={f.kind} inputMode={f.kind==='number'?'decimal':undefined} min={f.min} max={f.max} step="any" value={values[f.key]??''} placeholder="未提供" onChange={e=>{setValues(old=>({...old,[f.key]:e.target.value}));setResult(null);}}/>}</label>)}
 </div><button type="button" onClick={calculate}>計算明確條件</button>{result&&<Show x={result}/>}</details></details>;
}
