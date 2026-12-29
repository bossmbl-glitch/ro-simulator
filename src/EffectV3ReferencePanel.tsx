import {useState} from 'react';
import type {SkillCatalog} from './skills';
import type {SkillLinkRow} from './current-dummy-skill';
import {EffectV3FinalPanel,hasFinalReference} from './EffectV3FinalPanel';
import {resolveFinalBatchCard} from './effect-v3-final-batch';
import {EffectV3ExtraPanel,hasExtraEffectReference} from './EffectV3ExtraPanel';
import {EffectV3MorePanel,hasMoreEffectReference} from './EffectV3MorePanel';
import {EffectV3ReactivePanel,hasReactiveEffectReference} from './EffectV3ReactivePanel';
import {EffectV3InsanityPanel,hasInsanityEffectReference} from './EffectV3InsanityPanel';
import type {CardOption} from './card-loadout';
import type {V2Report} from './dummy-v2-scene';
import type {DamageLedger} from './damage-event-ledger';
type CoverageRun={key:'jerry'|'reference';label:string;report:V2Report;primaryBoss:boolean;ledger?:DamageLedger};
import {cardAbilityLevel} from './raid-difficulties';
import {EFFECT_V3_SCHEMA,resolveEffectV3Card,simulateEffectV3,type EffectV3CardInput,type EffectV3Event,type EffectV3Mode,type EffectV3Target,type EffectV3TraceRow} from './effect-v3-event-contract';

