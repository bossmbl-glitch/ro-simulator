import {formatCompactNumber} from './compact-number';
import {CompactNumber} from './CompactNumber';
import {excludedEffects,sourceStatus} from './dummy-v2-status';
import {DummyV2Diagnostics} from './DummyV2Diagnostics';
import {DummyV2Compare} from './DummyV2Compare';
import type {V2CompareConfig} from './dummy-v2-candidates';
import {useEffect,useState} from 'react';
import {defaultDummyEncounter} from './dummy-default-encounter';
import type {CardOption,FitSlot} from './card-loadout';
import {automaticEffectReference} from './effect-v3-automatic-reference';
import {bindAutomaticPreviewCards} from './effect-v3-automatic-preview';
import {EffectV3AutomaticPreview,type AutomaticPreviewCapture} from './EffectV3AutomaticPreview';
import type {V2Scene,V2Run} from './dummy-v2-scene';
import type {DummyModelMode} from './dummy-v2-adapter';
import {traceDummyV2Run} from './dummy-v2-trace';
import {canonicalJson} from './version-core';
import type {DamageLedger} from './damage-event-ledger';
import type {CoverageRun,CoverageCapture} from './DummyEffectCatalog';
import {DummyBattleReport} from './DummyBattleReport';
import {dummyCardAbility,previewDummyV2,previewDummyV2Run} from './dummy-v2-engine';
import {sourceNames} from './dummy-v2-labels';
import {dummyModelEvidence} from './dummy-model-evidence';
import {setCoverage} from './dummy-card-coverage';
import {wrapDummyV2,type RecordedModelDps} from './historical-dps';
import {jerryV2AmbushCandidates} from './jerry-v2-ambush-candidate-sidecar';
import type {TalentCatalog} from './talents';
import type {ReleaseBundle} from './game-release-data';
import {latestCompatibleDummyAbility} from './latest-compatible-dummy-ability';
import {projectRollingBleedFromNativeDirect} from './rolling-bleed-preview';
import {EquippedDamageBreakdown} from './EquippedDamageBreakdown';
import {selectedTalentEventFacts} from './selected-talent-event-reference';

const fields={
 playerHp:'角色固定血量 %',primaryHp:'主目標固定血量 %',playerMaxHp:'角色最大 HP',
 rawGearCardFlee:'裝備與卡片原始迴避 %',hurtGap:'受擊間隔（秒）',incomingDamage:'每次受到的傷害',jerrySignature:'Jerry 倍率',
};
type Field=keyof typeof fields;
type Props={
 base:Omit<V2Scene,Exclude<Field,'jerrySignature'>|'catalogIds'|'abilities'|'unmodeledCards'>;
 cards:CardOption[];slots:readonly FitSlot[];cardStep:number;measured:string;panelHp?:number;rawGearCardFlee?:number;reference:number;compareConfig?:V2CompareConfig;
 latestMechanics?:ReleaseBundle;talentCatalog?:TalentCatalog|null;packedTalent?:string;
 selected:Readonly<Record<string,string>>;saveSnapshot?:(dps:RecordedModelDps)=>boolean;modelMode:DummyModelMode;onCoverage:(capture:CoverageCapture|null)=>void;
};
const format=(n:number)=>formatCompactNumber(n,{smallScientific:.01});

