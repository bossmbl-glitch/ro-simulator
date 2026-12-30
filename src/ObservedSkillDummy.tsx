import {CompactNumber} from './CompactNumber';
import {sharedSceneLabel,type SharedDummyScene} from './dummy-preferences';
import {useState} from 'react';
import {runObservedSkillWithAutomaticReference,type ObservedAutomaticReference} from './effect-v3-observed-reference';
import ObservedV3AutomaticReference from './ObservedV3AutomaticReference';
import type {CardOption} from './card-loadout';
import type {projectedPanel} from './loadout-attributes';
import type {SkillCatalog} from './skills';
import {localizedSkillName} from './skills';
import {runObservedSkill,runObservedSkillRun,type ObservedScene,type ObservedComparison} from './observed-skill-dummy';
import {sourceNames} from './dummy-v2-labels';
import {dummyModelEvidence} from './dummy-model-evidence';
import type {RecordedSkillLevels} from './recorded-skill-levels';
import {wrapObservedSkillHistory} from './observed-skill-history';
import type {RecordedModelDps} from './historical-dps';
import {parseObservedDps} from './observed-dps';
import {ObservedDpsComparison} from './ObservedDpsComparison';
import type {DummyModelMode} from './dummy-v2-adapter';
import type {CoverageCapture} from './DummyEffectCatalog';
import {DummyBattleReport} from './DummyBattleReport';
import {selectableDummySkills,type SkillLinkRow} from './current-dummy-skill';

