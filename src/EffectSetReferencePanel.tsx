import {useState} from 'react';
import {jerryStompSetReference} from './jerry-stomp-set-reference';
import {setAutoStatusText,type SetAutomaticRow} from './jerry-set-auto-audit';
import {evaluateJerrySetEffects,JERRY_SET_REFERENCE,type SetMembership,type SetMode,type SetScene,type SetOperation} from './jerry-set-model';
import {evaluateJerrySetEvent,type SetEventInput,type SetEventOperation} from './jerry-set-event-model';

import {evaluateJerrySetExtra,type SetExtraInput,type SetExtraOperation} from './jerry-set-event-extra';
const EXTRA_SET_IDS=new Set(['S1','S2','S3','S4','S10','S11']);
export const EVENT_SET_IDS=new Set(['S5','S6','S7','S8',...EXTRA_SET_IDS]);
export const STATIC_SET_IDS=new Set(['S9','S12','S13','S14','S15','S16','S17']);
const modes:Record<SetMode,string>={unknown:'未指定',expedition:'遠征／普通 PvE',raid:'副本',pvp:'PVP', 'guild-war':'公會戰',battlefield:'戰場','world-boss':'世界首領'};
const stages:[string,string][]=[
 ['bd1_ma_fild','馬來亞原野・迷途之地'],['bd1_ma_buwaya','巨鱷洞窟'],['bd1_ma_turtle','烏龜島・龜宮'],['bd1_ma_hosp','邦古特醫院・沒人醒來的病房'],['bd1_ma_lake','巴科納瓦之湖・月蝕之夜'],['bd1_lava_f1','熔岩谷・灼熱的蘇克拉特沙漠'],['bd1_lava_b','熔岩谷・熔岩洞'],['bd1_marsh_f1','風暴沼澤・蛛網原野'],['bd1_marsh_b','風暴沼澤・雷雲蜂巢'],['bd1_relic_f1','聖骸遺跡・亡者的修道院'],['bd1_relic_b','聖骸遺跡・墮落女武神的地下聖堂'],['bd1_phant_f1','幽冥幻境・停擺的鐘塔'],['bd1_phant_b','幽冥幻境・時之迴廊']];
