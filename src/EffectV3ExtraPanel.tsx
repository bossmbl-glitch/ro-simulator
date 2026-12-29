import {useState} from 'react';
import type {DamageLedger} from './damage-event-ledger';
import {EFFECT_V3_SCHEMA,type EffectV3Card,type EffectV3CardInput,type EffectV3Mode,type EffectV3Target} from './effect-v3-event-contract';
import {EFFECT_HIT_IDS,EFFECT_HIT_SCHEMA,replayEffectHitBatch,type EffectHitEvent,type EffectHitTraceRow} from './effect-v3-hit-batch';
import {EFFECT_V3_TIMED_IDS,simulateTimedEffectsV3,type TimedEffectEvent,type TimedEffectRow} from './effect-v3-timed';
import {EFFECT_V3_EXTRA_TIMED_IDS,simulateExtraTimedEffectsV3,type ExtraTimedEvent,type ExtraTimedRow} from './effect-v3-extra-timed';
import {EFFECT_DODGE_IDS,EFFECT_DODGE_SCHEMA,replayEffectDodgeBatch,type DodgeEffectEvent,type DodgeEffectTrace} from './effect-v3-dodge-batch';
import {EFFECT_V3_CAST_IMPLEMENTED,EFFECT_V3_CAST_SCHEMA,simulateEffectV3CastBatch,type CastBatchEvent,type CastBatchTraceRow} from './effect-v3-cast-batch';