type Field=Exclude<keyof ObservedScene,'primaryBoss'|'burnCrit'>;
const labels:Record<Field,string>={
 duration:'測試秒數',gap:'每波實測命中間隔（秒）',targetCount:'目標總數',targetsHit:'每波命中目標數',radius:'小怪距主目標（公尺）',
 primaryNormal:'主目標普通單次直傷',primaryCritical:'主目標暴擊單次直傷',otherNormal:'其他目標普通單次直傷',otherCritical:'其他目標暴擊單次直傷',
 crit:'原始暴擊率 %（含溢出）',critMultiplier:'面板暴擊倍率',dotBonus:'持續傷害加成 %',hpBonus:'HP 加成 %（不含 VIT）',
 hurtGap:'受擊間隔（秒）',incomingDamage:'每次受到的傷害',playerHp:'角色固定血量 %',primaryHp:'主目標固定血量 %',playerMaxHp:'角色最大 HP',rawGearCardFlee:'裝備／卡片原始迴避 %',
};
const basic:Field[]=['primaryNormal','primaryCritical','otherNormal','otherCritical','duration','gap','targetCount','targetsHit','radius'];
const advanced=(Object.keys(labels) as Field[]).filter(k=>!basic.includes(k));
const sharedFields:Field[]=['duration','targetCount','targetsHit','radius'];
type Props={embeddedAdvanced?:boolean;sharedScene?:SharedDummyScene|null;job:string;catalog:SkillCatalog|null;catalogError:boolean;skillRows:readonly SkillLinkRow[];selectedSkill:string;onSkill?:(id:string)=>void;records:RecordedSkillLevels;cards:CardOption[];cardStep:number;panel:ReturnType<typeof projectedPanel>;selected:Readonly<Record<string,string>>;saveSnapshot?:(dps:RecordedModelDps)=>boolean;modelMode:DummyModelMode;onCoverage:(c:CoverageCapture|null)=>void;equippedSlots?:readonly {slotId:string;card:CardOption}[];captureIdentity?:string};
export default function ObservedSkillDummy(props:Props){
 // Remount synchronously on any captured role/loadout/source/version change.
 // The parent must supply the complete current role/equipment identity, including
 // configurations that happen to have the same aggregate panel values.
 const key=JSON.stringify([props.sharedScene,props.captureIdentity,props.job,props.cardStep,props.selected,
  props.equippedSlots?.map(s=>[s.slotId,s.card.key]),props.cards.map(c=>c.key),
  props.panel,props.records[props.job],props.selectedSkill,props.modelMode,props.catalog?.source?.sha256,
  props.catalogError,props.skillRows]);
 return <ObservedSkillDummyCapture key={key} {...props}/>;
}
function ObservedSkillDummyCapture({embeddedAdvanced=false,sharedScene,job,records,cards,cardStep,panel,selected:slotKeys,saveSnapshot,modelMode,onCoverage,catalog,catalogError,skillRows,selectedSkill,equippedSlots,captureIdentity}:Props){
 const skill=selectedSkill;
 const [manualOpen,setManualOpen]=useState(embeddedAdvanced);
 const [comparison,setComparison]=useState<ObservedComparison>('rules');
 const [values,setValues]=useState<Record<Field,string>>({primaryNormal:'',primaryCritical:'',otherNormal:'',otherCritical:'',
  duration:'30',gap:'',targetCount:'1',targetsHit:'1',radius:'0',crit:String(panel.crit),critMultiplier:String(panel.critMult),
  dotBonus:String(panel.dot),hpBonus:String(Math.max(0,panel.hpBonus-panel.vitHpBonus)),hurtGap:'',incomingDamage:'',
  playerHp:'',primaryHp:'',playerMaxHp:panel.hp===undefined?'':String(panel.hp),rawGearCardFlee:'',
 });
 const [primaryBoss,setBoss]=useState(false),[burnCrit,setBurnCrit]=useState(false),[confirmed,setConfirmed]=useState(false);
 const [result,setResult]=useState<ReturnType<typeof runObservedSkill>|null>(null),[error,setError]=useState('');
 const [automatic,setAutomatic]=useState<readonly ObservedAutomaticReference[]|null>(null),[automaticFailed,setAutomaticFailed]=useState(false);
 function clearAutomatic(){setAutomatic(null);setAutomaticFailed(false)}
 const [single,setSingle]=useState<ReturnType<typeof runObservedSkillRun>|null>(null);
 const [actualAll,setActualAll]=useState(''),[actualPrimary,setActualPrimary]=useState('');
 const [actualConfirmed,setActualConfirmed]=useState(false),[captureNotice,setCaptureNotice]=useState('');
 function clearObservation(){setActualAll('');setActualPrimary('');setActualConfirmed(false);setCaptureNotice('')}
 const observedDps=parseObservedDps(actualAll,actualPrimary);
 const observationBlocked=observedDps===undefined||observedDps!==null&&!actualConfirmed;
 const skills=selectableDummySkills(skillRows);
 const linked=skills.find(s=>s.id===skill),selected=linked&&!linked.blocked?linked.skill:null;
 function invalidate(){setConfirmed(false);setResult(null);setSingle(null);clearAutomatic();onCoverage(null);setError('');clearObservation()}
 const controlled=sharedScene!==undefined;
 const invalidShared=controlled&&!sharedScene;
 const other=controlled?(sharedScene?.targetsHit??0)>1:Number(values.targetsHit)>1;
 const required=(Object.keys(labels) as Field[]).filter(k=>(!controlled||!sharedFields.includes(k))&&(other||!['otherNormal','otherCritical'].includes(k)));
 const missing=required.filter(k=>!values[k].trim()||!Number.isFinite(Number(values[k])));
 function calculate(){
  setResult(null);setSingle(null);clearAutomatic();onCoverage(null);setError('');clearObservation();
  if(!catalog||!selected||!confirmed||missing.length||invalidShared)return;
  const numbers=Object.fromEntries(required.map(k=>[k,Number(values[k])])) as Record<Field,number>;
  if(!other){numbers.otherNormal=0;numbers.otherCritical=0;}
  try{
   const scene:ObservedScene={...numbers,...(sharedScene?{duration:sharedScene.duration,targetCount:sharedScene.targetCount,targetsHit:sharedScene.targetsHit,radius:sharedScene.radius,primaryBoss:sharedScene.primaryBoss}:{primaryBoss}),burnCrit};
   const args=[catalog,job,skill,scene,cards,cardStep,confirmed,comparison] as const;
   const binding=!!captureIdentity&&!!equippedSlots&&equippedSlots.length===cards.length&&equippedSlots.every((slot,i)=>slot.card===cards[i]);
   const autoInput=binding?{binding:'same-current-capture-selection' as const,catalog,job,skillId:skill,scene,slots:equippedSlots!,selected:slotKeys,cardStep,confirmed,comparison}:null;
   if(modelMode==='compare'){
    let value:ReturnType<typeof runObservedSkill>|undefined;
    if(autoInput)try{const captured=runObservedSkillWithAutomaticReference(autoInput,'compare');value=captured.value;setAutomatic(captured.references)}catch{setAutomaticFailed(true)}
    else setAutomaticFailed(true);
    value??=runObservedSkill(...args);setResult(value);
    onCoverage({runs:[{key:'jerry',label:comparison==='rules'?'Jerry 現行模型':'基礎參數',report:value.old.report,primaryBoss:value.scene.primaryBoss,ledger:value.old.ledger},{key:'reference',label:comparison==='rules'?'HANS 先行參考模型':'HANS 12/29 參數',report:value.reference.report,primaryBoss:value.scene.primaryBoss,ledger:value.reference.ledger}]});
   }else{
    let value:ReturnType<typeof runObservedSkillRun>|undefined;
    if(autoInput)try{const captured=runObservedSkillWithAutomaticReference(autoInput,modelMode);value=captured.value;setAutomatic(captured.references)}catch{setAutomaticFailed(true)}
    else setAutomaticFailed(true);
    value??=runObservedSkillRun(modelMode,...args);setSingle(value);
    onCoverage({runs:[{key:modelMode,label:modelMode==='jerry'?'Jerry 現行模型':'HANS 先行參考模型',report:value.result.report,primaryBoss:value.scene.primaryBoss,ledger:value.result.ledger}]});
   }
  }
  catch(e){setError(e instanceof Error&&e.message==='Observed event limit exceeded'?'事件超過 20,000 筆，請縮短時間或降低頻率。':'資料、傷害或情境無法核對；請檢查必填、命中數、傷害及受擊條件。')}
 }
 function input(k:Field){return <label key={k}>{labels[k]}<input type="number" step="any" inputMode="decimal" value={values[k]}
  onChange={e=>{setValues(v=>({...v,[k]:e.target.value}));invalidate()}}/></label>}
 if(catalogError)return <p role="alert">技能圖鑑載入失敗，無法核對職業技能。</p>;
 if(!catalog)return <p role="status">讀取目前職業技能圖鑑…</p>;
 return <section aria-label="其他技能實測命中模型" className="dummy-observed-workspace">
  <div className="dummy-observed-settings">
  {linked?.blocked&&<p role="status">目前天賦未選此技能，不提供傷害試算。</p>}
  {selected&&<p className="dummy-selected-skill"><strong>{localizedSkillName(selected)}</strong> · Lv.1</p>}
  <details className="dummy-manual-calibration" open={manualOpen} onToggle={e=>setManualOpen(e.currentTarget.open)}>
   <summary>{embeddedAdvanced?'輸入實測命中資料':'進階：手動實測校正（選用）'}</summary>
   <p>僅供已有遊戲實測資料的玩家校正模型，非一般試算必填。</p>{controlled&&<p role="status">{sharedScene?'沿用上方戰鬥環境：'+sharedSceneLabel(sharedScene)+'。請填同玩法、同目標的實測單次傷害。':'戰鬥環境未確認，請先修正上方設定。'}</p>}
  {import.meta.env.VITE_JERRY_PRIVATE_SITE!=='1'&&<label>比較方式<select aria-label="實測模型比較方式" value={comparison} onChange={e=>{setComparison(e.target.value as ObservedComparison);invalidate()}}>
   <option value="rules">原舊／參考模型行為（同基礎參數）</option><option value="card-parameters">純卡片參數 A/B（同 v2 模型行為）</option>
  </select></label>}
  {comparison==='card-parameters'&&<p>只比較已核對的既有卡片數值與 HANS 公開 12/29 參數；兩欄使用相同參考 v2 行為及實測直傷、間隔和條件。不推定 Jerry 新規則或實戰 DPS。</p>}
  <details className="dummy-detail dummy-observed-evidence"><summary>模型範圍與來源限制</summary>
   <p>同一已登錄技能、固定直傷與間隔，使用已插卡片的既有 v2 特效模型，僅計算所選版本；同條件雙側才作比較。這不是該技能的自動傷害公式；已選天賦僅為模擬配點；不推算遊戲實際已學、技能觸發、招牌、冷卻、爆傷或傷害資格，未認證遊戲機制。試算不自動保存、不扣卡冊。可明確保存已完成且核對的角色歷史。</p>
   {dummyModelEvidence(cards.map(card=>card.card.id%cardStep)).map(note=><p key={note}>{note}</p>)}
  </details>
  <p>請填不含另外特效的單次直傷，不會由暴擊反推普通命中。若絕不暴擊，暴擊直傷可填 0；若必定暴擊，普通直傷可填 0。每波至少命中主目標。</p>
  <div className="loadout-fields dummy-fields">{basic.filter(k=>(!controlled||!sharedFields.includes(k))&&(other||!['otherNormal','otherCritical'].includes(k))).map(input)}</div>
  <details><summary>面板與受擊條件（必須核對）</summary>
   <p>已預填可讀的角色模擬面板，仍須自行核對。無受擊時請填受擊間隔、傷害皆 0。</p>
   <div className="loadout-fields dummy-fields">{advanced.map(input)}</div>
   {!controlled&&<label className="dummy-check"><input type="checkbox" checked={primaryBoss} onChange={e=>{setBoss(e.target.checked);invalidate()}}/>主目標為首領</label>}
   <label className="dummy-check"><input type="checkbox" checked={burnCrit} onChange={e=>{setBurnCrit(e.target.checked);invalidate()}}/>燃燒採用已填暴擊倍率（模型選項）</label>
  </details>
  {missing.length>0&&<p>待填：{missing.map(k=>labels[k]).join('、')}</p>}
  <label className="dummy-check"><input type="checkbox" checked={confirmed} disabled={invalidShared||!selected||!!missing.length} onChange={e=>{setConfirmed(e.target.checked);setResult(null);setSingle(null);clearAutomatic();onCoverage(null);setError('');clearObservation()}}/>確認這是同一角色、配置、技能、不含額外特效的直傷及固定情境{sharedScene&&'（'+sharedSceneLabel(sharedScene)+'）'}</label>
  <button type="button" className="loadout-primary" disabled={invalidShared||!confirmed||!selected||!!missing.length} onClick={calculate}>計算實測命中模型</button>
  {error&&<p role="alert">{error}</p>}
  </details>
  </div>
  <div className="dummy-observed-results">
   <h3>傷害結果</h3>
   {!embeddedAdvanced&&!result&&!single&&<div className="dummy-observed-empty"><strong>{!skill?'請先選擇技能':linked?.blocked?'未選此技能':manualOpen?'尚未試算':'完整 DPS 尚待補齊'}</strong>{skill&&!linked?.blocked&&<p>單次傷害估算與完整戰報分開，未確認的觸發條件不計入 DPS。</p>}<p>{manualOpen?'若已有實測直傷及場景，可選擇手動校正並計算固定命中模型。':'有實測資料時可展開進階校正。'}</p></div>}
  {(result||single)&&<ObservedV3AutomaticReference references={automatic} slots={equippedSlots??[]} failed={automaticFailed}/>}
  {result&&<div role="status">
    <p>固定命中模型推估（非遊戲實測 DPS），不是目前職業自動公式。</p>
    <p>全場 DPS：{result.comparison==='rules'?'舊模型':'基礎參數'} <CompactNumber value={result.old.allDps} smallScientific={.01}/>／{result.comparison==='rules'?'參考模型':'HANS 12/29 參數'} <CompactNumber value={result.reference.allDps} smallScientific={.01}/></p>
    <p>主目標 DPS：{result.comparison==='rules'?'舊模型':'基礎參數'} <CompactNumber value={result.old.primaryDps} smallScientific={.01}/>／{result.comparison==='rules'?'參考模型':'HANS 12/29 參數'} <CompactNumber value={result.reference.primaryDps} smallScientific={.01}/></p>
    {result.omitted.filter(r=>r.unknown).length>0&&<p>未支援（傷害未知）：{result.omitted.filter(r=>r.unknown).map(r=>r.name).join('、')}</p>}
    {result.omitted.filter(r=>r.support).length>0&&<p>輔助（未模擬）：{result.omitted.filter(r=>r.support).map(r=>r.name).join('、')}</p>}
    <details><summary>實測 DPS 與模型誤差（固定命中）</summary>
     <p>可選填同一角色、技能、配裝及場景的實測全場／主目標 DPS，只用於比較，不代入傷害公式。</p>
     <div className="loadout-fields dummy-fields">
      <label>固定命中手填實測全場 DPS<input type="number" min="0" max="1e30" step="any" value={actualAll} onChange={e=>{setActualAll(e.target.value);setActualConfirmed(false);setCaptureNotice('')}}/></label>
      <label>固定命中手填實測主目標 DPS<input type="number" min="0" max="1e30" step="any" value={actualPrimary} onChange={e=>{setActualPrimary(e.target.value);setActualConfirmed(false);setCaptureNotice('')}}/></label>
     </div>
     {observedDps===undefined&&<p role="alert">請確認有限非負數，主目標不能大於全場。</p>}
     <label className="dummy-check"><input type="checkbox" disabled={!observedDps} checked={!!observedDps&&actualConfirmed}
      onChange={e=>{setActualConfirmed(e.target.checked);setCaptureNotice('')}}/>已核對手填實測 DPS 屬於現在的固定命中場景</label>
     {observedDps&&actualConfirmed&&<ObservedDpsComparison observed={observedDps} jerry={result.old} reference={result.reference}
      jerryLabel={result.comparison==='rules'?'舊模型':'基礎參數'} referenceLabel={result.comparison==='rules'?'參考模型':'HANS 12/29 參數'}/>}
    </details>
    <button type="button" className="loadout-primary" disabled={!saveSnapshot||observationBlocked} onClick={()=>{
     if(!saveSnapshot||observationBlocked||!selected)return;
     try{
      const frozen=wrapObservedSkillHistory(result,{job,selected:slotKeys,recordedSkillLevels:records},localizedSkillName(selected),observedDps??undefined);
      setCaptureNotice(saveSnapshot(frozen)?'固定命中場景與結果已保存至角色歷史。':'無法保存固定命中歷史；原資料不變。');
     }catch{setCaptureNotice('固定命中場景與當前角色／配裝無法核對，未保存。')}
    }}>保存固定命中歷史</button>
    {!saveSnapshot&&<p>請先新增或選擇現行規則的模擬角色。</p>}
    {captureNotice&&<p role="status">{captureNotice}</p>}
    <DummyBattleReport skill={localizedSkillName(selected!)} runs={[
     {key:'jerry',label:result.comparison==='rules'?'舊模型':'基礎參數',...result.old},
     {key:'reference',label:result.comparison==='rules'?'參考模型':'HANS 12/29 參數',...result.reference}]}
     sourceLabels={sourceNames} configured={result.old.ledger.effects.filter(e=>['triggered','unknown','not-triggered'].includes(e.status)).map(e=>e.effectId)}
     unsupported={result.omitted.filter(r=>r.unknown).map(r=>r.name)} support={result.omitted.filter(r=>r.support).map(r=>r.name)}/>
  </div>}
  {single&&<div role="status">
   <p>固定命中模型推估（非遊戲實測 DPS），只計算 {single.model==='jerry'?'Jerry 現行模型':'HANS 先行參考模型'}。</p>
   <DummyBattleReport skill={localizedSkillName(selected!)} runs={[{key:single.model,label:single.model==='jerry'?'Jerry 現行模型':'HANS 先行參考模型',...single.result}]}
    sourceLabels={sourceNames} configured={single.result.ledger.effects.filter(e=>['triggered','unknown','not-triggered'].includes(e.status)).map(e=>e.effectId)}
    unsupported={single.omitted.filter(r=>r.unknown).map(r=>r.name)} support={single.omitted.filter(r=>r.support).map(r=>r.name)}/>
   <p>切換至同條件雙側比較可登記實測誤差與保存完整版本歷史。</p>
  </div>}
  </div>
 </section>;
}
