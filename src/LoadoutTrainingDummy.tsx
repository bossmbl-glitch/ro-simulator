import {cutterRecord,cutterDirect} from './rolling-cutter';
import type {RecordedSkillLevels} from './recorded-skill-levels';
import {lazy,Suspense,useEffect,useMemo,useState} from 'react';
import {cooldownSeconds} from './combat-calculators';
import type {projectedPanel} from './loadout-attributes';
import type {CardOption,FitSlot} from './card-loadout';
import {dummyCardAbility,dummySources,type DummySource,type DummyScenario} from './loadout-training-dummy';
import {createRecordedDummyDps,freezeDummyRun,type RecordedModelDps} from './historical-dps';
import {createDummyCache} from './dummy-cache';
import {singleCardDpsDelta,withoutOneSocket} from './dummy-single-card';
import {CURRENT_MODEL} from './equipment-comparison';
import {LoadoutCardEffects} from './LoadoutCardEffects';
import {parseObservedDps} from './observed-dps';
import {ObservedDpsComparison} from './ObservedDpsComparison';
import {efficiencyPerMillion,type ascensionEfficiency} from './ascension-efficiency';
import {defaultDummyPreferences,isDummyPreferences,type DummyPreferences} from './dummy-preferences';
import {dummyModelEvidence} from './dummy-model-evidence';
import type {DummyModelMode} from './dummy-v2-adapter';
import {DummyEffectCatalog,type CoverageCapture,type EffectCatalogNavigation} from './DummyEffectCatalog';
import {EffectV3ReferencePanel} from './EffectV3ReferencePanel';
import {currentConfigCoverage} from './dummy-current-config-coverage';
import {DummyCurrentConfigCoverage} from './DummyCurrentConfigCoverage';
import {DummyBattleReport} from './DummyBattleReport';
import {excludedEffects} from './dummy-v2-status';
import './dummy-acceptance.css';
import './dummy-workbench.css';
import type {TalentCatalog} from './talents';
import type {SkillCatalog} from './skills';
import type {loadoutTalentEffects} from './loadout-talents';
import type {GearSkillBonus} from './job-skill-bonuses';
import {currentDummySkills} from './current-dummy-skill';
import {CurrentDummySkill} from './CurrentDummySkill';
import signatures from './data/hans-v0370-advanced-signatures.json';

type Panel = ReturnType<typeof projectedPanel>;
const Preview=lazy(()=>import('./DummyV2Preview'));
const TrialPreview=lazy(()=>import('./DummyV2Trial'));
const ObservedSkill=lazy(()=>import('./ObservedSkillDummy'));
const cachedDummy=createDummyCache();
type Props = {
 records:RecordedSkillLevels; previewProfile:string|null; job:string; cardStep:number; slots:FitSlot[]; options:CardOption[]; panel:Panel; skillBonus:number;
 weaponKey:string; talentCatalog:TalentCatalog|null;packedTalent:string;talentEffects:ReturnType<typeof loadoutTalentEffects>;gearSkillDamage:GearSkillBonus[];talentError:string;
 compareWeapons:()=>({cards:(CardOption|null)[];panel:Panel;skillBonus:number;active:boolean}|null)[];
 panelFor:(cards:(CardOption|null)[])=>Panel;
 ascensionInputKey:string;
 ascensionPlan:()=>{cards:(CardOption|null)[];cost:ReturnType<typeof ascensionEfficiency>};
 savedPreferences?:DummyPreferences;savePreferences?:(prefs:DummyPreferences)=>boolean;
 selected:Readonly<Record<string,string>>;saveSnapshot?:(dps:RecordedModelDps)=>boolean;
};

const labels:Record<DummySource,string> = {
 direct:'迴旋斬',ambush:'迴旋斬・伏擊',ifrit:'燃燒・伊芙莉特',
 firework:'迴旋斬・爆竹',stomp:'冰原踐踏',volley:'變異連射',
};
const rollingSignature=signatures.jobs.find(job=>job.id==='guillotine_cross')
 ?.options.flatMap(option=>option.skills).find(skill=>skill.id==='rolling_cutter');
const formatter=new Intl.NumberFormat('zh-TW',{maximumFractionDigits:2});
const compact=(number:number)=>{
 for(const [threshold,unit] of [[1e16,'京'],[1e12,'兆'],[1e8,'億'],[1e4,'萬']] as const) {
  if(Math.abs(number)>=threshold)return formatter.format(number/threshold)+' '+unit;
 }
 return formatter.format(number);
};
const signedDps=(number:number)=>number!==0&&Math.abs(number)<.005?(number>0?'+':'')+number.toExponential(2):(number>0?'+':'')+compact(number);
const numberIn=(value:string,fallback:number,min:number,max:number)=>{
 const result=value.trim()===''?fallback:Number(value);
 return Number.isFinite(result)?Math.min(max,Math.max(min,result)):fallback;
};

function DummyField({label,value,onChange,min,max,step='any',placeholder}:{
 label:string;value:string;onChange:(value:string)=>void;min:number;max:number;step?:number|'any';placeholder?:string;
}) {
 return <label>{label}<input type="number" inputMode="decimal" min={min} max={max} step={step}
  value={value} placeholder={placeholder} onChange={event=>onChange(event.target.value)}/></label>;
}