type Props={card:CardOption;cardStep:number;equipped:readonly {slotId:string;card:CardOption}[];runs:readonly CoverageRun[];roleJobId?:string;skillCatalog?:SkillCatalog|null;learningRows?:readonly SkillLinkRow[]};
type Choice='start'|'hit'|'kill'|'revive'|'hurt'|'cast'|'interval'|'basic-hit';
const starts=():EffectV3Event=>({id:'explicit-start',kind:'start',time:0,evidence:'scenario'});
const level=(card:CardOption)=>cardAbilityLevel(card.card.raidVariant?7:card.lap??6,card.card.raidDifficulty,card.plus,!!card.card.raidVariant);
const input=(slotId:string,card:CardOption):EffectV3CardInput=>({slotId,catalogId:card.card.id,level:level(card)});
const fmt=(n:number|undefined|null)=>n==null?'未知':n!==0&&Math.abs(n)<.005?n.toExponential(3):n.toLocaleString('zh-TW',{maximumFractionDigits:4});
const statusLabel={modeled:'參考模型有結果',eligible:'具備部分條件／仍待核',unknown:'未知',excluded:'未觸發／不適用'};
const eventLabel:Record<Choice,string>={start:'開場',hit:'命中判定',kill:'擊殺',revive:'復活',hurt:'受傷／致死判定',cast:'施放技能',interval:'定時機會', 'basic-hit':'普攻命中'};
const triggers:Record<number,{text:string;choices:Choice[]}>={
 4144:{text:'首次復活；需明確復活事件、平均命中及範圍內存活目標。',choices:['revive']},
 4145:{text:'定時就緒後下一次技能施放；必須提供技能及剩餘冷卻。',choices:['interval','cast']},
 4363:{text:'實際 HP 損失後的減傷、定時治療；嘗試受擊不等同 HP 損失。',choices:['hurt','interval']},
 4403:{text:'擊殺後依目標種類及已知冷卻縮減；沒有擊殺事件不能假設觸發。',choices:['kill']},
 4988:{text:'明確開場事件；保護時間不等於額外傷害。',choices:['start','hurt']},
 4994:{text:'擊殺後依目標種類、擊殺來源及明確機率分支；爆竹自身擊殺不可再觸發。',choices:['kill']},
 4995:{text:'定時取得紅包機會；隨機分支未知，需獨立指定。',choices:['interval']},
 4996:{text:'致死傷害前的 HP 與傷害；保命、範圍傷害與套裝連鎖各自獨立。',choices:['hurt']},
 4357:{text:'命中後血量門檻，首領不斬殺；只有明確斬殺擊殺才有層數。',choices:['hit','kill']},
 4991:{text:'普攻、機率、已學並選定技能及明確連鎖基準；不能從技能直傷假定普攻。',choices:['basic-hit']},
};
const reasonText=(r:string)=>{
 const translations:[RegExp,string][]=[
  [/Missing explicit average-hit or target-distance/,'缺平均命中基準或明確目標距離。'],
  [/First revival only/,'僅首次復活。'],[/Known registered effect/,'數值已登記，此核心尚無參考計算。'],
  [/Not active in this mode/,'此模式不生效。'],[/No eligible live target/,'提供的範圍內沒有符合條件的存活目標。'],
  [/Boss cannot be executed/,'首領不適用斬殺。'],[/HP at exact execution check/,'缺斬殺判定當下 HP／最大 HP；不推定擊殺。'],
  [/Threshold met/,'符合血量門檻，但未證明擊殺；需明確斬殺擊殺事件才計層數。'],
  [/Threshold not met/,'未達血量門檻，或目標已為零 HP。'],
  [/No explicit ready interval/,'沒有明確定時就緒事件，不能假設下一次技能可觸發。'],
  [/Early first/,'首個定時相位未驗證，不能假設提前就緒。'],[/Earlier than documented/,'早於已知最小時間間隔。'],
  [/Actual positive HP loss/,'需要實際正值 HP 損失，不能以受擊嘗試代替。'],
  [/Missing HP before effect/,'缺效果前 HP 或其他減傷後的明確來傷。'],
  [/Needs HP > 1/,'需 HP 大於 1 且來傷足以致死。'],
  [/Cooldown not ready/,'冷卻未就緒，或前次機率結果仍未知。'],
  [/Maximum HP missing/,'缺最大 HP，治療量未知。'],
  [/No active\/eligible one-second heal tick/,'沒有已啟動並符合時間條件的治療 tick。'],
  [/Missing|not supplied|not available|required|unresolved|unknown|unverified/i,'必要操作數、機率分支或規則尚未核對。'],
  [/Firecracker kill cannot/,'爆竹擊殺不會再次觸發爆竹。'],
  [/Supplied roll outside/,'輸入的隨機值不在觸發機率內。'],
  [/Registered non-stacking/,'不疊加的同類效果只採用一張。'],
  [/Multiple base\/hero copies/,'多張普通／英雄卡片組合規則未核對。'],
  [/Qualified exact pair/,'符合明確雙卡套裝條件。'],
  [/Pair present/,'套裝已配對，連鎖仍需明確目標。'],
 ];
 return translations.find(([pattern])=>pattern.test(r))?.[1]??'參考模型條件：'+r;
};
function RowDetail({row}:{row:EffectV3TraceRow}){
 const d=row.detail;
 switch(d.kind){
  case 'damage':return <span>傷害 · {d.targetId}：{fmt(d.base)} × {fmt(d.multiplier)} = <strong>{fmt(d.amount)}</strong>（作用範圍 {fmt(d.radius)} 公尺）</span>;
  case 'cooldown':return <span>冷卻 · {d.skillId??'未指定技能'}；{d.factor!==undefined&&<>剩餘倍率 {fmt(d.factor)}；</>}{d.remainingBefore!==undefined&&<>原剩餘 {fmt(d.remainingBefore)} 秒；</>}參考縮減 {fmt(d.requestedSeconds)} 秒；實際可套用 {fmt(d.appliedSeconds)} 秒</span>;
  case 'survival':return <span>存活／治療 · {{immunity:'免疫',mitigation:'減傷',heal:'治療','fatal-protection':'致死保護'}[d.mechanic]}{d.duration!==undefined&&' '+fmt(d.duration)+' 秒'}{d.until!==undefined&&'（至 '+fmt(d.until)+' 秒）'}{d.rate!==undefined&&' · 比例 '+fmt(d.rate*100)+'%'}{d.requestedHp!==undefined&&' · 最大 HP × '+fmt(d.rate)+' = '+fmt(d.requestedHp)+' 治療'}{d.appliedHp!==undefined&&' · 上限後 '+fmt(d.appliedHp)}{d.retainedHp!==undefined&&' · 保留 HP '+fmt(d.retainedHp)}{d.candidatePreventedDamage!==undefined&&' · 參考抵銷 '+fmt(d.candidatePreventedDamage)}</span>;
  case 'modifier':return <span>倍率 · {d.mechanic} ×{fmt(d.factor)}{d.skillId&&' · '+d.skillId}{d.duration!==undefined&&' · '+fmt(d.duration)+' 秒'}{d.stacks!==undefined&&' · '+d.stacks+' 層'}{d.incrementDamage!==undefined&&' · 原傷害 × ('+fmt(d.factor)+'−1) = '+fmt(d.incrementDamage)}{d.resultDamage!==undefined&&' · 原基準 × '+fmt(d.factor)+' = '+fmt(d.resultDamage)}</span>;
  case 'control':return <span>控場 · {d.targetId} 冰凍 {fmt(d.duration)} 秒</span>;
  case 'eligibility':return <span>條件 · {reasonText(d.reason)}{d.alternatives?.length?<>（未選擇分支：{d.alternatives.join('／')}）</>:null}<small> · {d.mechanic}</small></span>;
 }
}
type Result={label:string;rows:EffectV3TraceRow[];events:number;error?:string;scope:string;eventInfo?:Record<string,string>};
function Results({result}:{result:Result}){
 return <section aria-label={result.label+' v3 參考結果'}>
  <h4>{result.label}</h4><small>{result.scope} · {result.events} 個明確事件</small>
  {result.error?<p role="status">{result.error}</p>:result.rows.length===0?<p>此事件集合尚無該卡的條件判定；不是零傷害或實戰未觸發。請依觸發類型補充明確事件。</p>:<>
   <ul>{result.rows.slice(0,12).map(row=><li key={row.ordinal}><strong>{fmt(row.time)} 秒 · {statusLabel[row.status]}</strong>（{row.slotId}）{result.eventInfo?.[row.eventId]&&' · '+result.eventInfo[row.eventId]}<br/><RowDetail row={row}/>
    {row.relatedSources?.length?<small>　已核對搭檔：{row.relatedSources.map(c=>c.catalogId+' Lv.'+c.level+' · '+c.slotId).join('／')}</small>:null}
   </li>)}</ul>
   {result.rows.length>12&&<details><summary>其餘 {result.rows.length-12} 筆參考判定</summary><ul>{result.rows.slice(12,212).map(row=><li key={row.ordinal}>{fmt(row.time)} 秒 · {statusLabel[row.status]}{result.eventInfo?.[row.eventId]&&' · '+result.eventInfo[row.eventId]} · <RowDetail row={row}/></li>)}</ul>{result.rows.length>212&&<small>顯示前 212 筆；全部 {result.rows.length} 筆已完成參考計算，不計入戰報。</small>}</details>}
  </>}
 </section>;
}
function runReference(cards:EffectV3CardInput[],slots:Set<string>,events:EffectV3Event[],mode:EffectV3Mode,cardStep:number,label:string,scope:string):Result{
 try{
  const result=simulateEffectV3({schema:EFFECT_V3_SCHEMA,cards,events,mode,cardStep});
  return {label,events:events.length,scope,eventInfo:Object.fromEntries(events.flatMap(e=>'targetId' in e?[[e.id,e.targetId+'（'+({normal:'一般怪',elite:'菁英',boss:'首領'}[e.targetKind])+'）']]:[])),rows:result.rows.filter(row=>slots.has(row.slotId)),
   ...(result.unresolved.some(x=>slots.has(x.card.slotId))?{error:'所選卡片登記階級無法核對，沒有代入其他版本。'}:{})};
 }catch{return {label,events:events.length,scope,rows:[],error:'事件順序、數量或操作數無法核對；未計算。'};}
}
function directEvents(run:CoverageRun):EffectV3Event[]{
 if(!run.ledger)throw Error('Ledger unavailable');
 const ledger=run.ledger;
 const hits=ledger.events.filter(e=>e.role==='damage'&&e.effectId===null&&e.amount!==null&&e.amount>0);
 if(hits.length>=10000)throw Error('Too many direct events');
 return [starts(),...hits.map((e):EffectV3Event=>({id:'ledger:'+e.id,time:e.time,evidence:'scenario',kind:'hit',
  targetId:e.targetId,targetKind:e.targetId===ledger.mainTargetId&&run.primaryBoss?'boss':'normal'})).sort((a,b)=>a.time-b.time)];
}
type Values=Record<string,string>;
function ScenarioForm({id,choices,cards,slots,cardStep,scope}:{id:number;choices:Choice[];cards:EffectV3CardInput[];slots:Set<string>;cardStep:number;scope:string}){
 const [kind,setKind]=useState<Choice>(choices[0]??'start'),[mode,setMode]=useState<EffectV3Mode>('ordinary');
 const [values,setValues]=useState<Values>({}),[result,setResult]=useState<Result|null>(null);
 const update=(k:string,v:string)=>{setValues(old=>({...old,[k]:v}));setResult(null);};
 const field=(k:string,label:string,min=0,max?:number,step='any')=><label>{label}<input type="number" inputMode="decimal" min={min} max={max} step={step} value={values[k]??''} onChange={e=>update(k,e.target.value)} placeholder="未提供"/></label>;
 const str=(k:string,label:string)=><label>{label}<input value={values[k]??''} onChange={e=>update(k,e.target.value)} placeholder="未提供"/></label>;
 const select=(k:string,label:string,opts:readonly (readonly [string,string])[])=><label>{label}<select value={values[k]??''} onChange={e=>update(k,e.target.value)}><option value="">未提供</option>{opts.map(([v,label])=><option value={v} key={v}>{label}</option>)}</select></label>;
 const num=(k:string):number|undefined=>{const raw=values[k]?.trim();if(!raw)return undefined;const n=Number(raw);if(!Number.isFinite(n)||n<0)throw Error('Invalid number');return n;};
 const text=(k:string)=>values[k]?.trim()||undefined;
 const targetKind=(k:string):EffectV3Target['kind']=>{const v=text(k);if(v==='normal'||v==='elite'||v==='boss')return v;throw Error('Target kind required');};
 const types=[['normal','一般怪'],['elite','菁英'],['boss','首領']] as const;
 const targets=():EffectV3Target[]|undefined=>{
  if(!text('extraTarget')&&num('distance')===undefined&&!text('extraKind')&&!text('alive'))return undefined;
  if(!text('extraTarget')||num('distance')===undefined||!text('alive'))throw Error('Incomplete target context');
  return [{id:text('extraTarget')!,distance:num('distance')!,kind:targetKind('extraKind'),alive:text('alive')==='yes'}];
 };
 const targetFields=()=> <>{str('extraTarget','範圍／連鎖中的單一目標 ID')}{select('extraKind','該目標類型',types)}{field('distance','距離（公尺）')}{select('alive','該目標存活',[['yes','存活'],['no','已死亡']])}</>;
 const hpFields=()=> <>{field('hp','判定前 HP')}{field('maxHp','最大 HP',1)}</>;
 const hitTarget=()=> <>{str('target','命中／擊殺目標 ID')}{select('targetKind','該目標類型',types)}</>;
 function calculate(){
  try{
   const es:EffectV3Event[]=[starts()];
   if(kind!=='start'){
    const time=num('time');if(time===undefined)throw Error('Explicit time required');
    const common={id:'explicit-input',time,evidence:'scenario' as const};
    const target=()=>{const t=text('target');if(!t)throw Error('Target ID required');return {targetId:t,targetKind:targetKind('targetKind')};};
    const damageContext=()=>({averageHit:num('average'),targets:targets()});
    const hpContext=()=>({hpBefore:num('hp'),maxHp:num('maxHp')});
    switch(kind){
     case 'hit':es.push({...common,kind,...target(),hpAtExecuteCheck:num('hp'),maxTargetHp:num('maxHp')});break;
     case 'kill':{
      const cause=text('cause');if(cause!=='ordinary'&&cause!=='firecracker4994'&&cause!=='execute4357'&&cause!=='unknown')throw Error('Kill cause required');
      const skill=text('skill'),cd=num('cooldown');if(!!skill!==(cd!==undefined))throw Error('Incomplete cooldown');
      es.push({...common,kind,...target(),cause,roll:num('roll'),...damageContext(),...(skill&&cd!==undefined?{cooldowns:{[skill]:cd}}:{})});break;
     }
     case 'revive':es.push({...common,kind,...damageContext()});break;
     case 'hurt':{
      es.push({...common,kind,...hpContext(),damageBeforeEffect:num('damage'),confirmedHpLoss:num('hpLoss'),...damageContext(),...(id===4996?{chainTargets:undefined}:{})});
      if(id===4363&&num('laterTime')!==undefined)es.push({id:'explicit-heal',time:num('laterTime')!,kind:'interval',canonicalId:4363,evidence:'scenario',maxHp:num('healMaxHp'),hpBefore:num('healHp')});
      break;
     }
     case 'cast':{
      const skillId=text('skill');if(!skillId)throw Error('Skill ID required');
      if(num('ready')!==undefined)es.push({id:'explicit-ready',kind:'interval',canonicalId:4145,time:num('ready')!,evidence:'scenario'});
      es.push({...common,kind,skillId,cooldownBeforeEffect:num('cooldown')});break;
     }
     case 'interval':{
      if(id!==4145&&id!==4363&&id!==4995)throw Error('Invalid interval');
      const rawChoice=text('choice');const choice=rawChoice==='damage'||rawChoice==='heal'||rawChoice==='next-main'?rawChoice:undefined;if(rawChoice&&!choice)throw Error('Invalid choice');
      es.push({...common,kind,canonicalId:id,choice,...hpContext()});
      if(id===4995&&num('laterTime')!==undefined)es.push({id:'explicit-main',time:num('laterTime')!,kind:'main-attack',evidence:'scenario',damageBeforeEffect:num('damage')});break;
     }
     case 'basic-hit':{
      const skillId=text('skill');
      es.push({...common,kind,roll:num('roll'),...hpContext(),...(skillId?{learnedSkillIds:[skillId],selectedSkillId:skillId}:{}) ,
       skillDamageBeforeEffect:num('damage'),chainBaseDamage:num('chainBase'),chainTargets:targets()});break;
     }
    }
   }
   setResult(runReference(cards,slots,es,mode,cardStep,'手動條件試算',scope));
  }catch{setResult({label:'手動條件試算',scope,events:0,rows:[],error:'請填寫明確事件時間、目標等必要欄位；選填未知操作數可留空，未代入預設值。'});}
 }
 return <details className="dummy-detail"><summary>條件試算（自行指定事件，不是實測）</summary>
  <p>輸入明確事件；空欄保留未知，不生成擊殺、復活、受擊、普攻或任何機率結果。</p>
  <div className="loadout-fields dummy-fields">
   <label>事件<select value={kind} onChange={e=>{setKind(e.target.value as Choice);setValues({});setResult(null);}}>{choices.map(v=><option key={v} value={v}>{eventLabel[v]}</option>)}</select></label>
   <label>場景模式<select value={mode} onChange={e=>{setMode(e.target.value as EffectV3Mode);setResult(null);}}>{([['ordinary','一般 PVE'],['pvp','PVP'],['guild-war','公會戰'],['battlefield','戰場'],['world-boss','世界首領']] as const).map(([v,label])=><option key={v} value={v}>{label}</option>)}</select></label>
   {kind!=='start'&&field('time','事件發生時間（秒）',0,7200)}
   {kind==='hit'&&<>{hitTarget()}{hpFields()}</>}
   {kind==='kill'&&<>{hitTarget()}{select('cause','擊殺來源',[['ordinary','一般擊殺'],['firecracker4994','爆竹擊殺'],['execute4357','明確斬殺擊殺'],['unknown','未知']])}{id===4994&&<>{field('roll','隨機值 [0,1)',0,.999999)}{field('average','平均命中')}{targetFields()}</>}{id===4403&&<>{str('skill','冷卻中的技能 ID')}{field('cooldown','剩餘冷卻（秒）')}</>}</>}
   {kind==='revive'&&<>{field('average','平均命中')}{targetFields()}</>}
   {kind==='hurt'&&<>{hpFields()}{field('damage','效果前來傷')}{field('hpLoss','已確認 HP 損失')}{id===4996&&<>{field('average','平均命中')}{targetFields()}<small>連鎖順序未提供則套裝連鎖傷害未知。</small></>}{id===4363&&<>{field('laterTime','後續明確治療 tick 秒數',0,7200)}{field('healMaxHp','治療時最大 HP',1)}{field('healHp','治療時目前 HP')}</>}</>}
   {kind==='cast'&&<>{field('ready','先前明確就緒時間（秒）',0,7200)}{str('skill','施放技能 ID')}{field('cooldown','效果前剩餘冷卻（秒）')}</>}
   {kind==='interval'&&<>{id===4995&&select('choice','明確紅包結果',[['damage','暫時增傷'],['heal','治療'],['next-main','下次主攻倍率']])}{id!==4145&&hpFields()}{id===4995&&<>{field('laterTime','下一次主攻明確時間（秒）',0,7200)}{field('damage','該次主攻效果前傷害')}</>}</>}
   {kind==='basic-hit'&&<>{field('roll','隨機值 [0,1)',0,.999999)}{str('skill','明確已學並被選定的技能 ID')}{hpFields()}{field('damage','技能效果前傷害')}{field('chainBase','連鎖獨立傷害基準')}{targetFields()}</>}
  </div><button type="button" onClick={calculate}>計算明確條件</button>{result&&<Results result={result}/>}
 </details>;
}
export function EffectV3ReferencePanel({card,cardStep,equipped,runs,roleJobId,skillCatalog,learningRows}:Props){
 const matching=equipped.filter(s=>s.card.key===card.key);
 const selectedInput=input(matching[0]?.slotId??'reference-only',card);
 const registered=resolveEffectV3Card(selectedInput,cardStep)??(selectedInput.catalogId===4001?resolveFinalBatchCard(selectedInput,cardStep):null);
 const [results,setResults]=useState<Result[]>([]);
 const key=JSON.stringify([card.key,cardStep,equipped.map(s=>[s.slotId,s.card.key]),runs.map(r=>[r.key,r.ledger?.versionId,r.ledger?.duration,r.ledger?.events.length,r.primaryBoss])]);
 // Component key on the caller is preferred; this gate also prevents stale displayed rows.
 const [resultKey,setResultKey]=useState('');
 const [resultLedgers,setResultLedgers]=useState<readonly (DamageLedger|undefined)[]>([]);
 if(!registered)return <p>v3 核心參考：此精確版本／階級無法核對，不能代入其他卡。</p>;
 if(hasFinalReference(registered.canonicalId)){
  const cards=matching.length?equipped.map(s=>input(s.slotId,s.card)):[input('reference-only',card)];
  const selected=new Set(matching.length?matching.map(s=>s.slotId):['reference-only']);
  const scope=matching.length?'目前精確配置':'單張隔離參考（此版本未實插，不含套裝）';
  return <EffectV3FinalPanel key={key} registered={registered} cards={cards} selected={selected} cardStep={cardStep} scope={scope} isEquipped={!!matching.length} runs={runs} roleJobId={roleJobId} skillCatalog={skillCatalog} learningRows={learningRows}/>;
 }
 if(registered.support!=='implemented'){
  if(hasExtraEffectReference(registered.canonicalId)||hasMoreEffectReference(registered.canonicalId)||hasReactiveEffectReference(registered.canonicalId)||hasInsanityEffectReference(registered.canonicalId)){
   const cards=matching.length?equipped.map(s=>input(s.slotId,s.card)):[input('reference-only',card)];
   const selected=new Set(matching.length?matching.map(s=>s.slotId):['reference-only']);
   const scope=matching.length?'目前精確配置':'單張隔離參考（此版本未實插，不含套裝）';
   const Component=hasExtraEffectReference(registered.canonicalId)?EffectV3ExtraPanel:hasMoreEffectReference(registered.canonicalId)?EffectV3MorePanel:hasReactiveEffectReference(registered.canonicalId)?EffectV3ReactivePanel:EffectV3InsanityPanel;
   return <Component key={key} registered={registered} cards={cards} selected={selected} cardStep={cardStep} scope={scope} isEquipped={!!matching.length} runs={runs}/>;
  }
  return <p>v3 事件參考：此卡已登記，但目前沒有可核對的參考處理，未計算。</p>;
 }
 const spec=triggers[registered.canonicalId];
 if(!spec)return <p>v3 核心參考：操作入口待核，未產生數值。</p>;
 const cards=matching.length?equipped.map(s=>input(s.slotId,s.card)):[input('reference-only',card)];
 const selected=new Set(matching.length?matching.map(s=>s.slotId):['reference-only']);
 const scope=matching.length?'目前精確配置（同類重複與搭檔由核心核對）':'單張隔離參考（此版本未實插，不含套裝）';
 function calculateTrace(){
  const current=[runReference(cards,selected,[starts()],'ordinary',cardStep,'開場參考',scope)];
  if(matching.length)for(const run of runs){
   if(!run.ledger)continue;
   try{current.push(runReference(cards,selected,directEvents(run),'ordinary',cardStep,run.label+' · 直傷事件重播',scope+'；主目標種類依場景，其餘一般怪'));}
   catch{current.push({label:run.label,scope,events:0,rows:[],error:'直傷事件過多或無有效事件帳本，未提供截斷試算。'});}
  }
  setResultKey(key);setResultLedgers(runs.map(r=>r.ledger));setResults(current);
 }
 return <details className="dummy-detail" data-v3-reference={registered.canonicalId}>
  <summary>v3 事件參考（非實戰／不加入總 DPS）</summary>
  <p><strong>{card.name} · 效果 Lv.{registered.level}</strong>；{scope}。</p>
  <p><strong>觸發：</strong>{spec.text}</p>
  <p>數值取已登記的 HANS 專案基準及敘述；未驗證實際伺服器。傷害、倍率、冷卻、存活及條件分開，不累加到 v1/v2 DPS。</p>
  <button type="button" onClick={calculateTrace}>查看開場與現有事件判定</button>
  {matching.length&&runs.some(r=>!r.ledger)&&<p>請先在木樁選擇追蹤公式以取得當場事件帳本。僅重播正值直接命中，不推定 HP、擊殺、施放或普攻。</p>}
  {resultKey===key&&resultLedgers.length===runs.length&&runs.every((r,i)=>r.ledger===resultLedgers[i])&&results.map(r=><Results key={r.label} result={r}/>)}
  <ScenarioForm key={key} id={registered.canonicalId} choices={spec.choices} cards={cards} slots={selected} cardStep={cardStep} scope={scope}/>
 </details>;
}
export default EffectV3ReferencePanel;
