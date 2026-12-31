import {useRoleSkillSource} from './useRoleSkillSource';
import type {RoleCombatState} from './role-combat-state';
import {LatestDummyEffects} from './LatestDummyEffects';
import type {ReleaseBundle} from './game-release-data';
import type {Card} from './types';
import {ManualBattleCalibration} from './ManualBattleCalibration';
import {ControlledGameTrial} from './ControlledGameTrial';
import {isDamageTrialCard} from './dummy-trial-eligibility';
import {formatCompactNumber} from './compact-number';
import {CompactNumber} from './CompactNumber';
import {cutterDirect} from './rolling-cutter';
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
import {parseObservedDps} from './observed-dps';
import {ObservedDpsComparison} from './ObservedDpsComparison';
import {efficiencyPerMillion,type ascensionEfficiency} from './ascension-efficiency';
import {defaultDummyPreferences,isDummyPreferences,sharedDummyScene,type DummyPreferences} from './dummy-preferences';
import {dummyModelEvidence} from './dummy-model-evidence';
import {sourceNames} from './dummy-v2-labels';
import type {DummyModelMode} from './dummy-v2-adapter';
import {DummyEffectCatalog,type CoverageCapture,type EffectCatalogNavigation} from './DummyEffectCatalog';
import {EffectV3ReferencePanel} from './EffectV3ReferencePanel';
import {currentConfigCoverage} from './dummy-current-config-coverage';
import type {latestRoleSetMembership} from './latest-role-set-membership';
import {DummyCurrentConfigCoverage} from './DummyCurrentConfigCoverage';
import {DummyBattleReport} from './DummyBattleReport';
import {excludedEffects} from './dummy-v2-status';
import './dummy-acceptance.css';
import './dummy-workbench.css';
import type {TalentCatalog} from './talents';
import type {loadoutTalentEffects} from './loadout-talents';
import type {GearSkillBonus} from './job-skill-bonuses';
import {currentDummySkills} from './current-dummy-skill';
import {CurrentDummySkill} from './CurrentDummySkill';
import {AdvancedSignatureReference} from './AdvancedSignatureReference';
import {AllJobSkillReference} from './AllJobSkillReference';
import {HansCalculatorHitPreview} from './HansCalculatorHitPreview';
import {HansExplicitEventPreview} from './HansExplicitEventPreview';
import {HansSoulExplosionPreview} from './HansSoulExplosionPreview';
import {HansOverflowPreview} from './HansOverflowPreview';
import {JerryCurrentHitPreview} from './JerryCurrentHitPreview';
import {JerryDetectingPreview} from './JerryDetectingPreview';
import {jerryDetectingReference} from './jerry-current-detecting';
import {JerryExplicitConditionPreview,jerryExplicitConditionFields} from './JerryExplicitConditionPreview';
import {jerryCurrentJobReference} from './jerry-current-job-reference';
import {sameSourceSkillComponent} from './same-source-skill-components';
import {exactOldSkillFact} from './old-client-skill-facts';
import {exactOldMagicDescriptor} from './exact-old-hit';
import {selectedTalentEventFacts,selectedTalentEventSkillLabel} from './selected-talent-event-reference';
import {OldMageDummyBattleReport,hasScheduledSkillModel} from './OldMageDummyBattleReport';
import {latestCompatibleDummyAbility} from './latest-compatible-dummy-ability';
import {skillConditionSummary} from './skill-condition-summary';
import {HansSkillConditionDetails} from './HansSkillConditionDetails';
import DummyTrialWorkbench,{trialPlacement} from './DummyTrialWorkbench';
import {localizedSkillName} from './skills';

type Panel = ReturnType<typeof projectedPanel>;
const Preview=lazy(()=>import('./DummyV2Preview'));
const TrialPreview=lazy(()=>import('./DummyV2Trial'));
const ObservedSkill=lazy(()=>import('./ObservedSkillDummy'));
// Compile-time development gate: production builds never mount the candidate or its worker.
const InternalRoleBattle=import.meta.env.DEV?lazy(()=>import('./InternalRoleBattleCandidate')):null;
const cachedDummy=createDummyCache();
type Props = {
 combatState?:RoleCombatState;latestMechanics?:ReleaseBundle;latestCards?:readonly Card[];legacyEffectsAllowed?:boolean;currentCardSets?:ReturnType<typeof latestRoleSetMembership>;
 records:RecordedSkillLevels; previewProfile:string|null; job:string; cardStep:number; slots:FitSlot[]; options:CardOption[]; panel:Panel; skillBonus:number;
 weaponKey:string; talentCatalog:TalentCatalog|null;packedTalent:string;talentEffects:ReturnType<typeof loadoutTalentEffects>;gearSkillDamage:GearSkillBonus[];talentError:string;
 compareWeapons:()=>({cards:(CardOption|null)[];panel:Panel;skillBonus:number;active:boolean}|null)[];
 panelFor:(cards:(CardOption|null)[])=>Panel;
 rawGearCardFleeFor?:(cards:(CardOption|null)[])=>number;
 ascensionInputKey:string;
 ascensionPlan:()=>{cards:(CardOption|null)[];cost:ReturnType<typeof ascensionEfficiency>};
 savedPreferences?:DummyPreferences;savePreferences?:(prefs:DummyPreferences)=>boolean;
 selected:Readonly<Record<string,string>>;saveSnapshot?:(dps:RecordedModelDps)=>boolean;
};

const labels:Record<DummySource,string> = {
 direct:'迴旋斬',ambush:sourceNames.ambush,ifrit:'燃燒・伊芙莉特',
 firework:'迴旋斬・爆竹',stomp:'冰原踐踏',volley:'變異連射',
};
const compact=(number:number)=>formatCompactNumber(number);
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