export default function LoadoutTrainingDummy({records,previewProfile,job,cardStep,slots,options,panel,skillBonus,weaponKey,compareWeapons,panelFor,selected,saveSnapshot,ascensionInputKey,ascensionPlan,savedPreferences,savePreferences,talentCatalog,packedTalent,talentEffects,gearSkillDamage,talentError}:Props) {
 const tabs=[['report','傷害戰報'],['effects','卡片特效'],['trial','試用卡片']] as const;
 type Tab=typeof tabs[number][0];
 const [tab,setTab]=useState<Tab>('report');
 const [catalogNavigation,setCatalogNavigation]=useState<EffectCatalogNavigation|undefined>();
 function openCoverageDetail(target:EffectCatalogNavigation){setCatalogNavigation(target);setTab('effects');}
 const [chosenSkill,setChosenSkill]=useState(job==='guillotine_cross'?'rolling_cutter':'');
 const [skillCatalog,setSkillCatalog]=useState<SkillCatalog|null>(null),[skillCatalogError,setSkillCatalogError]=useState(false);
 useEffect(()=>{
  const controller=new AbortController();
  fetch(import.meta.env.BASE_URL+'data/skills.json?schema=1',{signal:controller.signal,cache:'no-cache'}).then(r=>{if(!r.ok)throw Error('Skills unavailable');return r.json()})
   .then((data:SkillCatalog)=>{if(data.server!=='hans'||data.schemaVersion!==1||!Array.isArray(data.jobs)||!Array.isArray(data.skills)||!data.source?.sha256)throw Error('Invalid skill registry');setSkillCatalog(data)})
   .catch(e=>{if(e.name!=='AbortError')setSkillCatalogError(true)});
  return ()=>controller.abort();
 },[]);
 const skillLinkage=useMemo(()=>skillCatalog?currentDummySkills(skillCatalog,job,talentCatalog,packedTalent,records[job]??{},gearSkillDamage,talentEffects):null,[skillCatalog,job,talentCatalog,packedTalent,records,gearSkillDamage,talentEffects]);
 const chosenRow=skillLinkage?.rows.find(r=>r.id===chosenSkill);
 const isCutter=job==='guillotine_cross'&&chosenSkill==='rolling_cutter';
 const [modelMode,setModelMode]=useState<DummyModelMode>('jerry');
 const [coverage,setCoverage]=useState<{key:string;capture:CoverageCapture}|null>(null);
 const [traceError,setTraceError]=useState('');
 const [targetCount,setTargetCount]=useState(savedPreferences?.targetCount??defaultDummyPreferences.targetCount);
 const [targetsHit,setTargetsHit]=useState(savedPreferences?.targetsHit??defaultDummyPreferences.targetsHit);
 const [spread,setSpread]=useState(savedPreferences?.spread??defaultDummyPreferences.spread);
 const [duration,setDuration]=useState(savedPreferences?.duration??defaultDummyPreferences.duration);
 const [gap,setGap]=useState(savedPreferences?.gap??defaultDummyPreferences.gap);
 const [hurtGap,setHurtGap]=useState(savedPreferences?.hurtGap??defaultDummyPreferences.hurtGap);
 const [measured,setMeasured]=useState('');
 const [manualLevel,setLevel]=useState(savedPreferences?.level??defaultDummyPreferences.level);
 const [mode,setMode]=useState<'raid'|'expedition'>(savedPreferences?.mode??defaultDummyPreferences.mode);
 const [boss,setBoss]=useState(savedPreferences?.boss??defaultDummyPreferences.boss);
 const [signature,setSignature]=useState(savedPreferences?.signature??defaultDummyPreferences.signature);
 const [jerrySignature,setJerrySignature]=useState(savedPreferences?.jerrySignature??defaultDummyPreferences.jerrySignature);
 const [burnCrit,setBurnCrit]=useState(savedPreferences?.burnCrit??defaultDummyPreferences.burnCrit);
 const [trialId,setTrialId]=useState('');
 const [trialKey,setTrialKey]=useState('');
 const [trialQuery,setTrialQuery]=useState('');
 const [replacement,setReplacement]=useState('');
 const [ranking,setRanking]=useState<'all'|'primary'>(savedPreferences?.ranking??defaultDummyPreferences.ranking);
 const [showPreview,setShowPreview]=useState(true);
 const [showObservedSkill,setShowObservedSkill]=useState(job!=='guillotine_cross');
 const [legacyOpen,setLegacyOpen]=useState(false);
 useEffect(()=>setShowObservedSkill(job!=='guillotine_cross'),[job]);
 const [captureNotice,setCaptureNotice]=useState('');
 const [observation,setObservation]=useState<{key:string;all:string;primary:string;confirmed:boolean}|null>(null);
 const [removedSocket,setRemovedSocket]=useState('');
 const [counterfactual,setCounterfactual]=useState<{key:string;jerry:ReturnType<typeof singleCardDpsDelta>;reference:ReturnType<typeof singleCardDpsDelta>}|null>(null);
 const [counterError,setCounterError]=useState('');

 const [preferenceMessage,setPreferenceMessage]=useState('');
 const preferences:DummyPreferences={schema:1,targetCount,targetsHit,spread,duration,gap,hurtGap,level:manualLevel,mode,boss,signature,jerrySignature,burnCrit,ranking};
 const validPreferences=isDummyPreferences(preferences);
 function restorePreferences(p:DummyPreferences){
  setTargetCount(p.targetCount);setTargetsHit(p.targetsHit);setSpread(p.spread);setDuration(p.duration);setGap(p.gap);setHurtGap(p.hurtGap);
  setLevel(p.level);setMode(p.mode);setBoss(p.boss);setSignature(p.signature);setJerrySignature(p.jerrySignature);setBurnCrit(p.burnCrit);setRanking(p.ranking);
 }
 // Only explicit preference save writes draft data; ordinary trials and scene
 // edits stay transient. Restore the selected role's saved preferences.
 useEffect(()=>{restorePreferences(savedPreferences??defaultDummyPreferences);},[previewProfile,savedPreferences]);
 useEffect(()=>{setPreferenceMessage('');},[previewProfile]);

 const cardsWithEffects=useMemo(()=>{
  const byCard=new Map<string,CardOption[]>();
  for(const option of options) {
   if(!option.special.length)continue;
   const id=String(option.card.id);
   const versions=byCard.get(id)??[];
   versions.push(option);
   byCard.set(id,versions);
  }
  return [...byCard].sort(([,a],[,b])=>a[0].card.name.localeCompare(b[0].card.name,'zh-TW'));
 },[options]);
 const search=trialQuery.trim();
 const trialVersions=cardsWithEffects.find(([id])=>id===trialId)?.[1]??[];
 const trial=trialVersions.find(option=>option.key===trialKey)??trialVersions.find(option=>option.lap===6)??trialVersions[0];
 const replacementSlots=trial?slots.filter(slot=>!slot.unopened&&slot.current&&slot.type===trial.card.equipSlot):[];
 const replacementSlot=replacementSlots.find(slot=>slot.id===replacement);
 const equipped=slots.flatMap(slot=>slot.current?[slot.current]:[]);
 const trialCards=trial?[...slots.filter(slot=>slot!==replacementSlot).map(slot=>slot.current),trial]:equipped;
 const currentPanel=trial?panelFor(trialCards):panel;
 const abilityFor=(card:CardOption|null)=>card?dummyCardAbility(card,cardStep):undefined;
 const abilities=trialCards.flatMap(card=>{const ability=abilityFor(card);return ability?[ability]:[];});
 const unmodeled=[...new Map(trialCards.flatMap(card=>card?.special.length&&!abilityFor(card)?[[card.key,card] as const]:[])).values()];
 const size=Math.trunc(numberIn(targetCount,4,1,12));
 const hitsPerWave=Math.trunc(numberIn(targetsHit,size,1,size));
 const seconds=numberIn(duration,30,1,120);
 const waveGap=numberIn(gap,cooldownSeconds(4,currentPanel.haste),.1,120);
 const record=cutterRecord({modelId:previewProfile===null?null:CURRENT_MODEL,job,skill:'rolling_cutter'},records);
 const [override,setOverride]=useState(false);
 useEffect(()=>setOverride(false),[previewProfile,job,record.level]);
 const levelSource=record.level&&!override?'recorded':'manual';
 const level=levelSource==='recorded'?String(record.level):manualLevel;
 const skillLevel=Number(level);
 const validLevel=Number.isInteger(skillLevel)&&skillLevel>=1&&skillLevel<=30;
 const measuredHit=numberIn(measured,0,0,1e30);
 const directAvailable=validLevel&&isCutter&&previewProfile!==null&&!!chosenRow&&!chosenRow.blocked&&(!packedTalent||!!talentCatalog&&!skillLinkage?.problem);
 const raid=mode==='raid';
 const referenceSignature=(raid?rollingSignature?.raid:rollingSignature?.expedition)??1;
 const newSignature=signature?referenceSignature:1;
 const oldSignature=numberIn(jerrySignature,1,1,100);
 const run=(newer:boolean,stats:Panel,active:typeof abilities,bonus=skillBonus)=>{
  const {direct,baseBeforeSignature,overflow,bossFactor}=cutterDirect({modelId:CURRENT_MODEL,job,skill:'rolling_cutter',
   level:skillLevel,mode,stats,bonus,signature:newer?newSignature:oldSignature,boss,measuredHit});
  const scenario:DummyScenario={
   duration:seconds,gap:waveGap,targetCount:size,targetsHit:hitsPerWave,radius:numberIn(spread,1,0,60),
   hurtGap:numberIn(hurtGap,0,0,120),crit:stats.crit,critMultiplier:stats.critMult,dotBonus:stats.dot,
   hpBonus:Math.max(0,stats.hpBonus-stats.vitHpBonus),burnMultiplier:burnCrit?stats.critMult:1,abilities:active,newer,
   direct,
  };
  return {scenario,bossFactor,baseBeforeSignature,overflow,report:cachedDummy(scenario,CURRENT_MODEL)};
 };
 const previousRun=directAvailable&&modelMode!=='reference'?run(false,currentPanel,abilities):undefined;
 const nextRun=directAvailable&&modelMode!=='jerry'?run(true,currentPanel,abilities):undefined;
 const activeRun=previousRun??nextRun;
 const previous=previousRun?.report,next=nextRun?.report;
 const field=ranking==='all'?'damage':'primary';
 const total=(report:NonNullable<typeof next>,key:'damage'|'primary')=>dummySources.reduce((sum,source)=>sum+report[source][key],0);
 const baseline=trial&&next?run(true,panel,equipped.flatMap(card=>{const ability=abilityFor(card);return ability?[ability]:[]})).report:undefined;
 // A measurement belongs to the current encounter and role. Never transfer it
 // across a trial, changed configuration, or different character/weapon.
 const observationKey=previousRun&&nextRun&&!trialId&&previewProfile!==null?JSON.stringify([previewProfile,weaponKey,job,cardStep,
  duration,targetCount,targetsHit,spread,gap,hurtGap,level,levelSource,mode,boss,signature,jerrySignature,burnCrit,measured,
  previousRun.scenario,oldSignature,newSignature,unmodeled.map(card=>card.key)]):'';
 useEffect(()=>{setObservation(prior=>prior?.key===observationKey?prior:null);},[observationKey]);
 const observed=observation?.key===observationKey?observation:null;
 const parsedObserved=parseObservedDps(observed?.all??'',observed?.primary??'');
 const observationBlocked=parsedObserved===undefined||parsedObserved!==null&&!observed?.confirmed;
 function updateObservation(field:'all'|'primary',value:string){
  if(!observationKey)return;
  setObservation({...{key:observationKey,all:observed?.all??'',primary:observed?.primary??'',confirmed:false},[field]:value});
 }

 // Use the same resolved encounter and existing panel/engine, not source-row subtraction.
 // Measured direct hits contain the original card's effect and cannot isolate its removal.
 const countersAllowed=validLevel&&previewProfile!==null&&job==='guillotine_cross'&&modelMode==='compare'&&!measured.trim()&&!trialId;
 type WeaponRow={active:boolean;unmodeled:boolean;models:{all:number;primary:number}[]};
 const [comparison,setComparison]=useState<{key:string;rows:(WeaponRow|null)[]|null}|null>(null);
 const comparisonKey=countersAllowed?JSON.stringify([weaponKey,previewProfile,job,cardStep,duration,gap,waveGap,targetCount,targetsHit,
  spread,hurtGap,level,levelSource,mode,boss,signature,jerrySignature,burnCrit]):'';
 useEffect(()=>{setComparison(null);},[comparisonKey]);
 const visibleComparison=comparisonKey&&comparison?.key===comparisonKey?comparison:null;
 function comparePlans(){
  if(!comparisonKey)return;
  try{
   const rows=compareWeapons().map(candidate=>{
    if(!candidate)return null;
    const active=candidate.cards.flatMap(card=>{const ability=abilityFor(card);return ability?[ability]:[];});
    const models=[false,true].map(newer=>{
     const {report}=run(newer,candidate.panel,active,candidate.skillBonus);
     return {all:total(report,'damage')/seconds,primary:total(report,'primary')/seconds};
    });
    return {active:candidate.active,unmodeled:candidate.cards.some(card=>card?.special.length&&!abilityFor(card)),models};
   });
   setComparison({key:comparisonKey,rows});
  }catch{setComparison({key:comparisonKey,rows:null});}
 }
 const counterSlots=slots.filter(slot=>!slot.unopened&&slot.current);
 const remaining=countersAllowed?withoutOneSocket(slots,removedSocket):null;
 const removedPanel=remaining?panelFor(remaining):null;
 const counterKey=removedPanel&&remaining?JSON.stringify([previewProfile,job,cardStep,removedSocket,
  slots.map(slot=>[slot.id,slot.current?.key]),panel,removedPanel,skillBonus,seconds,waveGap,size,hitsPerWave,spread,hurtGap,
  skillLevel,levelSource,mode,boss,oldSignature,newSignature,burnCrit]):'';
 const currentCounterfactual=counterKey&&counterfactual?.key===counterKey?counterfactual:null;
 useEffect(()=>{setCounterfactual(previous=>previous?.key===counterKey?previous:null);setCounterError('');},[counterKey]);
 function calculateCounterfactual(){
  if(!counterKey||!remaining||!removedPanel||!previous||!next)return;
  setCounterError('');
  try{
   const active=remaining.flatMap(card=>{const ability=abilityFor(card);return ability?[ability]:[]});
   const removedJerry=run(false,removedPanel,active).report,removedReference=run(true,removedPanel,active).report;
   const sums=(report:NonNullable<typeof next>)=>({all:total(report,'damage'),primary:total(report,'primary')});
   setCounterfactual({key:counterKey,jerry:singleCardDpsDelta(sums(previous),sums(removedJerry),seconds),reference:singleCardDpsDelta(sums(next),sums(removedReference),seconds)});
  }catch{setCounterfactual(null);setCounterError('模型輸入或結果無法核對，未產生單卡差值。');}
 }


 // Explicit counterfactual only. Same existing target resolution, card panel,
 // scenario, and v1 engines as the other comparison tools.
 type AscensionResult={cost:ReturnType<typeof ascensionEfficiency>;models:{allBefore:number;allAfter:number;primaryBefore:number;primaryAfter:number}[]|null;unmodeled:boolean};
 const [ascension,setAscension]=useState<{key:string;result:AscensionResult|null}|null>(null);
 const ascensionKey=previewProfile!==null&&!trialId?JSON.stringify([weaponKey,previewProfile,ascensionInputKey,comparisonKey,measured,job]):'';
 const ascensionResult=ascensionKey&&ascension?.key===ascensionKey?ascension:null;
 useEffect(()=>{setAscension(null);},[ascensionKey]);
 function compareAscension(){
  if(!ascensionKey)return;
  try{
   const {cards,cost}=ascensionPlan();
   const active=cards.flatMap(card=>{const ability=abilityFor(card);return ability?[ability]:[]});
   const unmodeled=equipped.some(card=>card.special.length&&!abilityFor(card))||cards.some(card=>card?.special.length&&!abilityFor(card));
   const models=countersAllowed&&previous&&next&&cost.changed?(()=>{
    const stats=panelFor(cards);
    return [false,true].map((newer,index)=>{
     const before=index?next:previous;const after=run(newer,stats,active).report;
     const row={allBefore:total(before,'damage')/seconds,allAfter:total(after,'damage')/seconds,
      primaryBefore:total(before,'primary')/seconds,primaryAfter:total(after,'primary')/seconds};
     if(Object.values(row).some(n=>!Number.isFinite(n)||n<0))throw Error('Invalid DPS model');
     return row;
    });
   })():null;
   setAscension({key:ascensionKey,result:{cost,models,unmodeled}});
  }catch{setAscension({key:ascensionKey,result:null});}
 }

 const previewBase=showPreview&&activeRun&&!trialId&&previewProfile!==null?{
  modelId:CURRENT_MODEL,job,skill:'rolling_cutter' as const,level:skillLevel,mode,skillBonus,trial:false as const,
  signatureEnabled:signature,burnCrit,duration:seconds,gap:waveGap,targetCount:size,targetsHit:hitsPerWave,
  radius:activeRun.scenario.radius,crit:panel.crit,critMultiplier:panel.critMult,dotBonus:panel.dot,
  hpBonus:activeRun.scenario.hpBonus,burnMultiplier:activeRun.scenario.burnMultiplier,primaryBoss:boss,
  direct:measuredHit>0?{basis:'measured-input-estimate' as const,measuredCrit:measuredHit,overflow:activeRun.overflow}:
   {basis:'model-input-estimate' as const,baseBeforeSignature:activeRun.baseBeforeSignature,overflow:activeRun.overflow,
    bossFactor:activeRun.bossFactor},
 }:null;
 const validShared=[duration,targetCount,spread,level].every(x=>x.trim())&&Number(duration)===seconds&&Number(targetCount)===size&&
  Number(level)===skillLevel&&Number(spread)===activeRun?.scenario.radius&&(!gap||Number(gap)===waveGap)&&
  (!targetsHit||Number(targetsHit)===hitsPerWave)&&(!measured||measuredHit>0&&Number(measured)===measuredHit);
 const transientBase=showPreview&&trial&&activeRun&&job==='guillotine_cross'&&!measured.trim()&&previewProfile!==null?{
  level:skillLevel,mode,skillBonus,signatureEnabled:signature,burnCrit,duration:seconds,gap:waveGap,targetCount:size,targetsHit:hitsPerWave,
  radius:activeRun.scenario.radius,primaryBoss:boss,
 }:null;
 const transientSelection=trial?{key:trial.key,name:trial.name,...(replacementSlot?.current?{replacement:{slotId:replacementSlot.id,cardKey:replacementSlot.current.key}}:{})}:null;
 const currentSlotKey=JSON.stringify(slots.map(slot=>[slot.id,slot.current?.key??null,selected[slot.id]??null]));
 const observedCaptureIdentity=JSON.stringify([previewProfile,weaponKey,ascensionInputKey,packedTalent,selected,gearSkillDamage,skillLinkage?.rows,slots.map(slot=>[slot.id,slot.current?.key??null])]);
 const coverageKey=JSON.stringify([weaponKey,previewProfile,job,chosenSkill,modelMode,trialId,currentSlotKey,observedCaptureIdentity,duration,targetCount,targetsHit,spread,gap,hurtGap,level,mode,boss,signature,burnCrit,jerrySignature,measured]);
 const currentCoverage=coverage?.key===coverageKey?coverage.capture:null;
 const configCoverage=useMemo(()=>currentConfigCoverage(slots.flatMap(slot=>slot.current?[slot.current]:[]),slots,selected,cardStep,isCutter?mode:'unknown',previewProfile===null),[slots,selected,cardStep,isCutter,mode,previewProfile]);
 useEffect(()=>{setCoverage(previous=>previous?.key===coverageKey?previous:null);setTraceError('')},[coverageKey]);
 function captureCoverage(capture:CoverageCapture|null){setCoverage(capture?{key:coverageKey,capture}:null);setTraceError('')}
 function selectSkill(id:string){
  setChosenSkill(id);setShowObservedSkill(id!=='rolling_cutter'||job!=='guillotine_cross');
  setMeasured('');setObservation(null);setTrialId('');captureCoverage(null);setCaptureNotice('');
 }
 function traceCoverage(){
  if(!currentCoverage?.trace)return;
  try{captureCoverage({runs:currentCoverage.trace()});}
  catch{setTraceError('本次特效事件無法完整追蹤，仍保留原始模型戰報。');}
 }
 const v2Panel=(
  <details className="dummy-box dummy-detail" open={showPreview} onToggle={e=>{setShowPreview(e.currentTarget.open);if(!e.currentTarget.open)captureCoverage(null)}}>
   <summary>v2 模型預覽／尚未驗證伊芙莉特刷新</summary>
   {showPreview&&(trialId?(transientBase&&transientSelection&&validShared?
    <Suspense fallback={<p>載入 v2 試卡比較…</p>}>
     <TrialPreview key={JSON.stringify([previewProfile,weaponKey,levelSource,transientBase,transientSelection,cardStep,equipped.map(c=>c.key),trialCards.map(c=>c?.key),panel,currentPanel,modelMode])}
      base={transientBase} selection={transientSelection} cardStep={cardStep} modelMode={modelMode}
      current={{cards:equipped,panel}} candidate={{cards:trialCards.filter((card):card is CardOption=>!!card),panel:currentPanel}}/>
    </Suspense>:<><p>請先停用試用卡，再預覽目前配裝。</p><p>v2 試卡比較需要相容版本的十字斬首者、有效等級及場景，並清空實測單次暴擊欄，不能用原配裝實測值推測試用傷害。</p></>):previewProfile===null?<p>角色版本或存檔無法核對，暫停預覽。</p>:
    !validLevel?<p>請填寫 1–30 級整數。</p>:!previewBase?<p>只有十字斬首者適用迴旋斬；其他職業使用固定命中模型。</p>:!validShared?<p>請核對上方技能等級、時間、目標、間隔及暴擊輸入。</p>:
    <Suspense fallback={<p>載入 v2 模型…</p>}>
     <Preview key={JSON.stringify([previewProfile,weaponKey,levelSource,previewBase,cardStep,currentSlotKey,panel.hp,modelMode])}
      base={previewBase} cards={equipped} slots={slots} cardStep={cardStep} measured={measured} panelHp={panel.hp} reference={newSignature} selected={selected} saveSnapshot={saveSnapshot} modelMode={modelMode} onCoverage={captureCoverage}
      compareConfig={trialId||modelMode!=='compare'?undefined:{identity:JSON.stringify([weaponKey,ascensionInputKey]),cardStep,slots,skillBonus,compareWeapons,panelFor,ascensionPlan}}/>
    </Suspense>)}
  </details>
 );
 return <section className="loadout-section loadout-training-dummy dummy-acceptance" aria-label="傷害木樁">
  <header className="dummy-header"><div><h2>傷害木樁</h2><p>先選技能與場景，再查看模型傷害及觸發詳情。</p></div>
   <label>規則版本<select aria-label="木樁規則版本" value={modelMode} onChange={e=>{setModelMode(e.target.value as DummyModelMode);setLegacyOpen(e.target.value==='compare');captureCoverage(null);setCaptureNotice('');}}>
    <option value="jerry">Jerry 現行模型（預設）</option><option value="reference">HANS 先行參考模型</option><option value="compare">Jerry／HANS 同條件比較</option>
   </select></label>
  </header>
  <nav className="dummy-page-tabs" role="tablist" aria-label="木樁功能頁籤">
   {tabs.map(([id,label],index)=><button type="button" role="tab" id={'dummy-tab-'+id} aria-selected={tab===id} aria-controls={'dummy-panel-'+id}
    tabIndex={tab===id?0:-1} key={id} onClick={()=>setTab(id)} onKeyDown={event=>{
     if(!['ArrowLeft','ArrowRight','Home','End'].includes(event.key))return;event.preventDefault();
     const at=event.key==='Home'?0:event.key==='End'?tabs.length-1:(index+(event.key==='ArrowLeft'?-1:1)+tabs.length)%tabs.length;
     setTab(tabs[at][0]);document.getElementById('dummy-tab-'+tabs[at][0])?.focus();
    }}>{label}</button>)}
  </nav>
  <section role="tabpanel" aria-labelledby="dummy-tab-report" id="dummy-panel-report" hidden={tab!=='report'}>
   <div className={'dummy-workbench'+(isCutter?' dummy-workbench-cutter':'')}>
    <div className="dummy-workbench-settings">
     <h3 className="dummy-workbench-heading">01　試算設定</h3>
  {skillCatalogError?<p role="alert">技能圖鑑載入失敗，暫停角色技能模型。</p>:!skillLinkage?<p role="status">正在核對角色技能…</p>:<CurrentDummySkill rows={skillLinkage.rows} skill={chosenSkill} onSkill={selectSkill} effects={talentEffects} problem={talentError||skillLinkage.problem} picker={isCutter}/>}
  {isCutter&&<>  <p className="loadout-effects">迴旋斬配裝推估（非實戰）。</p>
  <p data-level-source={levelSource}>{levelSource==='recorded'?'採用角色手填記錄':'獨立手動試算'} · 迴旋斬 {validLevel?'Lv.'+skillLevel:'請填 1–30 整數'}。{record.reason}（不判定已學）。{measuredHit>0&&'單次暴擊已手填，直傷不套用等級倍率。'}</p>
  <div className="dummy-box dummy-scene-card">
    <h3>戰鬥環境</h3>
    <div className="loadout-fields dummy-fields">
     <label>玩法<select value={mode} onChange={event=>setMode(event.target.value==='raid'?'raid':'expedition')}>
      <option value="raid">團本</option><option value="expedition">一般遠征</option>
     </select></label>
     <label>主目標<select value={boss?'boss':'normal'} onChange={event=>setBoss(event.target.value==='boss')}>
      <option value="boss">首領</option><option value="normal">一般怪</option>
     </select></label>
     <DummyField label="目標總數" value={targetCount} onChange={setTargetCount} min={1} max={12} step={1}/>
     <DummyField label="每波命中幾隻" value={targetsHit} onChange={setTargetsHit} min={1} max={size} step={1} placeholder={String(size)}/>
     <DummyField label="小怪離主目標（公尺）" value={spread} onChange={setSpread} min={0} max={60}/>
     <DummyField label="測試時間（秒）" value={duration} onChange={setDuration} min={1} max={120}/>
     <DummyField label="每波命中間隔（秒）" value={gap} onChange={setGap} min={.1} max={120} placeholder={waveGap.toFixed(2)}/>
     <DummyField label="實測單次暴擊（選填）" value={measured} onChange={setMeasured} min={1} max={1e30} placeholder="留空依配裝估算"/>
    </div>
    <details className="dummy-detail"><summary>技能等級、招牌與觸發條件</summary>
     <div className="loadout-fields dummy-fields">
      {record.level!==undefined&&<label><input type="checkbox" checked={override} onChange={e=>setOverride(e.target.checked)}/>手動覆寫角色記錄 Lv.{record.level}</label>}
      {levelSource==='manual'&&<DummyField label="迴旋斬等級" value={manualLevel} onChange={setLevel} min={1} max={30} step={1}/>}
      <DummyField label="Jerry 招牌倍率" value={jerrySignature} onChange={setJerrySignature} min={1} max={100} placeholder="1"/>
      <DummyField label="角色受擊間隔（秒）" value={hurtGap} onChange={setHurtGap} min={0} max={120} placeholder="0，不受擊"/>
     </div>
     <label className="dummy-check"><input type="checkbox" checked={signature} onChange={event=>setSignature(event.target.checked)}/>套用參考版迴旋斬招牌（×{referenceSignature.toFixed(2)}）</label>
     <label className="dummy-check"><input type="checkbox" checked={burnCrit} onChange={event=>setBurnCrit(event.target.checked)}/>角色已有燃燒暴擊能力</label>
    </details>
    <details className="dummy-detail"><summary>木樁場景偏好</summary>
     <p className="loadout-effects">明確保存目前一般場景、手動試算等級 Lv.{manualLevel}（不改角色記錄）與戰報排序，跟隨各角色草稿及移機碼。實測單次暴擊、試用卡、實測 DPS、模型結果及 V2 條件不存入偏好。</p>
     <button type="button" disabled={!savePreferences||!validPreferences} onClick={()=>{
      if(savePreferences&&validPreferences)setPreferenceMessage(savePreferences(preferences)?'木樁場景偏好已保存於本機角色草稿。':'偏好未保存，請保留設定並重試。');
     }}>儲存目前木樁場景</button>
     <button type="button" onClick={()=>{restorePreferences(savedPreferences??defaultDummyPreferences);setOverride(true);setPreferenceMessage('已載入保存的場景（未修改存檔）。');}}>載入已儲存場景</button>
     {!validPreferences&&<p>請核對數值範圍後才能保存場景。</p>}{preferenceMessage&&<p role="status">{preferenceMessage}</p>}
    </details>
  </div>
</>}
    </div>
    <div className="dummy-workbench-results">
     <h3 className="dummy-workbench-heading">02　傷害結果</h3>
   {!isCutter&&<p>此職業／技能不使用迴旋斬自動模型。請選擇當前職業實際技能、手填固定命中與場景。</p>}
  <details className="dummy-box dummy-detail" open={showObservedSkill} onToggle={e=>{setShowObservedSkill(e.currentTarget.open);if(!e.currentTarget.open)captureCoverage(null)}}>
   <summary>其他職業／技能：實測命中模型</summary>
   {showObservedSkill&&(trialId?<p>請先停用試用卡，再預覽目前配裝。</p>:previewProfile===null?<p>角色版本或存檔無法核對，暫停預覽。</p>:
    <Suspense fallback={<p>載入技能命中模型…</p>}><ObservedSkill key={JSON.stringify([previewProfile,job,weaponKey,cardStep,equipped.map(c=>c.key),panel,records[job],chosenSkill,modelMode])}
     job={job} records={records} equippedSlots={slots.flatMap(slot=>slot.current?[{slotId:slot.id,card:slot.current}]:[])} captureIdentity={observedCaptureIdentity} catalog={skillCatalog} catalogError={skillCatalogError} skillRows={skillLinkage?.rows??[]} selectedSkill={isCutter?'':chosenSkill} onSkill={selectSkill} cards={equipped} cardStep={cardStep} panel={panel} selected={selected} saveSnapshot={saveSnapshot} modelMode={modelMode} onCoverage={captureCoverage}/></Suspense>)}
  </details>

   {isCutter&&<>
    {chosenRow?.blocked?<p role="status">此技能目前未學或記錄矛盾；請修正角色天賦／等級，或改選其他技能。</p>:trialId?<p>正在試用卡片。請在「試用卡片」頁籤查看試用結果，或停用後看目前配裝。</p>:v2Panel}
    <details className="dummy-box dummy-detail" open={legacyOpen} onToggle={e=>setLegacyOpen(e.currentTarget.open)}><summary>舊版相容戰報／保存與比較工具</summary>
   <div className="dummy-box">
    <h3>舊版 5 類特效模型（相容功能）</h3>
    {!validLevel?<p role="status">請填寫 1–30 級整數。</p>:!activeRun?<p role="status">只在十字斬首者使用迴旋斬模型；其他職業使用已登錄技能的固定命中模型。</p>:<>
     <DummyBattleReport skill="迴旋斬" runs={[
      ...(previous?[{key:'jerry',label:'Jerry 舊版',report:previous,allDps:total(previous,'damage')/seconds,primaryDps:total(previous,'primary')/seconds}]:[]),
      ...(next?[{key:'reference',label:'參考新版',report:next,allDps:total(next,'damage')/seconds,primaryDps:total(next,'primary')/seconds}]:[])]}
      sourceLabels={labels} configured={abilities.map(a=>a.effect)} scope={ranking} onScope={setRanking} tableLabel="新舊版本傷害排名"
      unsupported={unmodeled.filter(c=>excludedEffects(c.card.id%cardStep,c.special).unknown).map(c=>c.name+'：特效未納入傷害試算')}
      support={unmodeled.filter(c=>excludedEffects(c.card.id%cardStep,c.special).support).map(c=>c.name)}/>
     {previous&&next&&<><p className="dummy-metrics">全場 DPS　{compact(total(previous,'damage')/seconds)} → {compact(total(next,'damage')/seconds)}</p>
     <p className="dummy-metrics">主目標 DPS　{compact(total(previous,'primary')/seconds)} → {compact(total(next,'primary')/seconds)}</p></>}
     {!!observationKey&&previous&&next&&<details className="dummy-detail"><summary>實測 DPS 與模型誤差</summary>
      <section aria-label="實測DPS登記">
       <p className="loadout-effects">選填遊戲內同一角色、配裝、目標及時間的全場／主目標 DPS；不是單次暴擊，也不改變模擬公式。改變場景或角色後須重新輸入，空白未記錄。</p>
       <div className="loadout-fields dummy-fields">
        <DummyField label="手填實測全場 DPS" value={observed?.all??''} onChange={v=>updateObservation('all',v)} min={0} max={1e30} placeholder="未記錄"/>
        <DummyField label="手填實測主目標 DPS" value={observed?.primary??''} onChange={v=>updateObservation('primary',v)} min={0} max={1e30} placeholder="未記錄"/>
       </div>
       {parsedObserved===undefined&&<p role="alert">實測須為有限非負數；如果兩項都填，全場不能小於主目標。請修正後才能保存。</p>}
       <label className="dummy-check"><input type="checkbox" disabled={!parsedObserved} checked={!!observed?.confirmed&&!!parsedObserved}
        onChange={event=>{if(observed&&parsedObserved)setObservation({...observed,confirmed:event.target.checked});}}/>我已核對實測為目前角色、配裝與場景</label>
       {parsedObserved&&observed?.confirmed&&<ObservedDpsComparison observed={parsedObserved} jerry={{allDps:total(previous,'damage')/seconds,primaryDps:total(previous,'primary')/seconds}} reference={{allDps:total(next,'damage')/seconds,primaryDps:total(next,'primary')/seconds}}/>}
      </section>
     </details>}
     <button type="button" className="loadout-primary" disabled={!saveSnapshot||!!trialId||observationBlocked||modelMode!=='compare'} onClick={()=>{
      if(!saveSnapshot||trialId||!previousRun||!nextRun||observationBlocked)return;
      try{
       const frozen=createRecordedDummyDps({
        modelId:CURRENT_MODEL,job,level:skillLevel,levelSource,mode,boss,measuredCrit:measuredHit>0?measuredHit:null,
        signatureEnabled:signature,jerrySignature:oldSignature,referenceSignature:newSignature,burnCrit,skillBonus,
        unmodeledCards:unmodeled.map(card=>card.key),
        ...(parsedObserved&&observed?.confirmed?{observedDps:parsedObserved}:{}),
       },freezeDummyRun(previousRun.scenario,previousRun.report),freezeDummyRun(nextRun.scenario,nextRun.report));
       setCaptureNotice(saveSnapshot(frozen)?'上次木樁結果與場景已保存；變更條件後需重新保存。':'無法保存快照；原歷史與配置未變。');
      }catch{setCaptureNotice('本次木樁資料無法完整凍結，未保存。');}
     }}>保存本次木樁至角色歷史</button>
     <p className="loadout-effects">{trialId?'試用卡不是目前配裝，請先停用試用。':modelMode!=='compare'?'保存雙側模型歷史前請選同條件比較。':!saveSnapshot?'請先新增或選擇現行規則的模擬角色。':'保留本次場景與兩欄 DPS 模型結果（非遊戲實測DPS），以及已確認的選填實測紀錄；不動卡冊。'}</p>
     {captureNotice&&<p role="status">{captureNotice}</p>}

     {baseline&&next&&<p className="dummy-metrics">參考版試用差值（已計項目）　{compact((total(next,field)-total(baseline,field))/seconds)} DPS</p>}
    </>}
    <details className="dummy-detail"><summary>查看試算依據</summary>
     <p className="loadout-effects">目前配裝暴擊率 {compact(currentPanel.crit)}%，爆傷 ×{compact(currentPanel.critMult)}，持續傷害 +{compact(currentPanel.dot)}%，迴旋斬專屬增傷 +{compact(skillBonus)}%。</p>
     <p className="loadout-effects">{measuredHit>0?'實測暴擊已包含該次天賦、裝備與目標修正。本場每個目標套同一命中基準。':'配裝估算使用技能等級、近戰威力、傷害加成、職業、天賦、裝備、雙重溢出和選定的首領及招牌係數。主目標以外一律當一般怪。'}</p>
     <p className="loadout-effects">小怪以相同半徑圍繞主目標，依距離處理彈跳及濺射。每波從主目標起依序計算命中，木樁不死亡，燃燒只計入時間內的跳傷。</p>
     <p className="loadout-effects">伏擊列包含直傷額外增量與濺射。重複同卡以最高階特效試算。這一版使用固定命中節奏，尚未納入套裝聯動、怪物死亡補位、副本階段或額外減傷。</p>
     {dummyModelEvidence(trialCards.flatMap(card=>card?[card.card.id%cardStep]:[])).map(note=><p className="loadout-effects" key={note}>{note}</p>)}
    </details>
   </div>
  <details className="dummy-box dummy-detail">
   <summary>四武器方案比較（同場景）</summary>
   <section aria-label="四武器方案比較">
    <p>v1 模型推估，僅比較目前角色的模擬配裝。固定目前命中間隔 {waveGap} 秒，不隨各方案急速變動。未納入的特效不計入推估。</p>
    {comparisonKey?<button type="button" onClick={comparePlans}>比較四個武器方案</button>:
     <p>請選同條件雙側比較、相容版本的十字斬首者，清空實測暴擊並停用試用卡。</p>}
    {visibleComparison&&(visibleComparison.rows?<table className="dummy-report" aria-label="武器方案 DPS">
     <thead><tr><th scope="col" style={{width:'32%'}}>方案與模型</th><th scope="col">全場 DPS</th><th scope="col">主目標 DPS</th></tr></thead>
     <tbody>{visibleComparison.rows.map((row,index)=>row?row.models.map((model,i)=>
      <tr key={index+'-'+i}><th scope="row">方案 {index+1}{row.active?'（目前）':''}<small>{i?'參考新版':'Jerry 舊版'}{row.unmodeled?' · 有未建模特效':''}</small></th>
       <td>{compact(model.all)}</td><td>{compact(model.primary)}</td></tr>):
      <tr key={index}><th scope="row">方案 {index+1}</th><td colSpan={2}>未設定／不同職業或資料待核，傷害未知</td></tr>)}</tbody>
    </table>:<p role="alert">無法核對裝備、卡片或模型輸入，未產生比較。</p>)}
   </section>
  </details>
  <details className="dummy-box dummy-detail">
   <summary>單卡移除效益（同場景模型）</summary>
   <section aria-label="單卡移除效益">
    <p className="loadout-effects">固定本次場景與已解析命中間隔 {waveGap.toFixed(2)} 秒，只移除所選一個孔位的卡，重新計算現有面板及兩個 v1 模型。不是傷害來源列扣除，也不能把不同卡的差值相加。未納入的特殊效果、實際冷卻與遊戲聯動仍待驗，非實測。</p>
    {!countersAllowed?<p>僅支援同條件雙側比較及目前有效十字斬首者配裝的迴旋斬模型。請停用試卡、清空實測單次暴擊；不把原配裝實測暴擊當成移除後傷害。</p>:<>
     <div className="loadout-fields dummy-fields"><label>選擇移除的孔位<select value={counterSlots.some(slot=>slot.id===removedSocket)?removedSocket:''} onChange={event=>{setRemovedSocket(event.target.value);setCounterfactual(null);setCounterError('');}}>
      <option value="">選擇一張已插卡片</option>
      {counterSlots.map(slot=><option key={slot.id} value={slot.id}>{slot.current!.name}（{slot.id}）</option>)}
     </select></label></div>
     <button type="button" disabled={!counterKey} onClick={calculateCounterfactual}>計算單卡移除差值</button>
     {!counterSlots.length&&<p>目前沒有已插卡片。</p>}
     {counterError&&<p role="alert">{counterError}</p>}
     {currentCounterfactual?<div aria-label="單卡移除模型結果">
      <p>正差值代表此模型保留卡片時輸出較高；負差值不等於遊戲內卡片必然有負效益。</p>
      <table className="dummy-report" aria-label="單卡移除 DPS 比較"><thead><tr><th scope="col" style={{width:'36%'}}>模型與範圍</th><th scope="col">目前／移除後 DPS</th><th scope="col">保留效益</th></tr></thead><tbody>
       {(['jerry','reference'] as const).flatMap(model=>(['all','primary'] as const).map(scope=>{const row=currentCounterfactual[model][scope];return <tr key={model+scope}><th scope="row">{model==='jerry'?'Jerry 舊版':'參考新版'} · {scope==='all'?'全場':'主目標'}</th><td>{compact(row.withCard)}／{compact(row.withoutCard)}</td><td data-card-dps-delta={row.delta}>{signedDps(row.delta)}</td></tr>}))}
      </tbody></table>
     </div>:removedSocket&&<p>選擇或條件變更後，需重新按下計算。</p>}
    </>}
   </section>
  </details>
  <details className="dummy-box dummy-detail">
   <summary>升階 GS／DPS／材料成本效益</summary>
   <section aria-label="升階效益試算">
    <p className="loadout-effects">沿用上方「升階目標」設定、同一份卡冊與現有配方。只重新試算，不套用配裝或扣材料。DPS 使用相同場景和固定命中間隔，僅目前已支援的迴旋斬 v1 模型；不代表遊戲實測。</p>
    {!ascensionKey?<p>角色規則未核對或正在試用卡片，暫不試算。</p>:<button type="button" onClick={compareAscension}>試算目前升階目標效益</button>}
    {ascensionResult&&(ascensionResult.result?(()=>{
     const {cost,models,unmodeled}=ascensionResult.result;
     const ratio=(delta:number|null)=>{const value=efficiencyPerMillion(delta,cost.total);return value===null?'待核／不適用':signedDps(value);};
     return <section aria-label="升階效益結果">
      <p>變更 {cost.changed} 孔；GS 差額 <strong data-ascension-gs={cost.gs??'unknown'}>{cost.gs===null?'待核':signedDps(cost.gs)}</strong>。{cost.limited>0&&(' '+cost.limited+' 孔目標階級尚未達成，僅試算已知可達階級。')}</p>
      <p>缺少材料 {cost.missing} 張（其中 {cost.unpriced} 張價格待核）；已知合成費 {compact(cost.fee)} 點{cost.unknownFees>0&&('，另有 '+cost.unknownFees+' 次費用待核')}；已涵蓋缺卡參考小計 {cost.materialPoints===null?'待核':compact(cost.materialPoints)+' 點'}。</p>
      <p>由登記卡冊取得目標完整配置之新增支出參考 <strong data-ascension-cost={cost.total??'unknown'}>{cost.total===null?'待核':compact(cost.total)+' 點'}</strong>。含補齊原模擬配裝缺卡，不是單純升階費；不含已有卡片機會成本，歷史掛價不外推，非即時交易價格。每百萬點 GS 差額：{ratio(cost.gs)}。</p>
      {cost.changed===0?<p>目前無可核對的升階變更。</p>:models?<><p>{unmodeled?'部分卡片特效未納入，DPS 僅已建模部分。':'DPS 為模型推估，未驗證實戰聯動。'}</p>
       <table className="dummy-report" aria-label="升階前後 DPS 比較"><thead><tr><th scope="col">模型／範圍</th><th scope="col">升階前／後</th><th scope="col">差額／每百萬點</th></tr></thead>
        <tbody>{models.flatMap((model,i)=>(['all','primary'] as const).map(scope=>{
         const before=scope==='all'?model.allBefore:model.primaryBefore,after=scope==='all'?model.allAfter:model.primaryAfter;
         const delta=after-before;
         return <tr key={i+'-'+scope}><th scope="row">{i?'參考新版':'Jerry 舊版'} · {scope==='all'?'全場':'主目標'}</th>
          <td>{compact(before)}／{compact(after)}</td><td data-ascension-dps={delta}>{signedDps(delta)}<small>{unmodeled?'未完整建模':ratio(delta)}</small></td></tr>;
        }))}</tbody></table>
      </>:<p>DPS 未知：僅支援有效十字斬首者的迴旋斬，並需清空實測單次暴擊。不以原配裝實測值推算升階後。</p>}
     </section>;
    })():<p role="alert">升階目標、價格或模型輸入無法核對，未產生試算。</p>)}
   </section>
  </details>

    </details>
   </>}
   <DummyCurrentConfigCoverage coverage={configCoverage} runs={currentCoverage?.runs??[]} trial={!!trialId} onOpen={openCoverageDetail}/>
    </div>
   </div>
   <details className="dummy-box dummy-detail dummy-advanced-note"><summary>模型規則與來源限制</summary>
    <p className="loadout-effects">選擇單側只計算該模型，雙側比較才運算兩組。來源、卡片完整機制與實測未知均明示，不拿其他職業倍率填補。</p>
   </details>
  </section>
  <section role="tabpanel" aria-labelledby="dummy-tab-effects" id="dummy-panel-effects" hidden={tab!=='effects'}>
   {tab==='effects'&&<><DummyEffectCatalog initialNavigation={catalogNavigation} onNavigationHandled={()=>setCatalogNavigation(undefined)} options={options} setSceneMode={isCutter&&previewProfile!==null?mode:'unknown'} unresolvedSetSlots={previewProfile===null||slots.some(slot=>!!selected[slot.id]&&!slot.current)} equipped={equipped} equippedSlots={slots.flatMap(slot=>slot.current?[{slotId:slot.id,card:slot.current}]:[])} cardStep={cardStep} runs={currentCoverage?.runs??[]} onTrace={currentCoverage?.trace?traceCoverage:undefined} renderReference={props=><EffectV3ReferencePanel key={props.card.key} {...props} roleJobId={job} skillCatalog={skillCatalog} learningRows={skillLinkage?.rows??[]}/>}/>
   {traceError&&<p role="alert">{traceError}</p>}</>}
  </section>
  <section role="tabpanel" aria-labelledby="dummy-tab-trial" id="dummy-panel-trial" hidden={tab!=='trial'}>
   <div className="dummy-trial-workbench">
   <div className="dummy-box dummy-trial-controls"><h3>01　試用卡片與替換</h3><p>只做模型試用，不會改實際配裝、庫存或角色歷史。</p>
    <button type="button" onClick={()=>setTab('report')}>設定共用場景與技能 ↗</button>
    {isCutter&&<p className="loadout-effects">沿用傷害戰報：{mode==='raid'?'團本':'一般遠征'} · {boss?'首領':'一般怪'} · {seconds} 秒 · {size} 目標。新增或替換卡片後，原配裝的實測單次暴擊不能沿用。</p>}
    <label>搜尋特效卡<input type="search" value={trialQuery} onChange={event=>setTrialQuery(event.target.value)} placeholder="輸入卡名或特效名稱"/></label>
    <label>試用未裝備卡片<select value={trialId} onChange={event=>{setTrialId(event.target.value);setTrialKey('');setReplacement('');setShowPreview(true);captureCoverage(null);}}>
     <option value="">不試用</option>
     {cardsWithEffects.filter(([id,versions])=>id===trialId||!search||versions.some(option=>
      option.name.includes(search)||option.special.some(text=>text.includes(search))))
      .map(([id,versions])=><option key={id} value={id}>{versions[0].card.name}</option>)}
    </select></label>
    {trial&&<>
     <label>試用卡片階級<select value={trial.key} onChange={event=>setTrialKey(event.target.value)}>
      {trialVersions.map(option=><option key={option.key} value={option.key}>{option.name}</option>)}
     </select></label>
     <p className="loadout-effects"><LoadoutCardEffects card={trial} fallback={trial.name} label="查看試用卡效果"/></p>
     {dummyModelEvidence([trial.card.id%cardStep]).map(note=><p key={note}>{note}</p>)}
    </>}
    {trial&&<label>試用方式<select value={replacementSlot?.id??''} onChange={event=>setReplacement(event.target.value)}>
     <option value="">額外試用</option>
     {replacementSlots.map(slot=><option key={slot.id} value={slot.id}>替換 {slot.current?.name}（{slot.id}）</option>)}
    </select></label>}

   </div>
   <div className="dummy-box dummy-trial-output"><h3>02　試用比較</h3>
    <div className="dummy-trial-pair" aria-label="基準與試用配裝">
     <section><h4>原配裝</h4><p>{equipped.length} 張卡片 · 基準</p><details><summary>查看原配裝的精確卡片</summary><ul>{equipped.map((card,index)=><li key={card.key+':'+index}>{card.name} <small>({card.key})</small></li>)}</ul></details></section>
     <section><h4>試用配裝</h4>{trial?<><p>{trialCards.filter(Boolean).length} 張卡片 · {replacementSlot?'替換':'額外試用'}</p><strong>{trial.name}</strong><small>精確版本 {trial.key} · 1 張</small>{replacementSlot&&<p>替換 {replacementSlot.current?.name}（{replacementSlot.id}）</p>}<details><summary>查看試用配裝的精確卡片</summary><ul>{trialCards.flatMap((card,index)=>card?[<li key={card.key+':'+index}>{card.name} <small>({card.key})</small></li>]:[])}</ul></details></>:<p>尚未選取試用卡片</p>}</section>
    </div>
    {!trial&&<p className="loadout-effects">先選擇卡片及版本，再做比較；沒有試用結果時不顯示推估數值。</p>}
    {!isCutter&&<p>其他職業／技能的實測基準只屬原配裝，不會套用至試卡後的傷害；請依實際新配裝重新觀測。</p>}
    {isCutter&&trialId&&v2Panel}
   </div>
   </div>
  </section>
 </section>;
}
