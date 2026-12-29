import {useState} from 'react';
import type {DamageLedger} from './damage-event-ledger';
import type {EffectV3Card,EffectV3CardInput,EffectV3Mode,EffectV3Target} from './effect-v3-event-contract';
import {EFFECT_V3_KILL_SCHEMA,EFFECT_V3_KILL_IMPLEMENTED,simulateEffectV3KillBatch,type KillBatchEvent,type KillBatchTraceRow} from './effect-v3-kill-batch';
import {EFFECT_HIT_EXTRA_SCHEMA,EFFECT_HIT_EXTRA_IDS,replayEffectHitExtra,type HitExtraEvent,type HitExtraTrace} from './effect-v3-hit-extra';
import {EFFECT_V3_SURVIVAL_SCHEMA,EFFECT_V3_SURVIVAL_IMPLEMENTED,simulateEffectV3SurvivalBatch,type SurvivalBatchEvent,type SurvivalBatchTrace} from './effect-v3-survival-batch';

const has=(ids:readonly number[],id:number)=>ids.includes(id);
export const hasMoreEffectReference=(id:number)=>[EFFECT_V3_KILL_IMPLEMENTED,EFFECT_HIT_EXTRA_IDS,EFFECT_V3_SURVIVAL_IMPLEMENTED].some(xs=>has(xs,id));
type Run={key:'jerry'|'reference';label:string;primaryBoss:boolean;ledger?:DamageLedger};
type Props={registered:EffectV3Card;cards:EffectV3CardInput[];selected:Set<string>;cardStep:number;scope:string;isEquipped:boolean;runs:readonly Run[]};
type Row=KillBatchTraceRow|HitExtraTrace|SurvivalBatchTrace;
const at=(id:string,time:number)=>({id,time,evidence:'scenario' as const});
const start={...at('start',0),kind:'start' as const};
const fmt=(n:number|undefined|null)=>n==null?'未知':n!==0&&Math.abs(n)<.005?n.toExponential(3):n.toLocaleString('zh-TW',{maximumFractionDigits:4});
const status={modeled:'參考結果',eligible:'具備部分條件',unknown:'未知',excluded:'未觸發／不適用'};
const explain=(r:string)=>{
 const p:[RegExp,string][]=[
  [/failed|outside.*chance|outside.*trigger/i,'輸入機率結果未觸發。'],[/RNG|roll|random/i,'需明確機率結果，未推定隨機分支。'],
  [/Duplicate|multiple.copy|multiple copies|stack|priority/i,'多張／疊加或優先規則待核。'],
  [/not ready|minimum.*interval|cooldown|minimum.*spacing|phase/i,'冷卻或最小時間間隔未確認／未達。'],
  [/HP|fatal/i,'HP、致死順序或實際受傷狀態需明確核對。'],
  [/mark/i,'須有明確標記及其期限／來源。'],[/parent|spawn|entity|pickup|generation/i,'須有明確來源事件、實體身分及其時序。'],
  [/target.*distance|area|center|range/i,'需明確中心、目標及距離，未推定範圍。'],
  [/basis|operand|average hit/i,'缺明確傷害基準／操作數。'],
  [/count|threshold|ordinal/i,'須核對命中計數、前置門檻或咬擊順序。'],
  [/nonordinary|mode|restricted/i,'此模式的係數或條件未核對。'],
  [/kill|death/i,'需明確擊殺及來源，未推定死亡。'],
  [/dodge|eligib/i,'須確認事件是否符合資格。'],
 ];
 return p.find(([re])=>re.test(r))?.[1]??'參考條件如下。';
};
function Detail({row}:{row:Row}){
 const d=row.detail;
 switch(d.kind){
  case 'damage':case 'target-damage':return <>傷害：{d.targetId} · {fmt(d.base)} × {fmt(d.multiplier)} = <strong>{fmt(d.amount)}</strong>{'radius' in d&&d.radius!==undefined?'（範圍 '+fmt(d.radius)+' 公尺）':''}{d.kind==='target-damage'?'（距離規則未知）':''}</>;
  case 'modifier':return 'factor' in d?<>倍率 ×{fmt(d.factor)}{d.duration!==undefined?' · '+fmt(d.duration)+' 秒':''}{d.stacks!==undefined?' · '+d.stacks+' 層':''}</>:<>攻速增加 {fmt(d.additiveRate*100)}% · {fmt(d.duration)} 秒；不是傷害。</>;
  case 'survival':return <>存活／治療：{{immunity:'免疫',mitigation:'減傷',heal:'治療','fatal-protection':'致死保護'}[d.mechanic]}{d.duration!==undefined?' · '+fmt(d.duration)+' 秒':''}{d.rate!==undefined?' · '+fmt(d.rate*100)+'%':''}{d.requestedHp!==undefined?' · 參考治療 '+fmt(d.requestedHp):''}{d.appliedHp!==undefined?' · HP 上限後 '+fmt(d.appliedHp):''}{d.retainedHp!==undefined?' · 保留 HP '+fmt(d.retainedHp):''}</>;
  case 'shield':return <>護盾容量：{fmt(d.maxHp)} × {fmt(d.rate)} = {fmt(d.capacity)} · {fmt(d.duration)} 秒（不是實際吸收傷害）</>;
  case 'heal-rate':return <>治療速率：每個明確 tick 最大 HP × {fmt(d.rate)} · {fmt(d.duration)} 秒窗口；不自動生成治療。</>;
  case 'charges':return <>狐火次數：{d.before} → {d.after}；連鎖上限 {d.bounceCap}（未生成命中）</>;
  case 'control':return <>控場：{d.targetId} · {d.mechanic==='stun'?'暈眩':'冰凍'} {fmt(d.duration)} 秒</>;
  case 'count':return <>命中計數：{d.before} → {d.after}／{d.threshold}；不推定歸零。</>;
  case 'spawn-opportunity':return <>出現機會：{d.entity} · 機率 {d.chance===null?'未知':fmt(d.chance*100)+'%'}{d.lifetime!==undefined?' · 存續 '+fmt(d.lifetime)+' 秒':''}{d.cap!==undefined?' · 上限 '+d.cap:''}；非實際生成。</>;
  case 'entity':return <>明確實體：{d.entityId} · {({spawned:'出現',removed:'移除','picked-up':'拾取'})[d.state]}；來源 {d.parentKillId}{d.until!==undefined?' · 至 '+fmt(d.until)+' 秒':''}</>;
  case 'mark':return <>標記：{d.targetId} · 世代 {d.generation} · 至 {fmt(d.until)} 秒；未推定死亡。</>;
  case 'generation':return <>連鎖世代：{d.generation}／{d.maxGeneration}；來源 {d.parentKillId}</>;
  case 'cooldown':return <>冷卻：{fmt(d.requestedSeconds)} 秒；可套用 {fmt(d.appliedSeconds)} 秒</>;
  case 'eligibility':return <>條件：{explain(d.reason)}<small>（原判定：{d.reason}）</small></>;
 }
}
type Display={label:string;rows:Row[];unresolved:string[];events:number;error?:string;targets?:Record<string,string>};
function Show({x}:{x:Display}){
 return <section aria-label={x.label+' 參考事件結果'}><h4>{x.label}</h4><small>{x.events} 個明確場景事件 · 不計入木樁總 DPS</small>
  {x.error?<p role="status">{x.error}</p>:<>
   {x.unresolved.map((s,i)=><p key={i}>版本／係數待核：{s}</p>)}{!x.rows.length&&<p>此事件組沒有相符判定，並非零傷害或實戰未觸發。</p>}
   {x.rows.length>0&&<ul>{x.rows.slice(0,12).map(row=><li key={row.ordinal}>{fmt(row.time)} 秒 · <strong>{status[row.status]}</strong> · {row.slotId}{x.targets?.[row.eventId]&&' · '+x.targets[row.eventId]}<br/><Detail row={row}/>
    {'relatedSources' in row&&row.relatedSources?.length?<small>　配對來源：{row.relatedSources.map(c=>c.catalogId+' Lv.'+c.level+' '+c.slotId).join('／')}</small>:null}
   </li>)}</ul>}{x.rows.length>12&&<small>共 {x.rows.length} 筆參考判定，快速查閱前 12 筆；未加總為 DPS。</small>}
  </>}
 </section>;
}
type Opt=readonly [string,string];
type F={key:string;label:string;kind:'number'|'text'|'select';options?:readonly Opt[];min?:number;max?:number;required?:boolean};
const n=(key:string,label:string,required=false,min=0,max?:number):F=>({key,label,kind:'number',min,max,required});
const t=(key:string,label:string,required=false):F=>({key,label,kind:'text',required});
const s=(key:string,label:string,options:readonly Opt[],required=false):F=>({key,label,kind:'select',options,required});
const bool=[['yes','是'],['no','否']] as const,kinds=[['normal','一般怪'],['elite','菁英'],['boss','首領']] as const;
const time=n('time','明確事件時間（秒）',true,0,7200),later=n('later','後續明確事件時間（秒）',false,0,7200);
const hit=[t('hitId','命中目標 ID',true),s('eligible','確定該次命中合格',bool,true)];
const kill=[t('killId','明確被擊殺目標 ID',true),s('killKind','被擊殺目標種類',kinds,true),
 s('cause','明確擊殺來源',[['ordinary','一般擊殺'],['soul4399','靈魂連鎖'],['corpse4607','屍爆'],['lava4669','熔岩'],['ant4681','螞蟻'],['servant4488','僕從'],['unknown','來源未知']],true)];