const names:Record<string,string>={'incoming-reduction':'來傷減免','shield-grant':'護盾','stat-add':'屬性增加','hazard-cap':'環境危害上限','hazard-warning':'環境危害預警','cooldown-duration-multiplier':'冷卻時長倍率','cooldown-recovery-rate':'冷卻恢復速度','key-effect-multiplier':'鑰匙效果倍率','cosmetic-reward':'外觀獎勵','card-param-override':'指定卡片參數覆蓋','event-rule':'事件規則','spawn-ant':'召喚螞蟻','damage-event':'傷害事件試算','probability':'機率','form-window':'型態時間窗','damage-modifier':'傷害比例','move-modifier':'移速比例','stack-change':'層數變更','regen-hp-per-second':'每秒回血','penalty-change':'負面效果修正','max-hp-modifier':'最大生命修正','rage-window':'狂怒時間窗','mechanism-count':'機制次數'};
const fieldNames:Record<string,string>={fraction:'比例',amount:'數值',match:'適用來傷',time:'時間（秒）',cooldownSeconds:'冷卻（秒）',stat:'屬性',hazard:'危害',maxStacks:'最高層數',seconds:'秒',multiplier:'倍率',appearanceId:'外觀 ID',title:'稱號',target:'精確卡片版本',parameter:'參數',value:'參考值',trigger:'事件觸發',parameters:'條件參數',ant:'螞蟻身份',lifeSeconds:'存續（秒）',maxLive:'存活上限',intervalSeconds:'間隔（秒）',mechanism:'機制',basis:'基準傷害',damagePerTarget:'每個指定目標傷害',targetIds:'指定目標',radius:'範圍',probability:'機率',startedAt:'開始時間',endsAt:'結束時間',damageIncrease:'傷害增加',activeUntil:'有效至',from:'原層數',to:'新層數',documentedDurationSeconds:'圖鑑持續（秒）',expiresAt:'到期時間',penaltyKind:'負面種類',weaknessEndsAt:'虛弱結束時間'};
const fmt=(x:unknown):string=>x===null?'未知':typeof x==='number'?x.toLocaleString('zh-TW',{maximumFractionDigits:6}):typeof x==='object'?JSON.stringify(x):String(x);
const status={active:'條件符合／參考結果',inactive:'條件不符',unknown:'未知／待補條件','rule-only':'圖鑑規則，未執行'};
const reason=(r:string)=>r==='Documented membership threshold not reached'?'未達圖鑑成員門檻。':r==='Exact pair not equipped'?'未裝備精確雙卡。':r.includes('mode')||r.includes('Mode')?'模式適用規則待核，請勿假設生效。':r.includes('region')||r.includes('chapter')?'區域／章節條件須核對。':r.includes('not implemented')?'成員已確認；此靜態效果尚未建模。':r;
function StompSetReference({membership,mode}:{membership:SetMembership;mode:SetMode}){
 const [average,setAverage]=useState(''),[hp,setHp]=useState(''),[distances,setDistances]=useState('');
 const parsed=distances.trim()&&distances.trim()!=='—'?distances.split(/[,，]/).map(s=>s.trim()?Number(s):NaN):[];
 const ready=average.trim()!==''&&hp.trim()!==''&&distances.trim()!=='';
 const r=ready?jerryStompSetReference(membership,mode,Number(average),Number(hp),parsed):null;
 return <section aria-label="長夜寒冬單次踐踏對照"><h4>冰原踐踏範圍對照</h4>
  <p>先明示一次已觸發的冰原踐踏；主目標距離為 0，輸入其餘敵人與主目標的距離。只比同次事件，不另加進戰報。</p>
  <div className="loadout-fields dummy-fields">
   <label>平均單次傷害<input type="number" min="0" step="any" value={average} onChange={e=>setAverage(e.target.value)}/></label>
   <label>最大 HP 加成 %<input type="number" min="0" step="any" value={hp} onChange={e=>setHp(e.target.value)}/></label>
   <label>其他敵人距離（公尺，逗號分隔；無則輸入 —）<input value={distances} onChange={e=>setDistances(e.target.value)} placeholder="例如 4.5,4.5"/></label>
  </div>
  {r?.status==='known'?<div role="status"><p>單卡範圍 {fmt(r.baseRadius)} 公尺，命中 {r.baselineHits} 隻：{fmt(r.baselineDamage)}</p><p>套裝範圍 {fmt(r.setRadius)} 公尺，命中 {r.setHits} 隻：{fmt(r.setDamage)}</p><strong>同次事件傷害差：+{fmt(r.delta)}</strong><small>　不包含冰霜新星或額外觸發。僅為同版維基規則參考。</small></div>:<p role="status">{r?.reason??'請輸入明示場景。'}</p>}
 </section>
}
function Operation({op}:{op:SetOperation|SetEventOperation|SetExtraOperation}){
 return <div><strong>{names[op.kind]??op.kind}</strong>{op.kind==='damage-event'&&'repeat' in op&&<p>{op.mechanism==='enhanced-damage'?'原事件替換值，不是額外傷害。':'明確複寫／區域事件參考，不加進戰報。'}</p>}<dl className="dummy-effect-params">{Object.entries(op).filter(([k])=>k!=='kind').map(([k,v])=><div key={k}><dt>{fieldNames[k]??k}</dt><dd>{typeof v==='number'&&['fraction','probability','damageIncrease'].includes(k)?fmt(v*100)+'%':fmt(v)}</dd></div>)}</dl></div>;
}
type Values=Record<string,string>;
const eventChoices:Record<string,[SetEventInput['kind']|SetExtraInput['kind'],string][]>={S1:[['experiment-opportunity','實驗機會'],['experiment-buff','六技完成後效果']],S2:[['construct-cap','構造物上限'],['overclock-opportunity','超頻機會'],['overclock-mechanism','超頻機制參數']],S3:[['quicksand-create','流沙生成'],['storm-opportunity','沙暴機會'],['zone-tick','區域傷害'],['storm-buff','沙暴狀態']],S4:[['enhanced-damage','強化原事件'],['enhanced-repeat','強化複寫']],S10:[['nightmare-kill','夢魘擊殺／印記']],S11:[['king-repeat','王者複寫']],S5:[['ant-spawn','螞蟻召喚'],['ant-bite','螞蟻咬擊'],['ant-expiry','自然消失爆炸'],['queen-chance','蟻后機率']],S6:[['avatar-accumulation','化身累積'],['form-opportunity','化身機會'],['form-state','化身狀態'],['shadow-chain','影鏈'],['lethal-injury','致死保護']],S7:[['stack-trigger','疊層／震波'],['stack-state','現存層數']],S8:[['penalty','負面效果'],['rage-opportunity','狂怒門檻'],['rage-state','狂怒狀態']]};
function EventForm({membership,mode}:{membership:SetMembership;mode:SetMode}){
 const choices=eventChoices[membership.setId]??[];
 const [kind,setKind]=useState<SetEventInput['kind']|SetExtraInput['kind']>(choices[0]?.[0]??'ant-spawn'),[values,setValues]=useState<Values>({}),[result,setResult]=useState<ReturnType<typeof evaluateJerrySetEvent>|ReturnType<typeof evaluateJerrySetExtra>|null>(null),[error,setError]=useState('');
 const update=(k:string,v:string)=>{setValues(old=>({...old,[k]:v}));setResult(null);setError('');};
 const n=(k:string)=>values[k]?.trim()?Number(values[k]):undefined;
 const b=(k:string)=>values[k]==='yes'?true:values[k]==='no'?false:undefined;
 const field=(k:string,label:string)=><label>{label}<input type="number" min="0" step="any" value={values[k]??''} onChange={e=>update(k,e.target.value)} placeholder="未提供"/></label>;
 const str=(k:string,label:string)=><label>{label}<input value={values[k]??''} onChange={e=>update(k,e.target.value)} placeholder="未提供"/></label>;
 const select=(k:string,label:string,opts:[string,string][]) => <label>{label}<select value={values[k]??''} onChange={e=>update(k,e.target.value)}><option value="">未提供</option>{opts.map(([v,l])=><option key={v} value={v}>{l}</option>)}</select></label>;
 const yes=(k:string,label:string)=>select(k,label,[['yes','已確認'],['no','否']]);
 const basis=()=>({amount:n('basis'),targetIds:values.targets?.split(/[,，]/).map(x=>x.trim()).filter(Boolean)??[]});
 const basisFields=<>{field('basis','基準傷害')}{str('targets','已知目標 ID（逗號分隔）')}</>;
 const submit=()=>{
  try{
   if(n('time')===undefined)throw Error('必須輸入事件時點。');
   const common={setId:membership.setId,kind,time:n('time')};
   let record:Record<string,unknown>={...common};
   switch(kind){
    case 'experiment-opportunity':record={...common,lastOpportunityAt:n('previous'),observedOpportunity:b('confirmed'),selectedSkill:values.selectedSkill||undefined};break;
    case 'experiment-buff':record={...common,completedAt:n('started'),allSixConfirmed:b('confirmed')};break;
    case 'construct-cap':record={...common,category:values.category||undefined,eligibleCardMechanism:b('confirmed'),baseCap:n('count')};break;
    case 'overclock-opportunity':case 'storm-opportunity':record={...common,lastOpportunityAt:n('previous'),observedOpportunity:b('confirmed'),zoneId:values.zoneId||undefined};break;
    case 'overclock-mechanism':if(!values.parameter)throw Error('請選擇冷卻或次數參數。');record={...common,startedAt:n('started'),eligibleMiniBoss:b('confirmed'),activeCooldown:b('activeCooldown'),parameter:values.parameter,baseValue:n('amount')};break;
    case 'quicksand-create':record={...common,killId:values.killId,confirmedKill:b('confirmed'),enemyKind:values.enemyKind||undefined};break;
    case 'zone-tick':record={...common,tickId:values.eventId,zone:values.zoneId&&values.zoneKind&&n('started')!==undefined?{id:values.zoneId,kind:values.zoneKind,startedAt:n('started')}:undefined,lastTickAt:n('previous'),basis:basis()};break;
    case 'storm-buff':record={...common,startedAt:n('started')};break;
    case 'enhanced-damage':case 'enhanced-repeat':case 'king-repeat':record={...common,source:{eventId:values.eventId,cardKey:values.cardKey,originalMechanism:b('confirmed'),damage:basis()},roll:n('probability')};break;
    case 'nightmare-kill':record={...common,killId:values.killId,confirmedKill:b('confirmed'),nearby:values.targetId&&n('distance')!==undefined&&n('marks')!==undefined?[{id:values.targetId,distance:n('distance'),activeMarks:n('marks')}]:undefined,nightmareCardEquipped:b('nightmare'),markStateConfirmed:b('markState')};break;
    case 'ant-spawn':record={...common,lastSpawnAt:n('previous'),liveAnts:n('live'),antId:values.antId};break;
    case 'ant-bite':case 'ant-expiry':record={...common,ant:values.antId&&n('born')!==undefined?{id:values.antId,bornAt:n('born')}:undefined,lastBiteAt:n('previous'),basis:basis()};break;
    case 'queen-chance':record={...common,probability:n('probability')};break;
    case 'form-opportunity':record={...common,lastFormAt:n('previous'),observedOpportunity:b('confirmed')};break;
    case 'form-state':case 'shadow-chain':case 'lethal-injury':record={...common,startedAt:n('started'),demonDescentProbability:n('probability')};break;
    case 'stack-trigger':record={...common,mechanism:values.mechanism||undefined,preStacks:n('stacks'),activeStateConfirmed:b('confirmed'),sameTimeResolved:b('same'),lastAftershockAt:values.previousKnown==='yes'?null:n('previous'),basis:basis(),radius:n('radius')};break;
    case 'stack-state':record={...common,activeStacks:n('stacks'),activeStateConfirmed:b('confirmed')};break;
    case 'penalty':record={...common,penalty:values.penalty?{kind:values.penalty,amount:n('amount'),confirmedMadnessCard:b('confirmed')}:undefined};break;
    case 'rage-opportunity':record={...common,rage:n('rage'),observedThresholdCrossing:b('confirmed')};break;
    case 'rage-state':record={...common,startedAt:n('started'),probability:n('probability'),mechanismCount:n('count')};break;
   }
   setResult(EXTRA_SET_IDS.has(membership.setId)?evaluateJerrySetExtra([membership],mode,record as SetExtraInput):evaluateJerrySetEvent([membership],mode,record as SetEventInput));setError('');
  }catch(e){setResult(null);setError(e instanceof Error?e.message:'事件格式或條件不完整。');}
 };
 return <details><summary>進階事件試算（需自行確認事件，不併入 DPS）</summary>
  <p>僅計算這一個明確事件。未提供資料保持未知，不會自動生成攻擊、機率或死亡紀錄。</p>
  <div className="loadout-fields dummy-fields">
  <label>事件類型<select value={kind} onChange={e=>{setKind(e.target.value as SetEventInput['kind']|SetExtraInput['kind']);setValues({});setResult(null);setError('')}}>{choices.map(([v,l])=><option value={v} key={v}>{l}</option>)}</select></label>
  {field('time','事件時點（秒）')}
  {['experiment-opportunity','overclock-opportunity','storm-opportunity'].includes(kind)&&<>{field('previous','上次機會時點')}{yes('confirmed','此次機會已確認')}</>}
  {kind==='experiment-opportunity'&&select('selectedSkill','已確認技能',[['劍士斬擊波','劍士斬擊波'],['盜賊碎甲','盜賊碎甲'],['商人推車爆炸','商人推車爆炸'],['法師暴風雪','法師暴風雪'],['服事護盾','服事護盾'],['弓手彈跳','弓手彈跳']])}
  {kind==='experiment-buff'&&<>{field('started','完成時點')}{yes('confirmed','六技已確認完成')}</>}
  {kind==='construct-cap'&&<>{select('category','構造物類型',[['summon','召喚物'],['turret','砲塔'],['area','區域'],['other','其他']])}{yes('confirmed','確認為適用卡片機制')}{field('count','原上限')}</>}
  {kind==='overclock-mechanism'&&<>{field('started','超頻開始時點')}{yes('confirmed','確認適用小王機制')}{select('parameter','參數',[['cooldown','冷卻'],['count','次數']])}{field('amount','原參數值')}{yes('activeCooldown','冷卻已在運行')}</>}
  {kind==='quicksand-create'&&<>{str('killId','擊殺 ID')}{yes('confirmed','確認擊殺')}{select('enemyKind','敵人種類',[['normal','一般'],['elite','精英'],['boss','首領']])}</>}
  {kind==='storm-opportunity'&&str('zoneId','區域 ID')}
  {kind==='zone-tick'&&<>{str('eventId','明確事件 ID')}{str('zoneId','區域 ID')}{select('zoneKind','區域類型',[['quicksand','流沙'],['storm','沙暴']])}{field('started','生成時點')}{field('previous','上次區域傷害時點')}{basisFields}</>}
  {kind==='storm-buff'&&field('started','沙暴開始時點')}
  {['enhanced-damage','enhanced-repeat','king-repeat'].includes(kind)&&<>{str('eventId','原事件 ID')}{select('cardKey','原事件精確卡片版本',membership.exactCards.map(c=>[c.key,c.key+' · Lv.'+c.level]))}{yes('confirmed','確認是原始特效（非複寫）')}{kind!=='enhanced-damage'&&field('probability','明確機率擲值（0–1）')}{basisFields}</>}
  {kind==='nightmare-kill'&&<>{str('killId','擊殺 ID')}{yes('confirmed','確認擊殺')}{str('targetId','鄰近目標 ID（單一目標試算）')}{field('distance','目標距離（公尺）')}{field('marks','原有效印記層數')}{yes('markState','確認印記狀態')}{yes('nightmare','已裝備夢魘卡')}</>}

  {kind==='ant-spawn'&&<>{field('previous','上次召喚時點')}{field('live','現存螞蟻數')}{str('antId','新螞蟻 ID')}</>}
  {(kind==='ant-bite'||kind==='ant-expiry')&&<>{str('antId','螞蟻 ID')}{field('born','出生時點')}{kind==='ant-bite'&&field('previous','上次咬擊時點')}{basisFields}</>}
  {kind==='queen-chance'&&field('probability','原機率（0–1）')}
  {kind==='form-opportunity'&&<>{field('previous','前次化身時點')}{yes('confirmed','確認化身機會')}</>}
  {['form-state','shadow-chain','lethal-injury','rage-state'].includes(kind)&&field('started','已知開始時點')}
  {(kind==='form-state'||kind==='rage-state')&&field('probability','原機率（0–1）')}
  {kind==='rage-state'&&field('count','原機制次數')}
  {(kind==='stack-state'||kind==='stack-trigger')&&<>{field('stacks','當前已生效層數')}{yes('confirmed','實際層數狀態已確認')}</>}
  {kind==='stack-trigger'&&<>{select('mechanism','觸發機制',[['stomp','踐踏'],['earthquake','地震'],['retaliation','反擊'],['other','其他']])}{yes('same','同時事件先後已確認')}{yes('previousKnown','確認從未觸發震波')}{values.previousKnown!=='yes'&&field('previous','最近震波時點')}{field('radius','原範圍')}{basisFields}</>}
  {kind==='penalty'&&<>{select('penalty','負面種類',[['hp-cost','生命消耗'],['damage-reduction','傷害降低'],['move-reduction','移速降低'],['duration','時間'],['other','其他']])}{field('amount','原負面效果數值')}{yes('confirmed','確認來自狂亂卡')}</>}
  {kind==='rage-opportunity'&&<>{field('rage','狂怒值')}{yes('confirmed','門檻跨越已確認')}</>}
  </div><button type="button" onClick={submit}>計算明確套裝事件</button>
  {error&&<p role="alert">{error}</p>}{result?.map((r,i)=><div key={i}><strong>{status[r.status]}</strong><p>{reason(r.reason)}</p>{r.operation&&<Operation op={r.operation}/>}</div>)}
 </details>;
}
export function EffectSetReferencePanel({membership,autoMode='unknown',automatic}:{membership:SetMembership;autoMode?:SetMode;automatic?:SetAutomaticRow}){
 const [modeChoice,setModeChoice]=useState<SetMode|'follow'>('follow'),[stage,setStage]=useState(''),[values,setValues]=useState<Values>({});
 const n=(k:string)=>values[k]?.trim()?Number(values[k]):undefined;
 const update=(k:string,v:string)=>setValues(old=>({...old,[k]:v}));
 const field=(k:string,label:string)=><label>{label}<input type="number" min="0" step="any" value={values[k]??''} onChange={e=>update(k,e.target.value)} placeholder="未提供"/></label>;
 const yn=(k:string,label:string)=><label>{label}<select value={values[k]??''} onChange={e=>update(k,e.target.value)}><option value="">未提供</option><option value="yes">是</option><option value="no">否</option></select></label>;
 const mode=modeChoice==='follow'?autoMode:modeChoice;
 const s=membership.setId, scene:SetScene={mode,...(stage&&stage!=='chapter60'?{stageId:stage}:{}),...(stage?{chapter:60}:{}),stationarySeconds:n('stationary'),playerHpFraction:n('hp'),maxHp:n('maxHp'),inTimeStop:values.stop==='yes'?true:values.stop==='no'?false:undefined,...(n('hurt')!==undefined?{event:{kind:'hurt',time:n('hurt')!,incomingDamage:n('incoming'),lastShieldAt:values.shieldNever==='yes'?null:n('shieldAt')}}:{})};
 // Unknown stage is deliberately not interpreted as any other known chapter.
 let rows:ReturnType<typeof evaluateJerrySetEffects>=[],error='';
 try{rows=evaluateJerrySetEffects([membership],scene);}catch{error='場景參數超出合法範圍，未計算。';}
 return <div aria-label={membership.name+'套裝參考'}>
  <p><strong>成員門檻：</strong>{membership.activatedTiers.length?membership.activatedTiers.join('／')+' 已達成':'未達成'}{membership.missingRequiredTiers.length?'；缺指定必要卡：'+membership.missingRequiredTiers.join('／')+' 門檻':''}</p>
  {membership.exactCards.length>0&&<ul>{membership.exactCards.map(c=><li key={c.key}>#{c.cardId} · {c.key} · Lv.{c.level} · {c.copies} 張（重複成員僅計一次）</li>)}</ul>}
  {membership.regionalPairs.length>0&&<p>區域配對：{membership.regionalPairs.map(p=>p.join('＋')).join('／')}</p>}
  {automatic&&membership.activatedTiers.length>0&&<section aria-label="自動套裝條件核對" style={{overflowWrap:'anywhere'}}>
   <h4>自動套裝條件核對：{setAutoStatusText[automatic.status]}</h4>
   <p>目前木樁場景：{modes[autoMode]}。只依實際配置及選定模式核對靜態門檻；不推定實戰觸發。</p>
   {automatic.effects.filter(r=>r.status==='active'&&r.operation).map((r,i)=><div key={i}><p>圖鑑靜態參考 · {r.tier} 門檻</p><Operation op={r.operation!}/></div>)}
   {automatic.effects.some(r=>r.status==='unknown'||r.status==='rule-only')&&<p>尚缺場景／機制或精確操作數。此部分保持未知；不以零傷害表示。</p>}
   <small>不修改角色面板，也不將獨立參考再次加入戰報。</small>
  </section>}
  <details><summary>套裝條件與參考計算</summary>
   <p>HANS 圖鑑 {JERRY_SET_REFERENCE.version} 參考規則，未證實 Jerry 實戰一致；不改變裝備或木樁傷害。</p>
   {membership.kind==='group'&&<p className="loadout-effects" data-set-source-era={Number(s.slice(1))<=8?'early':'later'}>{Number(s.slice(1))<=8?'0.28.30 公告已有此組，0.28.35 快照文字一致；完整 0.28.31 實際機制未核，不自動套入現行傷害。':'本庫 0.33.2 快照首次收錄此組；整檔 0.28.40 標示不代表 JERRY 0.28.31 已生效。此為後期無際圖鑑參考。'}</p>}
   {!membership.activatedTiers.length&&<p>目前未達成員門檻。可先查看適用條件及輸入欄位，不會產生有效套裝結果。</p>}
   {EVENT_SET_IDS.has(s)&&<p>可明示事件：{(eventChoices[s]??[]).map(([,label])=>label).join('、')}。未提供條件保持未知；不自動生成事件。</p>}
   <div className="loadout-fields dummy-fields">
    <label>參考模式<select aria-label="參考模式" value={modeChoice} onChange={e=>setModeChoice(e.target.value as SetMode|'follow')}><option value="follow">跟隨木樁場景（{modes[autoMode]}）</option>{Object.entries(modes).map(([v,l])=><option key={v} value={v}>{l}</option>)}</select></label>
    {['S12','S13','S14','S15','S16','S17'].includes(s)&&<label>場景<select value={stage} onChange={e=>setStage(e.target.value)}><option value="">未指定</option><option value="chapter60">無際篇章（區域未知）</option>{stages.map(([v,l])=><option value={v} key={v}>{l} · {v}</option>)}</select></label>}
    {s==='S9'&&<>{field('stationary','靜止秒數')}{field('maxHp','最大 HP')}{field('hurt','受擊時點（秒）')}{field('incoming','明確來傷')}{yn('shieldNever','確認未觸發過護盾')}{values.shieldNever!=='yes'&&field('shieldAt','前次護盾時點')}</>}
    {s==='K4991'&&field('hp','目前生命比例（0–1）')}
    {s==='S15'&&yn('stop','在時間停止區域')}
   </div>
   {error&&<p role="alert">{error}</p>}
   {rows.map((r,i)=><div key={i}><strong>{status[r.status]} {r.tier==null?'':'· '+r.tier+' 門檻'}</strong><p>{EVENT_SET_IDS.has(s)&&r.status==='unknown'?'已提供獨立事件參考模型，請於下方指定事件。':reason(r.reason)}</p>{r.operation&&<Operation op={r.operation}/>}</div>)}
   {s==='K4996'&&<StompSetReference key={mode+':'+membership.exactCards.map(c=>c.key+'×'+c.copies).join('|')} membership={membership} mode={mode}/>}
   {EVENT_SET_IDS.has(s)&&<EventForm key={mode+':'+membership.exactCards.map(c=>c.key+'×'+c.copies).join('|')} membership={membership} mode={mode}/>}
  </details>
 </div>;
}