export default function LoadoutTrainingDummy({combatState,latestMechanics,latestCards,legacyEffectsAllowed=true,currentCardSets,records,previewProfile,job,cardStep,slots,options,panel,skillBonus,weaponKey,compareWeapons,panelFor,rawGearCardFleeFor,selected,saveSnapshot,ascensionInputKey,ascensionPlan,savedPreferences,savePreferences,talentCatalog,packedTalent,talentEffects,gearSkillDamage,talentError}:Props) {
 const privateCurrent=import.meta.env.VITE_JERRY_PRIVATE_SITE==='1';
 const internalCandidate=import.meta.env.DEV&&privateCurrent;
 const [reportView,setReportView]=useState<'role'|'skill'>('role');
 const tabs=[['report','傷害戰報'],['effects','卡片特效'],['trial','試用卡片']] as const;
 type Tab=typeof tabs[number][0];
 const [tab,setTab]=useState<Tab>('report');
 const fullRoleView=internalCandidate&&reportView==='role';
 const [catalogNavigation,setCatalogNavigation]=useState<EffectCatalogNavigation|undefined>();
 function openCoverageDetail(target:EffectCatalogNavigation){setCatalogNavigation(target);setTab('effects');}
 const [chosenSkill,setChosenSkill]=useState(job==='guillotine_cross'?'rolling_cutter':'');
 const fallbackSkillSource=useRoleSkillSource(!combatState);
 const skillCatalog=combatState?.skillCatalog??fallbackSkillSource.catalog;
 const skillCatalogError=combatState?.skillCatalogError??fallbackSkillSource.error;
 const skillLinkage=useMemo(()=>combatState?combatState.skills:skillCatalog?currentDummySkills(skillCatalog,job,talentCatalog,packedTalent,{},gearSkillDamage,talentEffects):null,[combatState,skillCatalog,job,talentCatalog,packedTalent,gearSkillDamage,talentEffects]);
 const chosenRow=skillLinkage?.rows.find(r=>r.id===chosenSkill);
 const isCutter=job==='guillotine_cross'&&chosenSkill==='rolling_cutter';
 const detectingOnly=chosenSkill==='detecting'&&!!skillCatalog&&!!jerryDetectingReference(skillCatalog,job);
 const autoRef=skillCatalog&&chosenRow&&!chosenRow.blocked?(privateCurrent?(exactOldSkillFact(skillCatalog,job,chosenSkill)?.descriptor??sameSourceSkillComponent(skillCatalog,job,chosenSkill)?.descriptor??exactOldMagicDescriptor(chosenSkill)):null)??jerryCurrentJobReference(skillCatalog,job,chosenSkill):null;
 const skillSummary=skillCatalog&&chosenRow&&!chosenRow.blocked?skillConditionSummary(skillCatalog,job,chosenSkill):null;
 const selectedTalentEvents=privateCurrent?selectedTalentEventFacts(talentCatalog,job,packedTalent,chosenSkill):[];
 const scheduledSkill=privateCurrent&&skillCatalog?.source?.version==='0.28.31'&&skillCatalog.source.sha256==='111e988304356175eb7f1e45e7903b2ff90e9162b23f264e687796612e77178c'&&hasScheduledSkillModel(job,chosenSkill);
 const conditionRef=skillCatalog&&chosenRow&&!chosenRow.blocked?jerryExplicitConditionFields(skillCatalog,job,chosenSkill):null;
 const [modelMode,setModelMode]=useState<DummyModelMode>('jerry');
 const [coverage,setCoverage]=useState<{key:string;capture:CoverageCapture}|null>(null);
 const [traceError,setTraceError]=useState('');
 const [targetCount,setTargetCount]=useState(savedPreferences?.targetCount??defaultDummyPreferences.targetCount);
 const [targetsHit,setTargetsHit]=useState(savedPreferences?.targetsHit??defaultDummyPreferences.targetsHit);
 const [spread,setSpread]=useState(savedPreferences?.spread??defaultDummyPreferences.spread);
 const [duration,setDuration]=useState(savedPreferences?.duration??defaultDummyPreferences.duration);
 const [gap,setGap]=useState(savedPreferences?.gap??defaultDummyPreferences.gap);
 const hurtGap='';
 const [measured,setMeasured]=useState('');
 const [manualLevel,setLevel]=useState('1');
 const [mode,setMode]=useState<'raid'|'expedition'>(savedPreferences?.mode??defaultDummyPreferences.mode);
 const [boss,setBoss]=useState(savedPreferences?.boss??defaultDummyPreferences.boss);
 const [advancedThird,setAdvancedThird]=useState(false);
 const [signatureChoice,setSignatureChoice]=useState('');
 const selectedSignature=advancedThird&&signatureChoice===job+':'+chosenSkill;
 // Legacy hand-entered modifiers are not applied to new simulations.
 const signature=false,jerrySignature='',burnCrit=false;
 const [trialId,setTrialId]=useState('');
 const [trialKey,setTrialKey]=useState('');
 const [replacement,setReplacement]=useState('');
 const [ranking,setRanking]=useState<'all'|'primary'>(savedPreferences?.ranking??defaultDummyPreferences.ranking);
 const [showPreview,setShowPreview]=useState(true);
 const [legacyOpen,setLegacyOpen]=useState(false);
 const [legacyLevelOptIn,setLegacyLevelOptIn]=useState(false);
 function resetLegacyLevel(){setLegacyLevelOptIn(false);setLevel('1');}
 useEffect(()=>{resetLegacyLevel();},[job,previewProfile,chosenSkill,tab,weaponKey]);
 useEffect(()=>{setChosenSkill(job==='guillotine_cross'?'rolling_cutter':'');setAdvancedThird(false);setMeasured('');setTrialId('');setTrialKey('');setReplacement('');},[job,previewProfile]);
 const [captureNotice,setCaptureNotice]=useState('');
 const [observation,setObservation]=useState<{key:string;all:string;primary:string;confirmed:boolean}|null>(null);
 const [removedSocket,setRemovedSocket]=useState('');
 const [counterfactual,setCounterfactual]=useState<{key:string;jerry:ReturnType<typeof singleCardDpsDelta>;reference:ReturnType<typeof singleCardDpsDelta>}|null>(null);
 const [counterError,setCounterError]=useState('');

 const [preferenceMessage,setPreferenceMessage]=useState('');
 const preferences:DummyPreferences={schema:1,targetCount,targetsHit,spread,duration,gap,hurtGap,level:'1',mode,boss,signature,jerrySignature,burnCrit,ranking};
 const validPreferences=isDummyPreferences(preferences);
 const shared=sharedDummyScene(preferences);
 function restorePreferences(p:DummyPreferences){
  setTargetCount(p.targetCount);setTargetsHit(p.targetsHit);setSpread(p.spread);setDuration(p.duration);setGap(p.gap);
  resetLegacyLevel();setMode(p.mode);setBoss(p.boss);setRanking(p.ranking);
 }
 // Only explicit preference save writes draft data; ordinary trials and scene
 // edits stay transient. Restore the selected role's saved preferences.
 useEffect(()=>{restorePreferences(savedPreferences??defaultDummyPreferences);},[previewProfile,savedPreferences]);
 useEffect(()=>{setPreferenceMessage('');},[previewProfile]);

 // Group the picker by canonical base card ID, but keep the exact registered
 // variant/lap/plus key and its own effects, metrics and GS intact.
 const cardsWithEffects=useMemo(()=>{
  const byCard=new Map<string,CardOption[]>();
  if(!Number.isSafeInteger(cardStep)||cardStep<=0)return [];
  for(const option of options) {
   if(!isDamageTrialCard(option,cardStep))continue;
   const id=String(option.card.id%cardStep);
   const versions=byCard.get(id)??[];
   versions.push(option);
   byCard.set(id,versions);
  }
  for(const versions of byCard.values())versions.sort((a,b)=>
   Number(!!a.card.raidVariant)-Number(!!b.card.raidVariant)||
   (a.card.raidDifficulty??0)-(b.card.raidDifficulty??0)||
   (a.lap??(a.plus?99:0))-(b.lap??(b.plus?99:0))||a.plus-b.plus||a.key.localeCompare(b.key,'en',{numeric:true}));
  return [...byCard].sort(([idA,a],[idB,b])=>a[0].card.name.localeCompare(b[0].card.name,'zh-TW')||Number(idA)-Number(idB));
 },[options,cardStep]);
 const trialVersions=cardsWithEffects.find(([id])=>id===trialId)?.[1]??[];
 const trial=trialVersions.find(option=>option.key===trialKey);
 const placement=trialPlacement(slots,trial,replacement);
 const replacementSlot=placement?.slot;
 const equipped=slots.flatMap(slot=>slot.current?[slot.current]:[]);
 const trialReady=!!trial&&!!replacementSlot;
 const trialCards=placement?.cards??equipped;
 const currentPanel=trialReady?panelFor(trialCards):panel;
 const abilityFor=(card:CardOption|null)=>{if(!card||previewProfile===null)return undefined;const ability=dummyCardAbility(card,cardStep);return !privateCurrent?legacyEffectsAllowed?ability:undefined:ability&&latestCompatibleDummyAbility(card,cardStep,latestMechanics)?ability:undefined;};
 const abilities=trialCards.flatMap(card=>{const ability=abilityFor(card);return ability?[ability]:[];});
 const unmodeled=[...new Map(trialCards.flatMap(card=>card?.special.length&&!abilityFor(card)?[[card.key,card] as const]:[])).values()];
 const size=privateCurrent?(shared?.targetCount??4):Math.trunc(numberIn(targetCount,4,1,12));
 const hitsPerWave=privateCurrent?(shared?.targetsHit??size):Math.trunc(numberIn(targetsHit,size,1,size));
 const seconds=privateCurrent?(shared?.duration??30):numberIn(duration,30,1,120);
 const waveGap=numberIn(gap,cooldownSeconds(4,panel.haste),.1,120);
 const levelSource='manual' as const;
 // The normal simulator is fixed at Lv.1. A temporary opt-in exists only
 // for legacy comparison, never for character state or saved preferences.
 const usingLegacyLevel=legacyOpen&&legacyLevelOptIn&&tab==='report'&&isCutter&&!trialId;
 const level=usingLegacyLevel?manualLevel:'1';
 const skillLevel=Number(level);
 const validLevel=Number.isInteger(skillLevel)&&skillLevel>=1&&skillLevel<=30;
 // A trial always uses the model, but the original role's measured input remains intact.
 const measuredHit=trialId?0:numberIn(measured,0,0,1e30);
 const directReady=!(fullRoleView&&tab==='report')&&isCutter&&(!privateCurrent||!!shared&&validPreferences)&&previewProfile!==null&&(!trialId||!privateCurrent&&legacyEffectsAllowed)&&!!chosenRow&&!chosenRow.blocked&&(!packedTalent||!!talentCatalog&&!skillLinkage?.problem);
 const directAvailable=validLevel&&directReady;
 const newSignature=1,oldSignature=1;
 const run=(newer:boolean,stats:Panel,active:typeof abilities,bonus=skillBonus,atLevel=skillLevel)=>{
  const {direct,baseBeforeSignature,overflow,bossFactor}=cutterDirect({modelId:CURRENT_MODEL,job,skill:'rolling_cutter',
   level:atLevel,mode,stats,bonus,signature:newer?newSignature:oldSignature,boss,measuredHit});
  const scenario:DummyScenario={
   duration:seconds,gap:waveGap,targetCount:size,targetsHit:hitsPerWave,radius:privateCurrent?(shared?.radius??1):numberIn(spread,1,0,60),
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
 // Normal preview/trials do not consume a legacy level even while its
 // comparison panel is open. Unknown/invalid legacy input cannot block Lv.1.
 const normalPreviousRun=skillLevel===1?previousRun:directReady&&modelMode!=='reference'?run(false,currentPanel,abilities,skillBonus,1):undefined;
 const normalNextRun=skillLevel===1?nextRun:directReady&&modelMode!=='jerry'?run(true,currentPanel,abilities,skillBonus,1):undefined;
 const normalRun=normalPreviousRun??normalNextRun;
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
 const countersAllowed=legacyEffectsAllowed&&!privateCurrent&&validLevel&&previewProfile!==null&&job==='guillotine_cross'&&modelMode==='compare'&&!measured.trim()&&!trialId;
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

 const previewBase=(privateCurrent||legacyEffectsAllowed)&&showPreview&&normalRun&&!trialId&&previewProfile!==null?{
  modelId:CURRENT_MODEL,job,skill:'rolling_cutter' as const,level:1,mode,skillBonus,trial:false as const,
  signatureEnabled:signature,burnCrit,duration:seconds,gap:waveGap,targetCount:size,targetsHit:hitsPerWave,
  radius:normalRun.scenario.radius,crit:panel.crit,critMultiplier:panel.critMult,dotBonus:panel.dot,
  hpBonus:normalRun.scenario.hpBonus,burnMultiplier:normalRun.scenario.burnMultiplier,primaryBoss:boss,
  direct:measuredHit>0?{basis:'measured-input-estimate' as const,measuredCrit:measuredHit,overflow:normalRun.overflow}:
   {basis:'model-input-estimate' as const,baseBeforeSignature:normalRun.baseBeforeSignature,overflow:normalRun.overflow,
    bossFactor:normalRun.bossFactor},
 }:null;
 const validShared=[duration,targetCount,spread].every(x=>x.trim())&&Number(duration)===seconds&&Number(targetCount)===size&&
  Number(spread)===normalRun?.scenario.radius&&(!gap||Number(gap)===waveGap)&&
  (!targetsHit||Number(targetsHit)===hitsPerWave)&& (!!trialId||!measured||measuredHit>0&&Number(measured)===measuredHit);
 const transientBase=legacyEffectsAllowed&&!privateCurrent&&showPreview&&trialReady&&normalRun&&job==='guillotine_cross'&&previewProfile!==null?{
  level:1,mode,skillBonus,signatureEnabled:signature,burnCrit,duration:seconds,gap:waveGap,targetCount:size,targetsHit:hitsPerWave,
  radius:normalRun.scenario.radius,primaryBoss:boss,
 }:null;
 const transientSelection=trialReady&&trial?{key:trial.key,name:trial.name,...(replacementSlot?.current?{replacement:{slotId:replacementSlot.id,cardKey:replacementSlot.current.key}}:{})}:null;
 const currentSlotKey=JSON.stringify(slots.map(slot=>[slot.id,slot.current?.key??null,selected[slot.id]??null]));
 const observedCaptureIdentity=JSON.stringify([privateCurrent?shared:undefined,previewProfile,weaponKey,ascensionInputKey,packedTalent,selected,gearSkillDamage,skillLinkage?.rows,slots.map(slot=>[slot.id,slot.current?.key??null])]);
 const coverageKey=JSON.stringify([weaponKey,previewProfile,job,chosenSkill,modelMode,trialId,currentSlotKey,observedCaptureIdentity,duration,targetCount,targetsHit,spread,gap,hurtGap,level,mode,boss,signature,burnCrit,jerrySignature,measured]);
 const currentCoverage=coverage?.key===coverageKey?coverage.capture:null;
 const configCoverage=useMemo(()=>currentConfigCoverage(slots.flatMap(slot=>slot.current?[slot.current]:[]),slots,selected,cardStep,isCutter?mode:'unknown',previewProfile===null),[slots,selected,cardStep,isCutter,mode,previewProfile]);
 useEffect(()=>{setCoverage(previous=>previous?.key===coverageKey?previous:null);setTraceError('')},[coverageKey]);
 function captureCoverage(capture:CoverageCapture|null){setCoverage(capture?{key:coverageKey,capture}:null);setTraceError('')}
 function selectSkill(id:string){
  setChosenSkill(id);
  setMeasured('');setObservation(null);setTrialId('');captureCoverage(null);setCaptureNotice('');
 }
 function traceCoverage(){
  if(!currentCoverage?.trace)return;
  try{captureCoverage({runs:currentCoverage.trace()});}
  catch{setTraceError('本次特效事件無法完整追蹤，仍保留原始模型戰報。');}
 }
 const v2Panel=(
  <details className="dummy-box dummy-detail" open={showPreview} onToggle={e=>{setShowPreview(e.currentTarget.open);if(!e.currentTarget.open)captureCoverage(null)}}>
   <summary>目前配裝傷害試算</summary>
   {showPreview&&(trialId?(transientBase&&transientSelection&&validShared?
    <Suspense fallback={<p>正在計算試用傷害…</p>}>
     <TrialPreview key={JSON.stringify([previewProfile,weaponKey,levelSource,transientBase,transientSelection,cardStep,equipped.map(c=>c.key),trialCards.map(c=>c?.key),panel,currentPanel,modelMode])}
      base={transientBase} selection={transientSelection} cardStep={cardStep} modelMode={modelMode}
      current={{cards:equipped,panel}} candidate={{cards:trialCards.filter((card):card is CardOption=>!!card),panel:currentPanel}} currentRawFlee={rawGearCardFleeFor?.(equipped)} candidateRawFlee={rawGearCardFleeFor?.(trialCards)}/>
    </Suspense>:<><p>請先停用試用卡，再預覽目前配裝。</p><p>目前技能或場景缺少可驗證的傷害公式，無法比較。</p></>):previewProfile===null?<p>角色版本或存檔無法核對，暫停預覽。</p>:
    !previewBase?<p>角色、技能或天賦資料尚未完整，暫無可計算的傷害。</p>:!validShared?<p>請核對上方時間、目標、間隔及暴擊輸入。</p>:
    <Suspense fallback={<p>正在載入傷害試算…</p>}>
     <Preview key={JSON.stringify([previewProfile,weaponKey,levelSource,previewBase,cardStep,currentSlotKey,panel.hp,modelMode,packedTalent])}
      base={previewBase} latestMechanics={privateCurrent?latestMechanics:undefined} talentCatalog={talentCatalog} packedTalent={packedTalent} cards={equipped} slots={slots} cardStep={cardStep} measured={measured} panelHp={panel.hp} rawGearCardFlee={rawGearCardFleeFor?.(equipped)} reference={newSignature} selected={selected} saveSnapshot={saveSnapshot} modelMode={modelMode} onCoverage={captureCoverage}
      compareConfig={trialId||modelMode!=='compare'?undefined:{identity:JSON.stringify([weaponKey,ascensionInputKey]),cardStep,slots,skillBonus,compareWeapons,panelFor,ascensionPlan}}/>
    </Suspense>)}
  </details>
 );
 const sharedFields=<>     <label>玩法<select value={mode} onChange={event=>setMode(event.target.value==='raid'?'raid':'expedition')}>
      <option value="raid">團本</option><option value="expedition">一般遠征</option>
     </select></label>
     <label>主目標<select value={boss?'boss':'normal'} onChange={event=>setBoss(event.target.value==='boss')}>
      <option value="boss">首領</option><option value="normal">一般怪</option>
     </select></label>
     <DummyField label="目標總數" value={targetCount} onChange={setTargetCount} min={1} max={12} step={1}/>
     <DummyField label="每波命中幾隻" value={targetsHit} onChange={setTargetsHit} min={1} max={size} step={1} placeholder={String(size)}/>
     <DummyField label="小怪離主目標（公尺）" value={spread} onChange={setSpread} min={0} max={60}/>
     <DummyField label="測試時間（秒）" value={duration} onChange={setDuration} min={1} max={120}/>
</>;
 const scenePreferences=    <details className="dummy-detail"><summary>木樁場景偏好</summary>
     <p className="loadout-effects">保存目前一般場景與戰報排序，跟隨各角色草稿及移機碼。一般技能等級固定 Lv.1；舊版相容校正、實測單次暴擊、試用卡、實測 DPS、模型結果及 V2 條件不存入偏好。</p>
     <button type="button" disabled={!savePreferences||!validPreferences} onClick={()=>{
      if(savePreferences&&validPreferences)setPreferenceMessage(savePreferences(preferences)?'木樁場景偏好已保存於本機角色草稿。':'偏好未保存，請保留設定並重試。');
     }}>儲存目前木樁場景</button>
     <button type="button" onClick={()=>{restorePreferences(savedPreferences??defaultDummyPreferences);setPreferenceMessage('已載入保存的場景（未修改存檔）。');}}>載入已儲存場景</button>
     {!validPreferences&&<p>請核對數值範圍後才能保存場景。</p>}{preferenceMessage&&<p role="status">{preferenceMessage}</p>}
    </details>;
 const talentAndSkillNotes=<>
   {selectedTalentEvents.length>0&&<section className="dummy-box" aria-label="天賦獨立傷害來源">
     <h4>天賦獨立傷害來源</h4><p>以下是已點選、具獨立傷害事件的天賦；尚無完整結算資料的列出條件，但不算進目前傷害總額。</p>
     <div className="dummy-talent-event-list">{selectedTalentEvents.map(event=><details key={event.nodeId}><summary>{selectedTalentEventSkillLabel(event.trigger,chosenSkill,chosenRow?.skill,skillCatalog)}・{event.label} <small>傷害尚未計入</small></summary><p>觸發：{event.trigger}</p><p>{event.event}</p><dl className="dummy-source-summary"><div><dt>累計傷害</dt><dd>—</dd></div><div><dt>DPS</dt><dd>—</dd></div><div><dt>最高一擊</dt><dd>—</dd></div><div><dt>開始造成傷害</dt><dd>—</dd></div></dl></details>)}</div>
   </section>}
   {skillLinkage&&<details className="dummy-detail"><summary>技能與天賦計算來源</summary>{modelMode!=='jerry'&&skillCatalog&&chosenRow&&<><HansSkillConditionDetails catalog={skillCatalog} job={job} skill={chosenSkill}/><AllJobSkillReference catalog={skillCatalog} job={job} skill={chosenSkill}/></>}<CurrentDummySkill rows={skillLinkage.rows} skill={chosenSkill} onSkill={selectSkill} effects={talentEffects} problem={talentError||skillLinkage.problem} picker={false} details/></details>}
 </>;
 return <section className="loadout-section loadout-training-dummy dummy-acceptance" aria-label="傷害木樁">
  <header className="dummy-header"><div><h2>傷害木樁</h2><p>{internalCandidate?'沿用目前角色配裝，查看全角色或單一技能傷害。':'沿用目前角色配裝，選擇技能查看傷害。'}</p></div>
   {!privateCurrent&&<label>規則版本<select aria-label="木樁規則版本" value={modelMode} onChange={e=>{setModelMode(e.target.value as DummyModelMode);setLegacyOpen(e.target.value==='compare');resetLegacyLevel();captureCoverage(null);setCaptureNotice('');}}>
    <option value="jerry">{import.meta.env.VITE_JERRY_PRIVATE_SITE==='1'?'Jerry（傷害待實測）':'Jerry 現行模型（預設）'}</option><option value="reference">HANS 先行參考模型</option><option value="compare">Jerry／HANS 同條件比較</option>
   </select></label>}
   {privateCurrent&&<p className="loadout-effects">{legacyEffectsAllowed?'傷害與特效仍須用遊戲木樁實測校正。':'基礎技能及參數一致的卡片特效可試算；其他特效不計入。'}</p>}
  </header>
  {privateCurrent&&<section className="dummy-box dummy-scene-card dummy-shared-scene" aria-label="戰鬥環境"><h3>戰鬥環境</h3><p>所有技能及試用卡片共用以下設定。</p><div className="loadout-fields dummy-fields">{sharedFields}</div>{!shared&&<p role="alert">請核對目標數、命中數、距離及測試時間。</p>}{scenePreferences}</section>}
  <nav className="dummy-page-tabs" role="tablist" aria-label="木樁功能頁籤">
   {tabs.map(([id,label],index)=><button type="button" role="tab" id={'dummy-tab-'+id} aria-selected={tab===id} aria-controls={'dummy-panel-'+id}
    tabIndex={tab===id?0:-1} key={id} onClick={()=>{if(id!=='trial'&&trialId){setTrialId('');setTrialKey('');setReplacement('');captureCoverage(null)}setTab(id)}} onKeyDown={event=>{
     if(!['ArrowLeft','ArrowRight','Home','End'].includes(event.key))return;event.preventDefault();
     const at=event.key==='Home'?0:event.key==='End'?tabs.length-1:(index+(event.key==='ArrowLeft'?-1:1)+tabs.length)%tabs.length;
     if(tabs[at][0]!=='trial'&&trialId){setTrialId('');setTrialKey('');setReplacement('');captureCoverage(null)}setTab(tabs[at][0]);document.getElementById('dummy-tab-'+tabs[at][0])?.focus();
    }}>{label}</button>)}
  </nav>
  <section role="tabpanel" aria-labelledby="dummy-tab-report" id="dummy-panel-report" hidden={tab!=='report'}>
   {internalCandidate&&<div className="dummy-report-view-switch" role="group" aria-label="戰報範圍">
    <button type="button" aria-pressed={fullRoleView} onClick={()=>setReportView('role')}>全角色</button>
    <button type="button" aria-pressed={!fullRoleView} onClick={()=>setReportView('skill')}>單一技能</button>
   </div>}
   {fullRoleView&&InternalRoleBattle?(tab==='report'&&<Suspense fallback={<p role="status">正在載入角色戰報…</p>}><InternalRoleBattle role={combatState} scene={shared} available={previewProfile!==null}/></Suspense>):<>
   <div className={'dummy-workbench'+(isCutter?' dummy-workbench-cutter':'')}>
    <div className="dummy-workbench-settings">
     <h3 className="dummy-workbench-heading">01　試算設定</h3>
  {skillCatalogError?<p role="alert">技能圖鑑載入失敗，暫停角色技能模型。</p>:!skillLinkage?<p role="status">正在核對角色技能…</p>:<CurrentDummySkill rows={skillLinkage.rows} skill={chosenSkill} onSkill={selectSkill} effects={talentEffects} problem={talentError||skillLinkage.problem} picker={true}/>}
  {chosenSkill&&<><label className="dummy-check dummy-advanced-third-toggle"><input type="checkbox" checked={advancedThird} onChange={e=>{setAdvancedThird(e.target.checked);setSignatureChoice('')}}/><span>是否進階三轉</span></label>{advancedThird&&<AdvancedSignatureReference job={job} skill={chosenSkill} selected={modelMode!=='jerry'&&selectedSignature} onSelected={modelMode==='jerry'?undefined:value=>setSignatureChoice(value?job+':'+chosenSkill:'')}/>}</>}
  {isCutter&&<>  <p className="loadout-effects">迴旋斬配裝推估（非實戰）。</p>
  <p data-level-source={levelSource}>技能等級 Lv.1（固定預設）</p>
  <div className="dummy-box dummy-scene-card">
    <h3>{privateCurrent?'迴旋斬專屬設定':'戰鬥環境'}</h3>
    <div className="loadout-fields dummy-fields">
     {!privateCurrent&&sharedFields}
     <DummyField label="每波命中間隔（秒）" value={gap} onChange={setGap} min={.1} max={120} placeholder={waveGap.toFixed(2)}/>
     <DummyField label="實測單次暴擊（選填）" value={measured} onChange={setMeasured} min={1} max={1e30} placeholder="留空依配裝估算"/>
    </div>
    {!privateCurrent&&scenePreferences}
  </div>
</>}
    </div>
    <div className="dummy-workbench-results">
     <h3 className="dummy-workbench-heading">02　傷害結果</h3>
   {privateCurrent&&!isCutter&&!detectingOnly&&chosenRow?.skill&&!chosenRow.blocked&&!autoRef&&!scheduledSkill&&<section className="dummy-box" aria-label="技能基礎資料" data-current-skill-reference={chosenSkill}>
    <h4>{localizedSkillName(chosenRow.skill)}</h4><p role="status">{skillSummary?.damageDeclaration==='none-described-not-runtime-zero'?skillSummary.categoryLabel+'：不列為獨立傷害。':'此技能尚無完整傷害公式，目前可查看基礎資料。'}</p>
    <dl>{skillSummary?.damageDeclaration!=='none-described-not-runtime-zero'&&<><dt>基礎傷害係數</dt><dd>{chosenRow.skill.baseDamage??'尚未收錄'}</dd></>}<dt>冷卻時間</dt><dd>{chosenRow.skill.cooldown===null?'尚未收錄':chosenRow.skill.cooldown+' 秒'}</dd></dl>
    {skillSummary?<><p>{skillSummary.playerText}</p>{skillSummary.calculableCondition&&<p>{skillSummary.calculableCondition}</p>}{skillSummary.damageDeclaration!=='none-described-not-runtime-zero'&&skillSummary.unknownReason&&<p>尚缺：{skillSummary.unknownReason}</p>}</>:chosenRow.skill.description&&<p>{chosenRow.skill.description}</p>}{conditionRef&&<p>已登錄的觸發條件可在下方查看，尚未等同完整戰報。</p>}
   </section>}
   {!chosenSkill?<p role="status">請選擇技能。</p>:skillCatalogError?<p role="alert">技能資料載入失敗，請重新整理。</p>:!skillLinkage?<p role="status">正在載入角色技能。</p>:previewProfile===null?<p role="status">目前配裝的傷害尚缺必要資料。</p>:!chosenRow?<p role="status">此角色沒有該技能，請重新選擇。</p>:chosenRow.blocked?<p role="status">目前天賦未選此技能，請先確認角色配點。</p>:null}
   {modelMode!=='reference'&&detectingOnly&&skillCatalog&&chosenRow&&!chosenRow.blocked&&previewProfile!==null&&<JerryDetectingPreview catalog={skillCatalog} job={job}/>}
   {modelMode!=='reference'&&!isCutter&&skillCatalog&&chosenRow&&!chosenRow.blocked&&previewProfile!==null&&<JerryCurrentHitPreview scene={privateCurrent?shared:undefined} advanced={privateCurrent&&advancedThird} catalog={skillCatalog} job={job} skill={chosenSkill} panel={panel} skillBonus={chosenRow.bonus?.value??0}/>}
   {privateCurrent&&shared&&skillCatalog?.source?.version==='0.28.31'&&skillCatalog.source.sha256==='111e988304356175eb7f1e45e7903b2ff90e9162b23f264e687796612e77178c'&&chosenRow?.skill&&!chosenRow.blocked&&previewProfile!==null&&<OldMageDummyBattleReport job={job} skill={chosenSkill} name={localizedSkillName(chosenRow.skill)} scene={shared} panel={panel} skillBonus={chosenRow.bonus?.value??0} advanced={advancedThird} talentCatalog={talentCatalog} packedTalent={packedTalent}/>}
   {modelMode!=='reference'&&!isCutter&&!scheduledSkill&&skillCatalog&&chosenRow&&!chosenRow.blocked&&previewProfile!==null&&<JerryExplicitConditionPreview scene={privateCurrent?shared:undefined} catalog={skillCatalog} job={job} skill={chosenSkill} panel={panel} skillBonus={chosenRow.bonus?.value??0} contextKey={JSON.stringify([previewProfile,weaponKey,packedTalent,currentSlotKey])}/>}
   {modelMode!=='jerry'&&skillCatalog&&chosenRow&&!chosenRow.blocked&&previewProfile!==null&&<HansCalculatorHitPreview catalog={skillCatalog} job={job} skill={chosenSkill} panel={panel} skillBonus={chosenRow.bonus?.value??0} signatureSelected={selectedSignature}/>}
   {modelMode!=='jerry'&&skillCatalog&&chosenRow&&!chosenRow.blocked&&previewProfile!==null&&<HansExplicitEventPreview key={JSON.stringify(['hans-explicit-events',previewProfile,weaponKey,packedTalent,currentSlotKey])} version="hans-preview" catalog={skillCatalog} job={job} skill={chosenSkill} panel={panel} targetCount={size} mode={mode} boss={boss} skillBonus={chosenRow.bonus?.value??0} signatureSelected={selectedSignature}/>}
   {modelMode!=='jerry'&&skillCatalog&&chosenRow&&!chosenRow.blocked&&previewProfile!==null&&<HansSoulExplosionPreview catalog={skillCatalog} job={job} skill={chosenSkill} contextKey={JSON.stringify([previewProfile,weaponKey,packedTalent,currentSlotKey])}/>}
   {modelMode!=='jerry'&&skillCatalog&&chosenRow&&!chosenRow.blocked&&previewProfile!==null&&<HansOverflowPreview key={JSON.stringify(['hans-overflow',previewProfile,weaponKey,packedTalent,currentSlotKey])} version="hans-preview" catalog={skillCatalog} job={job} skill={chosenSkill} panel={panel} mode={mode} boss={boss}/>}
   {!privateCurrent&&!isCutter&&!(detectingOnly&&modelMode==='jerry')&&chosenRow&&!chosenRow.blocked&&previewProfile!==null&&<Suspense fallback={<p>載入技能試算…</p>}><ObservedSkill sharedScene={privateCurrent?shared:undefined} key={JSON.stringify([previewProfile,job,weaponKey,cardStep,equipped.map(c=>c.key),panel,chosenSkill,modelMode])}
     job={job} records={records} equippedSlots={slots.flatMap(slot=>slot.current?[{slotId:slot.id,card:slot.current}]:[])} captureIdentity={observedCaptureIdentity} catalog={skillCatalog} catalogError={skillCatalogError} skillRows={skillLinkage?.rows??[]} selectedSkill={chosenSkill} onSkill={selectSkill} cards={equipped} cardStep={cardStep} panel={panel} selected={selected} saveSnapshot={saveSnapshot} modelMode={modelMode} onCoverage={captureCoverage}/></Suspense>}



   {!privateCurrent&&talentAndSkillNotes}{privateCurrent&&!isCutter&&<details className="dummy-detail"><summary>天賦與計算限制（查看詳細）</summary>{talentAndSkillNotes}</details>}

   {isCutter&&<>
    {!privateCurrent&&normalRun&&!chosenRow?.blocked&&<p className="loadout-effects" data-cutter-double-scope>目前只計算雙重施放溢出的單擊增傷，額外施放的命中次數及伏擊連鎖尚未納入；以下 DPS 不是完整實戰輸出。</p>}
    {normalRun&&!trialId&&(!Number.isFinite(rawGearCardFleeFor?.(equipped))||!(panel.hp&&panel.hp>0))&&<div className="dummy-box">
      <h4>目前可計算的基本傷害</h4><p>部分卡片的條件仍缺資料；以下僅列已支援的基礎模型，不是完整傷害。</p>
      <DummyBattleReport skill="迴旋斬" runs={[...(normalPreviousRun?[{key:'jerry',label:'Jerry',report:normalPreviousRun.report,allDps:total(normalPreviousRun.report,'damage')/seconds,primaryDps:total(normalPreviousRun.report,'primary')/seconds}]:[]),...(normalNextRun?[{key:'reference',label:'HANS 先行參考',report:normalNextRun.report,allDps:total(normalNextRun.report,'damage')/seconds,primaryDps:total(normalNextRun.report,'primary')/seconds}]:[])]} sourceLabels={labels} configured={abilities.map(a=>a.effect)} scope={ranking} onScope={setRanking} tableLabel="基本傷害來源" unsupported={unmodeled.map(c=>c.name)} support={[]}/>
    </div>}
    {chosenRow?.blocked?<p role="status">此技能目前未選，請確認角色天賦，或改選技能。</p>:trialId?<p>正在試用卡片。請在「試用卡片」頁籤查看試用結果，或停用後看目前配裝。</p>:v2Panel}
    {privateCurrent&&<details className="dummy-detail"><summary>天賦與計算限制（查看詳細）</summary>{normalRun&&!chosenRow?.blocked&&<p className="loadout-effects" data-cutter-double-scope>目前只計算雙重施放溢出的單擊增傷，額外施放的命中次數及伏擊連鎖尚未納入；以下 DPS 不是完整實戰輸出。</p>}{talentAndSkillNotes}</details>}
    {!privateCurrent&&<details className="dummy-box dummy-detail" open={legacyOpen} onToggle={e=>{setLegacyOpen(e.currentTarget.open);if(!e.currentTarget.open)resetLegacyLevel();}}><summary>舊版相容戰報／保存與比較工具</summary>
   <div className="dummy-box">
    <h3>舊版 5 類特效模型（相容功能）</h3>
    <label className="dummy-check"><input type="checkbox" checked={usingLegacyLevel} disabled={!!trialId} onChange={e=>{if(e.target.checked)setLegacyLevelOptIn(true);else resetLegacyLevel();}}/>啟用舊版等級校正（選用）</label>
    {usingLegacyLevel&&<div className="loadout-fields dummy-fields">
     <DummyField label="舊版試算技能等級" value={manualLevel} onChange={setLevel} min={1} max={30} step={1}/>
     <p className="loadout-effects">只調整這個舊版相容戰報，不變更角色技能、一般 Lv.1 傷害或試卡結果。關閉校正即還原；明確保存本次舊版戰報時保留其歷史試算條件。</p>
    </div>}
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
      }catch{setCaptureNotice('本次木樁資料不完整，未保存。');}
     }}>保存本次木樁至角色歷史</button>
     <p className="loadout-effects">{trialId?'試用卡不是目前配裝，請先停用試用。':modelMode!=='compare'?'保存雙側模型歷史前請選同條件比較。':!saveSnapshot?'請先新增或選擇現行規則的模擬角色。':'保留本次場景與兩欄 DPS 模型結果（非遊戲實測DPS），以及已確認的選填實測紀錄；不動卡冊。'}</p>
     {captureNotice&&<p role="status">{captureNotice}</p>}

     {baseline&&next&&<p className="dummy-metrics">參考版試用差值（已計項目）　{compact((total(next,field)-total(baseline,field))/seconds)} DPS</p>}
    </>}
    <details className="dummy-detail"><summary>查看試算依據</summary>
     <p className="loadout-effects">目前配裝暴擊率 {compact(currentPanel.crit)}%，爆傷 ×{compact(currentPanel.critMult)}，持續傷害 +{compact(currentPanel.dot)}%，迴旋斬專屬增傷 +{compact(skillBonus)}%。</p>
     <p className="loadout-effects">{measuredHit>0?'實測暴擊已包含該次天賦、裝備與目標修正。本場每個目標套同一命中基準。':'配裝估算使用技能等級、近戰威力、傷害加成、職業、天賦、裝備、雙重溢出和選定的首領及招牌係數。主目標以外一律當一般怪。'}</p>
     <p className="loadout-effects">小怪以相同半徑圍繞主目標，依距離處理彈跳及濺射。每波從主目標起依序計算命中，木樁不死亡，燃燒只計入時間內的跳傷。</p>
     <p className="loadout-effects">傘蜥王卡片的伏擊列包含直傷額外增量與濺射，不是盜賊天賦的伏擊傷害。盜賊同名天賦的獨立觸發與傷害仍待驗證。重複同卡以最高階特效試算。這一版使用固定命中節奏，尚未納入套裝聯動、怪物死亡補位、副本階段或額外減傷。</p>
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
       <td><CompactNumber value={model.all}/></td><td><CompactNumber value={model.primary}/></td></tr>):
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

    </details>}
   </>}
   {privateCurrent&&<details className="dummy-detail dummy-shared-calibration"><summary>實測戰報與校正（選用）</summary>   {!isCutter&&!(detectingOnly&&modelMode==='jerry')&&chosenRow&&!chosenRow.blocked&&previewProfile!==null&&<Suspense fallback={<p>載入技能試算…</p>}><ObservedSkill embeddedAdvanced sharedScene={privateCurrent?shared:undefined} key={JSON.stringify([previewProfile,job,weaponKey,cardStep,equipped.map(c=>c.key),panel,chosenSkill,modelMode])}
     job={job} records={records} equippedSlots={slots.flatMap(slot=>slot.current?[{slotId:slot.id,card:slot.current}]:[])} captureIdentity={observedCaptureIdentity} catalog={skillCatalog} catalogError={skillCatalogError} skillRows={skillLinkage?.rows??[]} selectedSkill={chosenSkill} onSkill={selectSkill} cards={equipped} cardStep={cardStep} panel={panel} selected={selected} saveSnapshot={saveSnapshot} modelMode={modelMode} onCoverage={captureCoverage}/></Suspense>}<ManualBattleCalibration sharedScene={shared} key={JSON.stringify(shared)}/><ControlledGameTrial sharedScene={shared} key={'controlled'+JSON.stringify(shared)}/></details>}
   {legacyEffectsAllowed&&<DummyCurrentConfigCoverage coverage={configCoverage} runs={currentCoverage?.runs??[]} trial={!!trialId} onOpen={openCoverageDetail}/>}
    </div>
   </div>
   {!privateCurrent&&<details className="dummy-box dummy-detail dummy-advanced-note"><summary>模型規則與來源限制</summary>
    <p className="loadout-effects">選擇單側只計算該模型，雙側比較才運算兩組。來源、卡片完整機制與實測未知均明示，不拿其他職業倍率填補。</p>
   </details>}
   </>}
  </section>
  <section role="tabpanel" aria-labelledby="dummy-tab-effects" id="dummy-panel-effects" hidden={tab!=='effects'}>
   {tab==='effects'&&privateCurrent?(latestCards&&latestMechanics?<LatestDummyEffects membership={currentCardSets} catalog={latestCards} mechanics={latestMechanics} equipped={equipped} cardStep={cardStep} navigation={catalogNavigation} run={currentCoverage?.runs.find(run=>run.key==='jerry')}/>:<p role="status">正在讀取卡片特效…</p>):tab==='effects'&&<><DummyEffectCatalog initialNavigation={catalogNavigation} onNavigationHandled={()=>setCatalogNavigation(undefined)} options={options} setSceneMode={isCutter&&previewProfile!==null?mode:'unknown'} unresolvedSetSlots={previewProfile===null||slots.some(slot=>!!selected[slot.id]&&!slot.current)} equipped={equipped} equippedSlots={slots.flatMap(slot=>slot.current?[{slotId:slot.id,card:slot.current}]:[])} cardStep={cardStep} runs={currentCoverage?.runs??[]} onTrace={currentCoverage?.trace?traceCoverage:undefined} renderReference={props=><EffectV3ReferencePanel key={props.card.key} {...props} roleJobId={job} skillCatalog={skillCatalog} learningRows={skillLinkage?.rows??[]}/>}/>
   {traceError&&<p role="alert">{traceError}</p>}</>}
  </section>
  <section role="tabpanel" aria-labelledby="dummy-tab-trial" id="dummy-panel-trial" hidden={tab!=='trial'}>
   <DummyTrialWorkbench cardGroups={cardsWithEffects} cardId={trialId} card={trial} versions={trialVersions} slots={slots} slotId={replacementSlot?.id??''}
    onCard={id=>{const variants=cardsWithEffects.find(([base])=>base===id)?.[1]??[];const initial=variants.find(option=>!option.card.raidVariant&&option.lap===6)??variants.find(option=>!!option.card.raidVariant&&option.card.raidDifficulty===0&&option.plus===0)??variants[0];setTrialId(id);setTrialKey(initial?.key??'');setReplacement('');setShowPreview(true);captureCoverage(null)}}
    onVersion={key=>{setTrialKey(key);setReplacement('');captureCoverage(null)}}
    onSlot={id=>{setReplacement(id);captureCoverage(null)}} onClear={()=>{setTrialId('');setTrialKey('');setReplacement('');captureCoverage(null)}}
    onScene={()=>{setTrialId('');setTrialKey('');setReplacement('');setTab('report')}} sceneLabel={`${mode==='raid'?'團本':'一般遠征'} · ${seconds} 秒 · ${size} 目標${chosenRow?.skill?' · '+localizedSkillName(chosenRow.skill):''}`}
    evidence={trial&&!privateCurrent?dummyModelEvidence([trial.card.id%cardStep]).map(note=><p key={note}>{note}</p>):null} unavailableReason={privateCurrent?'目前試用卡片的完整傷害尚待核對。':!isCutter?'此技能的傷害公式尚未核實，不能可靠估算試卡後傷害。':undefined} results={!privateCurrent&&isCutter&&trialReady?v2Panel:undefined}/>

  </section>
 </section>;
}
