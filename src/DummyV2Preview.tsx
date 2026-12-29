import {excludedEffects,sourceStatus} from './dummy-v2-status';
import {DummyV2Diagnostics} from './DummyV2Diagnostics';
import {DummyV2Compare} from './DummyV2Compare';
import type {V2CompareConfig} from './dummy-v2-candidates';
import {useState} from 'react';
import type {CardOption} from './card-loadout';
import type {V2Scene} from './dummy-v2-scene';
import {dummyCardAbility,previewDummyV2} from './dummy-v2-engine';
import {sourceNames} from './dummy-v2-labels';
import {dummyModelEvidence} from './dummy-model-evidence';
import {wrapDummyV2,type RecordedModelDps} from './historical-dps';

const fields={
 playerHp:'角色固定血量 %',primaryHp:'主目標固定血量 %',playerMaxHp:'角色最大 HP',
 rawGearCardFlee:'裝備與卡片原始迴避 %',hurtGap:'受擊間隔（秒）',incomingDamage:'每次受到的傷害',jerrySignature:'Jerry 倍率',
};
type Field=keyof typeof fields;
type Props={
 base:Omit<V2Scene,Exclude<Field,'jerrySignature'>|'catalogIds'|'abilities'|'unmodeledCards'>;
 cards:CardOption[];cardStep:number;measured:string;panelHp?:number;reference:number;compareConfig?:V2CompareConfig;
 selected:Readonly<Record<string,string>>;saveSnapshot?:(dps:RecordedModelDps)=>boolean;
};
const format=(n:number)=>n>0&&n<.01?n.toExponential(3):n.toLocaleString('zh-TW',{maximumFractionDigits:2});

