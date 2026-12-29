import {useEffect,useMemo,useState} from 'react';
import type {CardOption} from './card-loadout';
import {resolveEffectV3Card} from './effect-v3-event-contract';
import {cardAbilityLevel} from './raid-difficulties';
import {INDEPENDENT_ADDITIONS_EXTENDED_IDS,independentAdditionalDamage,extendedIndependentAdditionalDamage,type IndependentAdditionManifest,type IndependentAdditionResult,type ExtendedIndependentAdditionResult} from './independent-additional-damage';
import {explicitAdditionEvent,explicitExtendedAdditionEvent,isolatedAdditionManifest,extendedIsolatedAdditionManifest,legalExtendedAdditionVersions,selectedExtendedAdditionCards,type ExtendedAdditionCardId,type ExtendedAdditionEvent,type AdditionDraft} from './independent-addition-form';
type Props={options:readonly CardOption[];equipped:readonly CardOption[];cardStep:number};
type Event=ExtendedAdditionEvent;
const titles:Record<ExtendedAdditionCardId,string>={4144:'首次復活爆發',4318:'冰凍擊殺碎冰',4994:'普通怪爆竹',4372:'水漫金山獨立爆發'};
const fmt=(v:number|null)=>v===null?'未知':v.toLocaleString('zh-TW',{maximumFractionDigits:6});
const reason=(r:string)=>{
 const rows:[RegExp,string][]=[
  [/Overlapping revival immunity/,'首次復活免疫與低血量護盾／判定存在重疊，保護先後未知，拒絕整批小計。'],
  [/Explicit HP check|protection resolution/i,'血量、冷卻、效果中心、獨立追加或保護競合未完整核對。'],
  [/Overlapping positive/,'同一事件／時間與同一目標存在重疊傷害，先後和回饋未知，拒絕整批合計。'],
  [/Missing.*basis|mismatched.*basis/i,'共同基準缺失或配置身分不一致。'],
  [/out-of-window|duplicated|Invalid.*event/i,'事件重複、未確認或超出測試時間。'],
  [/unregistered|alias|duplicate|ambiguous card|registration/i,'卡片版本、重複或身分無法核對。'],
  [/Required effect operation unresolved|Missing explicit handler/i,'必要觸發操作數尚未確認。'],
  [/Kill origin|Large firecracker|first revival/i,'擊殺來源或復活條件不符本入口。'],
  [/undeclared|unequipped|Missing relevant/i,'事件條件與所選隔離卡片不符。'],
 ];
 return rows.find(([pattern])=>pattern.test(r))?.[1]??'條件無法完整核對，未計算小計。';
};
export default function IndependentAdditionPanel({options,equipped,cardStep}:Props){
 const versions=useMemo(()=>Object.fromEntries(INDEPENDENT_ADDITIONS_EXTENDED_IDS.map(id=>[id,legalExtendedAdditionVersions(options,id,cardStep)])) as Record<ExtendedAdditionCardId,readonly CardOption[]>,[options,cardStep]);
 const [selected,setSelected]=useState<Partial<Record<ExtendedAdditionCardId,string>>>({});
 const [duration,setDuration]=useState(''),[average,setAverage]=useState('');
 const [draft,setDraft]=useState<AdditionDraft>({}),[events,setEvents]=useState<Event[]>([]);
 const [confirmed,setConfirmed]=useState(false),[result,setResult]=useState<IndependentAdditionResult|ExtendedIndependentAdditionResult|null>(null),[error,setError]=useState('');
 const cards=useMemo(()=>{try{return selectedExtendedAdditionCards(options,selected,cardStep)}catch{return []}},[options,selected,cardStep]);
 const selectionIdentity=JSON.stringify(cards.map(c=>[c.catalogId,c.key]));
 useEffect(()=>{setEvents([]);setDraft({});setConfirmed(false);setResult(null);setError('');},[selectionIdentity]);
 const ids=new Set(cards.map(c=>c.catalogId)),canKill=ids.has(4318)||ids.has(4994),canRevive=ids.has(4144),useExtended=ids.has(4372);
 const healthReady=!useExtended||events.some(e=>e.kind==='health-check');
 const shieldCard=cards.find(c=>c.catalogId===4372);
 const shieldReference=shieldCard?resolveEffectV3Card({slotId:shieldCard.slotId,catalogId:shieldCard.catalogId,level:cardAbilityLevel(shieldCard.lap??6,0,shieldCard.plus,false)},cardStep):null;
 const shieldParams=shieldReference&&['hp','cd','r'].every(k=>Number.isFinite(shieldReference.params[k]))?shieldReference.params:null;
 const actualSpecial=equipped.filter(c=>c.special.length>0);
 const otherActual=actualSpecial.filter(c=>!INDEPENDENT_ADDITIONS_EXTENDED_IDS.includes(c.card.id as ExtendedAdditionCardId)||!versions[c.card.id as ExtendedAdditionCardId]?.some(v=>v.key===c.key));
 const actualMatches=actualSpecial.length===cards.length&&cards.every(c=>actualSpecial.filter(a=>a.key===c.key&&a.card.id===c.catalogId).length===1);
 const invalidate=()=>{setConfirmed(false);setResult(null);setError('')};
 const choose=(id:ExtendedAdditionCardId,key:string)=>{setSelected(old=>({...old,[id]:key}));setEvents([]);setDraft({});invalidate()};
 const draftPending=Object.values(draft).some(value=>value.trim()!=='');
 const basisReady=duration.trim()!==''&&Number.isFinite(Number(duration))&&Number(duration)>0&&Number(duration)<=7200&&average.trim()!==''&&Number.isFinite(Number(average))&&Number(average)>0&&Number(average)<=1e30;
 const update=(key:string,value:string)=>{setDraft(old=>key==='kind'?{kind:value}:({...old,[key]:value}));invalidate()};
 const field=(key:string,label:string,type:'text'|'number'='text')=><label>{label}<input aria-label={label} type={type} min={type==='number'?0:undefined} step={type==='number'?'any':undefined} value={draft[key]??''} onChange={e=>update(key,e.target.value)} placeholder="未提供"/></label>;
 const select=(key:string,label:string,opts:readonly (readonly [string,string])[])=><label>{label}<select aria-label={label} value={draft[key]??''} onChange={e=>update(key,e.target.value)}><option value="">未提供</option>{opts.map(([v,l])=><option key={v} value={v}>{l}</option>)}</select></label>;
 const yes=(key:string,label:string)=>select(key,label,[['yes','確認／是'],['no','否']]);
 const kinds=[['normal','一般怪'],['elite','精英'],['boss','首領']] as const;
 const append=()=>{
  try{
   const event=useExtended?explicitExtendedAdditionEvent(draft,cards,events.length+1):explicitAdditionEvent(draft,cards,events.length+1);
   if(events.length&&event.time<events.at(-1)!.time)throw Error('請依時間先後加入明示事件。');
   if(duration.trim()&&Number.isFinite(Number(duration))&&event.time>=Number(duration))throw Error('事件必須在測試範圍內（不含結束時點）。');
   setEvents(old=>[...old,event]);setDraft({});invalidate();
  }catch(e){setError(e instanceof Error?e.message:'事件條件不完整。')}
 };
 const calculate=()=>{
  try{
   if(useExtended)setResult(extendedIndependentAdditionalDamage(extendedIsolatedAdditionManifest(cards,duration,average,events,confirmed)));
   else {
    const legacyEvents=events.filter((e):e is IndependentAdditionManifest['events'][number]=>e.kind!=='health-check');
    if(legacyEvents.length!==events.length)throw Error('舊版三卡入口不接受低血量判定事件。');
    setResult(independentAdditionalDamage(isolatedAdditionManifest(cards,duration,average,legacyEvents,confirmed)));
   }
   setError('');
  }
  catch(e){setError(e instanceof Error?e.message:'必要欄位未核對。');setResult(null)}
 };
 return <details className="dummy-effect-entry" data-independent-addition-panel>
  <summary>進階：獨立追加傷害小計（三卡 v1／四卡 v2）</summary>
  <section className="dummy-effect-body" aria-label="獨立追加傷害小計">
   <p><strong>只限明示的隔離場景，不是目前整套配裝，不加入木樁總 DPS。</strong> 這是參考模型，不是遊戲實戰。一般 PvE、同一效果前平均命中基準、同一明示事件清單；不自動生成命中、死亡、機率、復活或冷卻。</p>
   {otherActual.length>0?<p role="status">目前配裝另有 {otherActual.length} 張其他或不符版本的特效卡，不能視為整套配裝計算。</p>:<p>目前配裝資料只供參考；此處手動選卡，不自動認定整套配置或套裝效果。</p>}
   {!actualMatches&&cards.length>0&&<p>目前隔離選卡與已讀配裝不同。只能使用下方已確認的手動隔離情境。</p>}
   <div className="loadout-fields dummy-fields">{INDEPENDENT_ADDITIONS_EXTENDED_IDS.map(id=><label key={id}>{id} · {titles[id]}<select aria-label={'隔離卡片 '+id} value={selected[id]??''} style={{maxWidth:'100%'}} onChange={e=>choose(id,e.target.value)}>
    <option value="">不使用此卡</option>{versions[id].map(c=><option key={c.key} value={c.key}>{c.name} · {c.version} · {c.key}</option>)}
   </select></label>)}</div>
   {cards.length===0&&<p>先選擇一張至四張合法普通版本的卡片。改變選卡會清除先前的事件，避免混用情境。</p>}
   {shieldParams?<p>所選 4372 圖鑑條件：HP 嚴格低於 {fmt(shieldParams.hp*100)}% · 冷卻 {fmt(shieldParams.cd)} 秒 · 半徑 {fmt(shieldParams.r)} 公尺（參考值，不自動推算當下觸發）。</p>:useExtended?<p>所選 4372 精確圖鑑係數待核。</p>:null}
   <p data-independent-mode={useExtended?'v2':'v1'}>隔離規則：{useExtended?'v2（4372 已選；需明示低血量判定／冷卻與保護條件）':'v1（三卡原參考規則，未選 4372）'}</p>
   <div className="loadout-fields dummy-fields">
    <label>測試時間（秒）<input aria-label="隔離測試時間（秒）" type="number" min="0.001" max="7200" step="any" value={duration} onChange={e=>{setDuration(e.target.value);invalidate()}} placeholder="未提供"/></label>
    <label>共用效果前平均命中（傷害）<input aria-label="共用效果前平均命中（傷害）" type="number" min="0.001" step="any" value={average} onChange={e=>{setAverage(e.target.value);invalidate()}} placeholder="未提供"/></label>
   </div>
   {cards.length>0&&<div className="dummy-box">
    <h4>新增一筆明示事件</h4>
    <p>此簡易入口只接受單一完整候選目標或已確認沒有候選。若有多個候選，請勿省略資料，此入口不提供多目標原場計算。</p>
    <div className="loadout-fields dummy-fields">
     {select('kind','事件類型',[...(canKill?[['kill','明示普通來源擊殺']] as const:[]),...(canRevive?[['revive','明示首次復活']] as const:[]),...(useExtended?[['health-check','明示 4372 血量判定']] as const:[])])}
     {field('time','事件時點（秒）','number')}
     {yes('eventConfirmed','確認明示來源事件')}
     {draft.kind==='kill'&&<>
      {field('victimId','被擊殺目標 ID')}{select('victimKind','被擊殺目標種類',kinds)}{yes('ordinaryKill','確認普通來源擊殺（非連鎖）')}
      {ids.has(4318)&&yes('frozen','死亡前是否冰凍')}
      {ids.has(4994)&&field('roll','爆竹機率擲值（0 至小於 1）','number')}
     </>}
     {draft.kind==='revive'&&yes('firstRevival','確認為首次復活')}
     {draft.kind==='health-check'&&useExtended&&<>
      {field('hpAtCheck','判定當下 HP','number')}{field('maxHp','最大 HP','number')}
      {yes('readyBefore','4372 觸發前冷卻已就緒')}
      {yes('playerOrigin','確認效果中心為角色自身')}
      {yes('independentBurst','確認大水以共用平均命中作獨立追加試算（非主傷害替代）')}
      {yes('protectionResolved','確認當下無未解析的護盾／免疫或其他保護競合')}
     </>}
     {select('targetMode','完整候選目標清單',[['single','一個候選目標'],['none','明確沒有候選目標']])}
     {draft.targetMode==='single'&&<>{field('targetId','候選目標 ID')}{select('targetKind','候選目標種類',kinds)}{field('distance','效果中心距離（公尺）','number')}{yes('alive','候選目標當下存活')}</>}
     {yes('targetListConfirmed','確認這是完整候選清單')}
    </div>
    <button type="button" disabled={events.length>=40} onClick={append}>加入明示事件</button>
    {draftPending&&<button type="button" onClick={()=>{setDraft({});invalidate()}}>清除未加入事件</button>}
   </div>}
   {events.length>0&&<>
    <h4>已明示事件（{events.length}）</h4>
    <ol>{events.map(e=><li key={e.id}>{e.id} · {fmt(e.time)} 秒 · {e.kind==='kill'?'擊殺 '+e.targetId+'（'+e.targetKind+'）':e.kind==='revive'?'首次復活':'4372 血量判定 '+fmt(e.checks['4372'].hpAtCheck)+'／'+fmt(e.checks['4372'].maxHp)+' HP · 冷卻'+(e.checks['4372'].readyBefore?'就緒':'未就緒')} · {e.targets.length?e.targets.map(t=>t.id+' '+fmt(t.distance)+' 公尺，'+(t.alive?'存活':'未存活')).join('／'):'明確無候選'}
      {'4318' in e.checks&&' · 冰凍：'+(e.checks['4318']?.frozenAtDeath?'是':'否')}{'4994' in e.checks&&' · 擲值：'+fmt(e.checks['4994']!.roll)}</li>)}</ol>
    <button type="button" onClick={()=>{setEvents(old=>old.slice(0,-1));invalidate()}}>移除最後事件</button>
    <button type="button" onClick={()=>{setEvents([]);setDraft({});invalidate()}}>清除事件</button>
   </>}
   {!healthReady&&<p>已選 4372，至少須加入一筆明示血量判定；未達門檻或未就緒也請明確輸入。</p>}
   {draftPending&&<p>尚有未加入的事件。請加入或清除此筆後再確認情境。</p>}
   <label className="dummy-check"><input type="checkbox" checked={confirmed} disabled={!cards.length||!events.length||!basisReady||!healthReady||draftPending} onChange={e=>{setConfirmed(e.target.checked);setResult(null);setError('')}}/>確認這是隔離情境的完整特效配置與明示事件，皆使用同一確認的效果前平均命中，沒有自動事件或傷害回饋</label>
   <button type="button" className="loadout-primary" disabled={!confirmed||!basisReady||!healthReady||draftPending} onClick={calculate}>計算獨立追加傷害小計</button>
   {error&&<p role="alert">{error}</p>}
   {result&&<section aria-label="獨立追加結果" data-independent-result-schema={result.schema}>
    {result.status==='rejected'?<p role="status"><strong>拒絕整批小計：</strong>{reason(result.reason)} <small>原判定：{result.reason}</small></p>:result.status==='no-positive'?<p>本次明示情境無正值追加列，並非實戰或全場 DPS 為零。</p>:<div className="dummy-dps-banner"><div><strong>獨立參考追加小計（不是 DPS）</strong><b data-independent-subtotal>{fmt(result.subtotal)}</b></div></div>}
    {result.rows.length>0&&<ul>{result.rows.map(r=><li key={r.sourceSchema+':'+r.sourceOrdinal}>{r.eventId} · {fmt(r.time)} 秒 · {r.card.catalogId} Lv.{r.card.level} · {titles[r.card.catalogId]} · {r.targetId}：{fmt(r.base)} × {fmt(r.multiplier)} = <strong>{fmt(r.amount)}</strong></li>)}</ul>}
    {result.notCounted.length>0&&<details><summary>未計入的條件／非傷害列（{result.notCounted.length}）</summary><ul>{result.notCounted.map(r=><li key={r.sourceSchema+':'+r.sourceOrdinal}>{r.eventId} · {r.cardId} · {r.kind==='shield'?'護盾容量（非傷害，未推算吸收）':r.kind} · {r.reason}</li>)}</ul></details>}
    <p>不含直接傷害、倍率共用、存活、實際戰報、每秒換算或整套配置，不寫入歷史。</p>
   </section>}
  </section>
 </details>;
}
