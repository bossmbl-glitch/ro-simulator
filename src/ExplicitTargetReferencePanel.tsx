import {useState} from 'react';
import type {CardOption} from './card-loadout';
import {cardAbilityLevel} from './raid-difficulties';
import {EXPLICIT_TARGET_CARD_IDS,EXPLICIT_TARGET_REFERENCE_SCHEMA,replayExplicitTargets,type ExplicitTargetCardInput,type ExplicitTargetEvent,type ExplicitTargetKind,type ExplicitTargetResult,type ExplicitTargetScenario,type ExplicitTargetTrace} from './effect-explicit-target-reference';

type Slot={slotId:string;card:CardOption};
type Values=Record<string,string>;
type Target={key:number;id:string;kind:string;x:string;y:string;alive:string};
const input=(slotId:string,c:CardOption):ExplicitTargetCardInput=>({slotId,catalogId:c.card.id,level:cardAbilityLevel(c.card.raidVariant?7:c.lap??6,c.card.raidDifficulty,c.plus,!!c.card.raidVariant)});
const names:Record<ExplicitTargetKind,string>={normal:'一般',elite:'菁英',boss:'頭目'};
const status={modeled:'參考結果',eligible:'部分條件成立／未完成',unknown:'未知',excluded:'未觸發／不適用'};
const format=(n:number)=>n.toLocaleString('zh-TW',{maximumFractionDigits:6});
const num=(v:string|undefined)=>v?.trim()?Number(v):undefined;
const bool=(v:string|undefined)=>v==='yes'?true:v==='no'?false:undefined;
const ids=(v:string|undefined)=>v?.trim()?v.split(/[,，]/).map(s=>s.trim()).filter(Boolean):undefined;
const empty=(key:number):Target=>({key,id:'',kind:'',x:'',y:'',alive:''});
const reason=(message:string)=>[
 [/Complete candidate/,'需要完整候選目標清單及作用原點、幾何確認。'],
 [/activation timer/,'需要明確啟動計時就緒。'],[/Eligible candidate groups/,'只列合格候選；未確認選取，不代替玩家挑選頭目或菁英。'],
 [/Normal selected while/,'一般怪入選但另有合格頭目或菁英未選，優先規則衝突；不代選。'],
 [/outside caller-confirmed/,'所選目標不存在、死亡或超出確認範圍。'],[/exceeds registered cap/,'所選數目超過登錄上限。'],
 [/Exactly one/,'單次參考須明示一個頭目或菁英印記；未建立多印記或一般怪規則。'],
 [/4407 pair/,'4407 搭檔身分／套裝啟動須明確確認。'],[/Matching active/,'需要有效且對應的啟動事件；不生成新連結或印記。'],
 [/Caller excluded/,'本次命中明確不符合觸發。'],[/Complete live/,'需要完整當前存活目標清單。'],
 [/Explicit currently linked/,'需明示目前仍連結的目標，不推定原選取持續連結。'],
 [/New linked IDs/,'出現新連結目標，重新連結規則未知。'],[/not currently linked/,'受擊目標當前不在連結中。'],
 [/contradicts supplied/,'連結清單與當前存活狀態矛盾。'],[/No confirmed other/,'沒有其他已確認連結目標，不計單體傷害。'],
 [/Explicit proc readiness/,'冷卻是否就緒須明確確認。'],[/Explicit triggering damage/,'須提供本擊連結前傷害基準。'],
 [/Explicit marked state/,'需確認命中當下印記仍在。'],[/Explicit actual critical/,'需確認本擊是否暴擊，不推定擲值。'],
 [/Explicit actual hit basis/,'需要實際暴擊傷害、暴擊率及溢出累積／確認無累積。'],[/Confirmed carry must/,'累積必須在登錄兩秒窗內。'],
 [/Explicit confirmed complete splash/,'需確認擴散對象清單與幾何。'],[/Selected neighbor absent/,'指定鄰近目標不存在、死亡或超出確認範圍。'],
 [/Missing-neighbor return/,'缺鄰近目標的返還機制另待核，本表不計單體返還。'],
 [/Explicit actual\/scenario list/,'接受明示清單，不推定填滿上限。'],[/Mode-specific/,'該模式未建立可靠參考。'],
].find(([p])=>(p as RegExp).test(message))?.[1] as string|undefined??message;
function Trace({row}:{row:ExplicitTargetTrace}){
 const d=row.detail;
 return <li><strong>{format(row.time)} 秒 · {status[row.status]}</strong>{d.kind==='eligibility'?<><p>{reason(d.reason)}</p>{d.priorityCandidates&&<p>頭目／菁英候選：{d.priorityCandidates.join('、')||'無'}；一般候選：{d.normalCandidates?.join('、')||'無'}</p>}</>:d.kind==='selection'?<><p>指定選取：{d.targets.map(t=>t.id+'（'+names[t.kind]+' · '+format(t.distance)+' m）').join('、')}；有效至 {format(d.until)} 秒。</p>{d.mechanic==='nightmare'&&<p>雙卡套裝：{d.pairActive?'已確認啟動':'未啟動'}</p>}</>:d.kind==='modifier'?<p>印記目標 {d.targetId}：倍率 ×{format(d.factor)}；{d.base===undefined?'未提供印記前傷害，增量未知。':`基準 ${format(d.base)}、增量 ${format(d.incrementDamage!)}、效果後 ${format(d.resultDamage!)}。`}</p>:<p>{d.triggeringTargetId} → {d.targetId}：{d.mechanic==='energyLink shared hit'?'共享傷害':'暴擊擴散'} {format(d.amount)}（基準 {format(d.base)}{d.carryRaw!==undefined?` + 累積 ${format(d.carryRaw)} × ${format(d.carryFactor!)}`:''}；倍率 ×{format(d.multiplier)}{d.critFactor!==undefined?` × ${format(d.critFactor)}`:''}）</p>}</li>;
}
export function ExplicitTargetReferencePanel({card,equipped}:{card:CardOption;equipped:readonly Slot[]}){
 const id=card.card.id,matching=equipped.filter(s=>s.card.key===card.key);
 if(!EXPLICIT_TARGET_CARD_IDS.some(x=>x===id))return null;
 const cards=matching.length?equipped.map(s=>input(s.slotId,s.card)):[input('isolated',card)];
 const exact=matching.length?input(matching[0].slotId,card):cards[0];
 const identity=JSON.stringify([card.key,cards]);
 return <TargetForm key={identity} cards={cards} exact={exact} scope={matching.length?'目前精確卡片配置':'單張隔離參考（未實插，不含套裝）'}/>;
}
function TargetForm({cards,exact,scope}:{cards:ExplicitTargetCardInput[];exact:ExplicitTargetCardInput;scope:string}){
 const link=exact.catalogId!==4485;
 const [values,setValues]=useState<Values>({}),[targets,setTargets]=useState<Target[]>([empty(0)]),[nextKey,setNextKey]=useState(1);
 const [result,setResult]=useState<ExplicitTargetResult|null>(null),[notice,setNotice]=useState('');
 const clear=()=>{setResult(null);setNotice('');};
 const update=(k:string,v:string)=>{setValues(old=>({...old,[k]:v}));clear();};
 const edit=(key:number,k:keyof Omit<Target,'key'>,v:string)=>{setTargets(old=>old.map(t=>t.key===key?{...t,[k]:v}:t));clear();};
 const field=(k:string,label:string,negative=false)=><label>{label}<input aria-label={label} type="number" step="any" min={negative?undefined:0} value={values[k]??''} onChange={e=>update(k,e.target.value)} placeholder="未提供"/></label>;
 const str=(k:string,label:string)=><label>{label}<input aria-label={label} type="text" value={values[k]??''} onChange={e=>update(k,e.target.value)} placeholder="未提供"/></label>;
 const select=(k:string,label:string,options:[string,string][]) => <label>{label}<select aria-label={label} value={values[k]??''} onChange={e=>update(k,e.target.value)}><option value="">未提供／未知</option>{options.map(([v,l])=><option value={v} key={v}>{l}</option>)}</select></label>;
 const yes=(k:string,label:string)=>select(k,label,[['yes','是／已確認'],['no','否']]);
 const n=(k:string)=>num(values[k]),b=(k:string)=>bool(values[k]);
 function calculate(){
  clear();
  try{
   if(!values.mode)throw Error('未知：請明示場景。');
   if(n('activation')===undefined||n('originX')===undefined||n('originY')===undefined)throw Error('未知：啟動時間、作用原點 X/Y 尚未提供。');
   const rows=targets.filter(t=>[t.id,t.kind,t.x,t.y,t.alive].some(Boolean)).map(t=>{
    if(!t.id.trim()||!t.kind||num(t.x)===undefined||num(t.y)===undefined||bool(t.alive)===undefined)throw Error('未知：已填寫的目標須有 ID、種類、座標與存活狀態。');
    return {id:t.id.trim(),kind:t.kind as ExplicitTargetKind,x:num(t.x)!,y:num(t.y)!,alive:bool(t.alive)!};
   });
   const snapshot={complete:b('complete')===true,targets:rows};
   const selection={origin:{x:n('originX')!,y:n('originY')!},geometryConfirmed:b('geometry')===true,selectionConfirmed:b('selectConfirmed')===true,selectedIds:ids(values.selected),snapshot,readyBefore:b('activationReady')};
   const common={id:'activation',time:n('activation')!,evidence:'scenario' as const};
   const events:ExplicitTargetEvent[]=[{kind:'start',id:'start',time:0,evidence:'scenario'},link?{...common,kind:'link-select',selection}:{...common,kind:'mark-select',selection,pairActive:b('pair')}];
   let message='';
   if(b('withHit')===true){
    if(n('hitTime')===undefined||!values.hitTarget?.trim()||b('eligible')===undefined||b('sameSnapshot')!==true){
     message='命中事件未知：須明示時間、受擊目標、是否符合觸發，以及確認兩事件目標位置與存活清單相同。本次只顯示啟動判定。';
    }else{
     const hit={id:'hit',time:n('hitTime')!,evidence:'scenario' as const,activationId:'activation',targetId:values.hitTarget.trim(),eligible:b('eligible')!,snapshot,readyBefore:b('procReady')};
     if(link)events.push({...hit,kind:'link-hit',activeIds:ids(values.active),activeSelectionConfirmed:b('activeConfirmed')===true,damageBeforeLink:n('linkBasis')});
     else{
      const carry=values.carry==='none'?{kind:'none-confirmed' as const}:values.carry==='confirmed'&&n('carryRaw')!==undefined&&n('carryTime')!==undefined?{kind:'confirmed' as const,rawDamage:n('carryRaw')!,oldestTime:n('carryTime')!}:undefined;
      const crit=n('critPercent');
      if(crit!==undefined&&(crit<0||crit>100))throw Error('暴擊率需為 0–100%。');
      const splashIds=b('splashNone')===true?[]:ids(values.splash);
      events.push({...hit,kind:'mark-hit',markedBefore:b('marked'),damageBeforeMark:n('markBasis'),critical:b('critical'),critFraction:crit===undefined?undefined:crit/100,actualHitBasis:n('criticalBasis'),carry,splash:splashIds===undefined?undefined:{geometryConfirmed:b('splashGeometry')===true,selectionConfirmed:b('splashConfirmed')===true,selectedIds:splashIds,snapshot}});
     }
    }
   }
   setResult(replayExplicitTargets({schema:EXPLICIT_TARGET_REFERENCE_SCHEMA,mode:values.mode as ExplicitTargetScenario['mode'],cards:cards.filter(c=>link?c.catalogId%1_000_000===4374||c.catalogId%1_000_000===4972:[4485,4407].includes(c.catalogId%1_000_000)),events}));
   setNotice(message);
  }catch(e){setNotice(e instanceof Error?e.message:'未知：輸入條件不完整。');}
 }
 return <details className="dummy-detail" data-explicit-target-reference={exact.catalogId}>
  <summary>明示目標事件參考（{link?'能量線':'永夜／夢魘'}，不計入 DPS）</summary>
  <p>#{exact.catalogId} · 效果 Lv.{exact.level} · {scope}。此處只回放一次自行提供的啟動與可選的一次命中；不會代選頭目／菁英或產生傷害事件，不改角色、庫存及歷史。</p>
  <div className="loadout-fields dummy-fields">
   {select('mode','場景',[['ordinary','普通場景'],['pvp','PVP'],['guild-war','公會戰'],['battlefield','戰場'],['world-boss','世界首領']])}
   {field('activation','啟動時間（秒）')}{yes('activationReady','啟動計時已就緒')}{field('originX','作用原點 X（公尺）',true)}{field('originY','作用原點 Y（公尺）',true)}{yes('geometry','作用原點與幾何已確認')}
  </div>
  <h4>1. 明示候選目標（同一座標系統，最多 20 筆）</h4>
  {targets.map((t,i)=><div key={t.key} className="dummy-box"><h5>目標 {i+1}</h5><div className="loadout-fields dummy-fields">
   <label>目標 {i+1} ID<input value={t.id} onChange={e=>edit(t.key,'id',e.target.value)} placeholder="自行命名"/></label>
   <label>目標 {i+1} 種類<select aria-label={'目標 '+(i+1)+' 種類'} value={t.kind} onChange={e=>edit(t.key,'kind',e.target.value)}><option value="">未知</option>{Object.entries(names).map(([v,l])=><option key={v} value={v}>{l}</option>)}</select></label>
   {(['x','y'] as const).map(k=><label key={k}>目標 {i+1} {k.toUpperCase()}（公尺）<input type="number" step="any" value={t[k]} onChange={e=>edit(t.key,k,e.target.value)} placeholder="未提供"/></label>)}
   <label>目標 {i+1} 存活<select aria-label={'目標 '+(i+1)+' 存活'} value={t.alive} onChange={e=>edit(t.key,'alive',e.target.value)}><option value="">未知</option><option value="yes">存活</option><option value="no">死亡</option></select></label>
  </div><button type="button" onClick={()=>{setTargets(old=>old.filter(x=>x.key!==t.key));clear();}}>移除目標 {i+1}</button></div>)}
  <button type="button" disabled={targets.length>=20} onClick={()=>{setTargets(old=>[...old,empty(nextKey)]);setNextKey(k=>k+1);clear();}}>新增候選目標</button>
  <h4>2. 實際／指定選取</h4><div className="loadout-fields dummy-fields">{yes('complete','候選清單完整')}{str('selected','指定選取 ID（逗號分隔）')}{yes('selectConfirmed','明確確認選取')}{!link&&cards.some(c=>c.catalogId%1_000_000===4407)&&yes('pair','4407 套裝已啟動')}{yes('withHit','另回放一次命中')}</div>
  {b('withHit')===true&&<><h4>3. 明示命中狀態</h4><p>此最小流程僅支援啟動與命中共用同一份完整座標／生存清單；位置或存活改變時不可確認相同，命中保持未知。</p><div className="loadout-fields dummy-fields">
   {field('hitTime','命中時間（秒）')}{str('hitTarget','受擊目標 ID')}{yes('eligible','命中符合特效觸發')}{yes('sameSnapshot','命中時完整清單／座標／存活與啟動時相同')}{yes('procReady','此次特效冷卻已就緒')}
   {link?<>{str('active','當前仍連結 ID（逗號分隔）')}{yes('activeConfirmed','當前連結名單已確認')}{field('linkBasis','連結前本擊傷害')}</>:<>{yes('marked','命中之前仍有印記')}{field('markBasis','印記前傷害')}{yes('critical','本擊確實暴擊')}</>}
  </div>{!link&&b('critical')===true&&<details open><summary>進階：暴擊擴散獨立操作數</summary><div className="loadout-fields dummy-fields">
   {field('criticalBasis','實際暴擊本擊傷害（不同於印記前基準）')}{field('critPercent','暴擊率（0–100%）')}{select('carry','兩秒內原始暴擊累積',[['none','確認無累積'],['confirmed','已確認累積']])}{values.carry==='confirmed'&&<>{field('carryRaw','累積原始傷害')}{field('carryTime','最早累積時間（秒）')}</>}{yes('splashNone','確認沒有擴散目標')}{b('splashNone')!==true&&str('splash','指定擴散 ID（逗號分隔）')}{yes('splashGeometry','擴散幾何已確認')}{yes('splashConfirmed','擴散名單已確認')}
  </div></details>}</>}
  <button type="button" onClick={calculate}>計算明示目標事件</button>
  {notice&&<p role="status">{notice}</p>}
  {result&&<section aria-label="明示目標結果"><p>只讀情境參考，未經同版本遊戲實測；結果不合計，不加入木樁戰報或 DPS。</p>
   {result.unresolved.map((u,i)=><p key={i}>未知：#{u.card.catalogId} · {u.reason}</p>)}
   {!result.rows.length&&!result.unresolved.length&&<p>未知：沒有可核對的事件。</p>}
   <ol>{result.rows.map(r=><Trace key={r.ordinal} row={r}/>)}</ol>
   <details><summary>登錄來源與參數</summary>{result.cards.map(c=><div key={c.slotId}><p>#{c.catalogId} Lv.{c.level}：{c.description}</p><dl className="dummy-effect-params">{Object.entries(c.parameters).map(([k,v])=><div key={k}><dt>{k}</dt><dd>{format(v)}</dd></div>)}</dl></div>)}</details>
  </section>}
 </details>;
}