export default function DummyV2Preview({base,cards,cardStep,measured,panelHp,reference,selected,saveSnapshot,compareConfig}:Props){
 const [values,setValues]=useState<Record<Field,string>>({playerHp:'',primaryHp:'',playerMaxHp:'',rawGearCardFlee:'',hurtGap:'',incomingDamage:'',jerrySignature:''});
 const [confirmed,setConfirmed]=useState(false);
 const [error,setError]=useState('');
 const [captureNotice,setCaptureNotice]=useState('');
 const [generation,setGeneration]=useState(0);
 const [pair,setPair]=useState<ReturnType<typeof previewDummyV2>>();
 const resolved=cards.map(card=>({card,ability:dummyCardAbility(card,cardStep)}));
 const abilities=resolved.flatMap(({ability})=>ability&&typeof ability.hero==='boolean'?[{...ability,hero:ability.hero}]:[]);
 const excluded=resolved.filter(({card,ability})=>card.special.length&&!ability)
  .map(({card})=>({name:card.name,...excludedEffects(card.card.id%cardStep,card.special)}));
 const unmodeledCards=excluded.map(c=>c.name);
 const unknown=excluded.filter(c=>c.unknown).map(c=>c.name);
 const support=excluded.filter(c=>c.support).map(c=>c.name);
 const keys=Object.keys(fields) as Field[];
 const missing=keys.filter(k=>!values[k].trim()||!Number.isFinite(Number(values[k])));
 function calculate(){
  setPair(undefined);setCaptureNotice('');
  if(missing.length||!confirmed)return;
  const {playerHp,primaryHp,playerMaxHp,rawGearCardFlee,hurtGap,incomingDamage,jerrySignature}=values;
  if(+playerHp<0||+playerHp>100||+primaryHp<0||+primaryHp>100||+playerMaxHp<=0)return setError('血量請填 0 到 100%，最大 HP 須大於 0。');
  if(+hurtGap===0&&+incomingDamage!==0)return setError('無受擊時請將每次受到的傷害填 0。');
  if(+hurtGap<0||+hurtGap>120||+incomingDamage<0||+incomingDamage>1e30||(+hurtGap>0&&+incomingDamage===0))
   return setError('受擊間隔須為 0 到 120 秒。有受擊時請填正值傷害，零傷害的觸發方式尚未確認。');
  if(+jerrySignature<1||+jerrySignature>100)return setError('Jerry 倍率請填 1 到 100。');
  try{
   const result=previewDummyV2({...base,abilities,unmodeledCards,catalogIds:cards.map(c=>c.card.id%cardStep),
    playerHp:+playerHp,primaryHp:+primaryHp,playerMaxHp:+playerMaxHp,rawGearCardFlee:+rawGearCardFlee,
    hurtGap:+hurtGap,incomingDamage:+incomingDamage},{...values,trialId:'',measured});
   setGeneration(n=>n+1);setPair(result);setError('');
  }catch(e){
   setError(e instanceof Error&&e.message==='Too many v2 hurt events'?'受擊次數超過 14,400 次預覽上限，請增加間隔。':'場景、卡片或模型資料無法核對，未產生預覽。');
  }
 }
 return <section aria-label="v2 唯讀試算" style={{overflowWrap:'anywhere'}}>
  <p>模型比較不自動保存；可另行保存已完成且核對的 v2 歷史。上方戰報與保存按鈕仍使用 v1。伊芙莉特刷新在 v2 會把剩餘傷害重分六跳，遊戲實際規則待確認。 火山爆竹在 v2 依圖鑑分開處理彈跳及單獨打回的冷卻；併發累積的實戰結算尚未確認。</p>
  <p>{base.mode==='raid'?'團本':'一般遠征'} · {base.primaryBoss?'首領':'一般怪'} · 迴旋斬 Lv.{base.level} · {base.duration} 秒 · 每波 {base.targetsHit}／{base.targetCount} 目標 · 間隔 {base.gap} 秒 · 距離 {base.radius} 公尺</p>
  <p>暴擊率 {base.crit}% · 暴擊倍率 ×{base.critMultiplier} · 持續傷害加成 {base.dotBonus}% · HP 加成 {base.hpBonus}% · 燃燒暴擊 {base.burnCrit?'開':'關'} · 參考招牌 ×{reference}</p>
  <p>{base.direct.basis==='measured-input-estimate'?'手填單次暴擊 '+base.direct.measuredCrit+'，不再套用招牌及首領倍率。':'配裝推估，技能加成 '+base.skillBonus+'%。'}已裝備 {cards.length} 張卡，已建模特效 {abilities.length} 張。</p>
  {dummyModelEvidence(cards.map(card=>card.card.id%cardStep)).map(note=><p key={note}>{note}</p>)}
  {!!unknown.length&&<p>未建模特效（傷害未知，未計入）：{unknown.join('、')}</p>}
  {!!support.length&&<p>輔助效果（開場技能選擇，未模擬選技、不計傷害）：{support.join('、')}</p>}
  <p>下列條件只供 v2 使用，請依已知數值填寫。無受擊請將間隔與傷害填 0，未套用 Jerry 招牌請填 1。{panelHp!==undefined&&'面板估計最大 HP 為 '+panelHp+'。'}</p>
  <div className="loadout-fields dummy-fields">
   {keys.map(k=><label key={k}>{fields[k]}<input required type="number" step="any" inputMode="decimal" value={values[k]}
    onChange={e=>{setValues({...values,[k]:e.target.value});setConfirmed(false);setPair(undefined);setError('');setCaptureNotice('');}}/></label>)}
  </div>
  {missing.length>0&&<p>待填：{missing.map(k=>fields[k]).join('、')}</p>}
  <label className="dummy-check"><input type="checkbox" checked={confirmed} disabled={!!missing.length}
   onChange={e=>{setConfirmed(e.target.checked);setPair(undefined);setError('');setCaptureNotice('');}}/>我已核對本次場景與 v2 條件</label>
  <button type="button" className="loadout-primary" disabled={!confirmed||!!missing.length} onClick={calculate}>計算 v2 預覽</button>
  {error&&<p role="alert">{error}</p>}
  {pair&&<div role="status">
   <p>v2 模型推估（非遊戲實測 DPS） · {pair.engine}</p>
   <p>全場 DPS：Jerry {format(pair.jerry.allDps)}／參考 {format(pair.reference.allDps)}</p>
   <p>主目標 DPS：Jerry {format(pair.jerry.primaryDps)}／參考 {format(pair.reference.primaryDps)}</p>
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
  {pair&&compareConfig&&<DummyV2Compare key={generation+':'+compareConfig.identity} pair={pair} config={compareConfig}/>}
  {pair&&<DummyV2Diagnostics key={generation} pair={pair} controls={{...values,trialId:'',measured}}/>}
 </section>;
}