const target=[t('targetId','單一明確候選目標 ID'),s('targetKind','候選目標類型',kinds),n('distance','距離（公尺）'),s('alive','候選當下是否存活',bool)];
const average=n('average','平均單次傷害'),base=n('base','獨立傷害基準'),roll=n('roll','明確隨機結果 [0,1)',false,0,.999999999);
const basis=s('basis','獨立傷害基準類型',[['average-hit','平均單次命中'],['triggering-hit','觸發命中'],['independent-observed-base','獨立確認基準']]);
const ready=s('ready','已確認該效果冷卻就緒',bool);
const hp=[n('hp','判定／治療前 HP'),n('maxHp','最大 HP',false,1)];
const pairPolicy=s('pair','套裝參考處理',[['external','外部分開處理（不套用此處覆寫）'],['local-reference','本次獨立條件試算採本地配對參考']]);
const spawn=[n('spawnTime','確認出現的時間（秒）',false,0,7200),t('entityId','明確實體 ID')];
type Spec={trigger:string;fields:F[]};
const specs:Record<number,Spec>={
 4376:{trigger:'明確菁英／首領擊殺後供品機會、出現、拾取三段各自確認。',fields:[time,...kill,pairPolicy,...spawn,later,n('pickDistance','拾取距離（公尺）')]},
 4399:{trigger:'明確命中標記、死亡及逐代連鎖；不由標記推定死亡。',fields:[time,...kill,n('markTime','此前明確標記命中時間（秒）',false,0,7200),s('markOrigin','標記命中來源',[['ordinary','一般命中'],['servant4488','僕從'],['unknown','未知']]),pairPolicy,average,...target]},
 4607:{trigger:'明確擊殺後屍爆與治療；不推定基準或死亡。',fields:[time,...kill,base,...target,...hp]},
 4669:{trigger:'明確擊殺及機率後熔岩出現；獨立實體及每次明確 tick。',fields:[time,...kill,roll,...spawn,later,average,...target]},
 4681:{trigger:'明確擊殺及機率後螞蟻出現；只計提供的咬擊及對象。',fields:[time,...kill,roll,...spawn,later,average,...target]},
 4526:{trigger:'命中前精確計數、觸發範圍及獨立基準；套裝限制由核心核對。',fields:[time,...hit,n('count','本次前已累計命中'),t('center','明確效果中心 ID'),base,basis,...target]},
 4529:{trigger:'明確命中、就緒、機率、效果中心及傷害基準。',fields:[time,...hit,ready,roll,t('center','明確效果中心 ID'),base,basis,...target]},
 4582:{trigger:'精確命中前計數、震擊範圍、控場及攻速；攻速不當傷害。',fields:[time,...hit,n('count','本次前已累計命中'),t('center','明確效果中心 ID'),base,basis,...target]},
 4592:{trigger:'精確命中計數及就緒後逐咬；此入口可提供一筆明確咬擊，不自動產生其他咬擊。',fields:[time,...hit,n('count','本次前已累計命中'),ready,n('repeatRoll','S11 套裝獨立隨機值 [0,1)',false,0,.999999999),later,n('ordinal','明確咬擊序號（1～4）',false,1,4),s('biteAlive','咬擊時原目標存活',bool),base,basis]},
 4143:{trigger:'明確低血量判定並確認就緒後的減傷及回復；治療 tick 不自動產生。',fields:[time,s('confirmed','明確確認低血量判定',bool),ready,...hp,later,s('tick','明確確認治療 tick',bool),n('healHp','治療當下目前 HP'),n('healMax','治療當下最大 HP',false,1)]},
 4197:{trigger:'明確致死判定（競合減傷後）及冷卻就緒；不推定觸發順序。',fields:[time,s('fatal','已核對其他減傷／保護後的致死判定',bool),ready,n('hpBefore','判定前 HP'),n('incoming','其他減傷後來傷')]},
 4372:{trigger:'明確低血量判定後護盾及範圍爆發，護盾容量不等同吸收量。',fields:[time,s('confirmed','明確確認低血量判定',bool),ready,...hp,average,...target]},
 4490:{trigger:'明確閃避及就緒後狐火次數與傷害加成，後續命中須確認。',fields:[time,s('successful','明確成功閃避',bool),ready,later,s('foxEligible','後續命中明確符合資格',bool),n('charges','命中前明確剩餘狐火次數'),base,...target]},
 4983:{trigger:'明確成功閃避、冷卻就緒及 HP 參數後治療。',fields:[time,s('successful','明確成功閃避',bool),ready,...hp]},
};
function execute(props:Props,label:string,mode:EffectV3Mode,values:Record<string,string>,run?:Run):Display{
 const {registered,cards,selected,cardStep}=props,id=registered.canonicalId;
 const failure:Display={label,rows:[],unresolved:[],events:0,error:'必要操作數或事件順序未核對，未猜測、未計算。'};
 try{
  const val=(k:string)=>values[k]?.trim()||undefined;
  const num=(k:string)=>{const raw=val(k);if(raw===undefined)return undefined;const x=Number(raw);if(!Number.isFinite(x)||x<0)throw Error('Invalid number');return x;};
  const req=(k:string)=>{const v=val(k);if(!v)throw Error('Missing text');return v;};
  const reqNum=(k:string)=>{const v=num(k);if(v===undefined)throw Error('Missing number');return v;};
  const flag=(k:string):boolean|undefined=>val(k)==='yes'?true:val(k)==='no'?false:undefined;
  const reqFlag=(k:string)=>{const v=flag(k);if(v===undefined)throw Error('Missing explicit boolean');return v;};
  const kind=(k:string):EffectV3Target['kind']=>{const v=val(k);if(v==='normal'||v==='elite'||v==='boss')return v;throw Error('Missing target kind');};
  const targets=():EffectV3Target[]|undefined=>{
   if(!val('targetId')&&!val('targetKind')&&!val('distance')&&!val('alive'))return undefined;
   return [{id:req('targetId'),kind:kind('targetKind'),alive:reqFlag('alive'),distance:reqNum('distance')}];
  };
  const damageBasis=():{amount:number;kind:'average-hit'|'triggering-hit'|'independent-observed-base'}|undefined=>{const amount=num('base'),basis=val('basis');if(amount===undefined)return undefined;
   if(basis!=='average-hit'&&basis!=='triggering-hit'&&basis!=='independent-observed-base')throw Error('Missing basis');return {amount,kind:basis};};
  const explicit=Object.keys(values).length>0,info:Record<string,string>={};
  const out=(r:{rows:readonly Row[];unresolved:readonly {card:EffectV3CardInput;reason:string}[]},events:number):Display=>({label,events,targets:info,
   rows:r.rows.filter(row=>selected.has(row.slotId)),unresolved:r.unresolved.filter(x=>selected.has(x.card.slotId)).map(x=>x.reason)});
  const modelHits=()=>{
   if(!run?.ledger)return [];
   const l=run.ledger,hits=l.events.filter(e=>e.role==='damage'&&e.effectId===null&&e.amount!==null&&e.amount>0);
   if(hits.length>=10000)throw Error('Too many');
   return hits.slice().sort((a,b)=>a.time-b.time).map(e=>{
    const eventId='model:'+e.id;info[eventId]=e.targetId+'（'+(e.targetId===l.mainTargetId&&run.primaryBoss?'首領':'一般怪')+'）';
    return {...at(eventId,e.time),targetId:e.targetId};
   });
  };
  if(has(EFFECT_V3_KILL_IMPLEMENTED,id)){
   const events:KillBatchEvent[]=[start];
   if(run?.ledger&&id===4399)for(const h of modelHits())events.push({...h,kind:'hit',origin:'ordinary'});
   if(explicit){
    const e=at('kill-input',reqNum('time')),targetId=req('killId'),targetKind=kind('killKind'),cause=req('cause');
    if(!['ordinary','soul4399','corpse4607','lava4669','ant4681','servant4488','unknown'].includes(cause))throw Error('Invalid cause');
    if(id===4399&&num('markTime')!==undefined){const origin=req('markOrigin');if(origin!=='ordinary'&&origin!=='servant4488'&&origin!=='unknown')throw Error('Invalid mark origin');events.push({...at('mark-input',num('markTime')!),kind:'hit',targetId,origin});}
    const context:Extract<KillBatchEvent,{kind:'kill'}>={...e,kind:'kill',targetId,targetKind,cause:cause as Extract<KillBatchEvent,{kind:'kill'}>['cause'],
     averageHit:num('average'),targets:targets(),corpseDamageBasis:id===4607?num('base'):undefined,maxHp:num('maxHp'),hpBefore:num('hp')};
    if((id===4669||id===4681)&&num('roll')!==undefined)context.rolls=id===4669?{4669:num('roll')}:{4681:num('roll')};
    events.push(context);info[e.id]=targetId+'（'+{normal:'一般怪',elite:'菁英',boss:'首領'}[targetKind]+'）';
    if(id===4376||id===4669||id===4681){
     const spawned=num('spawnTime'),after=num('later');
     if(spawned!==undefined)events.push({...at('spawn',spawned),kind:'spawn',source:id,entityId:req('entityId'),parentKillId:e.id});
     if(after!==undefined){
      if(id===4376)events.push({...at('pickup',after),kind:'pickup',entityId:req('entityId'),distance:num('pickDistance')});
      else events.push({...at('tick',after),kind:'tick',source:id,entityId:req('entityId'),averageHit:num('average'),targets:id===4669?targets():undefined,selectedTarget:id===4681?targets()?.[0]:undefined});
     }
    }
   }
   const pairPolicy=val('pair')==='local-reference'?'local-reference':'external';
   return out(simulateEffectV3KillBatch({schema:EFFECT_V3_KILL_SCHEMA,mode,cards,events,cardStep,pairPolicy}),events.length);
  }
  if(has(EFFECT_HIT_EXTRA_IDS,id)){
   const events:HitExtraEvent[]=[start];
   if(run?.ledger)for(const h of modelHits())events.push({...h,kind:'hit',eligible:true}); // explicit reference candidate only; no pre-count or ready inferred
   if(explicit){
    const e=at('trigger',reqNum('time')),targetId=req('hitId'),eligible=reqFlag('eligible'),count=num('count'),isReady=flag('ready'),after=num('later');
    const h:Extract<HitExtraEvent,{kind:'hit'}>={...e,kind:'hit',targetId,eligible};
    if((id===4526||id===4582||id===4592)&&count!==undefined)h.countsBefore={[id]:count};
    if((id===4529||id===4592)&&isReady!==undefined)h.readyBefore={[id]:isReady};
    if(id===4529&&num('roll')!==undefined)h.rolls={4529:num('roll')};
    if(id===4592)h.s11Roll=num('repeatRoll');
    if(id===4526||id===4529||id===4582){const areaTargets=targets(),center=val('center');if(areaTargets&&center)h.areas={[id]:{centerId:center,targets:areaTargets,basis:damageBasis()}};}
    events.push(h);info[e.id]=targetId;
    if(id===4592&&after!==undefined)events.push({...at('bite',after),kind:'bite',triggerEventId:e.id,ordinal:reqNum('ordinal'),targetId,targetAlive:flag('biteAlive'),basis:damageBasis()});
   }
   return out(replayEffectHitExtra({schema:EFFECT_HIT_EXTRA_SCHEMA,mode,cards,events}),events.length);
  }
  if(has(EFFECT_V3_SURVIVAL_IMPLEMENTED,id)){
   const events:SurvivalBatchEvent[]=[start];
   if(explicit){
    const e=at('activation',reqNum('time')),isReady=flag('ready'),readyBefore=isReady===undefined?undefined:{[id]:isReady},after=num('later');
    const hp={maxHp:num('maxHp'),hpAtCheck:num('hp')};
    if(id===4143||id===4372)events.push({...e,kind:'health-check',confirmedCheck:flag('confirmed'),readyBefore,...hp,averageHit:num('average'),targets:targets()});
    if(id===4197)events.push({...e,kind:'hurt',hpBefore:num('hpBefore'),damageBeforeEffect:num('incoming'),fatalCheckConfirmed:flag('fatal'),readyBefore});
    if(id===4490||id===4983)events.push({...e,kind:'dodge',successful:flag('successful'),readyBefore,...hp});
    if(id===4143&&after!==undefined)events.push({...at('heal',after),kind:'heal-tick',activationEventId:e.id,confirmedTick:flag('tick'),maxHp:num('healMax'),hpAtCheck:num('healHp')});
    if(id===4490&&after!==undefined)events.push({...at('fox',after),kind:'fox-hit',activationEventId:e.id,eligibleHitConfirmed:flag('foxEligible'),chargesBefore:num('charges'),damageBasis:num('base'),chainTargets:targets()});
   }
   return out(simulateEffectV3SurvivalBatch({schema:EFFECT_V3_SURVIVAL_SCHEMA,mode,cards,events,cardStep}),events.length);
  }
  return failure;
 }catch{return failure;}
}
export function EffectV3MorePanel(props:Props){
 const {registered,scope,runs,isEquipped}=props,id=registered.canonicalId,spec=specs[id];
 const [values,setValues]=useState<Record<string,string>>({}),[mode,setMode]=useState<EffectV3Mode>('ordinary'),[result,setResult]=useState<Display|null>(null);
 const [trace,setTrace]=useState<{ledgers:(DamageLedger|undefined)[];rows:Display[]}|null>(null);
 if(!spec)return null;
 if(has(EFFECT_HIT_EXTRA_IDS,id)&&(registered.registryId!==id||registered.catalogId!==id))return <p>此英雄／副本登記 ID 未接入本批命中參考，不套用普通卡公式。</p>;
 const supportsHits=id===4399||has(EFFECT_HIT_EXTRA_IDS,id),showLedger=supportsHits&&isEquipped;
 function replay(){
  const rows=[execute(props,'開場參考','ordinary',{})];
  if(showLedger)for(const r of runs)if(r.ledger)rows.push(execute(props,r.label+' · 直傷候選序列','ordinary',{},r));
  setTrace({rows,ledgers:runs.map(r=>r.ledger)});
 }
 function calculate(){
  if(spec.fields.some(f=>f.required&&!values[f.key]?.trim())){setResult({label:'條件試算',events:0,rows:[],unresolved:[],error:'請填寫標示必填的明確事件欄位。'});return;}
  setResult(execute(props,'條件試算',mode,values));
 }
 return <details className="dummy-detail" data-v3-reference={id}>
  <summary>v3 參考事件處理（不計入總 DPS）</summary>
  <p>精確 ID {registered.catalogId} · Lv.{registered.level}；{scope}。此卡種有獨立參考處理，精確係數仍須由核心核對；未驗證遊戲實戰。</p>
  <p><strong>觸發：</strong>{spec.trigger}</p>
  {showLedger?<p>正值直接命中僅為本情境的候選事件，未確認實戰資格、計數、就緒、HP 或任何擊殺。</p>:<p>固定木樁未提供此卡所需的明確擊殺、出現、拾取、受傷、血量判定或閃避等事件，不由命中推定。</p>}
  <button type="button" onClick={replay}>查看開場{showLedger?'與直傷候選序列':''}判定</button>
  {trace&&trace.ledgers.length===runs.length&&runs.every((r,i)=>r.ledger===trace.ledgers[i])&&trace.rows.map(x=><Show key={x.label} x={x}/>)}
  {showLedger&&runs.some(r=>!r.ledger)&&<p>尚缺明確模型事件帳本，請先追蹤公式。</p>}
  <details><summary>條件試算（本人、單一明確情境）</summary>
   <p>＊為必填明確事件。其他欄位留空代表未知；不生成任何死亡、傷害、實體、命中、治療或機率結果。範圍只代表明確提供的一個候選。</p>
   <div className="loadout-fields dummy-fields">
    <label>場景模式<select value={mode} onChange={e=>{setMode(e.target.value as EffectV3Mode);setResult(null);}}>{([['ordinary','一般 PVE'],['pvp','PVP'],['guild-war','公會戰'],['battlefield','戰場'],['world-boss','世界首領']] as const).map(([v,label])=><option key={v} value={v}>{label}</option>)}</select></label>
    {spec.fields.map(f=><label key={f.key}>{f.label}{f.required?'＊':''}{f.kind==='select'?<select value={values[f.key]??''} onChange={e=>{setValues(old=>({...old,[f.key]:e.target.value}));setResult(null);}}><option value="">未提供</option>{f.options?.map(([v,label])=><option key={v} value={v}>{label}</option>)}</select>:<input type={f.kind} inputMode={f.kind==='number'?'decimal':undefined} min={f.min} max={f.max} step="any" placeholder="未提供" value={values[f.key]??''} onChange={e=>{setValues(old=>({...old,[f.key]:e.target.value}));setResult(null);}}/>}</label>)}
   </div><button type="button" onClick={calculate}>計算明確條件</button>{result&&<Show x={result}/>}
  </details>
 </details>;
}