export default function DummyV2Preview({base,cards,slots,cardStep,measured,panelHp,rawGearCardFlee,reference,selected,saveSnapshot,compareConfig,modelMode,onCoverage,talentCatalog=null,packedTalent='',latestMechanics}:Props){
 const privateCurrent=import.meta.env.VITE_JERRY_PRIVATE_SITE==='1';
 const [values,setValues]=useState<Record<Field,string>>(()=>defaultDummyEncounter(panelHp,rawGearCardFlee));
 const [confirmed,setConfirmed]=useState(()=>!!values.playerMaxHp&&!!values.rawGearCardFlee);
 const [error,setError]=useState('');
 const [captureNotice,setCaptureNotice]=useState('');
 const [generation,setGeneration]=useState(0);
 const [pair,setPair]=useState<ReturnType<typeof previewDummyV2>>();
 const [single,setSingle]=useState<V2Run>();
 const [reportLedger,setReportLedger]=useState<((key:string)=>DamageLedger)|undefined>();
 const [automaticCapture,setAutomaticCapture]=useState<AutomaticPreviewCapture|null>(null);
 const [automaticError,setAutomaticError]=useState('');
 const [ambush,setAmbush]=useState<ReturnType<typeof jerryV2AmbushCandidates>|null>(null);
 const [bleed,setBleed]=useState<ReturnType<typeof projectRollingBleedFromNativeDirect>>(null);
 const [automaticStamp,setAutomaticStamp]=useState('');
 const liveStamp=canonicalJson([base,values,modelMode,cardStep,measured,slots.map(slot=>[slot.id,slot.current?.key??null,selected[slot.id]??null])]);
 function clearAutomatic(){setAmbush(null);setBleed(null);setReportLedger(undefined);setAutomaticCapture(null);setAutomaticError('');setAutomaticStamp('')}
 const resolved=cards.map(card=>({card,ability:import.meta.env.VITE_JERRY_PRIVATE_SITE==='1'?latestCompatibleDummyAbility(card,cardStep,latestMechanics):dummyCardAbility(card,cardStep)}));
 const abilities=resolved.flatMap(({ability})=>ability&&typeof ability.hero==='boolean'?[{...ability,hero:ability.hero}]:[]);
 const excluded=resolved.filter(({card,ability})=>card.special.length&&!ability)
  .map(({card})=>({name:card.name,...excludedEffects(card.card.id%cardStep,card.special)}));
 const incompleteSets=setCoverage(cards,cardStep).filter(set=>set.eligible.length>0).map(set=>'套裝 '+set.name+'（未完整建模）');
 const unmodeledCards=[...excluded.map(c=>c.name),...incompleteSets];
 const unknown=[...excluded.filter(c=>c.unknown).map(c=>c.name),...incompleteSets];
 const support=excluded.filter(c=>c.support).map(c=>c.name);
 const keys=Object.keys(fields) as Field[];
 const missing=keys.filter(k=>!values[k].trim()||!Number.isFinite(Number(values[k])));
 function calculate(){
  setPair(undefined);setSingle(undefined);clearAutomatic();onCoverage(null);setCaptureNotice('');
  if(missing.length||(!privateCurrent&&!confirmed))return;
  const {playerHp,primaryHp,playerMaxHp,rawGearCardFlee,hurtGap,incomingDamage,jerrySignature}=values;
  if(+playerHp<0||+playerHp>100||+primaryHp<0||+primaryHp>100||+playerMaxHp<=0)return setError('血量請填 0 到 100%，最大 HP 須大於 0。');
  if(+hurtGap===0&&+incomingDamage!==0)return setError('無受擊時請將每次受到的傷害填 0。');
  if(+hurtGap<0||+hurtGap>120||+incomingDamage<0||+incomingDamage>1e30||(+hurtGap>0&&+incomingDamage===0))
   return setError('受擊間隔須為 0 到 120 秒。有受擊時請填正值傷害，零傷害的觸發方式尚未確認。');
  if(+jerrySignature<1||+jerrySignature>100)return setError('Jerry 倍率請填 1 到 100。');
  try{
   const scene={...base,abilities,unmodeledCards,catalogIds:cards.map(c=>c.card.id%cardStep),
    playerHp:+playerHp,primaryHp:+primaryHp,playerMaxHp:+playerMaxHp,rawGearCardFlee:+rawGearCardFlee,
    hurtGap:+hurtGap,incomingDamage:+incomingDamage};
   const controls={...values,trialId:'',measured};
   const runs:{key:'jerry'|'reference';label:string;run:V2Run}[]=[];
   if(modelMode==='compare'){
    const result=previewDummyV2(scene,controls);setPair(result);
    runs.push({key:'jerry',label:'Jerry 現行模型',run:result.jerry},{key:'reference',label:'HANS 先行參考模型',run:result.reference});
   }else{
    const run=previewDummyV2Run(scene,controls,modelMode);setSingle(run);
    runs.push({key:modelMode,label:modelMode==='jerry'?'Jerry 現行模型':'HANS 先行參考模型',run});
   }
   const coverage:CoverageRun[]=runs.map(({key,label,run})=>({key,label,report:run.report,primaryBoss:run.scene.primaryBoss}));
   // The closure belongs to this calculation only. Lazily capture complete
   // trace(s), assert exact equality with the displayed frozen run, then reuse
   // the same ledger for the V3 auto reference and the effect catalog.
   const tracedRuns=new Map<'jerry'|'reference',ReturnType<typeof traceDummyV2Run>>();
   function traceFor(key:'jerry'|'reference',run:V2Run){
    const cached=tracedRuns.get(key);if(cached)return cached;
    const traced=traceDummyV2Run(scene,controls,key);
    if(canonicalJson(traced.run)!==canonicalJson(run))throw Error('Different preview');
    tracedRuns.set(key,traced);return traced;
   }
   if(import.meta.env.VITE_JERRY_PRIVATE_SITE==='1'&&packedTalent){
    const current=runs.find(r=>r.key==='jerry');
    if(current){
     try{const traced=traceFor(current.key,current.run);
     setAmbush(jerryV2AmbushCandidates({run:traced.run,ledger:traced.ledger,catalog:talentCatalog,job:base.job,packedTalent}));
     const node=selectedTalentEventFacts(talentCatalog,base.job,packedTalent,'rolling_cutter').find(x=>x.nodeId==='guillotine_cross.0.s1a3');
     if(node)setBleed(projectRollingBleedFromNativeDirect(traced.ledger,node.rank,base.dotBonus));}catch{setAmbush(null);setBleed(null);}
    }
   }
   setReportLedger(()=> (key:string)=>{
    const match=runs.find(r=>r.key===key);
    if(!match)throw Error('Unknown preview source');
    return traceFor(match.key,match.run).ledger;
   });
   onCoverage({runs:coverage,trace:()=>runs.map(({key,label,run})=>({
    key,label,report:run.report,primaryBoss:run.scene.primaryBoss,ledger:traceFor(key,run).ledger,
   }))});
   try{
    if(import.meta.env.VITE_JERRY_PRIVATE_SITE==='1'&&unknown.length)throw Error('Unmatched current card effects');
    const exactCards=bindAutomaticPreviewCards(cards,slots,selected,cardStep);
    setAutomaticCapture({cards:exactCards,read:()=>runs.map(({key,run})=>{
     const traced=traceFor(key,run);
     return automaticEffectReference({run:traced.run,ledger:traced.ledger,cards:exactCards.map(({slotId,catalogId,level})=>({slotId,catalogId,level})),binding:'same-current-capture-selection',cardStep});
    })});
   }catch{setAutomaticError('目前插槽與精確卡片版本無法核對，不產生本次 V3 自動參考。')}
   setAutomaticStamp(liveStamp);setGeneration(n=>n+1);setError('');
  }catch(e){
   setError(e instanceof Error&&e.message==='Too many v2 hurt events'?'受擊次數超過 14,400 次預覽上限，請增加間隔。':'場景、卡片或模型資料無法核對，未產生預覽。');
  }
 }
 useEffect(()=>{if(privateCurrent||confirmed)calculate()},[privateCurrent?liveStamp:'initial']);
 return <section aria-label="v2 唯讀試算" data-equipped-count={cards.length} data-supported-count={abilities.length} style={{overflowWrap:'anywhere'}}>
  {missing.length>0&&<p>待填：{missing.map(k=>fields[k]).join('、')}</p>}
  {!privateCurrent&&<label className="dummy-check"><input type="checkbox" checked={confirmed} disabled={!!missing.length}
   onChange={e=>{setConfirmed(e.target.checked);setPair(undefined);setSingle(undefined);clearAutomatic();onCoverage(null);setError('');setCaptureNotice('');}}/>確認本次試算條件</label>}
  {(!privateCurrent||error)&&<button type="button" className="loadout-primary" disabled={(!privateCurrent&&!confirmed)||!!missing.length} onClick={calculate}>重新試算傷害</button>}
  {error&&<p role="alert">{error}</p>}
  {!pair&&!single&&<div className="dummy-empty-metrics" aria-label="尚未試算結果">
   {['全場 DPS','主目標 DPS','總傷害'].map(label=><div key={label}><span>{label}</span><strong>—</strong><small>{privateCurrent?(missing.length?'缺少試算資料':error?'試算失敗':'計算中'):'尚未試算'}</small></div>)}
  </div>}
  {(pair||single)&&<DummyBattleReport key={generation} readLedger={reportLedger} skill="迴旋斬" runs={pair?[{key:'jerry',label:'Jerry 現行模型',...pair.jerry},{key:'reference',label:'HANS 先行參考模型',...pair.reference}]:
   [{key:modelMode,label:modelMode==='jerry'?'Jerry 現行模型':'HANS 先行參考模型',...single!}]} sourceLabels={sourceNames}
   configured={abilities.flatMap(a=>a.effect==='pillar'?['pillar','pillarBurn']:[a.effect])} unsupported={unknown} support={support} tableLabel="傷害來源排名"/>}
  {privateCurrent&&<EquippedDamageBreakdown equipped={cards} cardStep={cardStep} mechanics={latestMechanics} run={single}/>}
  {ambush?.status==='model-candidate'&&<section className="dummy-box" aria-label="迴旋斬伏擊試算">
    <h4>迴旋斬・伏擊</h4><p>已依本次暴擊與木樁位置計算可觸發的命中。伏擊需要再次傷害結算，以下不包含在總傷害中。</p>
    <dl className="dummy-source-summary">
     <div><dt>原技能暴擊</dt><dd>{ambush.candidateTriggers}</dd></div>
     <div><dt>伏擊候選命中</dt><dd>{ambush.candidateHits}</dd></div>
     <div><dt>伏擊傷害輸入</dt><dd><CompactNumber value={ambush.rawTotal??0}/></dd></div>
     <div><dt>首次候選時間</dt><dd>{ambush.firstCandidateTime===null?'—':ambush.firstCandidateTime.toFixed(2)+' 秒'}</dd></div>
     <div><dt>累計最終傷害</dt><dd>—</dd></div>
     <div><dt>DPS・最高一擊・占比</dt><dd>—</dd></div>
    </dl><details><summary>展開候選命中（{ambush.events.length} 筆）</summary><ul>{ambush.events.slice(0,120).map(e=><li key={e.id}>{e.time.toFixed(2)} 秒　目標 {Number(e.targetId.split(':').at(-1))+1}　傷害輸入 <CompactNumber value={e.rawOperand}/></li>)}</ul>{ambush.events.length>120&&<p>僅顯示前 120 筆；合計包含全部候選。</p>}</details>
  </section>}
  {bleed?.status==='known'&&<section className="dummy-box" aria-label="迴旋斬出血試算"><h4>迴旋斬・出血</h4><p>只看本招直擊、固定每半秒一次結算，不含其他出血及石化。以下為條件試算，不併入總傷害。</p>
     <dl className="dummy-source-summary"><div><dt>試算累計傷害</dt><dd><CompactNumber value={bleed.estimateSubtotal}/></dd></div><div><dt>試算最高一擊</dt><dd><CompactNumber value={Math.max(...bleed.rows.map(e=>e.predictedRaw))}/></dd></div><div><dt>開始造成傷害</dt><dd>{bleed.rows[0]?.time.toFixed(2)} 秒</dd></div><div><dt>出血次數</dt><dd>{bleed.rows.length}</dd></div></dl>
     <details><summary>展開出血明細</summary><ul>{bleed.rows.slice(0,120).map((e,i)=><li key={i}>{e.time.toFixed(2)} 秒　目標 {Number(e.targetId.split(':').at(-1))+1}　<CompactNumber value={e.predictedRaw}/></li>)}</ul></details>
  </section>}
  <div className="dummy-report-after-notes">
  <p className="loadout-effects">依目前配裝估算，非遊戲實測。預設角色與目標滿血、木樁不反擊；未支援的特效不計入。</p>
  <details className="dummy-detail"><summary>本次模型條件、卡片與來源說明</summary>
  <p>模型不自動保存；單側只運算所選模型，同條件雙側比較才可保存完整 v2 歷史。伊芙莉特刷新在 v2 會把剩餘傷害重分六跳，遊戲實際規則待確認。 火山爆竹在 v2 依圖鑑分開處理彈跳及單獨打回的冷卻；併發累積的實戰結算尚未確認。</p>
  <p>{base.mode==='raid'?'團本':'一般遠征'} · {base.primaryBoss?'首領':'一般怪'} · 迴旋斬 Lv.{base.level} · {base.duration} 秒 · 每波 {base.targetsHit}／{base.targetCount} 目標 · 間隔 {base.gap} 秒 · 距離 {base.radius} 公尺</p>
  <p>暴擊率 {base.crit}% · 暴擊倍率 ×{base.critMultiplier} · 持續傷害加成 {base.dotBonus}% · HP 加成 {base.hpBonus}% · 燃燒暴擊 {base.burnCrit?'開':'關'} · 參考招牌 ×{reference}</p>
  <p>{base.direct.basis==='measured-input-estimate'?'手填單次暴擊 '+base.direct.measuredCrit+'，不再套用招牌及首領倍率。':'配裝推估，技能加成 '+base.skillBonus+'%。'}</p>
  {dummyModelEvidence(cards.map(card=>card.card.id%cardStep)).map(note=><p key={note}>{note}</p>)}
  {!!unknown.length&&<p>未建模特效（傷害未知，未計入）：{unknown.join('、')}</p>}
  {!!support.length&&<p>輔助效果（開場技能選擇，未模擬選技、不計傷害）：{support.join('、')}</p>}
  </details>
  {!privateCurrent&&!confirmed&&<p>若角色缺少必要資料，可在進階條件中補充；未提供的資料不會自行猜測。</p>}
  <details className="dummy-detail"><summary>進階：戰鬥情境與資料來源</summary>
  <div className="loadout-fields dummy-fields">
   {keys.filter(k=>k!=='jerrySignature').map(k=><label key={k}>{fields[k]}<input required type="number" step="any" inputMode="decimal" value={values[k]}
    onChange={e=>{setValues({...values,[k]:e.target.value});setConfirmed(false);setPair(undefined);setSingle(undefined);clearAutomatic();onCoverage(null);setError('');setCaptureNotice('');}}/></label>)}
  </div>
  </details>
  </div>
  {single&&<div role="status"><p>傷害估算（非遊戲實測）{import.meta.env.VITE_JERRY_PRIVATE_SITE!=='1'&&(' · '+(modelMode==='jerry'?'Jerry':'HANS 先行參考'))}</p>{import.meta.env.VITE_JERRY_PRIVATE_SITE!=='1'&&<p>單側未計算另一版本；如需雙側保存、反事實或比較，請選同條件雙側比較。</p>}</div>}
  {pair&&<div role="status">
   <p>傷害估算（非遊戲實測）</p>
   <p>全場 DPS：Jerry <CompactNumber value={pair.jerry.allDps}/>／參考 <CompactNumber value={pair.reference.allDps}/></p>
   <p>主目標 DPS：Jerry <CompactNumber value={pair.jerry.primaryDps}/>／參考 <CompactNumber value={pair.reference.primaryDps}/></p>
   <button type="button" className="loadout-primary" disabled={!saveSnapshot} onClick={()=>{
    if(!saveSnapshot)return;
    try{setCaptureNotice(saveSnapshot(wrapDummyV2(pair,base.modelId,{job:base.job,selected:{...selected}},cardStep))?'v2 木樁場景及結果已保存至角色歷史。':'無法保存 v2 歷史；原資料不變。')}
    catch{setCaptureNotice('v2 場景與當前角色／配裝無法核對，未保存。')}
   }}>保存 v2 木樁歷史</button>
   {!saveSnapshot&&<p>請先新增或選擇現行規則的模擬角色。</p>}
   {captureNotice&&<p role="status">{captureNotice}</p>}
   <details><summary>來源傷害（Jerry／參考）</summary>
    <ul>{(Object.keys(pair.jerry.report) as (keyof typeof sourceNames)[]).map(k=>
     <li key={k}>{sourceNames[k]}：{sourceStatus(pair.jerry,k,format)}／{sourceStatus(pair.reference,k,format)}</li>)}</ul>
   </details>
  </div>}
  {(privateCurrent||confirmed)&&automaticStamp===liveStamp&&(pair||single)&&<EffectV3AutomaticPreview key={'auto:'+generation} capture={automaticCapture} bindingError={automaticError}/>}
  {pair&&compareConfig&&<DummyV2Compare key={generation+':'+compareConfig.identity} pair={pair} config={compareConfig}/>}
  {pair&&<DummyV2Diagnostics key={generation} pair={pair} controls={{...values,trialId:'',measured}}/>}
 </section>;
}