const has=(xs:readonly number[],id:number)=>xs.includes(id);
export const hasExtraEffectReference=(id:number)=>[EFFECT_HIT_IDS,EFFECT_V3_TIMED_IDS,EFFECT_V3_EXTRA_TIMED_IDS,EFFECT_V3_CAST_IMPLEMENTED,EFFECT_DODGE_IDS].some(ids=>has(ids,id));
type Run={key:'jerry'|'reference';label:string;primaryBoss:boolean;ledger?:DamageLedger};
type Props={registered:EffectV3Card;cards:EffectV3CardInput[];selected:Set<string>;cardStep:number;scope:string;isEquipped:boolean;runs:readonly Run[]};
type Row=EffectHitTraceRow|TimedEffectRow|ExtraTimedRow|CastBatchTraceRow|DodgeEffectTrace;
type Common={id:string;time:number;evidence:'scenario'};
const at=(id:string,time:number):Common=>({id,time,evidence:'scenario'});
const start={...at('start',0),kind:'start' as const};
const fmt=(n:number|undefined|null)=>n==null?'未知':n!==0&&Math.abs(n)<.005?n.toExponential(3):n.toLocaleString('zh-TW',{maximumFractionDigits:4});
const status={modeled:'參考結果',eligible:'具備部分條件',unknown:'未知',excluded:'未觸發／不適用'};
const explain=(r:string)=>{
 const patterns:[RegExp,string][]=[
  [/outside trigger chance|failed chance/i,'輸入機率結果未觸發。'],[/RNG|random|roll|required chance/i,'需要明確隨機結果才能判定機率。'],
  [/Duplicate|multiple.copy|multiple copies|priority|stacking/i,'重複卡片或組合優先／疊加規則尚未核對。'],
  [/nonordinary|scene restrictions/i,'此模式的效果係數或條件尚未核對。'],
  [/cooldown|minimum interval|minimum spacing|earlier than|timer interval/i,'冷卻或最小時間間隔條件未滿足／待核。'],
  [/HP|health/i,'需明確血量、最大血量或候選目標 HP。'],
  [/target.*distance|distance.*target|geometry|facing|target distances/i,'需明確效果起點、方向、範圍候選及距離。'],
  [/no supplied live target|dead target|target is dead|not alive/i,'未提供符合條件的存活目標。'],
  [/highest|strongest|nearest|tie.break/i,'需核對最高 HP、最強或最近候選；不自行猜測。'],
  [/frozen|freeze/i,'冰凍狀態或首領免疫條件尚待核對。'],
  [/counter|count|threshold/i,'命中／施法計數或門檻規則尚待核對。'],
  [/armor|composition/i,'需效果前護甲與明確倍率合成方式。'],
  [/basis|operand|damage base|damage before|average hit/i,'缺明確傷害基準或必要操作數。'],
  [/learned|skill id|selected skill/i,'需確認已學及實際選擇的技能。'],
  [/movement|charge|ready/i,'需確認效果就緒及移動條件。'],
  [/same exact|set|partner/i,'套裝配對、確切版本及聯動條件仍須核對。'],
 ];
 return patterns.find(([p])=>p.test(r))?.[1]??'參考處理的明確條件如下。';
};
function Detail({row}:{row:Row}){
 const d=row.detail;
 switch(d.kind){
  case 'damage':return <>傷害：{d.targetId} · {fmt(d.base)} × {fmt(d.multiplier)} = {fmt(d.amount)}{'radius' in d&&d.radius!==undefined?'（範圍 '+fmt(d.radius)+' 公尺）':''}</>;
  case 'state':return <>條件狀態：{d.mechanic}{d.count!==undefined?' · 數量 '+fmt(d.count):''}{d.duration!==undefined?' · '+fmt(d.duration)+' 秒':''}{d.factor!==undefined?' · 倍率 '+fmt(d.factor):''}（非傷害）</>;
  case 'rate':return <>參考速率：{fmt(d.dpsBase)} × {fmt(d.activeCount)} × {fmt(d.unitRate)} × (1 + {fmt(d.statFraction)} × {fmt(d.coefficient)}) = {fmt(d.referenceRate)}；{fmt(d.duration)} 秒穩定窗口參考量 {fmt(d.referenceAmount)}，不是實際命中／不加入總 DPS。</>;
  case 'modifier':return <>倍率：×{fmt(d.factor)}{'resultDamage' in d&&d.resultDamage!==undefined?' · 參考傷害 '+fmt(d.resultDamage):''}{'incrementDamage' in d&&d.incrementDamage!==undefined?' · 差額 '+fmt(d.incrementDamage):''}{'duration' in d&&d.duration!==undefined?' · '+fmt(d.duration)+' 秒':''}</>;
  case 'control':return <>控場：{d.targetId} · {d.mechanic==='freeze'?'冰凍':'暈眩'} {fmt(d.duration)} 秒</>;
  case 'count':return <>命中計數：{d.count}／{d.threshold}{d.armed?' · 已達門檻，需下一擊核對':''}</>;
  case 'shield':return <>護盾：{({grant:'取得',break:'破裂',end:'結束'})[d.mechanic]}{d.capacity!==undefined?' · 容量 '+fmt(d.capacity):''}</>;
  case 'deployment':return <>部署：{d.mechanic==='bee'?'蜂衛':'砲台'} {d.count}／{d.maximum}{d.until!==undefined?' · 至 '+fmt(d.until)+' 秒':''}（不是傷害）</>;
  case 'reward-modifier':return <>尋寶率：+{fmt(d.ratio*100)}%（非戰鬥傷害）</>;
  case 'periodic-budget':return <>延遲傷害預算：{d.targetId} · {fmt(d.amount)}，持續 {fmt(d.duration)} 秒；不是已造成傷害。</>;
  case 'guarantee-double':return <>施法計數：{d.counterBefore} → {d.counterAfter}／門檻 {d.required} · {d.guaranteed?'明確條件下保證雙施':'尚未達門檻'}；非傷害。</>;
  case 'passive-rate':return <>被動吸血：{fmt(d.rate*100)}%；每秒最大 HP 上限 {fmt(d.capRatePerSecond*100)}%；已屬卡片面板，不重複加成。</>;
  case 'proc-skill':return <>技能倍率：{d.skillId} ×{fmt(d.factor)}{d.sourceDamage===undefined?' · 原傷害未提供':' · '+fmt(d.sourceDamage)+' × '+fmt(d.factor)+' = '+fmt(d.resultDamage)}</>;
  case 'survival':return <>存活／治療：{d.mechanic==='heal'?'治療':d.mechanic} {d.rate===undefined?'':fmt(d.rate*100)+'%'}{d.requestedHp!==undefined?' · 參考回復 '+fmt(d.requestedHp):''}{d.appliedHp!==undefined?' · 上限後 '+fmt(d.appliedHp):''}</>;
  case 'cooldown':return <>冷卻：{fmt(d.requestedSeconds)} 秒；可套用 {fmt(d.appliedSeconds)} 秒</>;
  case 'eligibility':return <>條件：{explain(d.reason)}<small>（原判定：{d.reason}）</small></>;
 }
}
type Display={label:string;rows:Row[];unresolved:string[];events:number;error?:string;targets?:Record<string,string>};
function Show({x}:{x:Display}){
 return <section aria-label={x.label+' 參考事件結果'}><h4>{x.label}</h4>
  <small>{x.events} 個明確場景事件 · 不計入木樁總 DPS</small>{x.error?<p role="status">{x.error}</p>:<>
   {x.unresolved.map((s,i)=><p key={i}>版本、係數或疊加規則待核：{s}</p>)}
   {!x.rows.length&&<p>這組事件沒有相符的條件判定，不代表實戰沒有觸發或傷害為零。</p>}
   {x.rows.length>0&&<ul>{x.rows.slice(0,12).map(row=><li key={row.ordinal}>{fmt(row.time)} 秒 · <strong>{status[row.status]}</strong> · {row.slotId}{x.targets?.[row.eventId]&&' · '+x.targets[row.eventId]}<br/><Detail row={row}/>
    {'relatedSources' in row&&row.relatedSources?.length?<small>　同類來源：{row.relatedSources.map(c=>c.catalogId+' Lv.'+c.level+' '+c.slotId).join('／')}</small>:null}{'formula' in row&&row.formula&&<small>　公式：{row.formula.substituted} = {fmt(row.formula.value)}（{row.formula.unit}）</small>}
   </li>)}</ul>}
   {x.rows.length>12&&<small>共 {x.rows.length} 筆判定，快速查閱前 12 筆；未加總為 DPS。</small>}
  </>}</section>;
}
type Option=readonly[string,string];
type F={key:string;label:string;kind:'number'|'text'|'select';options?:readonly Option[];min?:number;max?:number;required?:boolean};
const n=(key:string,label:string,required=false,min=0,max?:number):F=>({key,label,kind:'number',min,max,required});
const t=(key:string,label:string,required=false):F=>({key,label,kind:'text',required});
const s=(key:string,label:string,options:readonly Option[],required=false):F=>({key,label,kind:'select',options,required});
const bool=[['yes','是'],['no','否']] as const, kinds=[['normal','一般怪'],['elite','菁英'],['boss','首領']] as const;
const time=n('time','明確事件時間（秒）',true,0,7200),later=n('later','後續明確事件時間（秒）',false,0,7200);
const hit=[t('hitId','命中／擊殺目標 ID',true),s('hitKind','該目標類型',kinds,true)];
const target=[t('targetId','單一明確候選目標 ID'),s('targetKind','候選目標類型',kinds),n('distance','距離（公尺）'),s('alive','候選當下是否存活',bool)];
const hp=[n('hp','當下 HP'),n('maxHp','最大 HP',false,1)];
const roll=n('roll','明確隨機結果 [0,1)',false,0,.999999999);
const damage=n('damage','效果前明確傷害'),average=n('average','平均單次傷害'),base=n('base','獨立傷害基準');
const angle=n('angle','相對朝向角度（−180～180°）',false,-180,180);
const skill=t('skill','已明確施放／選定的技能 ID',true);
type Spec={trigger:string;fields:F[]};
const specs:Record<number,Spec>={
 4305:{trigger:'命中爆炸；需機率、該次傷害與範圍目標。',fields:[time,...hit,roll,damage,...target]},
 4318:{trigger:'命中冰凍／已冰凍增傷，或冰凍死亡波及。',fields:[s('event','明確事件',[['hit','命中'],['kill','擊殺']],true),time,...hit,roll,s('frozen','效果前／死亡當下已冰凍',bool),damage,average,...target]},
 4367:{trigger:'距離增傷＋命中計數；獵鷹需明確最高 HP 目標。',fields:[time,...hit,n('hitDistance','命中距離（公尺）'),n('count','本次前已累計命中'),damage,average,...target,n('targetHp','候選目前 HP')]},
 4458:{trigger:'命中計數後強化下一擊；需護甲和明確合成方式。',fields:[time,...hit,n('count','本次前累計命中'),s('armed','已達門檻、下一擊強化',bool),n('armor','效果前護甲'),s('composition','合成方式（僅情境假設）',[['multiplicative','倍乘'],['additive-multiplier','倍率相加']]),damage]},
 4472:{trigger:'命中計數後震擊；傷害基準須獨立指定。',fields:[time,...hit,n('count','本次前累計命中'),base,s('basis','獨立傷害基準類型',[['average-hit','平均單次命中'],['triggering-hit','觸發命中'],['independent-observed-base','獨立確認基準']]),...target]},
 4392:{trigger:'砲台部署／明確發射；不推定發射頻率。',fields:[time,n('index','砲台索引（由 0 起）',true),n('basic','普攻傷害'),n('haste','急速比值（例如 0.2）'),...target,s('single','確定此發僅命中此目標且是最近目標',bool)]},
 4419:{trigger:'明確護盾取得及破裂；護盾量與爆炸不混算。',fields:[time,n('maxHp','取得護盾時最大 HP',false,1),later,average,...target]},
 4508:{trigger:'明確蜂衛出現及後續叮擊；不自動產生攻擊。',fields:[time,later,base,...target]},
 4591:{trigger:'明確前方扇形施放；需方向和距離。',fields:[time,base,...target,angle]},
 27225:{trigger:'明確時之裂斬；需方向和距離。',fields:[time,base,...target,angle]},
 27306:{trigger:'明確聖光及最強目標；需前三秒輸出。',fields:[time,n('recent','明確前三秒輸出'),...target,s('strongest','已核對為最強目標',bool)]},
 300145:{trigger:'明確詛咒彈與延遲預算；只有提供的後續支付是傷害。',fields:[time,n('recent','明確前三秒輸出'),...target,later,n('payment','明確支付傷害'),s('paymentAlive','支付當時同一目標存活',bool)]},
 4131:{trigger:'本人累計施法；需核對可計數、雙施是否合法。',fields:[time,skill,n('count','本次前已累計施法'),s('counted','本次列入計數',bool),s('canDouble','技能可雙重施放',bool)]},
 4134:{trigger:'普攻命中後蝙蝠連鎖；被動吸血與已套用面板分開。',fields:[time,roll,damage,...hp,...target]},
 4980:{trigger:'普攻命中後隨機已學技能；選定技能、機率和基準皆須明確。',fields:[time,roll,t('skill','已學且被明確選中的技能 ID'),damage]},
 4638:{trigger:'明確雙重施放後的迴響；不可推定迴響再觸發。',fields:[time,skill,roll,damage,s('fromEcho','本次雙施來自迴響',bool,true)]},
 4137:{trigger:'明確擊殺菁英或首領後增傷。',fields:[time,...hit]},
 4146:{trigger:'明確擊殺後機率連鎖，需要平均命中及明確順序。',fields:[time,...hit,roll,average,...target]},
 4457:{trigger:'受傷後層數及獨立的穩定持傷速率參考；層數、DPS 基準及持傷比例須明確。',fields:[s('event','情境事件',[['hurt','受傷層數'],['rate','穩定速率窗口']],true),time,s('key','相關無際鑰匙已生效',bool),s('eligible','明確符合受傷資格',bool),n('hpLoss','已確認 HP 損失'),n('count','明確層數'),n('duration','穩定窗口秒數'),n('dpsBase','獨立 DPS 基準'),n('stat','持續傷害比例（0.2 代表 20%）'),s('through','已核對整個窗口數量及基準不變',bool)]},
 4509:{trigger:'閃避後蜂群狀態及獨立速率參考；不推定蜂出現或叮擊。',fields:[s('event','情境事件',[['dodge','明確閃避'],['rate','穩定速率窗口']],true),time,s('key','相關無際鑰匙已生效',bool),s('eligible','明確符合閃避資格',bool),n('count','明確現存蜂群數量'),s('summon','本次確實新增蜂群',bool),n('duration','穩定窗口秒數'),n('dpsBase','獨立 DPS 基準'),n('stat','閃避比例（0.2 代表 20%）'),s('through','已核對整個窗口數量及基準不變',bool)]},
 4510:{trigger:'明確閃避並確認冷卻就緒；下一次合格命中才可計強化。',fields:[time,s('eligible','明確符合閃避資格',bool,true),s('ready','已確認冷卻就緒',bool),later,t('hitId','後續命中目標 ID'),s('hitEligible','後續命中可消耗效果',bool),s('armed','明確確認命中前強化狀態',bool),damage]},
 4516:{trigger:'明確閃避、冷卻就緒及隨機結果；香蕉雨需要獨立基準與範圍。',fields:[time,s('eligible','明確符合閃避資格',bool,true),s('ready','已確認冷卻就緒',bool),roll,base,s('basis','獨立傷害基準類型',[['average-hit','平均單次命中'],['triggering-hit','觸發命中'],['independent-observed-base','獨立確認基準']]),...target]},
 4525:{trigger:'明確受傷機率墨汁暈眩；需冷卻、機率、活體目標類型。',fields:[time,s('eligible','明確符合受傷資格',bool,true),s('ready','已確認冷卻就緒',bool),roll,...target]},
 4672:{trigger:'明確閃避後替身；複製與爆炸基準、期限及迴避合成皆須獨立確認。',fields:[time,s('eligible','明確符合閃避資格',bool,true),s('ready','已確認冷卻就緒',bool),later,s('laterKind','後續明確事件',[['hit','命中複製'],['expiry','替身結束']]),t('hitId','後續命中目標 ID'),s('hitEligible','後續命中合格',bool),s('present','命中當下替身明確存在',bool),s('copy','以明確傷害分率而非機率為情境假設',bool),damage,average,n('flee','閃避比例（0.2 代表 20%）'),s('composition','合成方式（僅情境假設）',[['multiplicative','倍乘'],['additive-multiplier','倍率相加']]),...target]},
 4123:{trigger:'本人移動條件達成後下一次明確命中；需核對冷卻及傷害基準。',fields:[time,n('moving','持續移動秒數'),s('ready','已核對冷卻就緒',bool),s('qualified','已核對移動條件達成',bool),later,t('hitId','後續命中目標 ID'),s('eligible','後續命中可消耗蓄力',bool),damage,base,...target]},
};
function execute(props:Props,label:string,mode:EffectV3Mode,values:Record<string,string>,ledger?:Run):Display{
 const {registered,cards,selected,cardStep}=props,id=registered.canonicalId;
 const errors:Display={label,rows:[],unresolved:[],events:0,error:'操作數缺失、不合規、事件時間順序有誤，或事件帳本過大；未猜測結果。'};
 try{
  const read=(k:string)=>values[k]?.trim()||undefined;
  const num=(k:string)=>{const x=read(k);if(x===undefined)return undefined;const value=Number(x);if(!Number.isFinite(value)||value<0&&k!=='angle')throw Error('Invalid number');return value;};
  const flag=(k:string):boolean|undefined=>read(k)==='yes'?true:read(k)==='no'?false:undefined;
  const kind=(k:string):EffectV3Target['kind']=>{const x=read(k);if(x==='normal'||x==='elite'||x==='boss')return x;throw Error('Missing target type');};
  const required=(k:string)=>{const v=read(k);if(!v)throw Error('Missing value');return v;};
  const reqNum=(k:string)=>{const v=num(k);if(v===undefined)throw Error('Missing number');return v;};
  const targets=():EffectV3Target[]|undefined=>{
   if(!read('targetId')&&!read('targetKind')&&!read('distance')&&!read('alive'))return undefined;
   const alive=flag('alive');if(alive===undefined)throw Error('Missing alive');
   return [{id:required('targetId'),kind:kind('targetKind'),distance:reqNum('distance'),alive}];
  };
  const primary=()=>({targetId:required('hitId'),targetKind:kind('hitKind')});
  const out=(result:{rows:readonly Row[];unresolved:readonly {card:EffectV3CardInput;reason:string}[]},events:number,targets?:Record<string,string>):Display=>({
   label,events,targets,rows:result.rows.filter(r=>selected.has(r.slotId)),unresolved:result.unresolved.filter(x=>selected.has(x.card.slotId)).map(x=>x.reason)
  });
  const explicit=!!Object.keys(values).length;
  // Empty input is an explicit start-only scenario, not an inferred timed/cast/hurt event.
  if(has(EFFECT_HIT_IDS,id)){
   const events:EffectHitEvent[]=[start];const info:Record<string,string>={};
   if(ledger?.ledger){
    const l=ledger.ledger,hits=l.events.filter(e=>e.role==='damage'&&e.effectId===null&&e.amount!==null&&e.amount>0);
    if(hits.length>=10000)throw Error('Too many');
    for(const e of hits.slice().sort((a,b)=>a.time-b.time)){
     const targetKind=e.targetId===l.mainTargetId&&ledger.primaryBoss?'boss':'normal';
     const eventId='model:'+e.id;info[eventId]=e.targetId+'（'+(targetKind==='boss'?'首領':'一般怪')+'）';
     // Replays candidate direct hits only. No HP, RNG, prior freeze, distance,
     // armor, actual effect-origin area or exact pre-effect damage inferred.
     events.push({...at(eventId,e.time),kind:'hit',targetId:e.targetId,targetKind,eligible:true});
    }
   }else if(explicit){
    const e=at('input',reqNum('time')),p=primary(),count=num('count'),damageBeforeEffect=num('damage');
    if(id===4318&&required('event')==='kill')events.push({...e,kind:'kill',...p,frozenAtDeath:flag('frozen'),averageHit:num('average'),shatterTargets:targets()});
    else{
     const context:EffectHitEvent={...e,kind:'hit',...p,eligible:true,damageBeforeEffect,averageHit:num('average')};
     if(id===4305)Object.assign(context,{rolls:num('roll')===undefined?undefined:{4305:num('roll')},explosionTargets:targets()});
     if(id===4318)Object.assign(context,{rolls:num('roll')===undefined?undefined:{4318:num('roll')},frozenBefore:flag('frozen')});
     if(id===4367)Object.assign(context,{distance:num('hitDistance'),...(count===undefined?{}:{countersBefore:{4367:{count}}}),falconTargets:targets()?.map(t=>({...t,hp:num('targetHp')}))});
     if(id===4458){
      const composition=read('composition');
      if(composition!==undefined&&composition!=='multiplicative'&&composition!=='additive-multiplier')throw Error('Invalid composition');
      Object.assign(context,{armor:num('armor'),armorComposition:composition,...(count===undefined?{}:{countersBefore:{4458:{count,armed:flag('armed')}}})});
     }
     if(id===4472){const b=num('base'),basis=read('basis');if(b!==undefined&&basis!=='average-hit'&&basis!=='triggering-hit'&&basis!=='independent-observed-base')throw Error('Missing basis');Object.assign(context,{...(count===undefined?{}:{countersBefore:{4472:{count}}}),shockTargets:targets(),...(b===undefined?{}:{shockBase:{amount:b,basis}})});}
     events.push(context);
    }
    info.input=p.targetId+'（'+{normal:'一般怪',elite:'菁英',boss:'首領'}[p.targetKind]+'）';
   }
   return out(replayEffectHitBatch({schema:EFFECT_HIT_SCHEMA,mode,cards,events}),events.length,info);
  }
  if(has(EFFECT_V3_TIMED_IDS,id)){
   const events:TimedEffectEvent[]=[start];
   if(explicit){
    const e=at('input',reqNum('time')),target=targets(),after=num('later');
    if(id===4392){const confirmed=flag('single')===true&&target?.length===1;
     events.push({...e,kind:'turret-shot',turretIndex:reqNum('index'),basicHit:num('basic'),haste:num('haste'),
      ...(confirmed?{primaryTargetId:target[0].id,playerTargets:target,blastTargets:target.map(x=>({...x,distance:0}))}:{})});
    }
    if(id===4419){events.push({...e,kind:'shield-grant',maxHp:num('maxHp')});if(after!==undefined)events.push({...at('after',after),kind:'shield-break',grantEventId:e.id,averageHit:num('average'),targets:target});}
    if(id===4508){events.push({...e,kind:'bee-spawn'});if(after!==undefined)events.push({...at('after',after),kind:'bee-sting',spawnEventId:e.id,damageBase:num('base'),target:target?.[0]});}
    if(id===4591)events.push({...e,kind:'cone-cast',canonicalId:4591,damageBase:num('base'),targets:target?.map(x=>({...x,angleFromFacing:reqNum('angle')}))});
   }
   return out(simulateTimedEffectsV3({schema:EFFECT_V3_SCHEMA,mode,cards,events,cardStep}),events.length);
  }
  if(has(EFFECT_V3_EXTRA_TIMED_IDS,id)){
   const events:ExtraTimedEvent[]=[start];
   if(explicit){
    const e=at('input',reqNum('time')),target=targets()?.[0],after=num('later');
    if(id===27225)events.push({...e,kind:'time-rift-cast',damageBase:num('base'),targets:target?[{...target,angleFromFacing:reqNum('angle')}]:undefined});
    if(id===27306)events.push({...e,kind:'holy-ray',recent3SecDamage:num('recent'),target,strongestConfirmed:flag('strongest')});
    if(id===300145){events.push({...e,kind:'hex-apply',recent3SecDamage:num('recent'),target});
     if(after!==undefined)events.push({...at('after',after),kind:'hex-payment',applicationEventId:e.id,explicitDamage:num('payment'),target:target&&flag('paymentAlive')!==undefined?{...target,alive:flag('paymentAlive')!}:undefined});
    }
   }
   return out(simulateExtraTimedEffectsV3({schema:EFFECT_V3_SCHEMA,mode,cards,events,cardStep}),events.length);
  }
  if(has(EFFECT_DODGE_IDS,id)){
   const events:DodgeEffectEvent[]=[start];let activeKeys:string[]|undefined;
   if(explicit){
    const e=at('input',reqNum('time')),after=num('later');
    const eligibility=()=>{const value=flag('eligible');if(value===undefined)throw Error('Explicit eligibility required');return value;};
    const ready=flag('ready'),readyBefore=ready===undefined?undefined:{[id]:ready};
    const keyState=flag('key');
    if((id===4457||id===4509)&&keyState!==undefined)activeKeys=keyState?[id===4457?'b1k_spore':'b1k_hour']:[];
    if(id===4457||id===4509){
     const event=required('event');
     if(event==='rate'){const confirmed=flag('through');if(confirmed===undefined)throw Error('Explicit window required');events.push({...e,kind:'rate-window',cardId:id,duration:reqNum('duration'),activeCount:reqNum('count'),dpsBase:num('dpsBase'),statFraction:num('stat'),confirmedThroughout:confirmed});}
     else if(id===4457&&event==='hurt')events.push({...e,kind:'hurt',eligible:eligibility(),confirmedHpLoss:num('hpLoss'),eclipseStacks:num('count')});
     else if(id===4509&&event==='dodge')events.push({...e,kind:'dodge',eligible:eligibility(),activeBeeCount:num('count'),newBeeObserved:flag('summon')});
     else throw Error('Invalid event');
    }
    if(id===4510||id===4672){
     events.push({...e,kind:'dodge',eligible:eligibility(),readyBefore});
     if(after!==undefined){
      const next=at('after',after);
      if(id===4672&&required('laterKind')==='expiry'){
       const composition=read('composition');if(composition!==undefined&&composition!=='multiplicative'&&composition!=='additive-multiplier')throw Error('Invalid composition');
       events.push({...next,kind:'decoy-expire',averageHit:num('average'),fleeFraction:num('flee'),fleeComposition:composition,targets:targets()});
      }else{
       const eligible=flag('hitEligible');if(eligible===undefined)throw Error('Explicit hit eligibility required');
       events.push({...next,kind:'hit',eligible,targetId:required('hitId'),damageBeforeEffect:num('damage'),diveArmedBefore:id===4510?flag('armed'):undefined,decoyPresent:id===4672?flag('present'):undefined,copyMode:id===4672&&flag('copy')===true?'damage-fraction':undefined});
      }
     }
    }
    if(id===4516){
     const a=num('base'),basis=read('basis');if(a!==undefined&&basis!=='average-hit'&&basis!=='triggering-hit'&&basis!=='independent-observed-base')throw Error('Missing explicit basis');
     events.push({...e,kind:'dodge',eligible:eligibility(),readyBefore,rolls:num('roll')===undefined?undefined:{4516:num('roll')},bananaTargets:targets(),...(a!==undefined&&basis?{bananaBase:{amount:a,basis:basis as 'average-hit'|'triggering-hit'|'independent-observed-base'}}:{})});
    }
    if(id===4525)events.push({...e,kind:'hurt',eligible:eligibility(),readyBefore,rolls:num('roll')===undefined?undefined:{4525:num('roll')},inkTargets:targets()});
   }
   return out(replayEffectDodgeBatch({schema:EFFECT_DODGE_SCHEMA,mode,cards,events,activeKeys}),events.length);
  }
  if(has(EFFECT_V3_CAST_IMPLEMENTED,id)){
   const events:CastBatchEvent[]=[start];
   if(explicit){
    const e={...at('input',reqNum('time')),actor:'player' as const},after=num('later'),skill=read('skill'),damageBeforeEffect=num('damage');
    if(id===4131)events.push({...e,kind:'cast',skillId:required('skill'),countsForNineLives:flag('counted'),canDouble:flag('canDouble'),nineLivesCounterBefore:num('count')});
    if(id===4134)events.push({...e,kind:'basic-hit',rolls:num('roll')===undefined?undefined:{4134:num('roll')},hitDamage:damageBeforeEffect,hpBefore:num('hp'),maxHp:num('maxHp'),chainTargets:targets()});
    if(id===4980)events.push({...e,kind:'basic-hit',rolls:num('roll')===undefined?undefined:{4980:num('roll')},...(skill?{learnedSkillIds:[skill],selectedSkillId:skill}:{}),skillDamageBeforeEffect:damageBeforeEffect});
    if(id===4638){const fromEcho=flag('fromEcho');if(fromEcho===undefined)throw Error('Echo origin required');events.push({...e,kind:'double-cast',skillId:required('skill'),roll:num('roll'),skillDamageBeforeEffect:damageBeforeEffect,fromEcho});}
    if(id===4137||id===4146)events.push({...e,kind:'kill',...primary(),roll:num('roll'),averageHit:num('average'),chainTargets:targets()});
    if(id===4123){events.push({...e,kind:'move',continuousSeconds:num('moving'),tigerReady:flag('ready'),tigerQualified:flag('qualified')});
     if(after!==undefined)events.push({...at('after',after),actor:'player',kind:'hit',targetId:required('hitId'),eligibleForTiger:flag('eligible'),damageBeforeEffect,splashDamageBasis:num('base'),targets:targets()});
    }
   }
   return out(simulateEffectV3CastBatch({schema:EFFECT_V3_CAST_SCHEMA,mode,cards,events,cardStep}),events.length);
  }
  return errors;
 }catch{return errors;}
}
export function EffectV3ExtraPanel(props:Props){
 const {registered,scope,runs,isEquipped,cards}=props,id=registered.canonicalId,spec=specs[id];
 const [values,setValues]=useState<Record<string,string>>({}),[mode,setMode]=useState<EffectV3Mode>('ordinary'),[result,setResult]=useState<Display|null>(null);
 const [trace,setTrace]=useState<{ledgers:readonly (DamageLedger|undefined)[];rows:Display[]}|null>(null);
 if(!spec)return null;
 const hitBatch=has(EFFECT_HIT_IDS,id);
 if((hitBatch&&registered.registryId!==id)||has(EFFECT_DODGE_IDS,id)&&(registered.registryId!==id||registered.catalogId!==id))return <p>v3 命中參考：此英雄／特殊登記 ID 尚無可核對的命中／閃避參數，不套用普通卡公式。</p>;
 const showLedger=hitBatch&&isEquipped;
 function calculate(){
  if(spec.fields.some(f=>f.required&&!values[f.key]?.trim())){setResult({label:'條件試算',events:0,rows:[],unresolved:[],error:'請填寫標示必填的明確事件欄位。'});return;}
  setResult(execute(props,'條件試算',mode,values));
 }
 function replay(){
  const rows=[execute(props,'開場參考','ordinary',{})];
  if(showLedger)for(const run of runs)if(run.ledger)rows.push(execute(props,run.label+' · 候選直傷命中序列','ordinary',{},run));
  setTrace({rows,ledgers:runs.map(r=>r.ledger)});
 }
 return <details className="dummy-detail" data-v3-reference={id}>
  <summary>v3 參考事件處理（不計入總 DPS）</summary>
  <p>精確 ID {registered.catalogId} · Lv.{registered.level}；{scope}。<strong>此卡種有獨立參考處理，精確階級與條件仍由核心核對，未驗證遊戲實戰。</strong></p>
  <p><strong>觸發：</strong>{spec.trigger}</p>{id===4367&&<small>魔弓套裝：{cards.some(c=>c.catalogId===4365)?'有登記搭檔，精確配對由核心核對':'未見精確登記搭檔 4365'}。</small>}
  {showLedger?<p>可將當場模型正值直接命中作候選序列；本次情境假設每筆正值直接命中是一個合格的參考機會（不是已證明的遊戲判定資格）。HP、距離、機率、護甲與額外傷害基準不假設。</p>:<p>{hitBatch?'此版本未實插，不能歸屬目前命中事件。':'目前固定木樁沒有此卡所需的明確定時、受傷、閃避、普攻、擊殺、施法或移動等事件；不得從命中數推算。'}</p>}
  <button type="button" onClick={replay}>查看開場{showLedger?'與直傷候選序列':''}判定</button>
  {trace&&trace.ledgers.length===runs.length&&runs.every((r,i)=>r.ledger===trace.ledgers[i])&&trace.rows.map(x=><Show key={x.label} x={x}/>)}
  {showLedger&&runs.some(r=>!r.ledger)&&<p>尚缺公式事件帳本；先在木樁追蹤公式。未追蹤不表示未觸發。</p>}
  <details><summary>條件試算（本人、單一明確情境）</summary>
   <p>必填明確事件，選填項可留空以保留未知。範圍／連鎖欄只代表您指定的一個實際候選目標，不會發明其他敵人或機率結果。</p>
   <div className="loadout-fields dummy-fields">
    <label>場景模式<select value={mode} onChange={e=>{setMode(e.target.value as EffectV3Mode);setResult(null);}}>{([['ordinary','一般 PVE'],['pvp','PVP'],['guild-war','公會戰'],['battlefield','戰場'],['world-boss','世界首領']] as const).map(([v,label])=><option key={v} value={v}>{label}</option>)}</select></label>
    {spec.fields.map(f=><label key={f.key}>{f.label}{f.required?'＊':''}{f.kind==='select'?<select value={values[f.key]??''} onChange={e=>{setValues(old=>({...old,[f.key]:e.target.value}));setResult(null);}}><option value="">未提供</option>{f.options?.map(([v,label])=><option key={v} value={v}>{label}</option>)}</select>:<input type={f.kind} inputMode={f.kind==='number'?'decimal':undefined} min={f.min} max={f.max} step="any" placeholder="未提供" value={values[f.key]??''} onChange={e=>{setValues(old=>({...old,[f.key]:e.target.value}));setResult(null);}}/>}</label>)}
   </div><button type="button" onClick={calculate}>計算明確條件</button>{result&&<Show x={result}/>}
  </details>
 </details>;
}
