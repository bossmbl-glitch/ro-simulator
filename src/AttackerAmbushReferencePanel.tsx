import {useState} from 'react';
import type {CardOption} from './card-loadout';
import {cardAbilityLevel} from './raid-difficulties';
import {ATTACKER_AMBUSH_IDS,ATTACKER_AMBUSH_REFERENCE_SCHEMA,replayAttackerAmbush,type AttackerAmbushEvent,type AttackerAmbushScenario,type AttackerAmbushResult,type AttackerAmbushRow} from './effect-attacker-ambush-reference';

type Slot={slotId:string;card:CardOption};
type Card=AttackerAmbushScenario['cards'][number];
type Values=Record<string,string>;
const input=(slotId:string,c:CardOption):Card=>({slotId,catalogId:c.card.id,level:cardAbilityLevel(c.card.raidVariant?7:c.lap??6,c.card.raidDifficulty,c.plus,!!c.card.raidVariant)});
const n=(v:string|undefined)=>v?.trim()?Number(v):undefined;
const b=(v:string|undefined)=>v==='yes'?true:v==='no'?false:undefined;
const amount=(v:string|undefined)=>n(v)===undefined?undefined:{amount:n(v)!,confirmed:true as const};
const format=(v:number)=>v.toLocaleString('zh-TW',{maximumFractionDigits:6});
const status={modeled:'條件明確的參考結果',eligible:'條件符合／候選對照',unknown:'未知',excluded:'未觸發／不適用'};
const reasons:readonly [RegExp,string][]=[
 [/Ordinary isolated base/,'普通場景及隔離基礎效果尚未明示；套裝或模式修正未知。'],
 [/Actual hit denied/,'未確認實際受擊，不推定守衛反擊。'],
 [/Actual hit and attacking/,'需確認實際受擊及攻擊者 ID，不自行指定主目標。'],
 [/damage operands contradict/,'盾吸收與傷害基準彼此矛盾。'],
 [/Per-attacker cooldown readiness/,'需明示該攻擊者冷卻就緒；不推定首次或全域冷卻。'],
 [/Same attacker within/,'同攻擊者間隔未達登錄冷卻，與宣告就緒矛盾；不計第二次。'],
 [/Exact cooldown boundary/,'恰好冷卻邊界須獨立確認。'],
 [/fully absorbed by shield/,'卡文：盾完全擋下仍算受擊，但不據此推定反彈基準、護盾更新或伏擊資格。'],
 [/Hit condition and individual cooldown/,'已明示受擊與冷卻，但未提供確認傷害或最大 HP；數值未知。'],
 [/Explicit eligible next hit/,'須明示符合資格的下一擊及受擊目標。'],
 [/Explicit opening, after-hurt/,'須明示開場、受傷後或再就緒相位，以及是否就緒；未提供不計伏擊。'],
 [/Opening phase contradicts/,'開場相位與已有合格伏擊機會矛盾。'],
 [/Explicit effective-no-damage/,'須確認有效無傷害窗口；不以盾、閃避或 HP 實損推定。'],
 [/duration below registered/,'明示無有效傷害時間未達登錄門檻。'],
 [/Exact quiet-window boundary/,'恰好無傷害門檻須獨立確認。'],
 [/quiet window conflicts/,'無傷害區間與明示有效受傷事件矛盾。'],
 [/Effective damage classification missing/,'無傷害區間內有受擊事件，但是否有效受傷未知。'],
 [/Same-time event order/,'相同時間事件先後尚未確認。'],
];
const explain=(r:string)=>reasons.find(([x])=>x.test(r))?.[1]??r;
function Trace({row}:{row:AttackerAmbushRow}){
 const d=row.detail;
 return <li><strong>{format(row.time)} 秒・{status[row.status]}</strong>
 {d.kind==='condition'?<p>{explain(d.reason)}</p>:d.kind==='guard-basis-comparison'?<>
  <p>明示攻擊者：{d.attackerId}；登錄反射倍率 ×{format(d.multiplier)}。以下兩種候選基準互斥，真正遊戲基準未知，不合計。</p>
  <dl className="dummy-effect-params">
   {(['pre-shield','hp-loss'] as const).map(kind=>{const a=d.alternatives.find(x=>x.basis===kind);return <div key={kind}><dt>{kind==='pre-shield'?'進盾前傷害假設':'HP 實損假設'}</dt><dd>{a?`${format(a.input)} × ${format(d.multiplier)} = ${format(a.projectedAmount)}`:'未知（未提供）'}</dd></div>})}
   <div><dt>名義獲盾（未套用）</dt><dd>{d.nominalShield?`${format(d.nominalShield.maxHp)} × ${format(d.nominalShield.fraction)} = ${format(d.nominalShield.amount)}`:'未知（未提供最大 HP）'}</dd></div>
  </dl><p>不顯示實際反彈量，不推定護盾吸收、疊加、刷新或生效時間。</p>
 </>:<><p>指定目標：{d.targetId}；已明示無有效傷害 {format(d.quietSeconds)} 秒；登錄伏擊倍率 ×{format(d.factor)}。</p>
  <dl className="dummy-effect-params"><div><dt>伏擊前本擊傷害</dt><dd>{d.base===undefined?'未知':format(d.base)}</dd></div><div><dt>本擊增量</dt><dd>{d.increment===undefined?'未知':format(d.increment)}</dd></div><div><dt>伏擊後本擊傷害</dt><dd>{d.result===undefined?'未知':format(d.result)}</dd></div></dl>
  <p>濺射：未知／本參考未建模。不推定其他目標、半徑結算或前後傷害基準。</p></>}
 </li>;
}
export function AttackerAmbushReferencePanel({card,equipped}:{card:CardOption;equipped:readonly Slot[]}){
 const id=card.card.id;if(!ATTACKER_AMBUSH_IDS.some(x=>x===id))return null;
 const matching=equipped.filter(s=>s.card.key===card.key);
 const cards=matching.length?equipped.map(s=>input(s.slotId,s.card)):[input('isolated',card)];
 const exact=input(matching[0]?.slotId??'isolated',card);
 return <ReferenceForm key={JSON.stringify([card.key,cards])} cards={cards} exact={exact} scope={matching.length?'目前精確配置；須另確認隔離基礎效果':'單張隔離參考（非實插、不含套裝）'}/>;
}
function ReferenceForm({cards,exact,scope}:{cards:Card[];exact:Card;scope:string}){
 const guard=exact.catalogId===4673;
 const [values,setValues]=useState<Values>({}),[result,setResult]=useState<AttackerAmbushResult|null>(null),[notice,setNotice]=useState('');
 function update(k:string,v:string){setValues(old=>({...old,[k]:v}));setResult(null);setNotice('');}
 const field=(k:string,label:string)=><label>{label}<input aria-label={label} type="number" min="0" step="any" placeholder="未提供" value={values[k]??''} onChange={e=>update(k,e.target.value)}/></label>;
 const str=(k:string,label:string)=><label>{label}<input aria-label={label} placeholder="未提供" value={values[k]??''} onChange={e=>update(k,e.target.value)}/></label>;
 const select=(k:string,label:string,opts:[string,string][]) => <label>{label}<select aria-label={label} value={values[k]??''} onChange={e=>update(k,e.target.value)}><option value="">未提供／未知</option>{opts.map(([v,l])=><option key={v} value={v}>{l}</option>)}</select></label>;
 const yes=(k:string,label:string)=>select(k,label,[['yes','是／已確認'],['no','否']]);
 const outcome=(k:string,label:string)=>select(k,label,[['full','護盾全吸收'],['hp','實際扣血'],['other','其他／未全吸收（不等於扣血）']]);
 const full=(k:string)=>values[k]==='full'?true:['hp','other'].includes(values[k])?false:undefined;
 function calculate(){
  setResult(null);setNotice('');
  try{
   if(!values.mode)throw Error('場景尚未明示，參考結果未知。');
   if(n(values.time)===undefined)throw Error('事件時點未提供，參考結果未知。');
   const events:AttackerAmbushEvent[]=[{kind:'start',id:'start',time:0,evidence:'scenario'}];
   if(b(values.prior)===true){
    if(n(values.priorTime)===undefined)throw Error('先前事件時點未提供；不推定順序。');
    if(n(values.priorHp)!==undefined&&(values.priorOutcome==='hp'&&n(values.priorHp)!<=0||values.priorOutcome==='full'&&n(values.priorHp)!>0))throw Error('先前受擊結果與明示 HP 實損數值矛盾。');
    events.push({kind:'hurt',id:'prior',time:n(values.priorTime)!,evidence:'scenario',actualHit:b(values.priorActual),attackerId:values.priorAttacker?.trim()||undefined,attackerReadyBefore:b(values.priorReady),cooldownBoundaryConfirmed:b(values.priorBoundary),
     shieldFullyAbsorbed:full('priorOutcome'),effectiveHurt:b(values.priorEffective),hpLoss:amount(values.priorHp)});
   }
   if(guard){
    if(values.outcome==='hp'&&n(values.hpLoss)!==undefined&&n(values.hpLoss)!<=0)throw Error('明示實際扣血與 HP 實損數值矛盾。');
    events.push({kind:'hurt',id:'event',time:n(values.time)!,evidence:'scenario',actualHit:b(values.actual),attackerId:values.attacker?.trim()||undefined,shieldFullyAbsorbed:full('outcome'),attackerReadyBefore:b(values.ready),cooldownBoundaryConfirmed:b(values.boundary),
     beforeShield:amount(values.beforeShield),hpLoss:amount(values.hpLoss),maxHp:amount(values.maxHp)});
   }else{
    events.push({kind:'ambush-hit',id:'event',time:n(values.time)!,evidence:'scenario',targetId:values.target?.trim()||undefined,eligibleHit:b(values.actual),phase:(values.phase||undefined) as 'opening'|'after-hurt'|'rearm'|undefined,
     readyBefore:b(values.ready),quietWindowConfirmed:b(values.quietConfirmed),quietSeconds:n(values.quiet),quietBoundaryConfirmed:b(values.boundary),orderConfirmed:b(values.order),beforeAmbush:amount(values.beforeAmbush)});
   }
   setResult(replayAttackerAmbush({schema:ATTACKER_AMBUSH_REFERENCE_SCHEMA,mode:values.mode as AttackerAmbushScenario['mode'],cards:cards.filter(c=>c.catalogId%1_000_000===exact.catalogId),baseEffectOnlyConfirmed:b(values.isolated),events}));
  }catch(e){setNotice(e instanceof Error?e.message:'輸入不完整，結果未知。');}
 }
 return <details className="dummy-detail" data-attacker-ambush-reference={exact.catalogId}>
  <summary>明示事件對照（{guard?'守衛反擊':'伏擊'}，不加入 DPS）</summary>
  <p>#{exact.catalogId}・效果 Lv.{exact.level}・{scope}。僅手動明示事件的登錄參考，未經同版本遊戲驗證，不修改角色、庫存或歷史。所有填寫數值均視為已確認的情境操作數；不確定請留空。</p>
  <div className="loadout-fields dummy-fields">
   {select('mode','對照場景',[['ordinary','普通場景'],['pvp','PVP'],['guild-war','公會戰'],['battlefield','戰場'],['world-boss','世界首領']])}
   {yes('isolated','確認隔離基礎效果（無超頻、套裝等修正）')}
   {field('time',guard?'本次受擊時間（秒）':'本次命中時間（秒）')}
   {guard?<>{str('attacker','實際攻擊者 ID')}{yes('actual','本次確實受到命中')}{outcome('outcome','本次受擊結果')}{yes('ready','該攻擊者冷卻已就緒')}{field('beforeShield','前置減免後、進盾前傷害')}{field('hpLoss','本次 HP 實損（獨立基準）')}{field('maxHp','最大 HP')}</>:<>
    {str('target','受擊目標 ID')}{yes('actual','本次符合資格的下一擊')}{select('phase','伏擊相位',[['opening','開場'],['after-hurt','受傷後'],['rearm','再次就緒']])}{yes('ready','伏擊已就緒')}{yes('quietConfirmed','有效無傷害時間窗已確認')}{field('quiet','有效無傷害時間（秒）')}{field('beforeAmbush','伏擊前本擊傷害')}
   </>}
  </div>
  <details><summary>進階：先前受擊與時間邊界</summary><div className="loadout-fields dummy-fields">
   {yes('boundary',guard?'確認恰好冷卻邊界可觸發':'確認恰好無傷害門檻可觸發')}{!guard&&yes('order','確認同秒受擊／同波命中先後')}
   {yes('prior','提供一筆明示的先前受擊')}
   {b(values.prior)===true&&<>{field('priorTime','先前受擊時間（秒）')}{yes('priorActual','先前確實受到命中')}{outcome('priorOutcome','先前受擊結果')}{field('priorHp','先前 HP 實損')}
    {guard?<>{str('priorAttacker','先前攻擊者 ID')}{yes('priorReady','先前個別冷卻已就緒')}{yes('priorBoundary','先前冷卻邊界已確認')}</>:yes('priorEffective','先前受擊是否屬伏擊的有效受傷')}
   </>}
  </div>{!guard&&<p>護盾全吸收、閃避、HP 實損都不能自動推定伏擊是否重置；有效受傷類型不明請留未知。</p>}</details>
  <button type="button" onClick={calculate}>計算明示事件對照</button>
  {notice&&<p role="status">{notice}</p>}
  {result&&<section aria-label="明示事件對照結果"><p>只讀情境參考，不加入木樁戰報或共用 DPS。未知不等於零傷害。</p>
   {result.unresolved.map((u,i)=><p key={i}>未知：#{u.card.catalogId} · {u.reason}</p>)}
   {!result.rows.length&&!result.unresolved.length&&<p>未知：沒有可核對的事件。</p>}
   <ol>{result.rows.map((row,i)=><Trace key={i} row={row}/>)}</ol>
   <details><summary>登錄來源及參數</summary>{result.cards.map(c=><div key={c.slotId}><p>{c.description}</p><dl className="dummy-effect-params">{Object.entries(c.parameters).map(([k,v])=><div key={k}><dt>{k}</dt><dd>{format(v)}</dd></div>)}</dl></div>)}</details>
  </section>}
 </details>;
}
