import type {ReleaseBundle,GameReleaseSnapshot} from './game-release-data';
import {createLatestRoleCardOptions} from './latest-role-card-options';
import {latestRoleSetMembership} from './latest-role-set-membership';
import {buildRoleCombatState} from './role-combat-state';
import {useRoleSkillSource} from './useRoleSkillSource';
import {projectLatestRoleCards,createRoleProjectionWriteGuard} from './latest-role-card-integration';
import {CompactNumber} from './CompactNumber';
import {HansRoleStackPreview} from './HansRoleStackPreview';
import {actualCardTotals} from './inventory-ledger';
import {PhysicalComparison} from './PhysicalComparison';
import {PhysicalInventory} from './PhysicalInventory';
import {InventoryIncome} from './InventoryIncome';
import {CardbookValuation} from './CardbookValuation';
import {MultiRoleDemand} from './MultiRoleDemand';
import {createManualInventory,isManualInventory,previewManualInventory,commitManualInventory,changedManualCounts} from './manual-inventory.ts';
import type {ManualInventoryJournal} from './manual-inventory.ts';
import {SimulationProfiles} from './SimulationProfiles';
import {parseRoleImport,prepareRoleImportWorkspace,roleImportDuplicates,roleImportFormat} from './role-import.ts';
import {preserveBeforeReplace,writeLoadoutSnapshot} from './local-recovery';
import {isGearFavorites,loadoutStorageKey,readFavoriteEnvelope,persistLoadoutWithFavorites,type GearFavorite} from './gear-favorites';
import {loadoutWriteBaseline,requireLoadoutBaseline,StaleLoadoutError} from './loadout-write-baseline';
import {createSimulationSnapshotResult,createSimulationWorkspace,isSimulationWorkspace,snapshotSimulationProfile} from './simulation-workspace.ts';
import {CURRENT_MODEL} from './equipment-comparison';
import {matchesHistory,type RecordedModelDps} from './historical-dps';
import type {SimulationSnapshotResult,SimulationWorkspace} from './simulation-workspace.ts';
import {LoadoutDriveBackup} from './LoadoutDriveBackup';
import {TalentSimulator} from './TalentSimulator';
import {useTalentCatalog} from './useTalentCatalog';
import {loadoutTalentEffects} from './loadout-talents';
import {LoadoutGearEditor} from './LoadoutGearEditor';
import {isStoredGearVersion,isObservedT11Namespace,isLinkedT11VersionKey} from './owner-observed-t11';
import {validObservedT11Affixes,evaluateLoadoutGear,gearPanelStatFields,isOptionalGearAffixSource,loadoutGearScores,loadoutGearVersions,totalGearMetrics,updateGearPanelGs,type LoadoutGear} from './loadout-equipment';
import {gearFitsSlot,gearHandoffDraft,type GearHandoff} from './gear-handoff';
import {EQUIPMENT_QUALITIES,isOneHandedGear,isTwoHandedGear} from './equipment-stats';
import {gearVersionKey,gearVersionLabel} from './equipment-difficulty';
import {LoadoutAscensionPreview} from './LoadoutAscensionPreview';
import {ascensionEfficiency} from './ascension-efficiency';
import {isDummyPreferences,type DummyPreferences} from './dummy-preferences';
import {defaultAscensionTargets,previewLoadoutAscension,type AscensionTargets} from './loadout-ascension';
import {groupInventoryRows,inventoryShortages,inventoryReferenceGroups} from './inventory-view';
import {LoadoutCharacterStatus} from './LoadoutCharacterStatus';
import {LoadoutJobSkillReference} from './LoadoutJobSkillReference';
import {isRecordedSkillLevels,recordSkillLevel,type RecordedSkillLevels} from './recorded-skill-levels';
import {skillDamageAffixNames} from './skill-affix';
import {LoadoutAttributePlanner} from './LoadoutAttributePlanner';
import {allocatedAttackDelta,clearObservedRecord,clearPanelReferences,defaultStatPlan,hasObservedPanel,importObservedPanel,isStatPlan,liveStatPlan,observationReferenceState,panelFields,planStart,projectedPanel,readObservedPanel,remainingAttributePoints,type StatPlan} from './loadout-attributes';
import {cooldownSeconds,overflowCritDamage} from './combat-calculators';
import {baseCriticalMultiplier,characterJobDamageFactor,isDamageAbilityStat,loadoutDamage,modeledAbilityFactors,type LoadoutDamage} from './loadout-damage';
import {compareLoadoutAcquisition, loadoutCostEstimator, loadoutRecipes, SOCKET_MEDAL_FEE, SOCKET_MEDAL_POINT_ESTIMATE} from './loadout-cost';
import {LoadoutCostComparison} from './LoadoutCostComparison';
import {LoadoutCardEffects} from './LoadoutCardEffects';
import type {RaidRecipe} from './loadout-cost';
import {lazy, Suspense, useEffect, useLayoutEffect, useMemo, useRef, useState} from 'react';
import type {ReactNode} from 'react';
import {targetWorkspaceNavTop,workspaceScrollDestination} from './workspace-scroll-anchor';
import {readWorkspaceView,workspaceHistoryTransition,type WorkspaceView} from './workspace-history';
import {DummyPanelBoundary} from './DummyPanelBoundary';
import {ArrowLeft, Diamond, Lock, Shield, Swords, X} from 'lucide-react';
import {baseCardId,isHeroCard} from './card-quick-filters';
import {cardSlot} from './cards/controls';
import {inventoryCardCategories,inventoryCategories,inventoryCategoryNames,orderedInventoryCategories,type InventoryCategory} from './loadout-inventory-categories';
import {ATTRIBUTE_GROUPS, entryMatches} from './search';
import {cardKey, cardOptions, cardVersionKey, cardWithinChapter, characterCardMetrics, formatValue, loadoutCardGs, loadoutDamageStats, metricLabel, metricUnit, type optimizeCards, parts, totalMetrics} from './card-loadout';
import type {FitMessage} from './card-loadout-worker';
import CardLoadoutWorker from './card-loadout-worker?worker&inline';
import type {CardOption, FitSlot, Minimum} from './card-loadout';
import type {Card, Equipment, LapRules, Stage} from './types';
import {observedCardPrice,MARKET_QUOTES, TRADE_SNAPSHOT_DATE, LISTING_SNAPSHOT_DATE, UNQUOTED_FIFTH_TIER_POINTS} from './card-trade-prices';
import './card-loadout.css';
import './inventory-accept.css';
import './role-workspace.css';
import './role-stats-rc19.css';
import './dummy-role-header.css';
import {CardTradePrice} from './CardTradePrice';
import {formatPrice} from './format-price';
import {type Equipped,type EquipmentGs,type WeaponPlan,type WeaponPlans,weaponPlanNames,socketCaps,socketLayout,switchPlan,migrateFullSchemes,copyScheme,clearActiveScheme,resolveEquipment,dummyInputs,weaponCandidates} from './weapon-plans';

const TrainingDummy=import.meta.env.VITE_PUBLIC_MODE!=='1'||import.meta.env.VITE_JERRY_TRAINING_DUMMY==='1'
 ? lazy(()=>import('./LoadoutTrainingDummy')) : null;

function RoleStatusTools({sets,observed,advanced}:{sets:ReactNode;observed:ReactNode;advanced:ReactNode}){
 const [open,setOpen]=useState<'sets'|'observed'|'advanced'|null>(null);
 const controls=[['sets','生效的裝備套裝'],['observed','已記錄的遊戲面板'],['advanced','進階設定']] as const;
 const panels={sets,observed,advanced};
 return <div className="loadout-status-toolbar" role="group" aria-label="角色狀態工具">
  {controls.map(([key,label])=><button key={key} type="button" data-status-tool={key}
   aria-expanded={open===key} aria-controls={'role-status-tool-'+key}
   onClick={()=>setOpen(previous=>previous===key?null:key)}>{label}</button>)}
  {controls.map(([key,label])=><section key={key} id={'role-status-tool-'+key}
   className="loadout-status-tool-content" aria-label={label} hidden={open!==key}>{panels[key]}</section>)}
 </div>;
}

function Panel({title,children,onClose,headerAction,headerNote,wide=false,side=false,gearLayout=false,navigationKey}:{navigationKey?:string;
 title:string;children:ReactNode;onClose:()=>void;headerAction?:ReactNode;headerNote?:string;wide?:boolean;side?:boolean;gearLayout?:boolean;
}) {
 const dialog = useRef<HTMLDialogElement>(null);
 useEffect(() => { dialog.current?.showModal(); }, []);
 useEffect(()=>{
  if(navigationKey===undefined||!dialog.current)return;
  const panel=dialog.current;panel.scrollTop=0;
  if(!panel.contains(document.activeElement))panel.querySelector('h2')?.focus({preventScroll:true});
 },[navigationKey]);
 const close = <button type="button" aria-label="關閉" onClick={onClose}><X size={20}/></button>;
 return <dialog ref={dialog} className={'loadout-panel'+(wide?' loadout-panel-wide':'')+(side?' loadout-panel-side':'')+(gearLayout?' loadout-panel-gear-config':'')} aria-label={title} onCancel={onClose}>
  {headerAction ? <header className="loadout-picker-header">
   <div className="loadout-picker-title"><h2 tabIndex={navigationKey!==undefined?-1:undefined}>{title}</h2>
    {headerNote&&<small title={headerNote}>{headerNote}</small>}
   </div>
   <div className="loadout-picker-actions">{headerAction}{close}</div>
  </header> : <header><h2 tabIndex={navigationKey!==undefined?-1:undefined}>{title}</h2>{close}</header>}
  {children}
 </dialog>;
}

const cardKinds = [['all','全部'],['hero','英雄卡'],['normal','一般卡'],['raid','副本卡']] as const;
type PickerKind = typeof cardKinds[number][0];
const cardKindOf = (card:Card) => card.raidVariant ? 'raid' : isHeroCard(card.id) ? 'hero' : 'normal';

function StatGrid({totals,before}:{totals:Map<string,number>;before?:Map<string,number>}) {
 const keys = [...new Set([...totals.keys(),...(before?.keys() ?? [])])];
 return keys.length ? <dl className="loadout-stats">{keys.map(key => {
  const unit = metricUnit(key);
  return <div key={key}><dt>{metricLabel(key)}</dt><dd>
   {before && <small>{formatValue(before.get(key) ?? 0)}{unit} → </small>}
   {formatValue(totals.get(key) ?? 0)}{unit}
  </dd></div>;
 })}</dl> : <p>尚無卡片數值加成。</p>;
}

function CardSpecialEffectList({cards}:{cards:(CardOption|null)[]}) {
 const distinct = new Map(cards.flatMap(card=>card?.special.length ? [[card.key,card] as const] : []));
 return distinct.size ? <ul>{[...distinct.values()].flatMap(card=>
  card.special.map((effect,index)=><li key={card.key+':'+index}>{effect} <small>（{card.name}）</small></li>))}</ul> : null;
}


type Settings = {
 damageTarget?:LoadoutDamage['target']; damageKind?:LoadoutDamage['kind']; damageAtk?:number; damageBonus?:number; damageBossElite?:number; damageBossUndead?:number; damageCrit?:number; damageCritBonus?:number; damageMinGs?:number; damageCopyLimit?:number; damageCanCrit?:boolean; damageMarked?:boolean; damageBurning?:boolean; damageLinks?:number;
 mode:'max'|'attribute'|'target'|'damage'; ranking?:'damage'|'gs'|'attribute'; bannedCards?:number[]; priority:string; source:'all'|'owned'; kind:string;
 maxPlus:number; maxChapter?:number; allowOpen?:boolean; maxOpenings?:number; costAware?:boolean; maxPoints?:number; baseline:string; baselineCardGs:number|null; target:string; baselineCards?:Equipped;
};
const defaultMaxPlus = 2;
const defaultSettings:Settings = {
 mode:'damage',priority:'pickupRadius%',source:'all',kind:'all',maxPlus:defaultMaxPlus,baseline:'',baselineCardGs:null,target:''
};

const equipmentGsFields = [['base','基礎 GS'],['final','最終 GS']] as const;
const defaultWeaponPlans:WeaponPlans<Scheme> = {scope:'full-v1',active:0,stored:weaponPlanNames.map(()=>null),names:[...weaponPlanNames]};
const savedExtraLimit = (key:string)=>key==='main' ? socketCaps.twoHand-4 : key==='off:shield' ? socketCaps.shield-2 : 2;
const maximumOpenings = parts.length*2+socketCaps.shield-4;
type Scheme = WeaponPlan & {
 lap:number; job:string; settings:Settings; minimums:Minimum[]; preserve:string[];
 statPlan?:StatPlan; talentBuilds?:Record<string,string>; recordedSkillLevels?:RecordedSkillLevels;
 ascensionTargets?:AscensionTargets; dummyPreferences?:DummyPreferences;
};
type Draft = Scheme & {weaponPlans?:WeaponPlans<Scheme>};
type Save = {name:string; draft:Draft};
type Storage = {gearFavorites?:GearFavorite[];inventoryJournal?:ManualInventoryJournal;characters?:SimulationWorkspace<Draft>;draft?:Draft; saves?: (Save|null)[]; owned?:Record<string,number>; raidRecipes?:Record<string,RaidRecipe>; cardPrices?:Record<string,number>};
type Backup = Required<Omit<Storage,'cardPrices'|'characters'|'inventoryJournal'|'gearFavorites'>> & Pick<Storage,'cardPrices'|'characters'|'inventoryJournal'|'gearFavorites'>;
const backupFormat = 'ro-card-loadout-v1';
const isRecord = (value:unknown):value is Record<string,unknown> =>
 !!value && typeof value === 'object' && !Array.isArray(value);
const stringValue = (value:unknown) => typeof value === 'string';
const finiteNumber = (value:unknown) => typeof value === 'number' && Number.isFinite(value);
const ratingValue = (value:unknown):value is number => typeof value === 'number' && Number.isFinite(value) && value >= 0;
const countValue = (value:unknown):value is number => typeof value === 'number' && Number.isSafeInteger(value) && value >= 0;
const shortSocketName=(card:CardOption)=>card.name.replace(/卡片(?=＋\d+$|$)/,'');
const inventoryVersion = (option?:CardOption) =>
 option?.lap == null ? option?.version ?? '待辨識' : option.lap === 1 ? '原卡' : '改'+(option.lap-1);

function InventoryEditor({initialKey,options,owned,onSave,onClose,error}:{
 initialKey:string;options:CardOption[];owned:Record<string,number>;
 onSave:(key:string,count:number)=>void;onClose:()=>void;error:string;
}) {
 const [query,setQuery] = useState('');
 const [key,setKey] = useState(initialKey);
 const [amount,setAmount] = useState(initialKey ? String(owned[initialKey] ?? 0) : '1');
 const matches = query.trim() ? options.filter(option => entryMatches(option.card,query.trim(),'all')) : [];
 const current = initialKey ? options.find(option=>option.key===initialKey) : undefined;
 const count = Number(amount);
 const valid = !!key && amount.trim() !== '' && countValue(count);
 return <Panel title={initialKey ? '修改卡片庫存' : '新增卡片庫存'} onClose={onClose}>
  <form onSubmit={event=>{event.preventDefault();if(valid)onSave(key,count);}}>
   {initialKey ? <p><strong>{current?.card.name ?? initialKey}</strong>・{inventoryVersion(current)}</p> :
    <div className="loadout-fields">
     <label>搜尋卡片<input type="search" value={query} placeholder="輸入卡片名稱"
      onChange={event=>{setQuery(event.target.value);setKey('');setAmount('1');}}/></label>
     <label>卡片版本<select value={key} disabled={!matches.length} onChange={event=>{
      const nextKey=event.target.value;
      setKey(nextKey);setAmount(String(owned[nextKey] ?? 1));
     }}>
      <option value="">{query.trim()&&!matches.length ? '找不到符合的卡片' : '請選擇卡片與版本'}</option>
      {matches.map(option=><option value={option.key} key={option.key}>{option.card.name}・{inventoryVersion(option)}</option>)}
     </select></label>
    </div>}
   <div className="loadout-fields">
    <label>卡冊張數<input type="number" min="0" step="1" inputMode="numeric" required autoFocus={!!initialKey} value={amount}
     onChange={event=>setAmount(event.target.value)}/></label>
   </div>
   <p className="loadout-effects">輸入目前卡冊的總張數，可填 0 清除庫存。</p>
   {error&&<p role="alert">{error}</p>}
   <footer><button type="button" onClick={onClose}>取消</button>
    <button type="submit" className="loadout-primary" disabled={!valid}>儲存張數</button></footer>
  </form>
 </Panel>;
}

const priceValue = (value:unknown) => typeof value === 'number' && value >= 0 &&
 Number.isSafeInteger(Math.round(value*10)) && Math.round(value*10)/10 === value;
const recordOf = (value:unknown, valid:(entry:unknown)=>boolean):value is Record<string,unknown> =>
 isRecord(value) && Object.entries(value).every(([key,entry]) =>
  !['__proto__','constructor','prototype'].includes(key) && valid(entry));
const validAscensionGoal = (value:unknown) => countValue(value) && value<=5;
const validAscensionTargets = (value:unknown):value is AscensionTargets =>
 isRecord(value) && validAscensionGoal(value.defaultGoal) && recordOf(value.byCard,validAscensionGoal) &&
 Object.keys(value.byCard).every(key=>/^\d+$/.test(key) && countValue(Number(key))) &&
 (value.bySlot===undefined || recordOf(value.bySlot,entry=>
  isRecord(entry) && countValue(entry.cardId) && (entry.goal==='replace'||validAscensionGoal(entry.goal)))) &&
 (value.currentGs===undefined || typeof value.currentGs==='string' && countValue(Number(value.currentGs))) &&
 (value.chapterFilter===undefined || typeof value.chapterFilter==='string');
const validScores = (value:unknown):value is EquipmentGs =>
 isRecord(value) && equipmentGsFields.every(([field])=>value[field] === undefined || countValue(value[field]));
const validEquipmentGs = (value:unknown):value is Record<string,EquipmentGs> => recordOf(value,validScores);

const validGearLoadout = (value:unknown):value is Record<string,LoadoutGear> =>
 recordOf(value,entry=>isRecord(entry) && countValue(entry.itemId) && isStoredGearVersion(entry.version) &&
  (!(isObservedT11Namespace(entry.version)||isLinkedT11VersionKey(entry.version))||validObservedT11Affixes(entry.affixes)) &&
  (entry.panelVit===undefined || countValue(entry.panelVit)) &&
  (entry.panelStats===undefined || isRecord(entry.panelStats) && Object.entries(entry.panelStats).every(([key,value])=>
   gearPanelStatFields.some(([field])=>field===key) && typeof value==='number' && Number.isFinite(value) && value>=0)) &&
  countValue(entry.refine) && entry.refine<=10 && countValue(entry.stars) && entry.stars<=10 &&
  countValue(entry.quality) && entry.quality<=4 && (entry.actualGs===undefined ||
   isRecord(entry.actualGs) && (entry.actualGs.cardGs===undefined || countValue(entry.actualGs.cardGs)) &&
   (entry.actualGs.panelCardGs===undefined || countValue(entry.actualGs.panelCardGs)) &&
   (entry.actualGs.grip===undefined || ['shield','bare','dual'].includes(String(entry.actualGs.grip))) &&
   validScores(entry.actualGs)) &&
  (entry.disabledAffixSources===undefined||Array.isArray(entry.disabledAffixSources)&&entry.disabledAffixSources.every(isOptionalGearAffixSource)) &&
  (entry.skillDamage===undefined || isRecord(entry.skillDamage) && typeof entry.skillDamage.id==='string' &&
   Object.hasOwn(skillDamageAffixNames,entry.skillDamage.id) &&
   (entry.skillDamage.bonus===undefined || ratingValue(entry.skillDamage.bonus))) &&
  Array.isArray(entry.affixes) && entry.affixes.every(stringValue));

const validWeaponPlan = (value:unknown):value is WeaponPlan =>
 isRecord(value) && (value.off==='weapon'||value.off==='shield') &&
 recordOf(value.extra,countValue) && Object.entries(value.extra).every(([key,count])=>
  typeof count==='number'&&count<=savedExtraLimit(key)) &&
 recordOf(value.selected,stringValue) && recordOf(value.locked,entry=>typeof entry==='boolean') &&
 (value.required===undefined||recordOf(value.required,stringValue)) &&
 (value.equipmentGs===undefined||validEquipmentGs(value.equipmentGs)) &&
 (value.gearLoadout===undefined||validGearLoadout(value.gearLoadout));
const validWeaponPlans = (value:unknown):value is WeaponPlans<Scheme> =>
 isRecord(value) && countValue(value.active) && value.active<weaponPlanNames.length &&
 Array.isArray(value.stored) && value.stored.length===weaponPlanNames.length &&
 (value.scope===undefined||value.scope==='full-v1') &&
 (value.names===undefined||Array.isArray(value.names)&&value.names.length===4&&value.names.every(name=>typeof name==='string'&&name.trim().length>0&&name.length<=60)) &&
 value.stored.every(plan=>plan===null||validWeaponPlan(plan));

function validDraftForRules(draft:unknown,rules:LapRules):draft is Draft {
  if (!isRecord(draft) || !isRecord(draft.settings)) return false;
  const {settings} = draft;
  return typeof draft.lap === 'number' && Number.isInteger(draft.lap) && draft.lap >= 1 && draft.lap <= rules.max &&
   rules.jobs.some(job => job.id === draft.job) &&
   (draft.statPlan === undefined || isStatPlan(draft.statPlan)) &&
   (draft.ascensionTargets === undefined || validAscensionTargets(draft.ascensionTargets)) &&
   (draft.weaponPlans === undefined || validWeaponPlans(draft.weaponPlans)&&
     (draft.weaponPlans.scope!=='full-v1'||draft.weaponPlans.stored.every(plan=>!plan||!Object.hasOwn(plan,'weaponPlans')&&validDraftForRules(plan,rules)))) &&
   (draft.talentBuilds === undefined || recordOf(draft.talentBuilds,stringValue)) &&
   (draft.recordedSkillLevels === undefined || isRecordedSkillLevels(draft.recordedSkillLevels)) &&
   (draft.dummyPreferences === undefined || isDummyPreferences(draft.dummyPreferences)) &&
   Array.isArray(draft.preserve) && draft.preserve.every(stringValue) &&
   Array.isArray(draft.minimums) && draft.minimums.every(entry =>
    isRecord(entry) && stringValue(entry.key) && finiteNumber(entry.value)) &&
   ['max','attribute','target','damage'].includes(String(settings.mode)) &&
   (settings.ranking===undefined || ['damage','gs','attribute'].includes(String(settings.ranking))) &&
   (settings.bannedCards === undefined || (Array.isArray(settings.bannedCards) && settings.bannedCards.every(countValue))) &&
   (settings.source === 'all' || settings.source === 'owned') &&
   [settings.priority,settings.kind,settings.baseline,settings.target].every(stringValue) &&
   [settings.damageAtk,settings.damageBonus,settings.damageCrit,settings.damageCritBonus,settings.damageBossElite,settings.damageBossUndead]
    .every(value=>value===undefined || ratingValue(value)) &&
   [settings.damageMinGs,settings.damageCopyLimit].every(value=>value===undefined || countValue(value)) &&
   (settings.damageTarget===undefined || ['boss','normal'].includes(String(settings.damageTarget))) &&
   (settings.damageKind===undefined || ['melee','ranged','magic'].includes(String(settings.damageKind))) &&
   [settings.damageCanCrit,settings.damageMarked,settings.damageBurning].every(value=>value===undefined || typeof value==='boolean') &&
   (settings.damageLinks===undefined || (countValue(settings.damageLinks) && Number(settings.damageLinks)<=4)) &&
   countValue(settings.maxPlus) && Number(settings.maxPlus) <= 5 &&
   (settings.maxChapter === undefined || countValue(settings.maxChapter)) &&
   (settings.maxPoints === undefined || countValue(settings.maxPoints)) &&
   (settings.maxOpenings === undefined || (countValue(settings.maxOpenings) && settings.maxOpenings <= maximumOpenings)) &&
   [settings.allowOpen,settings.costAware].every(entry => entry === undefined || typeof entry === 'boolean') &&
   (settings.baselineCardGs === null || finiteNumber(settings.baselineCardGs)) &&
   (settings.baselineCards === undefined || recordOf(settings.baselineCards,stringValue)) &&
   validWeaponPlan(draft);
}
export function isBackup(value:unknown,rules:LapRules):value is Backup {
 const validDraft=(draft:unknown)=>validDraftForRules(draft,rules);
 return isRecord(value) && (value.gearFavorites===undefined||isGearFavorites(value.gearFavorites)) && (value.inventoryJournal===undefined||isManualInventory(value.inventoryJournal,value.owned as Record<string,number>)) && (value.characters===undefined||isSimulationWorkspace(value.characters,(d):d is Draft=>validDraftForRules(d,rules))) && validDraft(value.draft) && Array.isArray(value.saves) &&
  value.saves.length === 4 && value.saves.every(save =>
   save === null || (isRecord(save) && stringValue(save.name) && validDraft(save.draft))) &&
  (value.cardPrices === undefined || recordOf(value.cardPrices,priceValue)) &&
  recordOf(value.owned,countValue) && recordOf(value.raidRecipes,entry =>
   isRecord(entry) && stringValue(entry.source) && countValue(entry.count) &&
   (entry.fee === null || countValue(entry.fee)));
}
const storageKey = loadoutStorageKey;
function readStorage(cards:Card[],rules:LapRules,raw:string|null):Storage&{readError?:string} {
 try {
  const parsed:unknown=JSON.parse(raw??'{}');
  if(!isRecord(parsed))throw Error('Invalid stored object');
  const data=parsed as Storage;
  if([data.draft,...(data.saves??[]).map(save=>save?.draft)].some(d=>d?.weaponPlans?.scope==='full-v1'&&!validDraftForRules(d,rules)))throw Error('Invalid complete scheme');
  if([data.draft,...(data.saves??[]).map(save=>save?.draft)].some(draft=>draft?.recordedSkillLevels!==undefined&&!isRecordedSkillLevels(draft.recordedSkillLevels)))throw Error('Invalid recorded skill levels');
  if([data.draft,...(data.saves??[]).map(save=>save?.draft)].some(draft=>draft?.dummyPreferences!==undefined&&!isDummyPreferences(draft.dummyPreferences)))throw Error('Invalid dummy preferences');
  if(data.gearFavorites!==undefined&&!isGearFavorites(data.gearFavorites))throw Error('Invalid favorites');
  const invalidCharacters=data.characters!==undefined&&!isSimulationWorkspace(data.characters,(d):d is Draft=>validDraftForRules(d,rules));
  const normalIds = new Set(cards.filter(card => !card.raidVariant).map(card => card.id));
  const versionKey = (key:string,lap:number) => {
   const match = /^(\d+):0$/.exec(key);
   return match && normalIds.has(Number(match[1])) ? cardKey(Number(match[1]),0,lap) : key;
  };
  function migrateDraft(draft:Draft):Draft {
   const migrate = (items:Equipped,lap=draft.lap) => Object.fromEntries(Object.entries(items).map(([hole,key]) =>
    [hole,key ? versionKey(key,lap) : key]));
   const {baselineCards} = draft.settings;
   const weaponPlans = validWeaponPlans(draft.weaponPlans) ? {
    ...draft.weaponPlans,stored:draft.weaponPlans.stored.map(plan=>plan&&{
     ...plan,selected:migrate(plan.selected,plan.lap??draft.lap),required:plan.required&&migrate(plan.required,plan.lap??draft.lap),
    }),
   } : undefined;
   const migrated={...draft,selected:migrate(draft.selected),required:draft.required && migrate(draft.required),preserve:draft.preserve.map(key => versionKey(key,draft.lap)),
    statPlan:isStatPlan(draft.statPlan) ? draft.statPlan : undefined,
    ascensionTargets:validAscensionTargets(draft.ascensionTargets) ? draft.ascensionTargets : undefined,
    talentBuilds:recordOf(draft.talentBuilds,stringValue) ? draft.talentBuilds : undefined,
    equipmentGs:validEquipmentGs(draft.equipmentGs) ? draft.equipmentGs : undefined,
    gearLoadout:validGearLoadout(draft.gearLoadout) ? draft.gearLoadout : undefined,
    weaponPlans,
    settings:{...draft.settings,baselineCards:baselineCards ? migrate(baselineCards) : undefined}};
   return {...migrated,weaponPlans:migrateFullSchemes(migrated,weaponPlans??{active:0,stored:[null,null,null,null]})};
  }
  return {
   readError:invalidCharacters?'角色資料損毀，已停止自動儲存，原始資料仍保留。':undefined,
   inventoryJournal:data.inventoryJournal,
   characters:isSimulationWorkspace(data.characters,(d):d is Draft=>validDraftForRules(d,rules))?{
    ...data.characters,
    ...(data.characters.unassignedDraft?{unassignedDraft:JSON.parse(JSON.stringify(migrateDraft(data.characters.unassignedDraft))) as Draft}:{}),
    profiles:Object.fromEntries(Object.entries(data.characters.profiles).map(([id,p])=>[id,p.rulesVersionId===CURRENT_MODEL?{...p,draft:JSON.parse(JSON.stringify(migrateDraft(p.draft))) as Draft}:p])),
   }:undefined,
   draft:data.draft && migrateDraft(data.draft),
   saves:data.saves?.map(save => save && {...save,draft:migrateDraft(save.draft)}),
   raidRecipes:data.raidRecipes,
   cardPrices:recordOf(data.cardPrices,priceValue) ? data.cardPrices : undefined,
   owned:data.inventoryJournal!==undefined?data.owned:Object.fromEntries(Object.entries(data.owned ?? {}).map(([key,count]) =>
    [versionKey(key,data.draft?.lap ?? 1),count])),
  };
 } catch { return {readError:'存檔無法完整讀取，已停止自動儲存，原始資料仍保留。'}; }
}
const inventoryLinkPrefix = '#inventory=';
const replaceInventoryMarker = 'replace,';
function readInventoryLink(hash:string) {
 const payload = hash.slice(inventoryLinkPrefix.length);
 const replace = payload.startsWith(replaceInventoryMarker);
 const encoded = replace ? payload.slice(replaceInventoryMarker.length) : payload;
 if (!encoded || encoded.length>40000) return null;
 const entries = new Map<string,number>();
 for (const pair of encoded.split(',')) {
  const match = /^(\d+:\d+(?::\d+)?)=(\d+)$/.exec(pair);
  if (!match || !countValue(Number(match[2])) || entries.has(match[1])) return null;
  entries.set(match[1],Number(match[2]));
 }
 return {entries,replace};
}
function readDamagePanel(hash:string,rules:LapRules) {
 const match = /^#damage-panel=([a-z0-9_]+),(.+)$/.exec(hash);
 if (!match || !rules.jobs.some(job=>job.id===match[1])) return null;
 const fields = match[2].split(',');
 if (fields.length!==6 || fields.some(value=>!/^\d+(?:\.\d+)?$/.test(value))) return null;
 const [damageAtk,damageBonus,damageCrit,damageCritBonus,damageBossElite,damageBossUndead] = fields.map(Number);
 if (![damageAtk,damageBonus,damageCrit,damageCritBonus,damageBossElite,damageBossUndead].every(ratingValue)) return null;
 return {job:match[1],values:{damageAtk,damageBonus,damageCrit,damageCritBonus,damageBossElite,damageBossUndead}};
}


function readVitLink(hash:string) {
 if (hash.startsWith('#game-panel=')) hash = '#'+(hash.split('&')[1] ?? '');
 const payload = /^#gear-vit=(0|1),(.{1,240})$/.exec(hash);
 if (!payload) return null;
 const byItem = new Map<number,number>();
 for (const pair of payload[2].split(',')) {
  const match=/^(\d+(?:\/\d+)*)=(\d+)$/.exec(pair);
  if (!match||!countValue(Number(match[2]))) return null;
  for (const value of match[1].split('/')) {
   const itemId = Number(value);
   if (!countValue(itemId)||byItem.has(itemId)) return null;
   byItem.set(itemId,Number(match[2]));
  }
 }
 return {mountEnabled:payload[1]==='1',byItem,expectedCount:payload[2].split(',').length};
}

export default function CardLoadout({latestSnapshot,latestMechanics,latestCards,cards,gearItems,gearArtwork,gearHandoff,onConsumeGearHandoff,favoritesState,onFavoritesChanged,stages,rules,lap,job,onContext}:{
 latestSnapshot?:GameReleaseSnapshot|null;latestMechanics?:ReleaseBundle;latestCards?:readonly Card[];cards:Card[];gearItems:Map<number,Equipment>;gearArtwork:(item:Equipment)=>ReactNode;
 gearHandoff?:GearHandoff|null;onConsumeGearHandoff?:()=>void;
 favoritesState:{favorites:GearFavorite[];error:string};onFavoritesChanged:()=>void;
 stages:Map<string,Stage>;rules:LapRules;lap:number;job:string;onContext:(lap:number,job:string)=>void;
}) {
 const privateCurrent=import.meta.env.VITE_JERRY_PRIVATE_SITE==='1';
 const [opened] = useState(()=>{
  try{const raw=localStorage.getItem(storageKey);return {stored:readStorage(cards,rules,raw),baseline:loadoutWriteBaseline(raw)};}
  catch{return {stored:{readError:'本機存檔無法讀取，已停止保存。'} as Storage&{readError?:string},baseline:null};}
 });
 const stored=opened.stored;
 const writeBaseline=useRef(opened.baseline);
 const [externalConflict,setExternalConflict]=useState(false);
 function assertEditorCurrent(){
  try{requireLoadoutBaseline(localStorage.getItem(storageKey),writeBaseline.current);}
  catch(error){if(error instanceof StaleLoadoutError)setExternalConflict(true);throw error;}
 }
 function persistEditor(snapshot:Record<string,unknown>){
  try{writeBaseline.current=persistLoadoutWithFavorites(localStorage,snapshot,writeBaseline.current);setExternalConflict(false);}
  catch(error){if(error instanceof StaleLoadoutError)setExternalConflict(true);throw error;}
 }
 useEffect(()=>{
  const check=(event:StorageEvent)=>{
   if(event.key!==storageKey&&event.key!==null)return;
   try{assertEditorCurrent();}catch{/* stale editor remains read-only for persistence */}
  };
  window.addEventListener('storage',check);return ()=>window.removeEventListener('storage',check);
 },[]);
 const [readError,setReadError]=useState(stored.readError??'');
 const initial = stored.draft;
 const [characters,setCharacters]=useState<SimulationWorkspace<Draft>>(()=>stored.characters??createSimulationWorkspace<Draft>());
 const archivedActive=!!characters.activeId&&characters.profiles[characters.activeId]?.rulesVersionId!==CURRENT_MODEL;
 const [off,setOff] = useState<'weapon'|'shield'>(initial?.off ?? 'shield');
 const [extra,setExtra] = useState<Record<string,number>>(initial?.extra ?? {});
 const [equipmentGs,setEquipmentGs] = useState<Record<string,EquipmentGs>>(initial?.equipmentGs ?? {});
 const [statPlan,setStatPlan] = useState(initial?.statPlan ?? defaultStatPlan);
 const [talentBuilds,setTalentBuilds] = useState(initial?.talentBuilds ?? {});
 const [recordedSkillLevels,setRecordedSkillLevels]=useState<RecordedSkillLevels>(initial?.recordedSkillLevels??{});
 const [dummyPreferences,setDummyPreferences]=useState<DummyPreferences|undefined>(initial?.dummyPreferences);
 const [gearLoadout,setGearLoadout] = useState<Record<string,LoadoutGear>>(initial?.gearLoadout ?? {});
 const [weaponPlans,setWeaponPlans] = useState(initial?.weaponPlans ?? defaultWeaponPlans);
 const [showSchemeCompare,setShowSchemeCompare]=useState(false);
 const [renameScheme,setRenameScheme]=useState<{index:number;name:string}|null>(null);
 useEffect(()=>{setRenameScheme(null);},[weaponPlans.active,characters.activeId]);
 const [gearTab,setGearTab]=useState<'gear'|'cards'|'combined'>('gear');
 const [gearEditor,setGearEditor] = useState<{id:string;off:Draft['off'];changes:Record<string,LoadoutGear|null>}|null>(null);
 const [vitLink,setVitLink] = useState(()=>readVitLink(location.hash));
 const [observedPanel,setObservedPanel] = useState(()=>readObservedPanel(location.hash.split('&')[0]));
 const [workspaceView,setWorkspaceView] = useState<WorkspaceView>(()=>readWorkspaceView(new URL(location.href),history.state,!!TrainingDummy));
 const [dummyOpened,setDummyOpened]=useState(workspaceView==='dummy');
 const workspaceNavRef=useRef<HTMLDivElement>(null),workspaceAnchor=useRef<number|null>(null);
 function switchWorkspaceView(next:typeof workspaceView){
  if(next===workspaceView)return;
  const nav=workspaceNavRef.current;
  workspaceAnchor.current=nav?targetWorkspaceNavTop(nav.getBoundingClientRect().top,window.innerHeight):null;
  const transition=workspaceHistoryTransition(new URL(location.href),history.state,workspaceView,next,window.scrollY);
  history.replaceState(transition.previous,'',location.href);
  history.pushState(transition.next,'',transition.nextUrl);
  if(next!=='stats'&&!transition.nextUrl.hash){setVitLink(null);setObservedPanel(null);}
  if(next==='dummy')setDummyOpened(true);
  setWorkspaceView(next);
 }
 useLayoutEffect(()=>{
  const nav=workspaceNavRef.current,anchor=workspaceAnchor.current;
  workspaceAnchor.current=null;
  if(!nav||anchor===null)return;
  const y=workspaceScrollDestination(window.scrollY,nav.getBoundingClientRect().top,anchor);
  if(y!==null&&Math.abs(window.scrollY-y)>1)window.scrollTo({top:y,behavior:'instant'});
  if(y!==null)history.replaceState({...history.state,scroll:window.scrollY},'',location.href);
 },[workspaceView]);
 const roleManagerJump=useRef(false);
 useEffect(()=>{
  if(workspaceView==='dummy'||!roleManagerJump.current)return;
  roleManagerJump.current=false;
  const manager=document.getElementById('loadout-role-manager');
  if(manager){
   const details=manager.querySelector<HTMLDetailsElement>('details.simulation-profiles');
   if(details)details.open=true;
   manager.scrollIntoView({block:'start'});
   manager.querySelector('summary')?.focus({preventScroll:true});
  }
 },[workspaceView]);
 function openRoleManager(){
  if(workspaceView==='dummy'){
   roleManagerJump.current=true;
   switchWorkspaceView('gear');
  } else document.getElementById('loadout-role-manager')?.scrollIntoView({block:'start'});
 }
 useEffect(()=>{
  const syncWorkspace = ()=>{
   const url=new URL(location.href);
   // Main-page history can pop out of this component before React unmounts.
   if(url.searchParams.get('page')!=='card-loadout')return;
   const next=readWorkspaceView(url,history.state,!!TrainingDummy);
   setVitLink(readVitLink(url.hash));
   setObservedPanel(readObservedPanel(url.hash.split('&')[0]));
   if(next==='dummy')setDummyOpened(true);
   workspaceAnchor.current=null;
   setWorkspaceView(next);
  };
  window.addEventListener('popstate',syncWorkspace);
  window.addEventListener('hashchange',syncWorkspace);
  return ()=>{window.removeEventListener('popstate',syncWorkspace);window.removeEventListener('hashchange',syncWorkspace);};
 },[TrainingDummy]);
 const [pickerOwned,setPickerOwned] = useState(true);
 const [selected,setSelected] = useState<Equipped>(initial?.selected ?? {});
 const [requiredCards,setRequiredCards] = useState<Equipped>(initial?.required ?? {});
 const [locked,setLocked] = useState<Record<string,boolean>>(initial?.locked ?? {});
 const [showInventory,setShowInventory] = useState(()=>location.hash.startsWith(inventoryLinkPrefix));
 const [inventoryLink,setInventoryLink] = useState(()=>location.hash.startsWith(inventoryLinkPrefix) ? location.hash : null);
 useEffect(() => {
  const updateInventoryLink = () => {
   const hash = location.hash.startsWith(inventoryLinkPrefix) ? location.hash : null;
   setInventoryLink(hash);
   if (hash) setShowInventory(true);
  };
  window.addEventListener('hashchange',updateInventoryLink);
  return () => window.removeEventListener('hashchange',updateInventoryLink);
 },[]);
 const inventoryToolsRef=useRef<HTMLDivElement>(null);
 const [inventoryQuery,setInventoryQuery] = useState('');
 const [inventorySort,setInventorySort] = useState('count-desc');
 const [inventoryGrouped,setInventoryGrouped] = useState(false);
 const [inventoryMissingOnly,setInventoryMissingOnly] = useState(false);
 const [inventoryReferenceKey,setInventoryReferenceKey] = useState<string|null>(null);
 const [collapsedInventoryGroups,setCollapsedInventoryGroups] = useState<Set<string>>(()=>new Set());
 const [inventoryFilters,setInventoryFilters] = useState<Partial<Record<InventoryCategory,string>>>({});
 const [inventoryEdit,setInventoryEdit] = useState<string|null>(null);
 const [inventoryNotice,setInventoryNotice] = useState('');
 const [owned,setOwned] = useState<Record<string,number>>(stored.owned ?? {});
 const [cardPrices,setCardPrices] = useState<Record<string,number>>(stored.cardPrices ?? {});
 const marketPrices = useMemo(() => ({...MARKET_QUOTES,...cardPrices}),[cardPrices]);
 const [pricesDirty,setPricesDirty] = useState(false);
 const [raidRecipes,setRaidRecipes] = useState<Record<string,RaidRecipe>>(stored.raidRecipes ?? {});
 const [useAlternate,setUseAlternate] = useState(false);
 const [active,setActive] = useState<{part:string;hole:number|null}|null>(null);
 const [socketPreview,setSocketPreview]=useState<{part:string;hole:number}|null>(null);
 const [pick,setPick] = useState('');
 const [query,setQuery] = useState('');
 const [attr,setAttr] = useState('all');
 const [kind,setKind] = useState<PickerKind>('all');
 const [sortGs,setSortGs] = useState(false);
 const [pickerMaxPlus,setPickerMaxPlus] = useState(defaultMaxPlus);
 const [pickerLap,setPickerLap] = useState(initial?.lap ?? lap);
 const [saves,setSaves] = useState<(Save|null)[]>(() => Array.from({length:4},(_,i) => stored.saves?.[i] ?? null));
 const [backupCode,setBackupCode] = useState('');
 const [roleImportCode,setRoleImportCode]=useState('');
 const [roleImportStatus,setRoleImportStatus]=useState('');
 const roleImportFileRequest=useRef(0);
 const [backupStatus,setBackupStatus] = useState('');
 const backupField = useRef<HTMLTextAreaElement>(null);
 const [driveOpened,setDriveOpened] = useState(false);
 const [undo,setUndo] = useState<(Pick<Draft,'selected'|'extra'|'locked'> & {owned:Record<string,number>})|null>(null);
 const [storageError,setStorageError] = useState(false);
 const [expanded,setExpanded] = useState<number|null>(null);
 const [banQuery,setBanQuery] = useState('');
 const [notice,setNotice] = useState('');
 const [sharedPanel,setSharedPanel] = useState(()=>readDamagePanel(location.hash,rules));
 const [showFit,setShowFit] = useState(()=>!!sharedPanel);
 const [showAscension,setShowAscension] = useState(false);
 const [ascensionTargets,setAscensionTargets] = useState(initial?.ascensionTargets ?? defaultAscensionTargets);
 const [settings,setSettings] = useState(initial?.settings ?? defaultSettings);
 const [minimums,setMinimums] = useState<Minimum[]>(initial?.minimums ?? []);
 const [preserve,setPreserve] = useState<string[]>(initial?.preserve ?? []);
 const [fit,setFit] = useState<ReturnType<typeof optimizeCards>|null>(null);
 const fitWorker = useRef<Worker|null>(null);
 const [searching,setSearching] = useState(false);
 const [fitError,setFitError] = useState('');
 useEffect(() => () => fitWorker.current?.terminate(),[]);

 const [context,setContext] = useState(() => ({lap:initial?.lap ?? lap,job:initial?.job ?? job}));
 const changeJob = (job:string)=>{
  // Preserve the original observation. A different profession cannot use its live model inputs.
  setContext(previous=>({...previous,job}));
 };
 const packedTalent=talentBuilds[context.job] ?? '';
 const {data:talentCatalog,error:talentError}=useTalentCatalog(!!packedTalent||weaponPlans.stored.some(plan=>plan&&Object.values(plan.talentBuilds??{}).some(Boolean))||workspaceView==='talents'||workspaceView==='dummy');
 const talentEffects=useMemo(()=>loadoutTalentEffects(talentCatalog,context.job,packedTalent),[talentCatalog,context.job,packedTalent]);
 const talentTotals=talentEffects.totals;
 const legacyOptions=useMemo(()=>cardOptions(cards,rules,context.job),[cards,rules,context.job]);
 const legacyByKey=useMemo(()=>new Map(legacyOptions.map(c=>[c.key,c])),[legacyOptions]);
 const latestTable=useMemo(()=>privateCurrent?createLatestRoleCardOptions(latestSnapshot??null,latestMechanics,context.job):null,[privateCurrent,latestSnapshot,latestMechanics,context.job]);
 const options:CardOption[]=latestTable?latestTable.options:legacyOptions;
 const optionsForJob=(roleJob:string)=>!privateCurrent?cardOptions(cards,rules,roleJob):roleJob===context.job?options:createLatestRoleCardOptions(latestSnapshot??null,latestMechanics,roleJob).options;
 const estimatedPrices = useMemo(() => Object.fromEntries(options.filter(option => option.lap === rules.max)
  .map(option => [option.key,UNQUOTED_FIFTH_TIER_POINTS])),[options,rules.max]);
 const recipes = useMemo(() => loadoutRecipes(options,rules,stages),[options,rules,stages]);
 const byKey = useMemo(() => new Map(options.map(option => [option.key,option])),[options]);
 const [inventoryJournal,setInventoryJournal]=useState<ManualInventoryJournal|null>(()=>{try{return stored.inventoryJournal===undefined?createManualInventory(stored.owned??{}):isManualInventory(stored.inventoryJournal,stored.owned??{})?stored.inventoryJournal:null;}catch{return null;}});
 const metrics = useMemo(() => [...new Set(options.flatMap(option => [...option.metrics.keys()]))]
  .sort((a,b) => metricLabel(a).localeCompare(metricLabel(b),'zh-TW')),[options]);
 const draft:Draft = {off,extra,equipmentGs,gearLoadout,statPlan,talentBuilds,...(Object.keys(recordedSkillLevels).length?{recordedSkillLevels}:{}),...(dummyPreferences?{dummyPreferences}:{}),ascensionTargets,selected,locked,required:requiredCards,...context,settings,minimums,preserve,weaponPlans};
 const writePayload={draft,saves,owned,raidRecipes,cardPrices,characters,inventoryJournal:inventoryJournal??stored.inventoryJournal};
 const projectionWriteGuard=useRef(createRoleProjectionWriteGuard(writePayload));
 useEffect(() => {
  if(readError||archivedActive)return;
  if(privateCurrent&&!projectionWriteGuard.current.changed(writePayload))return;
  try {
   persistEditor(writePayload);
   projectionWriteGuard.current.committed(writePayload);
   setStorageError(false);
  } catch { setStorageError(true); }
 },[off,extra,equipmentGs,gearLoadout,statPlan,talentBuilds,recordedSkillLevels,dummyPreferences,ascensionTargets,selected,locked,requiredCards,context,settings,minimums,preserve,weaponPlans,saves,owned,raidRecipes,cardPrices,characters,inventoryJournal,readError,archivedActive]);
 useEffect(() => {
  onContext(context.lap,context.job);
 },[context]);
 const gearJob = rules.jobs.find(item=>item.id===context.job)?.scaling;
 const gearClass = gearJob==='magic' || gearJob==='ranged' ? gearJob : 'melee';
 // Resolve equipment only when the inputs that affect its projection change.
 const gearPlan=useMemo(()=>({off,extra,equipmentGs,gearLoadout,selected,required:requiredCards,locked}),[off,extra,equipmentGs,gearLoadout,selected,requiredCards,locked]);
 const latestProjection=useMemo(()=>latestTable?projectLatestRoleCards(gearPlan,latestTable,gearItems,stages,gearClass,legacyByKey,latestMechanics):null,[gearPlan,latestTable,gearItems,stages,gearClass,legacyByKey,latestMechanics]);
 const resolved=useMemo(()=>latestProjection?.resolved??resolveEquipment(gearPlan,gearItems,byKey,stages,gearClass,latestMechanics),[latestProjection,gearPlan,gearItems,byKey,stages,gearClass,latestMechanics]);
 const cardSummary=latestProjection?.summary;
 const currentDamageReady=!privateCurrent||Boolean(latestProjection?.damageReady);
 const directDamageReady=!privateCurrent||Boolean(latestProjection?.directReady);
 const rawSlotLabel=(id:string,fallback='空孔')=>selected[id]?'插卡資料待確認':fallback;
 const {mainGear,twoHandedMain,layout,equipmentCount,grip,gsRules,equippedGear,slots,itemEffects,activeSets,setEffects,gearTotals,gearSkillDamage}=resolved;
 const currentCardSets=useMemo(()=>latestSnapshot&&latestMechanics&&latestTable?latestRoleSetMembership(latestSnapshot,latestMechanics,latestTable,slots.map(slot=>({...slot,key:selected[slot.id]}))):undefined,[latestSnapshot,latestMechanics,latestTable,slots,selected]);
 function rememberMainGrip(gear:Record<string,LoadoutGear>):Record<string,LoadoutGear> {
  const main=gear.main;
  if(mainGear&&isOneHandedGear(mainGear)&&main?.actualGs&&!main.actualGs.grip)
   return {...gear,main:{...main,actualGs:{...main.actualGs,grip}}};
  return gear;
 }
 const equipmentTotals = equipmentGsFields.map(([field,label])=>{
  const scores = equippedGear.map(part=>part.scores?.[field]).filter(score=>score !== undefined);
  return {field,label,total:scores.reduce((sum,score)=>sum+score,0),count:scores.length};
 });
 const gearTotal = equippedGear.reduce((sum,part)=>sum+(part.scores?.final ?? part.cardGs),0);
 const editedPart = equippedGear.find(part=>part.id===gearEditor?.id);
 const editorOff = gearEditor?.off ?? off;
 const gearEditorDirty=!!gearEditor&&(gearEditor.off!==off||Object.keys(gearEditor.changes).length>0);
 const editorPartKey = editedPart?.id==='off' ? 'off:'+editorOff : editedPart?.partKey;
 const editedGear = editorPartKey && gearEditor && Object.hasOwn(gearEditor.changes,editorPartKey)
  ? gearEditor.changes[editorPartKey] ?? undefined : editorPartKey ? gearLoadout[editorPartKey] : undefined;
 const editedItem = gearItems.get(editedGear?.itemId ?? -1);
 const editorOffGear = gearEditor?.id==='off' ? editedGear : gearLoadout['off:'+editorOff];
 const editorGrip = editorOffGear ? editorOff==='shield' ? 'shield' : 'dual' : 'bare';
 const editedResult = editedItem&&editedGear ? evaluateLoadoutGear(editedItem,editedGear,stages,gearClass,editorGrip,undefined,latestMechanics) : null;
 const editorTwoHanded = editedPart?.id==='main' ? !!editedItem&&isTwoHandedGear(editedItem) : twoHandedMain;
 const editorLayoutChanged=editorOff!==off||editorTwoHanded!==twoHandedMain;
 const editorCardGs = socketLayout({...draft,off:editorOff},editorTwoHanded).find(part=>part.partKey===editorPartKey)
  ?.holes.reduce((sum,hole)=>sum+(byKey.get(selected[hole.id] ?? '')?.gs ?? 0),0) ?? 0;
 const offGear = equippedGear.find(part=>part.id==='off')?.item;
 const blocksOffType = (type:typeof off) => type!==off && twoHandedMain && !!gearLoadout['off:'+type];
 const gearChoices = editedPart&&editorPartKey ? [...gearItems.values()].filter(item=>
  gearFitsSlot(item,editorPartKey,context.job,twoHandedMain,!!offGear)) : [];
 const handoffItem=gearItems.get(gearHandoff?.itemId??-1);
 const handoffDraft=gearHandoff&&gearHandoffDraft(gearHandoff,handoffItem,stages,latestMechanics);
 const handoffVersion=handoffItem&&handoffDraft&&loadoutGearVersions(handoffItem,stages,latestMechanics).find(v=>gearVersionKey(v)===handoffDraft.version);
 const handoffSlots=handoffItem&&handoffDraft&&!readError?equippedGear.flatMap(part=>{
  const handoffOff=part.id==='off'?(handoffItem.slot==='shield'?'shield':'weapon'):off;
  const key=part.id==='off'?'off:'+handoffOff:part.partKey;
  return gearFitsSlot(handoffItem,key,context.job,twoHandedMain,!!offGear)&&!blocksOffType(handoffOff)?
   [{id:part.id,key,off:handoffOff,label:part.label+(part.id==='off'?(handoffOff==='shield'?'（盾牌）':'（武器）'):'')}]:[];
 }):[];

 const equipped = useMemo(()=>slots.map(slot => slot.current),[slots]);
 const totals = totalMetrics(equipped);
 const currentDamageStats = loadoutDamageStats(equipped);
 const gearVitSources = equippedGear.flatMap(({item,result,partKey})=>{
  const vit = result&&totalGearMetrics([result.effects]).get('vit');
  return item&&vit ? [{name:item.name,partKey,vit}] : [];
 });
 const vitMatches = vitLink ? equippedGear.flatMap(({partKey,gear,item})=>{
  const vit = gear ? vitLink.byItem.get(gear.itemId) : undefined;
  return gear&&item&&vit!==undefined ? [{partKey,gear,item,vit}] : [];
 }) : [];
 function applyGearVit() {
  if (!vitMatches.length) return;
  const updates = Object.fromEntries(vitMatches.map(({partKey,gear,vit})=>[partKey,{...gear,panelVit:vit}]));
  setGearLoadout(previous=>({...previous,...updates}));
 }
 function clearVitLink() {
  setVitLink(null);
  if (location.hash.startsWith('#gear-vit=')) history.replaceState(history.state,'',location.pathname+location.search);
 }
 function applyVitLink() {
  if (!vitLink||!vitMatches.length) return;
  applyGearVit();
  setStatPlan(previous=>({...previous,mountEnabled:vitLink.mountEnabled,other:{...previous.other,vit:0}}));
  stopFit();
  setFit(null);
  clearVitLink();
  setNotice('已更新 '+vitMatches.length+' 件裝備的實測 VIT 和坐騎設定。');
 }
 const currentEffects = [...new Map(equipped.filter(card => card?.special.length).map(card => [card!.key,card!])).values()];
 const floors = [...minimums.filter(item => item.key),...preserve.map(key => ({key:'effect:'+key,value:1}))];
 const rawCardGs = equipped.reduce((sum,card) => sum + (card?.gs ?? 0),0);
 const totalGs = loadoutCardGs(slots,equipped);
 const recordedGs = settings.baseline && settings.baselineCardGs!==null && (privateCurrent||settings.baselineCardGs===rawCardGs) && settings.baselineCards &&
  slots.every(hole=>settings.baselineCards?.[hole.id]===draft.selected[hole.id])
  ? Number(settings.baseline) : undefined;
 const finalEquipment = equipmentTotals[1];
 const ascensionBaseGs = recordedGs ?? (finalEquipment.count===equipmentCount ? finalEquipment.total : undefined);
 const unknown = cardSummary?cardSummary.totalGs===null:equipped.some(card => card && card.gs === null);
 let snapshotResult:SimulationSnapshotResult|undefined;
 try{if(!privateCurrent||latestProjection?.gsCompatible)snapshotResult=createSimulationSnapshotResult(gearTotal,finalEquipment.count,equipmentCount,
  equipped.filter(card=>card&&card.gs!==null).length,
  unknown||slots.some(hole=>!!selected[hole.id]&&!hole.current),
  equippedGear.some(part=>!!part.gear&&(!part.item||!part.result?.version||part.result.partial)));}catch{/* Invalid model result cannot be frozen. */}


 const part = layout.find(item => item.id === active?.part);
 const slot = active?.hole!=null ? part?.holes[active.hole] : undefined;
 const overviewCards = part && !slot ? part.holes.map(hole=>hole.current) : [];
 const overviewFilled = overviewCards.filter(card=>card!==null).length;
 const currentCard = slot?.current;
 const currentCardLevels = currentCard ? options.filter(option=>option.card.id===currentCard.card.id &&
  (option.key===currentCard.key || option.plus>0 || option.lap===rules.max || option.card.raidVariant)) : [];
 const picked = byKey.get(pick);
 const matchesKind = (card:Card,filter:string) => filter==='all' || cardKindOf(card)===filter;
 const filtered = part && slot ? options.filter(option => option.card.equipSlot === part.type &&
  (!pickerOwned || (owned[option.key] ?? 0)>0 || option.key===slot.current?.key) &&
  (pickerOwned || option.lap === null || option.lap === pickerLap) && (pickerOwned || option.plus <= pickerMaxPlus) && matchesKind(option.card,kind) && entryMatches(option.card,query,attr)) : [];
 const byGs = (a:CardOption,b:CardOption) => (b.gs ?? -Infinity) - (a.gs ?? -Infinity);
 const groups = new Map<number,CardOption[]>();
 for (const option of filtered) {
  const id = baseCardId(option.card,rules);
  const group = groups.get(id) ?? [];
  group.push(option);
  groups.set(id,group);
 }
 const grouped = [...groups].map(([id,versions]) => ({id,versions,top:versions.slice().sort(byGs)[0]}));
 if (sortGs) grouped.sort((a,b) => byGs(a.top,b.top));
 const availableOpenings = layout.flatMap(part => {
  const holes = Array.from({length:part.max-part.holes.length},(_,offset) => {
   const index = part.holes.length+offset;
   const rule=gsRules.get(part.partKey);
   return {...part.holes[0],id:part.partKey+':'+index,index,socketIndex:part.holes.length,current:null,locked:false,copyLimitExempt:false,required:undefined,unopened:true,
    gsRule:rule?.kind==='normal' ? undefined : rule};
  });
  const firstLocked = holes.findIndex(hole => locked[hole.id]);
  return firstLocked < 0 ? holes : holes.slice(0,firstLocked);
 });
 const openingLimit = Math.min(settings.maxOpenings ?? (settings.allowOpen ? availableOpenings.length : 0),availableOpenings.length);
 const fitSlots = [...slots,...availableOpenings.filter(hole => hole.index < hole.socketIndex+openingLimit)];
 const best = useAlternate && fit?.alternate ? fit.alternate : fit?.best;
 const ranking = settings.ranking ?? (settings.mode==='attribute' ? 'attribute' : 'damage');
 const bannedCards = settings.bannedCards ?? [];
 const bannedIds = new Set(bannedCards);
 const banChoices = useMemo(()=>{
  const choices = new Map<number,Card>();
  for (const card of cards) {
   const id = baseCardId(card,rules);
   if (!choices.has(id) || !card.raidVariant) choices.set(id,card);
  }
  return choices;
 },[cards,rules]);
 const banMatches = banQuery.trim() ? [...banChoices].filter(([id,card])=>
  !bannedIds.has(id) && entryMatches(card,banQuery.trim(),'all')).slice(0,12) : [];
 const damageCopyLimit = settings.damageCopyLimit ?? 1;
 const jobInfo = rules.jobs.find(item=>item.id===context.job);
 const jobKind = jobInfo?.scaling;
 const jobFactor = characterJobDamageFactor(context.job);
 const baseDamage:LoadoutDamage = {
  kind:settings.damageKind ?? (jobKind==='magic'||jobKind==='ranged'?jobKind:'melee'),
  tier:jobInfo && jobInfo.rank>=2 ? 2 : 1, target:settings.damageTarget ?? 'boss',
  jobFactor,
  atk:settings.damageAtk ?? 100, damage:settings.damageBonus ?? 0, crit:settings.damageCrit ?? 0,
  bossElite:settings.damageBossElite ?? 0,bossUndead:settings.damageBossUndead ?? 0,
  critDamage:settings.damageCritBonus ?? 0, canCrit:settings.damageCanCrit ?? true,
  marked:settings.damageMarked ?? true,burning:settings.damageBurning ?? false,linkedTargets:settings.damageLinks ?? 0,
 };
 const plannedAttack = allocatedAttackDelta(statPlan,baseDamage.kind);
 const plannedLuck = statPlan.planned.luk-statPlan.base.luk;
 const panelCards = useMemo(()=>cardSummary?.metrics??characterCardMetrics(equipped),[cardSummary,equipped]);
 function clearObservedPanel() {
  setObservedPanel(null);
  setVitLink(null);
  if (location.hash.startsWith('#game-panel=')) history.replaceState(history.state,'',location.pathname+location.search);
 }
 function applyObservedPanel() {
  if (!observedPanel || observedPanel.job!==context.job) return;
  stopFit();setFit(null);
  applyGearVit();
  setStatPlan(previous=>importObservedPanel(previous,observedPanel));
  clearObservedPanel();
  setNotice('已匯入遊戲面板紀錄。');
 }
 const livePlan = useMemo(()=>liveStatPlan(statPlan,context.job),[statPlan,context.job]);
 const observation=observationReferenceState(statPlan,context.job);
 const observationMismatch=!!(statPlan.observedJob&&statPlan.observedJob!==context.job);
 const referenceInputs=useMemo(()=>dummyInputs(resolved,livePlan,talentTotals,jobInfo?.id,privateCurrent?panelCards:undefined),[resolved,livePlan,talentTotals,jobInfo?.id,privateCurrent,panelCards]);
 const panel=referenceInputs.panel;
 const skillBonus=referenceInputs.skillBonus;
 const roleSkills=useRoleSkillSource(privateCurrent&&(dummyOpened||workspaceView==='stats'));
 const currentRawGearCardFlee=directDamageReady&&!readError&&!archivedActive&&!slots.some(slot=>!!selected[slot.id]&&!slot.current)&&
  !equippedGear.some(part=>part.gear?(!part.item||!part.result?.version||part.result.partial):!part.blocked&&
   (part.scores?.base!==undefined||part.scores?.final!==undefined))?(gearTotals.get('flee%')??0)+(panelCards.get('flee%')??0):undefined;
 const combatState=useMemo(()=>privateCurrent?buildRoleCombatState({job:context.job,panel,slots,selected,gearSkillDamage,talentCatalog,packedTalent,talentEffects,
  skillCatalog:roleSkills.catalog,skillCatalogError:roleSkills.error,snapshot:latestSnapshot,mechanics:latestMechanics,table:latestTable,cardSets:currentCardSets,
  rawGearCardFlee:currentRawGearCardFlee,directReady:directDamageReady&&!readError&&!archivedActive}):undefined,[privateCurrent,context.job,panel,slots,selected,gearSkillDamage,talentCatalog,packedTalent,talentEffects,roleSkills.catalog,roleSkills.error,latestSnapshot,latestMechanics,latestTable,currentCardSets,currentRawGearCardFlee,directDamageReady,readError,archivedActive]);

 function compareWeapons(){
  return weaponCandidates(draft,weaponPlans).map(candidate=>{
   if(!candidate)return null;
   if(candidate.job!==context.job)return null; // differing jobs cannot share the current skill scene
   const projection=privateCurrent&&latestTable?projectLatestRoleCards(candidate,latestTable,gearItems,stages,gearClass,legacyByKey,latestMechanics):null;
   if(privateCurrent&&!projection?.damageReady)return null;
   const result=candidate===draft?resolved:projection?.resolved??resolveEquipment(candidate,gearItems,byKey,stages,gearClass,latestMechanics);
   const candidatePacked=candidate.talentBuilds?.[candidate.job]??'';
   if(candidatePacked&&!talentCatalog)return null;
   const talent=loadoutTalentEffects(talentCatalog,candidate.job,candidatePacked);
   if(talent.error)return null;
   const candidatePlan=liveStatPlan(candidate.statPlan??defaultStatPlan,candidate.job);
   if(result.slots.some(slot=>candidate.selected[slot.id]&&!slot.current)||
      result.equippedGear.some(part=>part.gear&&(!part.item||!part.result?.version)))throw Error('Unknown equipment or card');
   return {...dummyInputs(result,candidatePlan,talent.totals,candidate.job,projection?.summary.metrics),active:candidate===draft};
  });
 }
 const withoutCards = projectedPanel(livePlan,new Map(),gearTotals,talentTotals,jobInfo?.id);
 const damage:LoadoutDamage = {
  ...baseDamage,
  atk:settings.damageAtk===undefined ? withoutCards[{melee:'meleeAtk',ranged:'rangedAtk',magic:'matk'}[baseDamage.kind] as 'meleeAtk'|'rangedAtk'|'matk'] : baseDamage.atk+plannedAttack,
  crit:settings.damageCrit===undefined ? withoutCards.crit : baseDamage.crit+plannedLuck*.3,
  damage:settings.damageBonus ?? withoutCards.damageBonus,
  vit:withoutCards.vit,
  critDamage:settings.damageCritBonus ?? (withoutCards.critMult-baseCriticalMultiplier)*100-overflowCritDamage(withoutCards.crit),
  bossElite:settings.damageBossElite ?? withoutCards.bossElite,
  bossUndead:settings.damageBossUndead ?? withoutCards.bossUndead,
 };
 const comparisonPlan = {...livePlan,planned:planStart(statPlan)};
 const beforePanel = projectedPanel(comparisonPlan,panelCards,gearTotals,talentTotals,jobInfo?.id);
 const attackField = {melee:'meleeAtk',ranged:'rangedAtk',magic:'matk'}[damage.kind] as 'meleeAtk'|'rangedAtk'|'matk';
 const panelDamage = (values:typeof panel,stat:(key:string)=>number)=>loadoutDamage({
  ...baseDamage,atk:values[attackField],damage:values.damageBonus,
  bossElite:values.bossElite,bossUndead:values.bossUndead,crit:values.crit,
  critDamage:(values.critMult-baseCriticalMultiplier)*100-overflowCritDamage(values.crit),
 },stat);
 const currentHit = panelDamage(panel,key=>isDamageAbilityStat(key) ? currentDamageStats.get(key) ?? 0 : 0);
 const beforeHit = panelDamage(beforePanel,key=>isDamageAbilityStat(key) ? currentDamageStats.get(key) ?? 0 : 0);
 const comparisonRows = [
  ['近戰 ATK',beforePanel.meleeAtk,panel.meleeAtk,''],
  ['遠程 ATK',beforePanel.rangedAtk,panel.rangedAtk,''],
  ['魔法 MATK',beforePanel.matk,panel.matk,''],
  ['傷害加成',beforePanel.damageBonus,panel.damageBonus,'%'],
  ['最大 HP',beforePanel.hp,panel.hp,''],
  ['最大 HP 加成',beforePanel.hpBonus,panel.hpBonus,'%'],
  ['雙重施放',beforePanel.doubleCast,panel.doubleCast,'%'],
  ['回復',beforePanel.recovery,panel.recovery,' HP/s'],
  ['藥水效果',beforePanel.potion,panel.potion,'%'],
  ['急速',beforePanel.haste,panel.haste,'',4],
  ['冷卻縮短',(1-cooldownSeconds(1,beforePanel.haste))*100,(1-cooldownSeconds(1,panel.haste))*100,'%',1],
  ['暴擊率',beforePanel.crit,panel.crit,'%'],
  ['暴擊傷害',beforePanel.critMult,panel.critMult,'×',4],
  ['暴擊溢出增傷',overflowCritDamage(beforePanel.crit),overflowCritDamage(panel.crit),'%'],
  ...(!privateCurrent||currentDamageReady?[['單次命中倍率',beforeHit,currentHit,'×'] as const]:[]),
 ] as const;
 const hasTarget = settings.target.trim()!=='';
 const baselineCards = settings.baselineCards;
 const baselineCardGs = !privateCurrent&&baselineCards && settings.baselineCardGs!==null ? loadoutCardGs(slots,
  slots.map(slot=>byKey.get(baselineCards[slot.id] ?? '') ?? null)) : settings.baselineCardGs;
 const hasGsBaseline = settings.baseline!=='' && countValue(Number(settings.baseline)) &&
  baselineCardGs!==null && Number(settings.baseline)>=baselineCardGs;
 const hasEquipmentGs = finalEquipment.count===equipmentCount;
 const baseGs = hasGsBaseline ? Number(settings.baseline)-baselineCardGs : hasEquipmentGs ? Math.max(0,gearTotal-totalGs) : 0;
 const fitBaseline = hasGsBaseline ? Number(settings.baseline) : baseGs+totalGs;
 const costAware = hasTarget || settings.maxPoints !== undefined;
 const budget = costAware ? settings.maxPoints : undefined;
 const openings = new Map<string,{name:string;count:number}>();
 const changes = best ? fitSlots.flatMap<typeof fitSlots[number]&{card:CardOption|null;newHole:boolean}>((hole,index) => {
  const card = best.cards[index];
  if (hole.unopened) {
   if (!card) return [];
   const count = openings.get(hole.partKey)?.count ?? 0;
   openings.set(hole.partKey,{name:hole.name,count:count+1});
   // New sockets of the same item are interchangeable. Fill from the first unopened one.
   const nextIndex = hole.socketIndex+count;
   return [{...hole,id:hole.partKey+':'+nextIndex,index:nextIndex,card,newHole:true}];
  }
  return hole.current?.key === card?.key ? [] : [{...hole,card,newHole:false}];
 }) : [];
 const recommendedTotals = best ? totalMetrics(best.cards) : new Map<string,number>();
 const damageBefore = best ? loadoutDamageStats(equipped) : undefined;
 const damageAfter = best ? loadoutDamageStats(best.cards) : undefined;
 const abilityFactors = damageAfter ? modeledAbilityFactors(damage,key=>damageAfter.get(key) ?? 0).filter(({factor})=>factor>1) : [];
 const minimumResults = minimums.map(minimum => {
  const value = recommendedTotals.get(minimum.key) ?? 0;
  return {key:minimum.key,value,met:value+1e-8 >= minimum.value,minimum:minimum.value};
 });
 const meetsMinimums = minimumResults.every(result => result.met);
 const available = {...owned};
 const installed = new Map<string,number>();
 for (const {current} of slots) {
  if (!current) continue;
  installed.set(current.key,(installed.get(current.key) ?? 0)+1);
 }
 // Simulation sockets are not additional physical copies or crafting material.
 const costInput = {stock:available,recipes,prices:marketPrices,estimatedPrices,maxPoints:budget,ownedOnly:settings.source === 'owned',
  medalPointEstimate:SOCKET_MEDAL_POINT_ESTIMATE};
 const planCost = best ? loadoutCostEstimator({
  ...costInput,recipes:costAware ? recipes : [],
 },fitSlots)(best.cards,true) : null;
 const acquisition = costAware && best ? compareLoadoutAcquisition(costInput,fitSlots,best.cards) : null;
 const fusionGroups = (planCost?.steps ?? []).reduce<NonNullable<typeof planCost>['steps'][]>((groups,step) => {
  const group = groups.at(-1);
  const prior = group?.at(-1);
  if (group && prior?.output === step.source && prior.quantity === step.count*step.quantity) group.push(step);
  else groups.push([step]);
  return groups;
 },[]);
 const forMaterials = new Set(planCost?.pulled.map(card => card.id));
 const fitTotal = best ? baseGs+best.gs : 0;
 const update = <K extends keyof Settings>(key:K,value:Settings[K]) => {
  setSettings(previous => ({...previous,[key]:value}));
  setFit(null);
 };
 function startPartEditor(partId:string,tab:'gear'|'cards'|'combined',initialOff:Draft['off']=off,changes:Record<string,LoadoutGear|null>={}){
  setNotice('');
  setGearEditor({id:partId,off:initialOff,changes});
  setGearTab(tab);
  setActive({part:partId,hole:null});
 }
 function closePartEditor(){setActive(null);setGearEditor(null);}
 function changePartEditorTab(tab:'gear'|'cards'|'combined'){
  setGearTab(tab);
  setActive(previous=>previous&&{...previous,hole:null});
 }
 function openPart(partId:string) {
  if(gearEditor?.id===partId)changePartEditorTab('cards');
  else startPartEditor(partId,'cards');
 }
 function returnToPart() {changePartEditorTab('cards');}
 function openHole(partId:string,hole:number,current:CardOption|null) {
  // Card edits always address the actual saved socket layout, never a staged
  // weapon/offhand change. Explicit save or close must resolve that draft first.
  if(gearEditor?.id===partId&&gearEditorDirty)return;
  if(gearEditor?.id!==partId)startPartEditor(partId,'cards');
  else setGearTab('cards');
  setActive({part:partId,hole});
  setExpanded(null);setNotice('');setPickerOwned(true);
  setPick(current?.key ?? '');
  setPickerLap(current?.lap ?? context.lap);
  if(current)setPickerMaxPlus(limit=>Math.max(limit,current.plus));
  setQuery('');
  setAttr('all');
  setKind('all');
 }
 const inventory = settings.source === 'owned' && !costAware ? available : null;
 const candidateRestriction = (option:CardOption,checkChapter=true) => {
  if (bannedIds.has(baseCardId(option.card,rules))) return 'banned';
  if (!matchesKind(option.card,settings.kind)) return 'kind';
  if (checkChapter && !cardWithinChapter(option.card,stages,settings.maxChapter ?? 0)) return 'chapter';
  if (option.lap !== null && option.lap > context.lap &&
   (settings.source !== 'owned' || (available[option.key] ?? 0) === 0)) return 'lap';
  return null;
 };
 const specifiedSlots = slots.flatMap(hole => hole.required ? [{...hole,required:hole.required}] : []);
 const fitInput = {
  slots:fitSlots,maxOpenings:openingLimit,
  candidates:options.filter(option => option.plus <= settings.maxPlus && !candidateRestriction(option)),
  requiredOnly:specifiedSlots.flatMap(({id,required}) => {
   const restriction = candidateRestriction(required);
   const exceedsPlus = required.plus > settings.maxPlus;
   const allowChapter = restriction === 'chapter' && locked[id] && !candidateRestriction(required,false);
   return allowChapter || (exceedsPlus && !restriction) ? [id] : [];
  }),
  inventory,
  cost:costAware ? costInput : undefined,
  mode:'damage' as const,ranking,priority:settings.priority || metrics[0],minimums:floors,damage,
  copyLimit:damageCopyLimit ? {count:damageCopyLimit,cardStep:rules.cardStep} : undefined,
  banned:bannedCards.length ? {ids:bannedCards,cardStep:rules.cardStep} : undefined,
  target:Math.max(hasTarget ? Number(settings.target) : 0,baseGs+(settings.damageMinGs ?? 0)),base:baseGs,
 };
 const fixedCopies = new Map<number,number>();
 for (const hole of slots) {
  if (hole.copyLimitExempt) continue;
  const card = hole.required;
  if (card) {
   const id = baseCardId(card.card,rules);
   fixedCopies.set(id,(fixedCopies.get(id) ?? 0)+1);
  }
 }
 const exceedsCopyLimit = damageCopyLimit>0 &&
  [...fixedCopies.values()].some(count=>count>damageCopyLimit);
 const guidedCards = slots.map(hole => hole.required ?? hole.current);
 const guidedTotals = totalMetrics(guidedCards);
 const guidedGs = loadoutCardGs(slots,guidedCards);
 const bannedEffect = preserve.some(key=>{
  const option = byKey.get(key);
  return option && bannedIds.has(baseCardId(option.card,rules));
 });
 const bannedFixed = slots.filter(({required,current,locked})=>{
  const card = required ?? (locked ? current : null);
  return card && bannedIds.has(baseCardId(card.card,rules));
 });
 const forcingConflicts = specifiedSlots.flatMap<{hole:typeof slots[number];message:string}>(hole => {
  const card = hole.required;
  if (card.card.equipSlot !== hole.type) return [{hole,message:'這個卡片版本無法插在此部位。'}];
  if (card.key === hole.current?.key) return [];
  if (card.gs === null) return [{hole,message:'指定卡的 GS 未確認，請改選可計算的版本。'}];
  switch (candidateRestriction(card,!locked[hole.id])) {
   case 'banned': return [];
   case 'kind': return [{hole,message:'指定卡的類型不符合「卡片類型」，可改選「全部」。'}];
   case 'chapter': return [{hole,message:'指定卡在目前章節範圍內沒有已確認的取得來源，請調整「最遠可打到的章節」。'}];
   case 'lap': return [{hole,message:`指定版本需要第 ${card.lap} 週目，請調整模擬插卡的週目。`}];
  }
  if (inventory && (inventory[card.key] ?? 0) === 0)
   return [{hole,message:'「僅用持有卡」模式找不到這個版本，請登記卡冊張數或改用「全圖鑑」。'}];
  return [];
 });
 const canPick = (!privateCurrent||latestTable?.status==='ready')&&!!picked && picked.card.equipSlot === part?.type &&
  (pickerOwned || (picked.lap === null || picked.lap === pickerLap) && picked.plus <= pickerMaxPlus);
 function changeSocketLock(id:string,value:boolean) {
  setLocked(previous => ({...previous,[id]:value}));
  setUndo(null);
  setFit(null);
 }
 function specifyCard(id:string,lock:boolean) {
  if (lock) changeSocketLock(id,true);
  setRequiredCards(previous => ({...previous,[id]:pick}));
  setNotice(lock ? '已指定並鎖定 '+picked?.name+'，套用配卡時才會換上。'
   : '已指定 '+picked?.name+' 給自動配卡，目前裝備未變更。');
  returnToPart();
 }
 function replaceCard(hole:FitSlot,nextKey?:string) {
  const previousKey = privateCurrent?selected[hole.id]:hole.current?.key;
  if(privateCurrent&&nextKey&&latestTable?.resolveSaved(nextKey,hole.type).status!=='matched')return;
  if (previousKey !== nextKey) {
   setSelected(previous => ({...previous,[hole.id]:nextKey}));
   setUndo(null);setFit(null);
  }
  returnToPart();
 }
 function commitInventoryState(updated:ManualInventoryJournal):void {
  if(readError)throw Error('原始存檔尚待修復，未寫入卡冊。');
  // A frozen receipt can outlive the catalog. Even undo must not move an unrecognized version.
  const latest=updated.state.history.at(-1);
  if(latest?.changes.some(c=>c.resource==='bag'?!byKey.has(c.key):c.resource==='socket'&&
   [c.before,c.after].some(slot=>slot&&!byKey.has(slot.cardKey))))throw Error('原始卡片版本待查，未更動卡冊與孔位。');
  const nextOwned={...updated.state.bag};
  try {
   // Keep the journal and counts in a single existing localStorage snapshot;
   // only publish the new in-memory state after persistence succeeds.
   persistEditor({draft,saves,owned:nextOwned,raidRecipes,cardPrices,characters,inventoryJournal:updated});
  }catch(error){setStorageError(true);throw Error('瀏覽器無法保存庫存，卡冊未變更。請保留輸入後再試。',{cause:error});}
  setStorageError(false);setInventoryJournal(updated);setOwned(nextOwned);
 }
 function commitOwnedCounts(next:Record<string,number>):boolean {
  if(!inventoryJournal){setInventoryNotice('庫存歷史尚待修復，未寫入。');return false;}
  if(readError){setInventoryNotice('原始存檔尚待修復，未寫入卡冊。');return false;}
  try {
   const counts=changedManualCounts(owned,next);
   if(!Object.keys(counts).length)return true;
   const preview=previewManualInventory(inventoryJournal,{id:crypto.randomUUID(),at:new Date().toISOString(),operations:[{kind:'set-bag',counts}]});
   const updated=commitManualInventory(inventoryJournal,preview);
   commitInventoryState(updated);
   return true;
  }catch(error){setInventoryNotice(String(error));return false;}
 }
 function changeOwnedCount(key:string,count:number):boolean {
  if(!countValue(count)){setInventoryNotice('卡冊張數必須為非負整數。');return false;}
  const changed=count!==(owned[key]??0);
  if(!commitOwnedCounts({...owned,[key]:count}))return false;
  if(changed){stopFit();setFit(null);setUndo(null);}
  return true;
 }
 function renderInventoryEditor() {
  return inventoryEdit===null ? null : <InventoryEditor initialKey={inventoryEdit} options={options} owned={owned} error={inventoryNotice}
   onClose={()=>setInventoryEdit(null)} onSave={(key,count)=>{
    const changed=count!==(owned[key]??0);
    if(!changeOwnedCount(key,count))return;
    if (showInventory) {
     setInventoryNotice(changed?'已儲存卡冊張數：'+count.toLocaleString('zh-TW')+' 張。':'卡冊張數未變更。');
     if (!inventoryEdit) setInventoryQuery('');
    }
    setInventoryEdit(null);
   }}/>;
 }
 function changePrice(key:string,value:string) {
  const price = Number(value);
  if (!priceValue(price)) return;
  setCardPrices(previous => {
   const next = {...previous};
   if (value === '') delete next[key];
   else next[key] = price;
   return next;
  });
  setPricesDirty(true);
 }
 function stopFit() {
  fitWorker.current?.terminate();
  fitWorker.current = null;
  setSearching(false);
 }
 function switchWeaponPlan(index:number) {
  if (index===weaponPlans.active||readError||archivedActive) return;
  const {next,plans}=switchPlan(draft,migrateFullSchemes(draft,weaponPlans),index);
  const nextDraft={...next,weaponPlans:plans};
  try{persistEditor({draft:nextDraft,saves,owned,raidRecipes,cardPrices,characters,inventoryJournal:inventoryJournal??stored.inventoryJournal});}
  catch{setStorageError(true);setNotice('方案切換未保存，已保留目前配裝。');return;}
  setStorageError(false);loadDraft(nextDraft);
 }
 function clearCurrentScheme(){
  if(readError||archivedActive||externalConflict)return;
  if(!window.confirm('清空方案 '+(weaponPlans.active+1)+'？裝備、插卡、素質與天賦將重置，其他三個方案、共用卡冊、備份及歷史資料不變。'))return;
  const blank:Scheme={off:'shield',extra:{},selected:{},locked:{},required:{},equipmentGs:{},gearLoadout:{},lap:1,job:rules.jobs[0]?.id??'swordsman',settings:structuredClone(defaultSettings),minimums:[],preserve:[],statPlan:structuredClone(defaultStatPlan),talentBuilds:{},recordedSkillLevels:{},ascensionTargets:structuredClone(defaultAscensionTargets)};
  const cleared=clearActiveScheme(draft,migrateFullSchemes(draft,weaponPlans),blank);const next:Draft={...cleared.next,weaponPlans:cleared.plans};
  try{persistEditor({draft:next,saves,owned,raidRecipes,cardPrices,characters,inventoryJournal:inventoryJournal??stored.inventoryJournal});}
  catch{setStorageError(true);setNotice('清空未保存，原方案仍保留。');return;}
  setStorageError(false);stopFit();setGearEditor(null);loadDraft(next);setNotice('已清空方案 '+(cleared.plans.active+1)+'。');
 }
 function commitSchemeCollection(plans:WeaponPlans<Scheme>):boolean{
  if(readError||archivedActive||externalConflict)return false;
  try{persistEditor({draft:{...draft,weaponPlans:plans},saves,owned,raidRecipes,cardPrices,characters,inventoryJournal:inventoryJournal??stored.inventoryJournal});}
  catch{setStorageError(true);setNotice('方案變更未保存，原方案仍保留。');return false;}
  setStorageError(false);setWeaponPlans(plans);return true;
 }
 function runFit() {
  if(privateCurrent){setFitError('目前卡片傷害尚待核對，自動配卡暫未開放。');return;}
  stopFit();
  setFit(null);setUseAlternate(false);
  setPricesDirty(false);
  setFitError('');
  try {
   // Keep the page and worker on the same version even if Pages deploys while the tab is open.
   const worker = new CardLoadoutWorker();
   fitWorker.current = worker;
   setSearching(true);
   worker.onmessage = ({data}:MessageEvent<FitMessage>) => {
    if (fitWorker.current !== worker) return;
    if (data.type !== 'progress') {
     setFit(data.result);
     if (data.type === 'result') stopFit();
    }
   };
   worker.onerror = event => {
    if (fitWorker.current !== worker) return;
    console.error('Card loadout worker failed',event.message);
    stopFit();
    setFitError('背景配卡搜尋中斷，已保留設定與收到的結果。重新整理頁面後可再試一次。');
   };
   worker.postMessage({input:fitInput,timeLimitMs:3000});
  } catch {
   stopFit();
   setFitError('無法啟動背景搜尋，請重新計算。');
  }
 }
 function loadDraft(data:Draft) {
  stopFit();setActive(null);setGearEditor(null);setSocketPreview(null);setNotice('');
  setOff(data.off);setExtra(data.extra);setSelected(data.selected);setLocked(data.locked);setRequiredCards(data.required ?? {});
  setEquipmentGs(data.equipmentGs ?? {});setGearLoadout(data.gearLoadout ?? {});setStatPlan(data.statPlan ?? defaultStatPlan);setTalentBuilds(data.talentBuilds ?? {});setRecordedSkillLevels(data.recordedSkillLevels??{});setDummyPreferences(data.dummyPreferences);
  setWeaponPlans(migrateFullSchemes(data,data.weaponPlans??{active:0,stored:[null,null,null,null]}));
  setAscensionTargets(data.ascensionTargets??defaultAscensionTargets);
  setContext({lap:data.lap,job:data.job});setSettings(data.settings);
  setMinimums(data.minimums);setPreserve(data.preserve);setUndo(null);setFit(null);
 }
 function commitProfileWorkspace(next:SimulationWorkspace<Draft>,restored?:Draft):boolean {
  // An unsupported active role may only leave history via an explicit switch.
  if(readError||archivedActive&&(!restored||next.activeId===characters.activeId))return false;
  try{persistEditor({draft:restored??draft,saves,owned,raidRecipes,cardPrices,characters:next,inventoryJournal:inventoryJournal??stored.inventoryJournal});}
  catch{setStorageError(true);return false;}
  setStorageError(false);setCharacters(next);
  if(restored)loadDraft(restored);
  return true;
 }
 const activeSnapshotProfile=characters.activeId?characters.profiles[characters.activeId]:undefined;
 const saveDummyPreferences=(!readError&&(!activeSnapshotProfile||activeSnapshotProfile.rulesVersionId===CURRENT_MODEL))?(preferences:DummyPreferences):boolean=>{
  if(!isDummyPreferences(preferences))return false;
  try{
   persistEditor({draft:{...draft,dummyPreferences:preferences},saves,owned,raidRecipes,cardPrices,characters,inventoryJournal:inventoryJournal??stored.inventoryJournal});
  }catch{setStorageError(true);return false;}
  setStorageError(false);setDummyPreferences(preferences);return true;
 }:undefined;
 const saveDummySnapshot=activeSnapshotProfile&&activeSnapshotProfile.rulesVersionId===CURRENT_MODEL&&snapshotResult&&!readError
  ? (dps:RecordedModelDps):boolean=>{
   const job='job' in dps?dps.job:dps.pair.jerry.scene.job;
   if(job!==context.job||dps.modelId!==activeSnapshotProfile.rulesVersionId)return false;
   try{
    const frozenDraft=JSON.parse(JSON.stringify(draft)) as Draft;
    if(!matchesHistory(dps,activeSnapshotProfile.rulesVersionId,frozenDraft))return false;
    const next=snapshotSimulationProfile(characters,activeSnapshotProfile.id,crypto.randomUUID(),new Date().toISOString(),
     frozenDraft,{...snapshotResult,dps});
    return commitProfileWorkspace(next);
   }catch{return false;}
  }:undefined;
 function packBackup(favorites=favoritesState.favorites) {
  return JSON.stringify({format:backupFormat,data:{draft,saves,owned,raidRecipes,cardPrices,characters,inventoryJournal:inventoryJournal??stored.inventoryJournal,gearFavorites:favorites}});
 }
 function readCurrentDriveSnapshot(){
  if(readError||!inventoryJournal)throw Error('原始存檔或卡冊歷史尚待修復，未上傳。');
  try{assertEditorCurrent();}
  catch(error){throw Error(error instanceof StaleLoadoutError?'其他分頁的配裝或庫存已更新，本頁未上傳。請匯出未保存草稿後重新載入。':'本機存檔無法完整核對，未上傳。');}
  let serialized:string;
  try{serialized=packBackup(readFavoriteEnvelope(localStorage).favorites);}
  catch{throw Error('本機收藏或配裝資料無法讀取，未上傳。');}
  const parsed:unknown=JSON.parse(serialized);
  if(!isRecord(parsed)||parsed.format!==backupFormat||!isBackup(parsed.data,rules))throw Error('目前配裝、角色或卡冊歷史無法完整核對，未上傳。');
  return serialized;
 }
 function restoreBackup(parsed:unknown,confirmReplace:boolean) {
  const backup=isRecord(parsed)&&parsed.format===backupFormat ? parsed.data : undefined;
  if(!isBackup(backup,rules))return 'invalid';
  const currentCount=Object.keys(characters.profiles).length,nextCount=Object.keys(backup.characters?.profiles??{}).length;
  let localFavorites:GearFavorite[]=[];let invalidFavorites=false;
  try{localFavorites=readFavoriteEnvelope(localStorage).favorites;}catch{invalidFavorites=true;}
  const nextFavorites=backup.gearFavorites??localFavorites;
  const favoriteNote=backup.gearFavorites===undefined?(invalidFavorites?'舊碼無收藏；損毀的收藏將保留在原始復原備份，現行收藏清空。':'舊碼沒有收藏欄，保留本機收藏。'):'收藏 '+localFavorites.length+' → '+nextFavorites.length+'。';
  // A non-pristine collection must never be silently replaced by a delayed cloud restore.
  if(!confirmReplace&&(invalidFavorites||localFavorites.length))return 'cancelled';
  if(confirmReplace&&!window.confirm('載入將取代配裝、庫存、價格、配方、角色及歷史快照。模擬角色 '+currentCount+' → '+nextCount+'；庫存歷史 '+(inventoryJournal?.state.history.length??0)+' → '+(backup.inventoryJournal?.state.history.length??0)+'。'+favoriteNote+'不是合併收入；舊碼缺少新角色時會清除角色與快照。是否繼續？'))return 'cancelled';
  try{
   assertEditorCurrent();
   const raw=localStorage.getItem(storageKey);
   if(raw){const id=crypto.randomUUID();preserveBeforeReplace(localStorage,storageKey,raw,id);preserveBeforeReplace(localStorage,storageKey,packBackup(localFavorites),id+':editor');}
   assertEditorCurrent();
   const restored={...backup,gearFavorites:nextFavorites};
   writeLoadoutSnapshot(localStorage,storageKey,restored);
   writeBaseline.current=loadoutWriteBaseline(JSON.stringify(restored));setExternalConflict(false);
  }catch{setBackupStatus('無法保存覆蓋前備份或新存檔，已取消載入，原資料未變。');return 'cancelled';}
  onFavoritesChanged();
  setReadError('');
  stopFit();
  setInventoryJournal(backup.inventoryJournal??createManualInventory(backup.owned));
  setCharacters(backup.characters??createSimulationWorkspace<Draft>());
  loadDraft(backup.draft);
  setSaves(backup.saves);
  setOwned(backup.owned);setRaidRecipes(backup.raidRecipes);setCardPrices(backup.cardPrices ?? {});
  return 'restored';
 }
 async function copyBackup() {
  let code:string;
  try{code=packBackup(readFavoriteEnvelope(localStorage).favorites);}catch{setBackupStatus('收藏或本機存檔無法讀取，請先匯出原始資料。');return;}
  setBackupCode(code);
  try {
   await navigator.clipboard.writeText(code);
   setBackupStatus('已複製存檔碼。');
  } catch {
   backupField.current?.focus();
   backupField.current?.select();
   setBackupStatus('存檔碼已產生，請手動複製。');
  }
 }
 async function loadRoleImportFile(file:File|undefined) {
  if(!file)return;
  const request=++roleImportFileRequest.current;
  setRoleImportCode('');setRoleImportStatus('讀取角色 JSON 檔案中…');
  if(!/\.json$/i.test(file.name)||file.size>1_000_000){
   setRoleImportStatus('請選擇 1 MB 以下的 .json 角色檔案，未讀入。');return;
  }
  try{
   const code=(await file.text()).replace(/^\uFEFF/,'');
   if(request!==roleImportFileRequest.current)return;
   if(!code.trim())throw Error('empty');
   setRoleImportCode(code);setRoleImportStatus('已讀入角色檔；尚未新增，請核對內容並確認。');
  }catch{if(request===roleImportFileRequest.current)setRoleImportStatus('無法讀取角色 JSON，未新增角色。');}
 }
 function importRole() {
  if(readError||archivedActive||externalConflict||!inventoryJournal||favoritesState.error){
   setRoleImportStatus('本機資料尚待修復或已被其他分頁更新，未新增角色。');return;
  }
  try{
   assertEditorCurrent();
   const entry=parseRoleImport(roleImportCode,(value):value is Draft=>validDraftForRules(value,rules));
   const partTypes=new Map<string,string>(parts.filter(([id])=>id!=='off').map(([id,,type])=>[id,type]));
   partTypes.set('off:weapon','weapon');partTypes.set('off:shield','shield');
   function exactReferences(plan:WeaponPlan,roleJob:string,scheme?:Scheme){
    const versions=new Map(optionsForJob(roleJob).map(option=>[option.key,option]));
    const validSocket=(key:string)=>{
     const match=/^(.+):(\d+)$/.exec(key);if(!match)return false;
     const type=partTypes.get(match[1]),index=Number(match[2]);
     return !!type&&Number.isSafeInteger(index)&&index>=0&&index<(match[1]==='main'?socketCaps.twoHand:type==='weapon'?socketCaps.oneHand:type==='shield'?socketCaps.shield:socketCaps.other);
    };
    const validSelection=(values:Equipped|undefined)=>Object.entries(values??{}).every(([key,version])=>{
     if(!validSocket(key)||typeof version!=='string')return false;
     return versions.get(version)?.card.equipSlot===partTypes.get(key.slice(0,key.lastIndexOf(':')));
    });
    return validSelection(plan.selected)&&validSelection(plan.required)&&validSelection(scheme?.settings.baselineCards)&&
     Object.keys(plan.locked).every(validSocket)&&Object.keys(plan.extra).every(k=>partTypes.has(k))&&
     Object.keys(plan.equipmentGs??{}).every(k=>partTypes.has(k))&&
     Object.entries(plan.gearLoadout??{}).every(([key,gear])=>{const item=gearItems.get(gear.itemId);
      return !!item&&gearFitsSlot(item,key,roleJob,false,false)&&loadoutGearVersions(item,stages,latestMechanics).some(v=>gearVersionKey(v)===gear.version);})&&
     (scheme?.preserve??[]).every(key=>versions.has(key));
   }
   const incoming=entry.draft;
   if(!exactReferences(incoming,incoming.job,incoming)||incoming.weaponPlans?.stored.some(plan=>plan&&!exactReferences(plan,incoming.weaponPlans?.scope==='full-v1'?plan.job:incoming.job,incoming.weaponPlans?.scope==='full-v1'?plan:undefined)))
    throw Error('角色資料含未知卡片版本、孔位或裝備版本，未新增角色。');
   // Guard the live editor and complete known backup fields; importing a role
   // must never repair, replace or silently discard damaged existing state.
   const current=JSON.parse(JSON.stringify({draft,saves,owned,raidRecipes,cardPrices,characters,inventoryJournal,gearFavorites:readFavoriteEnvelope(localStorage).favorites}));
   if(!isBackup(current,rules))throw Error('目前資料未通過完整核對，未新增角色。');
   const duplicates=roleImportDuplicates(characters,entry);
   const ambiguity=duplicates.length?'\n已有同名或相同草稿的角色：'+duplicates.join('、')+'。本次將另增新識別，不覆蓋。':'';
   if(!window.confirm('新增並切換到「'+entry.name+'」？前一角色草稿將保留，其他角色、歷史、配裝存檔、卡冊、庫存歷史、價格和收藏均不變。'+ambiguity)){
    setRoleImportStatus('已取消，未寫入任何角色。');return;
   }
   const next=prepareRoleImportWorkspace(characters,draft,entry,crypto.randomUUID(),CURRENT_MODEL);
   if(!commitProfileWorkspace(next,entry.draft)){setRoleImportStatus('無法保存新增角色，原角色與庫存不變。請先排除存檔問題。');return;}
   setRoleImportCode('');setRoleImportStatus('已新增並選取角色；原角色、歷史、卡冊、價格與收藏未覆蓋。');
  }catch(error){setRoleImportStatus(error instanceof Error?error.message:'角色格式無效，未新增角色。');}
 }
 function importBackup() {
  let parsed:unknown;
  try { parsed=JSON.parse(backupCode); }
  catch {
   setBackupStatus('無法讀取存檔碼，請確認已貼上完整內容。');
   return;
  }
  const restored=restoreBackup(parsed,true);
  if(restored==='invalid')setBackupStatus('存檔格式無效，請使用模擬插卡產生的完整存檔碼。');
  if(restored==='restored')setBackupStatus('已匯入存檔。');
 }
 const pristineLoadout=!readError&&!favoritesState.error&&!favoritesState.favorites.length&&Object.keys(characters.profiles).length===0&&!(inventoryJournal?.state.history.length)&&off==='shield'&&weaponPlans.stored.every(plan=>!plan)&&saves.every(save=>!save)&&minimums.length===0&&preserve.length===0&&
  [extra,equipmentGs,gearLoadout,talentBuilds,recordedSkillLevels,selected,locked,requiredCards,owned,raidRecipes,cardPrices].every(value=>Object.keys(value).length===0)&&
  JSON.stringify(statPlan)===JSON.stringify(defaultStatPlan)&&JSON.stringify(settings)===JSON.stringify(defaultSettings)&&
  JSON.stringify(ascensionTargets)===JSON.stringify(defaultAscensionTargets)&&dummyPreferences===undefined;
 function clearInventoryLink() {
  setInventoryLink(null);
  if (location.hash.startsWith(inventoryLinkPrefix)) {
   history.replaceState(history.state,'',location.pathname+location.search);
  }
 }
 // An imported backup can still have an unsupported active role. Rendering
 // the ordinary editor here would expose present-model draft/slot/stock
 // writes despite the role's historical-only label. Keep the original saved
 // workspace intact until the user explicitly selects another workspace.
 if(archivedActive)return <section className="loadout" aria-label="模擬插卡">
  {readError&&<p role="alert">{readError}</p>}
  {externalConflict&&<p role="alert">其他分頁的配裝或庫存已更新，本頁未保存。請先匯出存檔碼，再重新載入。</p>}
  <SimulationProfiles workspace={characters} draft={draft} snapshotBlocked={true} onCommitWorkspace={commitProfileWorkspace}/>
  <section className="loadout-section" id={privateCurrent?'loadout-role-manager':undefined} aria-label="配裝存檔碼">
   <h2>配裝存檔碼</h2>
   <p className="loadout-effects">舊版角色可匯出備份，不會自動保存、帶入、修改配裝存檔或扣除卡冊；切換至現行角色或未另存工作區後才可編輯。</p>
   <button type="button" onClick={()=>void copyBackup()}>產生代碼</button>
   <label className="loadout-backup">存檔碼<textarea aria-label="存檔碼" ref={backupField} rows={4} value={backupCode} readOnly/></label>
   {backupStatus&&<p role="status">{backupStatus}</p>}
  </section>
 </section>;
 if (showInventory) {
  const inventoryImport = inventoryLink ? readInventoryLink(inventoryLink) : null;
  const importedCounts = inventoryImport?.entries;
  const replaceInventory = inventoryImport?.replace ?? false;
  const canImport = importedCounts && [...importedCounts.keys()].every(key=>byKey.has(key));

  // Use the same estimator as the ascension page, only when explicitly requested.
  const ascension = inventoryMissingOnly ? previewLoadoutAscension(slots,byKey,available,recipes,ascensionTargets.defaultGoal,ascensionTargets.byCard,ascensionTargets.bySlot) : null;
  const shortage=inventoryShortages(ascension?.materials.missing??[]);
  // Required cards are selections in only the current effective simulation.
  // Recorded physical ownership is never inferred from those selections.
  const reconciled=!!inventoryJournal&&!readError&&!inventoryJournal.state.reconciliationRequired;
  const holding=reconciled?actualCardTotals(inventoryJournal!.state):owned;
  const inventory = [...new Set([...Object.keys(holding),...installed.keys(),...shortage.keys()])].map(key=>[key,holding[key]??0] as const).filter(([key,count])=>count>0||(installed.get(key)??0)>0||shortage.has(key))
   .map(([key,count]) => {
    const bagCount=owned[key]??0;
    const equippedCount = installed.get(key) ?? 0;
    const missing=Math.max(0,equippedCount-count);
    const stock=count;
    const option = byKey.get(key);
    const lap = option?.lap;
    const version = inventoryVersion(option);
    const rank = option?.raidTier ?? option?.card.bossRank;
    const rankLabel = rank === 'mini' ? '小王' : rank === 'mvp' ? 'MVP' : '';
    const rankOrder = rank === 'mvp' ? 3 : rank === 'mini' ? 2 : rank === 'normal' ? 1 : 0;
    // Regular upgrades and raid difficulties each have their own progression.
    const versionGroup = option ? Number(!!option.card.raidVariant) : 2;
    const versionLevel = option?.card.raidVariant ? option.plus || (option.card.raidDifficulty ?? 0)
     : option?.plus ? rules.max+option.plus : lap ?? 0;
    const categories = inventoryCardCategories(option,stages,option ? cardSlot(option.card) : '部位未確認');
    return {key,count,bagCount,equippedCount,missing,stock,name:option?.card.name ?? key,version,rank,rankLabel,rankOrder,versionGroup,versionLevel,categories};
   });
  const search = inventoryQuery.trim().normalize('NFKC').toLowerCase();
  const matches = inventory.filter(({name,version,key,rankLabel,categories}) =>
   (!inventoryMissingOnly||shortage.has(key)) && inventoryCategories.every(category=>!inventoryFilters[category] || categories[category].includes(inventoryFilters[category])) &&
   [name,version,key,rankLabel,...categories.kind].some(value => value.normalize('NFKC').toLowerCase().includes(search)))
   .sort((a,b) => {
    const versions = a.versionGroup-b.versionGroup || b.versionLevel-a.versionLevel;
    const byName = () => a.name.localeCompare(b.name,'zh-TW') || versions || a.key.localeCompare(b.key);
    switch (inventorySort) {
     case 'count-asc': return a.count-b.count || byName();
     case 'name': return byName();
     case 'version': return versions || byName();
     case 'rank': return b.rankOrder-a.rankOrder || b.count-a.count || byName();
     default: return b.count-a.count || byName();
    }
   });
  const groupRows=groupInventoryRows(matches);
  // Keep the open editor separate from its last-saved profile and never aggregate
  // alternatives or old save slots as multiple physical characters.
  const referenceDrafts=inventoryReferenceKey===null?[]:[
   {id:'current',label:'目前工作區：'+(characters.activeId?characters.profiles[characters.activeId]?.name??'待確認':'未另存角色'),data:draft,version:characters.activeId?characters.profiles[characters.activeId]?.rulesVersionId:CURRENT_MODEL},
   ...Object.values(characters.profiles).filter(p=>p.id!==characters.activeId).map(p=>({id:'profile:'+p.id,label:'已保存模擬角色：'+p.name,data:p.draft,version:p.rulesVersionId})),
   ...(characters.activeId&&characters.unassignedDraft?[{id:'unassigned',label:'未另存工作區（暫存）',data:characters.unassignedDraft,version:undefined}]:[]),
   ...saves.flatMap((save,index)=>save?[{id:'legacy:'+index,label:'舊配裝存檔 '+(index+1)+'：'+save.name,data:save.draft,version:undefined}]:[]),
  ];
  const referenceMatches=inventoryReferenceKey===null?[]:referenceDrafts.map(entry=>({...entry,groups:inventoryReferenceGroups(entry.data,inventoryReferenceKey)})).filter(entry=>entry.groups.length);
  const referenceCard=inventoryReferenceKey===null?undefined:byKey.get(inventoryReferenceKey);
  const renderInventoryRow=({key,name,version,count,bagCount,equippedCount,missing,rank,rankLabel}:typeof matches[number])=><tr key={key} data-inventory-key={key} data-inventory-holding={count} data-inventory-demand={equippedCount} data-inventory-shortage={missing}>
   <td>{rankLabel && <><span className={`inventory-rank inventory-rank-${rank}`}>{rankLabel}</span>{' '}</>}<LoadoutCardEffects card={byKey.get(key)} fallback={name}/>
    <small className="inventory-exact-key">{version}{inventoryGrouped?' · '+key:''}</small>
    {inventoryMissingOnly&&<small className="inventory-exact-key">試算缺 {shortage.get(key)} 張（升階）</small>}
    <button type="button" className="inventory-reference-button" aria-label={'反查模擬使用 '+key} disabled={!!readError} onClick={()=>setInventoryReferenceKey(key)}>反查</button></td>
   <td><strong>{count.toLocaleString('zh-TW')}</strong>
    {byKey.has(key)?<button type="button" className="loadout-stock-edit" aria-label={'修改 '+name+' '+version+' 卡冊張數'}
     onClick={()=>{setInventoryNotice('');setInventoryEdit(key);}}>卡冊 {bagCount.toLocaleString('zh-TW')} <span>修改</span></button>:<small>版本待確認</small>}</td>
   <td>{equippedCount.toLocaleString('zh-TW')}</td><td data-missing={missing>0||undefined}>{missing.toLocaleString('zh-TW')}</td>
  </tr>;
  const total = inventory.reduce((sum,item) => sum+item.count,0);
  const equippedTotal = inventory.reduce((sum,item) => sum+item.equippedCount,0);
  const missingTotal = inventory.reduce((sum,item) => sum+item.missing,0);
  function openInventoryTool(id:string){
   const section=inventoryToolsRef.current?.querySelector<HTMLElement>('#'+id);
   const panel=section?.querySelector<HTMLDetailsElement>('details');
   if(panel)panel.open=true;
   section?.scrollIntoView({block:'start'});
  }
  return <section className="loadout loadout-inventory-page" aria-label="我的庫存">
   <header className="loadout-inventory-header">
    <h2>我的庫存</h2>
    <dl className="loadout-inventory-totals" aria-label="庫存統計">
     <div><dt>實際持有{reconciled?'':'（已記卡冊）'}</dt><dd>{total.toLocaleString('zh-TW')} 張</dd></div>
     <div><dt>本方案需要</dt><dd>{equippedTotal.toLocaleString('zh-TW')} 張</dd></div>
     <div><dt>缺少{reconciled?'':'（暫估）'}</dt><dd>{missingTotal.toLocaleString('zh-TW')} 張</dd></div>
    </dl>
    <button onClick={() => {clearInventoryLink();setShowInventory(false);}}>返回模擬插卡</button>
   </header>
   <div className="inventory-primary-actions" role="group" aria-label="常用庫存功能">
    <button type="button" className="loadout-primary" onClick={()=>{setInventoryNotice('');setInventoryEdit('');}}>新增卡片</button>
    <button type="button" aria-controls="inventory-records" onClick={()=>openInventoryTool('inventory-records')}>庫存紀錄</button>
    <button type="button" onClick={()=>setShowAscension(true)}>升階需求</button>
    <button type="button" aria-controls="inventory-valuation" onClick={()=>openInventoryTool('inventory-valuation')}>庫存估值</button>
   </div>
   <p className="inventory-count-note">{reconciled?'實際持有＝未插卡冊＋已確認實體占用。':'實體占用尚未完整核對，先顯示已記卡冊，缺少為卡冊比對暫估。'}需求只看目前模擬方案的有效孔位；持有量比對不代表可在角色間轉移，模擬插卡不扣庫存。</p>
   {showAscension&&<Panel title="升階目標" onClose={()=>{setShowAscension(false);setInventoryEdit(null);}}>
    <LoadoutAscensionPreview slots={slots} versions={byKey} stages={stages} stock={available} owned={owned}
     recipes={recipes} targets={ascensionTargets} onTargetsChange={setAscensionTargets} initialGs={ascensionBaseGs} onEditStock={setInventoryEdit}/>
   </Panel>}

   {inventoryLink&&<section className="loadout-section" aria-label="庫存更新預覽">
    <h3>庫存更新預覽</h3>
    {canImport ? <>
     <p>將更新 {importedCounts.size} 個卡片版本，合計 {[...importedCounts.values()].reduce((sum,count)=>sum+count,0)} 張。{replaceInventory?'套用後會清除舊卡冊並匯入這份清單。':'只更新清單中的卡冊張數。'}</p>
     <details>
      <summary>查看卡名與張數</summary>
      <ul>{[...importedCounts].map(([key,count])=>{
       const option = byKey.get(key);
       return <li key={key}>{option?.card.name}・{inventoryVersion(option)}　{owned[key] ?? 0} → {count} 張</li>;
      })}</ul>
     </details>
     <button type="button" className="loadout-primary" onClick={()=>{
      const updated:Record<string,number>=replaceInventory?{}:{...owned};
      for(const [key,count] of importedCounts)updated[key]=count;
      if(!commitOwnedCounts(updated))return;
      stopFit();
      setFit(null);setUndo(null);
      setInventoryQuery('');
      setInventoryFilters({});
      setInventoryNotice(replaceInventory ? '已替換卡冊，匯入 '+importedCounts.size+' 個卡片版本。' :
       '已更新 '+importedCounts.size+' 個卡片版本的卡冊張數。');
      clearInventoryLink();
     }}>{replaceInventory?'清除舊庫存並匯入':'套用庫存更新'}</button>
    </> : <p role="alert">庫存更新連結含有無法辨識的卡片版本或張數。</p>}
    <button type="button" onClick={clearInventoryLink}>關閉預覽</button>
   </section>}
   <div className="loadout-fields loadout-inventory-toolbar">
    {!!inventory.length && <>
     <label>搜尋庫存<input type="search" value={inventoryQuery} placeholder="卡名、版本或小王／MVP"
      onChange={event => setInventoryQuery(event.target.value)}/></label>
     <label>排序<select value={inventorySort} onChange={event => setInventorySort(event.target.value)}>
      <option value="count-desc">張數多 → 少</option>
      <option value="count-asc">張數少 → 多</option>
      <option value="name">卡名</option>
      <option value="version">版本高 → 低</option>
      <option value="rank">MVP → 小王 → 一般</option>
     </select></label>
    </>}
    <label className="loadout-check"><input type="checkbox" checked={inventoryGrouped} onChange={e=>setInventoryGrouped(e.target.checked)}/>同名分組</label>
    <label className="loadout-check"><input type="checkbox" checked={inventoryMissingOnly} onChange={e=>setInventoryMissingOnly(e.target.checked)}/>目前模擬方案升階試算缺口</label>

   </div>
   {ascension&&<p className="loadout-effects">目前方案已知試算缺口：{ascension.materials.missingCount.toLocaleString('zh-TW')} 張（整套配裝，非實際合成或物理占用；篩選不改總計）。
    {ascension.rows.some(row=>row.limited>0)&&' 部分目標配方待確認，缺口可能不完整。'}
    {ascension.materials.unknownFees>0&&' 部分費用待確認。'}</p>}
   {!!inventory.length&&<section className="loadout-inventory-categories" aria-label="庫存分類">
    {inventoryCategories.map(category=>{
     const counts = new Map<string,number>();
     for (const row of inventory) for (const label of row.categories[category]) {
      counts.set(label,(counts.get(label) ?? 0)+row.stock);
     }
     const labels = [...new Set([...orderedInventoryCategories[category],...counts.keys()])]
      .filter(label=>counts.has(label)||inventoryFilters[category]===label);
     return <div key={category} className="loadout-inventory-category" role="group" aria-label={inventoryCategoryNames[category]}>
      <span>{inventoryCategoryNames[category]}</span>
      <div>
       <button type="button" aria-label={inventoryCategoryNames[category]+'全部'} aria-pressed={!inventoryFilters[category]}
        onClick={()=>setInventoryFilters(previous=>({...previous,[category]:undefined}))}>全部</button>
       {labels.map(label=><button key={label} type="button" aria-pressed={inventoryFilters[category]===label}
        onClick={()=>setInventoryFilters(previous=>({...previous,[category]:previous[category]===label?undefined:label}))}>
        {label} <small>{(counts.get(label) ?? 0).toLocaleString('zh-TW')}</small>
       </button>)}
      </div>
     </div>;
    })}
   </section>}
   {externalConflict ? <p role="alert">其他分頁的配裝或庫存已更新，本頁未保存。先回到模擬插卡匯出未保存草稿，再重新載入。</p> : storageError ? <p role="alert">瀏覽器無法儲存庫存，重新整理後本次變更可能遺失。</p> :
    inventoryNotice && <p role="status">{inventoryNotice}</p>}
   {renderInventoryEditor()}
   {inventoryReferenceKey!==null&&<Panel title="模擬卡片使用反查" onClose={()=>setInventoryReferenceKey(null)}>
    <p><strong>{referenceCard?.card.name??'版本待確認'} · {inventoryVersion(referenceCard)}</strong> <code>{inventoryReferenceKey}</code></p>
    <p className="loadout-effects">只查精確卡片版本的已存選擇。完整配裝的四個方案各自列出所有孔位；舊式共享裝備記錄每角色只列一次，舊配裝存檔不等於角色。存檔孔位尚未重新驗證有效性，不代表實際裝備占用、材料缺口或物理持有，不加總也不扣庫存。</p>
    {readError?<p role="alert">原始存檔待修復，無法完整反查。</p>:referenceMatches.length?referenceMatches.map(entry=><section className="loadout-section" key={entry.id}>
     <h3>{entry.label}</h3><small>規則版本：{entry.version??'未記錄'}</small>
     <ul>{entry.groups.map(group=><li key={group.plan??'shared'}><strong>{group.plan===null?'共享裝備記錄':(entry.data.weaponPlans?.scope==='full-v1'?'完整配裝方案 ':'武器方案 ')+(group.plan+1)}</strong>：<span>{group.slots.join('、')}</span></li>)}</ul>
    </section>):<p>沒有找到此精確版本的已存模擬選擇；不代表遊戲內沒有占用。</p>}
   </Panel>}
   {inventory.length ? <>
    {matches.length ? <table className="loadout-inventory inventory-simple-table">
     <thead><tr><th scope="col">卡片／版本</th><th scope="col">實際持有</th><th scope="col">本方案需要</th><th scope="col">缺少</th></tr></thead>
     {inventoryGrouped?groupRows.map(({name,rows})=><tbody key={name}>
      {rows.length>1&&<tr className="inventory-group-row"><th colSpan={4} scope="rowgroup"><button type="button" aria-expanded={!collapsedInventoryGroups.has(name)}
       onClick={()=>setCollapsedInventoryGroups(previous=>{const next=new Set(previous);if(next.has(name))next.delete(name);else next.add(name);return next;})}>{name} · {rows.length} 個版本</button></th></tr>}
      {(rows.length===1||!collapsedInventoryGroups.has(name))&&rows.map(renderInventoryRow)}
     </tbody>):<tbody>{matches.map(renderInventoryRow)}</tbody>}
    </table> : <p>找不到符合的卡片。</p>}
   </> : <p>{inventoryMissingOnly?'目前沒有可列出的已知試算缺口。':'目前沒有庫存。可用「新增卡片」登記卡冊張數。'}</p>}
   <div ref={inventoryToolsRef} className="inventory-secondary-tools">
    <div id="inventory-records"><InventoryIncome journal={inventoryJournal} options={options.map(o=>({key:o.key,name:o.name,baseName:o.card.name,version:o.version}))} onCommit={updated=>{commitInventoryState(updated);stopFit();setFit(null);setUndo(null);}}/></div>
    <div id="inventory-valuation"><CardbookValuation journal={inventoryJournal} options={options} manualPrices={cardPrices}/></div>
    <details className="loadout-section inventory-advanced-tools">
     <summary>進階庫存工具（實體對帳、跨角色需求）</summary>
     {inventoryJournal&&<PhysicalInventory journal={inventoryJournal} options={byKey} onCommit={commitInventoryState}/>}
     <PhysicalComparison state={readError?undefined:inventoryJournal?.state} cards={cards} rules={rules} gearItems={gearItems} stages={stages}
      roles={[{id:'current:'+characters.activeId,name:'目前工作區 · '+(activeSnapshotProfile?.name??'未另存'),draft,rulesVersionId:characters.activeId?activeSnapshotProfile?.rulesVersionId??'':CURRENT_MODEL},
       ...Object.values(characters.profiles).filter(p=>p.id!==characters.activeId).map(p=>({...p,id:'profile:'+p.id}))]}/>
     <MultiRoleDemand roles={Object.values(characters.profiles).map(role=>({...role,draft:role.id===characters.activeId?draft:role.draft}))}
      bag={readError||!inventoryJournal?null:inventoryJournal.state.bag} cards={cards} rules={rules} gearItems={gearItems} stages={stages}/>
    </details>
   </div>
   <small>版本／角色切換、模擬插卡不扣卡冊。實際轉移請利用已完成且核對的實體庫存登記。</small>
  </section>;
 }
 return <section className="loadout" aria-label="模擬插卡">
  {workspaceView!=='dummy'&&<div className="loadout-role-header">
   <strong>{privateCurrent?'配裝方案':characters.activeId?characters.profiles[characters.activeId]?.name:'目前工作區（未另存）'}</strong>
   <button type="button" onClick={openRoleManager}>{privateCurrent?'存檔管理':'角色與歷史管理'}</button>
   <button type="button" onClick={()=>setShowInventory(true)}>我的庫存</button>
   <button type="button" onClick={()=>setShowAscension(true)}>升階目標</button>
   <button type="button" className="loadout-primary" onClick={()=>{setFit(null);setShowFit(true);}}>自動配卡</button>
  </div>}
  {readError&&<p role="alert">{readError} 請至頁尾私人更新管理匯出本機原始資料，再還原有效備份。此時的編輯不會自動保存。</p>}
  {externalConflict ? <p role="alert">其他分頁的配裝或庫存已更新，本頁未保存。先匯出未保存草稿，再重新載入；不要直接覆蓋新存檔。</p> : storageError && <p role="alert">瀏覽器無法儲存資料，重新開啟頁面前請留意。</p>}
  {notice && !active && <p role="status">{notice}</p>}
  {showAscension&&<>
   <Panel title="升階目標" onClose={()=>{setShowAscension(false);setInventoryEdit(null);}}>
    <LoadoutAscensionPreview slots={slots} versions={byKey} stages={stages} stock={available} owned={owned}
     recipes={recipes} targets={ascensionTargets} onTargetsChange={setAscensionTargets} initialGs={ascensionBaseGs}
     onEditStock={setInventoryEdit}/>
   </Panel>
   {renderInventoryEditor()}
  </>}
  {workspaceView!=='dummy'&&<section className="loadout-scheme-bar" aria-label="完整配裝方案">
   <div className="loadout-workspace-nav loadout-weapon-plans" role="group" aria-label="配裝方案">
    {weaponPlanNames.map((name,index)=>{
     const chosen=index===weaponPlans.active;
     const label=weaponPlans.names?.[index]??name;
     return <button type="button" key={index} aria-label={'武器'+name+(label!==name?' '+label:'')} title={label} aria-pressed={chosen} onClick={()=>switchWeaponPlan(index)}>
      <strong>{label}</strong>
     </button>;
    })}
   </div>
   <div className="loadout-scheme-actions">
    <button type="button" disabled={!!readError||archivedActive||externalConflict} onClick={()=>setRenameScheme({index:weaponPlans.active,name:weaponPlans.names?.[weaponPlans.active]??weaponPlanNames[weaponPlans.active]})}>重新命名</button>
    <label>複製至 <select aria-label="複製方案至" value="" onChange={e=>{
     const i=Number(e.target.value);if(!e.target.value||i===weaponPlans.active)return;
     if(window.confirm('用目前完整配裝覆寫 '+(weaponPlans.names?.[i]??weaponPlanNames[i])+'？實體卡冊不變。'))
      commitSchemeCollection(copyScheme(draft,migrateFullSchemes(draft,weaponPlans),i));
    }}><option value="">選擇方案</option>{weaponPlanNames.map((n,i)=><option key={i} value={i} disabled={i===weaponPlans.active}>{weaponPlans.names?.[i]??n}</option>)}</select></label>
    <button type="button" disabled={!!readError||archivedActive||externalConflict} className="loadout-scheme-clear" onClick={clearCurrentScheme}>清空方案</button>
    <button type="button" onClick={()=>setShowSchemeCompare(v=>!v)} aria-expanded={showSchemeCompare}>方案比較</button>
   </div>
   {renameScheme&&renameScheme.index===weaponPlans.active&&<form className="loadout-scheme-rename" aria-label="重新命名目前方案" onSubmit={e=>{
    e.preventDefault();const name=renameScheme.name.trim();if(!name||name.length>60)return;
    if(commitSchemeCollection({...weaponPlans,names:weaponPlanNames.map((n,i)=>i===renameScheme.index?name:weaponPlans.names?.[i]??n)})){setRenameScheme(null);setNotice('已儲存方案名稱。');}
   }}><label>方案名稱<input aria-label="方案名稱" autoFocus maxLength={60} value={renameScheme.name} onChange={e=>setRenameScheme({...renameScheme,name:e.target.value})} onKeyDown={e=>{if(e.key==='Escape'){e.preventDefault();setRenameScheme(null);}}}/></label>
     <button type="submit" disabled={!renameScheme.name.trim()||!!readError||archivedActive||externalConflict}>儲存名稱</button><button type="button" onClick={()=>setRenameScheme(null)}>取消</button>
   </form>}
   {showSchemeCompare&&<div className="loadout-scheme-comparison">
    <table aria-label="各完整方案 GS 比較"><thead><tr><th>方案</th><th>職業</th><th>已知 GS 小計</th><th>傷害比較</th></tr></thead><tbody>{weaponCandidates(draft,weaponPlans).map((c,i)=>{
     const j=c&&rules.jobs.find(j=>j.id===c.job);
     const r=c&&j?resolveEquipment(c,gearItems,new Map(optionsForJob(j.id).map(x=>[x.key,x])),stages,j.scaling==='magic'||j.scaling==='ranged'?j.scaling:'melee',latestMechanics):null;
     const known=r?.equippedGear.filter(p=>!p.blocked&&p.scores?.final!==undefined).length??0;
     const total=r?.equippedGear.reduce((n,p)=>p.blocked?n:n+(p.scores?.final??p.cardGs),0);
     const knownCards=r?.slots.some(s=>s.current&&s.current.gs!==null);
     return <tr key={i}><th>{weaponPlans.names?.[i]??weaponPlanNames[i]}</th><td>{j?.name??'未設定'}</td><td>{r&&(known||knownCards)?total?.toLocaleString('zh-TW')+'（'+known+'/'+r.equipmentCount+' 件裝備已知）':'未知'}</td><td>{c?.job===context.job?'同職業可用已支援技能的木樁比較':'不同職業／未設定，DPS 不直接換算'}</td></tr>;
    })}</tbody></table>
    {TrainingDummy&&<button type="button" onClick={()=>switchWorkspaceView('dummy')}>前往同條件傷害木樁比較</button>}
   </div>}
   <small>四方案各自保存全身裝備、插卡、孔位、職業、素質與天賦；實際卡冊共用，不扣庫存。</small>
  </section>}
  <div ref={workspaceNavRef} className="loadout-workspace-nav" role="group" aria-label="配裝分頁">
   <button type="button" aria-pressed={workspaceView==='gear'} onClick={()=>switchWorkspaceView('gear')}>手動配裝</button>
   <button type="button" aria-pressed={workspaceView==='cards'} onClick={()=>switchWorkspaceView('cards')}>裝備插卡</button>
   <button type="button" aria-pressed={workspaceView==='points'} onClick={()=>switchWorkspaceView('points')}>素質配點</button>
   <button type="button" aria-pressed={workspaceView==='talents'} onClick={()=>switchWorkspaceView('talents')}>天賦樹</button>
   <button type="button" aria-pressed={workspaceView==='stats'} onClick={()=>switchWorkspaceView('stats')}>角色狀態</button>
   {TrainingDummy&&<button type="button" aria-pressed={workspaceView==='dummy'} onClick={()=>switchWorkspaceView('dummy')}>傷害木樁</button>}
  </div>
  {workspaceView==='dummy'&&<section className="dummy-role-header" aria-label="木樁角色與配裝方案">
   <div className="dummy-role-schemes">
    <span>配裝方案</span>
    <div role="group" aria-label="配裝方案" className="dummy-role-scheme-buttons">
     {weaponPlanNames.map((name,index)=>{
      const chosen=index===weaponPlans.active;
      const label=weaponPlans.names?.[index]??name;
      return <button type="button" key={index} aria-label={'武器'+name+(label!==name?' '+label:'')} aria-pressed={chosen}
       title={label} disabled={!!readError||externalConflict}
       onClick={()=>switchWeaponPlan(index)}>{label===name?index+1:label}</button>;
     })}
    </div>
    <small>{weaponPlans.names?.[weaponPlans.active]??weaponPlanNames[weaponPlans.active]} · {rules.jobs.find(j=>j.id===context.job)?.name??context.job}</small>
   </div>
   <button type="button" className="dummy-role-management-link" onClick={openRoleManager}>{privateCurrent?'存檔管理':'角色與歷史管理'}<span aria-hidden="true"> ↗</span></button>
  </section>}
  {workspaceView!=='dummy'&&<div className="loadout-fields loadout-role-fields">
   {workspaceView!=='gear'&&<label>配裝週目<select aria-label="週目" value={context.lap} onChange={event => {setContext({...context,lap:Number(event.target.value)});update('baselineCardGs',null);}}>
    {rules.labels.map((label,index) => <option key={label} value={index+1}>{label}</option>)}
   </select></label>}
   <label>職業<select aria-label="配裝職業" value={context.job} onChange={event => {changeJob(event.target.value);update('baselineCardGs',null);}}>
    {rules.jobs.map(item => <option key={item.id} value={item.id}>{item.name}</option>)}
   </select></label>
  </div>}
  {workspaceView!=='dummy'&&undo && <button onClick={() => {setSelected(undo.selected);setExtra(undo.extra);setLocked(undo.locked);setUndo(null);setNotice('已還原套用前的孔位與插卡。');}}>還原上次配卡</button>}
  {workspaceView!=='dummy'&&workspaceView!=='gear'&&<div className="loadout-summary loadout-summary-top"><div>卡片總 GS <strong>{unknown?'待確認':totalGs.toLocaleString('zh-TW')}</strong>{unknown&&<small> 部分卡片 GS 未確認</small>}</div></div>}
  {workspaceView==='gear'&&<section className="loadout-gear-view" aria-label="手動配裝">
   <div className="loadout-gear-total" aria-live="polite">
    <span>預估總 GS <strong>{unknown?'待確認':gearTotal.toLocaleString('zh-TW')}</strong></span>{privateCurrent&&settings.baseline&&<span>已記錄 GS <strong>{Number(settings.baseline).toLocaleString('zh-TW')}</strong></span>}
    <span>卡片總 GS <b className="loadout-card-gs-value">{unknown?'待確認':totalGs.toLocaleString('zh-TW')}</b>{unknown&&<small> 部分卡片 GS 未確認</small>}</span>
    <small>裝備 GS 已計入 {finalEquipment.count}／{equipmentCount} 件 · 含已知卡片 GS</small>
   </div>
   <div className="loadout-gear-board">
    <div className="loadout-gear-portrait">
     <img src="./illustrations/loadout-knight.png" alt="" loading="lazy"/>
     <strong>{rules.jobs.find(option=>option.id===context.job)?.name ?? '角色'}</strong>
    </div>
    {[['head-top','head-mid','armor','garment','accessory-left'],['head-low','main','off','shoes','accessory-right']].map((column,index)=>
     <div className="loadout-gear-column" key={index}>{column.map(id=>{
      const row = equippedGear.find(part=>part.id===id)!;
      const gear = row.gear;
      return <section className="loadout-gear-slot" data-selected={gearEditor?.id===id} key={id}>
       <button type="button" className="loadout-gear-select" aria-haspopup="dialog" aria-label={'選擇'+row.label+'裝備'} onClick={()=>startPartEditor(row.id,'gear')}>
        <span className="loadout-gear-icon">{row.item ? gearArtwork(row.item) : row.type==='weapon' ? <Swords size={20}/> : <Shield size={20}/>}</span>
        <span><small>{row.label}</small><strong>{row.item?.name ?? (row.blocked ? '雙手武器占用' : '未裝備')}</strong>
         {gear&&<small>{[row.result?.version && gearVersionLabel(row.result.version),EQUIPMENT_QUALITIES[gear.quality], '＋'+gear.refine,'★'+gear.stars].filter(Boolean).join(' · ')}</small>}
        </span>
       </button>
       <div className="loadout-gear-sockets">
        <small>{latestProjection?.missingParts.has(row.partKey)?'GS 待確認':row.scores?.final===undefined ? 'GS —' : 'GS '+row.scores.final}</small>
        <div className="loadout-holes">{row.holes.map(hole=><button type="button" key={hole.id} className={'loadout-hole'+(hole.current||privateCurrent&&selected[hole.id]?' filled':'')}
         aria-label={row.label+' 第 '+(hole.index+1)+' 孔 · '+(hole.current?.name ?? (privateCurrent?rawSlotLabel(hole.id):'空孔'))} title={hole.current?.name ?? (privateCurrent?rawSlotLabel(hole.id):'空孔')}
         onClick={()=>hole.current?setSocketPreview({part:row.id,hole:hole.index}):openHole(row.id,hole.index,hole.current)}>
         <span className="gear-socket-diamond" aria-hidden="true">{hole.current||privateCurrent&&selected[hole.id]?'◆':'◇'}</span>{locked[hole.id]&&<Lock size={11} className="gear-socket-lock"/>}
        </button>)}</div>
       </div>
      </section>;
     })}</div>
    )}
   </div>
   <p className="loadout-effects loadout-socket-legend"><span aria-hidden="true">◆</span> 已插卡　<span aria-hidden="true">◇</span> 空孔　｜　點菱形查看卡片或插卡。</p>
   {socketPreview&&(()=>{const row=equippedGear.find(part=>part.id===socketPreview.part);const hole=row?.holes.find(h=>h.index===socketPreview.hole);const card=hole?.current;
    if(!row||!hole||!card)return <Panel title="卡片資料" onClose={()=>setSocketPreview(null)}><p>目前孔位已變更，請關閉後重新選取。</p></Panel>;
    return <Panel title={row.label+'｜第 '+(hole.index+1)+' 孔卡片資料'} side onClose={()=>setSocketPreview(null)}>
     <section className="loadout-socket-preview" aria-label="已插卡片明細">
      <h3>{card.name}</h3><p>版本：{card.version}</p>
      <h4>能力</h4>{card.metrics.size?<StatGrid totals={card.metrics}/>:<p>未收錄可核對的數值加成。</p>}
      <h4>特效與觸發條件</h4>{card.special.length?<ul>{card.special.map((effect,i)=><li key={i}>{effect}</li>)}</ul>:<p>這個版本未收錄可核對的特效說明。</p>}
      <p className="loadout-effects">依目前版本圖鑑資料顯示；未明示的觸發、倍率或冷卻不自行推估。</p>
      <button className="loadout-primary" type="button" onClick={()=>{setSocketPreview(null);openHole(row.id,hole.index,card);}}>變更插卡</button>
     </section>
    </Panel>;
   })()}
  </section>}
  {gearHandoff&&!gearEditor&&<Panel title="圖鑑裝備帶入預覽" onClose={()=>onConsumeGearHandoff?.()}>
   <p><strong>{handoffItem?.name??'裝備待確認'}</strong> · {handoffVersion?gearVersionLabel(handoffVersion):'版本待確認'} · {EQUIPMENT_QUALITIES[gearHandoff.quality]??'品質待確認'}</p>
   <p className="loadout-effects">目前角色：{characters.activeId?characters.profiles[characters.activeId]?.name:'未另存工作區'}，職業 {jobInfo?.name??context.job}，武器方案 {weaponPlans.active+1}。選擇部位後進入既有裝備編輯器，確認「儲存裝備」才會替換模擬配置；不移動實際庫存。新配置不帶入原裝備的強化、隨機詞綴或實測 GS。</p>
   {handoffItem?.gender&&<p className="loadout-effects">此裝備另有性別限制，請自行核對角色。</p>}
   {readError?<p role="alert">{readError}</p>:!handoffSlots.length?<p role="alert">此版本或部位不適用目前角色與武器配置；請先核對職業、雙手武器或副手限制。</p>:<div className="loadout-fields">{handoffSlots.map(slot=><button type="button" key={slot.key} className="loadout-primary" onClick={()=>{
    if(!handoffDraft)return;
    switchWorkspaceView('gear');startPartEditor(slot.id,'gear',slot.off,{[slot.key]:handoffDraft});onConsumeGearHandoff?.();
   }}>預覽{slot.label}（目前：{gearItems.get(gearLoadout[slot.key]?.itemId??-1)?.name??'未裝備'}）</button>)}</div>}
   <button type="button" onClick={()=>onConsumeGearHandoff?.()}>取消帶入</button>
  </Panel>}
  {gearEditor&&editedPart&&editorPartKey&&<Panel title={editedPart.label+(gearTab==='cards'&&!gearEditorDirty?(slot?'｜第 '+(slot.index+1)+' 孔換卡':'｜插卡總覽'):'｜裝備設定')} wide side gearLayout={gearTab==='gear'} navigationKey={gearTab+':'+(slot?.id??'overview')} onClose={closePartEditor}
   headerNote={gearTab==='cards'&&slot&&!gearEditorDirty&&canPick&&picked?'已選 '+picked.name:undefined}
   headerAction={gearTab==='cards'&&slot&&!gearEditorDirty?<button type="button" className="loadout-primary" disabled={!canPick} onClick={()=>replaceCard(slot,pick)}>確認插卡</button>:gearTab!=='cards'||gearEditorDirty?<button type="button" className="loadout-primary" onClick={()=>{
    setGearLoadout(previous=>{
     const next={...(gearEditor.id==='off' ? rememberMainGrip(previous) : previous)};
     for (const [key,gear] of Object.entries(gearEditor.changes)) {
      if (gear) next[key]=gear;
      else delete next[key];
     }
     return next;
    });
    setOff(editorOff);
    update('baselineCardGs',null);
    closePartEditor();
   }}>儲存裝備</button>:undefined}>
    <div className="loadout-workspace-nav loadout-editor-tabs" role="group" aria-label="裝備編輯分頁">
     {([['gear','裝備屬性'],['cards','卡片配置'],['combined','綜合屬性']] as const).map(([id,label])=><button key={id} type="button" aria-pressed={gearTab===id} onClick={()=>changePartEditorTab(id)}>{label}</button>)}
    </div>
    {gearTab==='cards'&&<section aria-label="本部位卡片配置">
     {gearEditorDirty?<p role="status">有尚未儲存的裝備變更，卡片配置暫停。請先明確按「儲存裝備」或關閉取消裝備變更後重新開啟；不使用未保存的武器／副手試算孔位。</p>:part&&!slot?<>
   <div className="loadout-fields">
    {part.id === 'off' && <label>副手類型<select aria-label="副手類型" value={off} onChange={event => {
     const nextOff = event.target.value as typeof off;
     if (blocksOffType(nextOff)) return;
     const hidden = part.holes.filter(hole => hole.current||privateCurrent&&selected[hole.id]).length;
     if (hidden && !window.confirm('原副手的 '+hidden+' 張卡會暫停計算，切回後會恢復。要切換嗎？')) return;
     setNotice(hidden ? '原副手有 '+hidden+' 張卡暫停計算，切回後會恢復。' : '');
     setUndo(null);
     setGearLoadout(rememberMainGrip);
     setFit(null);
     setOff(nextOff);
     setGearEditor(previous=>previous&&({...previous,off:nextOff}));
    }}><option value="weapon" disabled={blocksOffType('weapon')}>武器</option><option value="shield" disabled={blocksOffType('shield')}>盾牌</option></select></label>}
    {part.blocked ? <p className="loadout-effects">雙手武器已占用副手欄位。</p> : <label>額外打孔<select aria-label="額外打孔" value={part.extra} onChange={event => {
     const count = Number(event.target.value);
     const hidden = part.holes.slice(part.base+count).filter(hole => hole.current||privateCurrent&&selected[hole.id]).length;
     if (hidden && !window.confirm(hidden+' 張卡將暫停計算，重新開孔後會恢復。要減少孔位嗎？')) return;
     setUndo(null);setFit(null);setExtra({...extra,[part.partKey]:count});
     setNotice(hidden ? hidden+' 張卡已保留在停用孔位，重新開孔後會恢復。' : '');
    }}>{Array.from({length:part.max-part.base+1},(_,value)=><option key={value}>{value}</option>)}</select></label>}
   </div>
   {notice && <p role="status">{notice}</p>}
   <div className="loadout-socket-overview" role="group" aria-label="插卡孔位">
    {part.holes.map(hole=><button type="button" key={hole.id} className="loadout-socket-tile"
     data-extra={hole.index>=part.base} data-filled={!!(hole.current||privateCurrent&&selected[hole.id])}
     onClick={()=>openHole(part.id,hole.index,hole.current)}>
     <span className="loadout-socket-heading"><Diamond size={14} aria-hidden="true" fill={hole.current||privateCurrent&&selected[hole.id]?'currentColor':'none'}/>
      第 {hole.index+1} 孔{hole.index>=part.base?' · 額外':''}
      {locked[hole.id]&&<span className="loadout-socket-locked"><Lock size={13} aria-hidden="true"/>已鎖定</span>}
     </span>
     <strong>{hole.current?.card.name ?? (privateCurrent?rawSlotLabel(hole.id):'空孔')}</strong>
     {hole.current&&<small>{inventoryVersion(hole.current)}</small>}
    </button>)}
   </div>
   <section className="loadout-socket-summary" aria-label="本部位卡片總合">
    <div className="loadout-socket-summary-head">
     <div><h3>本部位卡片總合</h3><small>{overviewFilled}／{part.holes.length} 孔已插卡</small></div>
    </div>
    <StatGrid totals={totalMetrics(overviewCards)}/>
   </section>
   {overviewCards.some(card=>card?.special.length)&&<details className="loadout-socket-special">
    <summary>特殊效果</summary>
    <CardSpecialEffectList cards={overviewCards}/>
   </details>}
     </>:part&&slot?<>
   <button type="button" className="loadout-socket-back" onClick={returnToPart}><ArrowLeft size={16} aria-hidden="true"/>返回插卡總覽</button>
   <section className="loadout-current" aria-label="目前插卡">
    <div>
     <small>第 {slot.index+1} 孔 · 目前插卡</small>
     {slot.current ? <strong>{slot.current.name} <small className="loadout-picker-gs">{slot.current.gs ?? '未確認'} GS</small></strong>
      : <strong>{privateCurrent?rawSlotLabel(slot.id):'空孔'}</strong>}
    </div>
    {currentCard&&currentCardLevels.length>1&&<label className="loadout-current-level">
     <small>同卡合成等級</small>
     <select aria-label="目前插卡合成等級" value={currentCardLevels.some(option=>option.key===pick)?pick:currentCard.key}
      onChange={event=>{
       const next = byKey.get(event.currentTarget.value);
       if (!next) return;
       setPick(next.key);
       setPickerMaxPlus(limit=>Math.max(limit,next.plus));
       setPickerLap(next.lap ?? rules.max);
      }}>
      {currentCardLevels.map(option=><option value={option.key} key={option.key}>
       {inventoryVersion(option)} · {option.gs ?? '未確認'} GS{option.key===currentCard.key?'（目前）':''}
      </option>)}
     </select>
    </label>}
    <label className="loadout-check"><input type="checkbox" checked={!!locked[slot.id]}
     onChange={event => changeSocketLock(slot.id,event.target.checked)}/>{slot.required ? '鎖定指定卡' : '鎖定目前插卡'}</label>
    {locked[slot.id] && <small>{slot.required ? '自動配卡會固定使用指定卡。' : '自動配卡會保留目前插卡或空孔。'}</small>}
    {slot.required && <small>指定試算：{slot.required.name}（{slot.required.version}）
     <button onClick={() => setRequiredCards({...requiredCards,[slot.id]:undefined})}>取消指定</button>
    </small>}
   </section>
   <div className="loadout-status-tabs" role="group" aria-label="換卡來源">
    <button type="button" aria-pressed={pickerOwned} onClick={()=>{setPickerOwned(true);setExpanded(null);}}>我的庫存</button>
    <button type="button" aria-pressed={!pickerOwned} onClick={()=>{setPickerOwned(false);setExpanded(null);}}>全圖鑑</button>
   </div>
   <div className="loadout-fields">
    <label>搜尋卡片<input value={query} onChange={event => setQuery(event.target.value)} placeholder="卡片名稱"/></label>
    <label>屬性<select aria-label="屬性" value={attr} onChange={event => setAttr(event.target.value)}>
     <option value="all">全部屬性</option>
     {ATTRIBUTE_GROUPS.map(group => <optgroup key={group.label} label={group.label}>
      {group.options.map(([id,label]) => <option key={id} value={id}>{label}</option>)}
     </optgroup>)}
    </select></label>
    <label>卡片類型<select aria-label="卡片類型" value={kind} onChange={event => {
     const next = event.currentTarget.value as PickerKind;
     setKind(next);
     setExpanded(null);
     if (picked && !matchesKind(picked.card,next)) setPick('');
    }}>
     {cardKinds.map(([id,label])=><option key={id} value={id}>{label}</option>)}
    </select></label>
    {!pickerOwned&&<>
    <label>卡片週目<select aria-label="卡片週目" value={pickerLap} onChange={event => {
     const value = Number(event.target.value);
     setPickerLap(value);
     if (picked?.lap != null && picked.lap !== value) setPick('');
    }}>
     {rules.labels.map((label,index) => <option key={label} value={index+1}>{label}</option>)}
    </select></label>
    <label>最高合成等級<select aria-label="選卡最高合成等級" value={pickerMaxPlus} onChange={event => {
     const limit = Number(event.target.value);
     setPickerMaxPlus(limit);
     if (picked && picked.plus > limit) setPick('');
    }}>
     <option value="0">不含＋1～＋5</option>
     {[1,2,3,4,5].map(level => <option key={level} value={level}>最高＋{level}</option>)}
    </select></label>
    </>}
    <button className="loadout-sort" aria-pressed={sortGs} onClick={() => setSortGs(!sortGs)}>GS 高→低</button>
   </div>
   <div className="loadout-options" aria-label="可用卡片">{grouped.length ? grouped.map(({id,versions,top}) =>
    <div className="loadout-card-group" key={id}>
     <button className="loadout-option" aria-expanded={expanded === id} onClick={() => {
      setExpanded(expanded === id ? null : id);
      if (versions.length === 1) setPick(top.key);
     }}>
      <span><strong>{top.card.name}</strong> <small>{versions.length} 個版本</small>
       <br/><CardTradePrice tradeKey={top.key} average={cardPrices[top.key]} estimate={top.lap === rules.max}/>
      </span>
      <span>{top.gs ?? '未確認'} GS · {top.version}{pickerOwned&&<small className="loadout-in-stock"> · 庫存 {versions.reduce((sum,option)=>sum+(owned[option.key] ?? 0),0)} 張</small>}</span>
     </button>
     {expanded === id && (sortGs ? versions.slice().sort(byGs) : versions).map(option =>
      <button key={option.key} className="loadout-option loadout-version" aria-pressed={pick === option.key} onClick={() => setPick(option.key)}>
       <span>{option.name} <small>{option.version}</small>
        <br/><CardTradePrice tradeKey={option.key} average={cardPrices[option.key]} estimate={option.lap === rules.max}/>
       </span><span>{option.gs ?? '未確認'} GS{pickerOwned&&<small className="loadout-in-stock"> · 庫存 {owned[option.key] ?? 0} 張</small>}</span>
      </button>)}
    </div>) : <p>沒有符合條件的卡片。</p>}</div>
   {picked && <p className="loadout-effects loadout-picker-effects">{picked.lines.map((line,i)=><span key={i} className="loadout-effect-item">{i>0&&<span className="loadout-effect-separator" aria-hidden="true">· </span>}{line.split(/([+-]\d+(?:\.\d+)?(?:%| HP\/s)?)/g).map((part,j)=>/^[+-]\d/.test(part)?<strong key={j} className={part.startsWith('-')?'loadout-effect-negative':'loadout-effect-positive'}>{part}</strong>:<span key={j}>{part}</span>)}</span>)}</p>}
   <div className="loadout-fields">
    {picked && <label>該版本卡冊張數<input type="number" min="0" step="1" value={owned[pick] ?? 0}
     onChange={event => {
      const count = Number(event.target.value);
      changeOwnedCount(pick,count);
     }}/></label>}
   </div>
   {picked && <div className="loadout-fields">
    <label>這個版本的最近成交均價（點／張）
     <input type="number" min="0" step="0.1" value={cardPrices[pick] ?? ''}
      placeholder="輸入點數" onChange={event => changePrice(pick,event.target.value)}/>
     <CardTradePrice tradeKey={pick} average={cardPrices[pick]} estimate={picked.lap === rules.max}/>
    </label>
   </div>}
   {picked?.card.raidVariant && picked.plus > 0 && <p className="loadout-effects">副本＋值的效果與 GS 為試算。</p>}
   <footer>
    <button disabled={privateCurrent?!selected[slot.id]||latestTable?.status!=='ready':!slot.current} onClick={() => replaceCard(slot)}>拔除卡片</button>
    <button disabled={!canPick || picked?.gs === null} onClick={() => specifyCard(slot.id,!!locked[slot.id])}>指定給自動配卡</button>
    <button disabled={!canPick || picked?.gs === null || !!locked[slot.id]} onClick={() => specifyCard(slot.id,true)}>指定並鎖定</button>
   </footer>
     </>:<p>目前孔位無法核對。</p>}
    </section>}
    {gearTab==='combined'&&<section aria-label="本部位綜合屬性">
     <h3>編輯中裝備屬性</h3>{editedResult?<StatGrid totals={totalGearMetrics([editedResult.effects])}/>:<p>尚未設定裝備</p>}
     <h3>已保存配置的插卡屬性</h3><StatGrid totals={totalMetrics(editedPart.holes.map(h=>h.current))}/>
     {editorLayoutChanged?<p role="status">裝備尚未儲存且孔位類型將變更；以上分別顯示編輯中裝備及已保存卡片。請儲存裝備並重新開啟後檢視一致配置的綜合屬性與 GS。</p>:<>
     {gearEditorDirty&&<p>裝備尚未儲存；以下是編輯中裝備與未變更的已保存卡片孔位之預覽，不修改實際配置。</p>}
     <h3>已知基本屬性合計（裝備＋卡片）</h3>
     {(()=>{const gear=totalGearMetrics(editedResult?[editedResult.effects]:[]),cards=totalMetrics(editedPart.holes.map(h=>h.current));
      const additive=['atk','matk','def','str','agi','vit','int','dex','luk','maxHp'];
      return <StatGrid totals={new Map(additive.filter(key=>gear.has(key)||cards.has(key)).map(key=>[key,(gear.get(key)??0)+(cards.get(key)??0)]))}/>;
     })()}
     <small>只合計可直接相加的已知基本屬性，不將條件特效、乘區、觸發或未確認值當成面板數值。</small>
     <h3>裝備與卡片預估 GS</h3><p>{loadoutGearScores(editedResult,editedGear?.actualGs,editorCardGs).final??'待核'}</p>
     </>}
     <CardSpecialEffectList cards={editedPart.holes.map(h=>h.current)}/>
    </section>}
    {gearTab==='gear'&&<div>
    {editedPart.id==='off'&&<div className="loadout-fields">
     <label>副手類型<select aria-label="副手類型" value={editorOff} onChange={event=>setGearEditor({...gearEditor,off:event.currentTarget.value==='weapon'?'weapon':'shield'})}>
      <option value="shield" disabled={blocksOffType('shield')}>盾牌</option><option value="weapon" disabled={blocksOffType('weapon')}>武器</option>
     </select></label>
    </div>}
    {editedPart.id==='off'&&twoHandedMain&&<p className="loadout-effects">主手為雙手武器，請先更換主手才能選副手。</p>}
    <LoadoutGearEditor key={editorPartKey} label={editedPart.label} choices={gearChoices}
     gear={editedGear} item={editedItem} stages={stages} latestMechanics={latestMechanics} job={gearClass} grip={editorGrip} artwork={gearArtwork}
     scores={loadoutGearScores(editedResult,editedGear?.actualGs,editorCardGs)} cardGs={editorCardGs}
     onChange={next=>{
      const recalculated = next&&editedGear&&(
       next.version!==editedGear.version||next.quality!==editedGear.quality||next.refine!==editedGear.refine||
       next.stars!==editedGear.stars||next.affixes!==editedGear.affixes||next.disabledAffixSources!==editedGear.disabledAffixSources);
      setGearEditor({...gearEditor,changes:{...gearEditor.changes,[editorPartKey]:
       recalculated ? {...next,panelVit:undefined,panelStats:undefined} : next ?? null}});
     }}/>
    </div>}
  </Panel>}
  <div className="loadout-workspace" data-view={workspaceView}>
   {TrainingDummy&&dummyOpened&&<div hidden={workspaceView!=='dummy'} className="dummy-workspace-stable">
    <DummyPanelBoundary canReload={!storageError&&!externalConflict&&!readError} key={JSON.stringify([characters.activeId,weaponPlans.active,context.job])}><Suspense fallback={<p className="dummy-load-placeholder" role="status">載入傷害木樁…</p>}>
     <TrainingDummy combatState={combatState} currentCardSets={currentCardSets} latestMechanics={latestMechanics} latestCards={latestCards} key={JSON.stringify([characters.activeId,weaponPlans.active,context.job])} records={recordedSkillLevels} legacyEffectsAllowed={currentDamageReady} previewProfile={!directDamageReady||readError||activeSnapshotProfile&&activeSnapshotProfile.rulesVersionId!==CURRENT_MODEL?null:characters.activeId??''} job={context.job} cardStep={rules.cardStep} slots={slots} options={options} panel={panel} selected={Object.fromEntries(Object.entries(draft.selected).filter((entry):entry is [string,string]=>typeof entry[1]==='string'))} saveSnapshot={!privateCurrent?saveDummySnapshot:undefined}
      skillBonus={skillBonus} compareWeapons={compareWeapons} talentCatalog={talentCatalog} packedTalent={packedTalent} talentEffects={talentEffects} gearSkillDamage={gearSkillDamage} talentError={talentError}
      savedPreferences={dummyPreferences} savePreferences={saveDummyPreferences}
      ascensionInputKey={JSON.stringify([owned,raidRecipes,cardPrices])} ascensionPlan={()=>{
       if(slots.some(slot=>selected[slot.id]&&!slot.current)||equippedGear.some(part=>part.gear&&(!part.item||!part.result?.version)))throw Error('Unknown equipment or card');
       const result=previewLoadoutAscension(slots,byKey,available,recipes,ascensionTargets.defaultGoal,ascensionTargets.byCard,ascensionTargets.bySlot);
       return {cards:result.proposed,cost:ascensionEfficiency(result,slots,new Set(byKey.keys()),cardPrices,observedCardPrice)};
      }}
      weaponKey={JSON.stringify([draft,panel,skillBonus,!!talentCatalog])}
      rawGearCardFleeFor={directDamageReady&&!readError&&!archivedActive&&!slots.some(slot=>!!selected[slot.id]&&!slot.current)&&
       !equippedGear.some(part=>part.gear?(!part.item||!part.result?.version||part.result.partial):!part.blocked&&
        (part.scores?.base!==undefined||part.scores?.final!==undefined))
       ?trialCards=>(gearTotals.get('flee%')??0)+(privateCurrent&&trialCards.length===equipped.length&&trialCards.every((c,i)=>c?.key===equipped[i]?.key)?panelCards.get('flee%')??0:characterCardMetrics(trialCards).get('flee%')??0):undefined}
      panelFor={trialCards=>privateCurrent&&trialCards.length===equipped.length&&trialCards.every((c,i)=>c?.key===equipped[i]?.key)?panel:projectedPanel(livePlan,characterCardMetrics(trialCards),gearTotals,talentTotals,jobInfo?.id)}/>
    </Suspense></DummyPanelBoundary>
   </div>}
   {workspaceView==='cards'&&<section className="loadout-card-column" aria-label="裝備插卡">
    <h2>裝備插卡</h2>
  <div className="loadout-grid">{equippedGear.map(item => {
   return <section className="loadout-part" data-part={item.id} key={item.id}>
    <button className="loadout-part-name" onClick={() => openPart(item.id)}>
     {item.type === 'weapon' ? <Swords size={17}/> : <Shield size={17}/>}<strong>{item.label}</strong>
    </button>
    <div className="loadout-holes">{item.holes.map((hole,index) =>
     <button key={hole.id} className={'loadout-hole'+(hole.current ? ' filled' : '')+(index >= item.base ? ' extra' : '')}
      title={hole.current?.name} aria-label={item.label+' 第 '+(index+1)+' 孔'+(hole.current ? ' '+hole.current.name : '')}
      onClick={() => openHole(item.id,index,hole.current)}>
      {hole.current?shortSocketName(hole.current):privateCurrent?rawSlotLabel(hole.id,'空孔 '+(index+1)):'空孔 '+(index+1)}{locked[hole.id]&&<Lock size={12}/>}
     </button>)}</div>

   </section>;
  })}</div>

   </section>}
   {workspaceView==='points'&&<section className="loadout-points-layout" aria-label="素質配點與即時狀態">
    <div className="loadout-section"><h2>素質配點</h2>
     <LoadoutAttributePlanner plan={statPlan} totalStats={panel.stats} observationMismatch={observationMismatch}
      onClearObservation={()=>{if(window.confirm('清除目前角色記錄的遊戲面板及其基礎 HP／寵物輸入？配點、裝備、卡冊不變。')){setStatPlan(clearObservedRecord(statPlan));setFit(null);}}}
      onChange={plan=>{
       const rawChanged=panelFields.some(([key])=>key!=='baseHp'&&key!=='petDamage'&&plan.panel[key]!==statPlan.panel[key]);
       const next=rawChanged?{...clearPanelReferences(plan),observedJob:hasObservedPanel(plan)?context.job:undefined}:plan;
       setStatPlan(next);setFit(null);
      }}/>
    </div>
    <aside className="loadout-section loadout-live-summary" aria-label="配點即時變化">
     <h2>配點前後比較</h2>{privateCurrent&&!cardSummary?.statInputsKnown&&<p role="status">部分卡片能力待確認，目前僅顯示已知素質。</p>}
     <p className="loadout-comparison-note">{statPlan.mode==='new'?'從六圍各 1 開始':'從目前自行配點開始'}；裝備、卡片、天賦與坐騎不變。</p>
     <table className="loadout-attribute-table loadout-point-comparison" aria-label="配點前後比較">
      <thead><tr><th scope="col">角色數值</th><th scope="col">配點前</th><th scope="col">配點後</th><th scope="col">變化</th></tr></thead>
      <tbody>{comparisonRows.map(([label,before,after,unit,decimals])=>{
       const round=(value:number)=>Number(value.toFixed(decimals??2));
       const show=(value:number|undefined)=><CompactNumber value={value} digits={decimals??2} prefix={unit==='×'?'×':''} suffix={unit==='×'?'':unit}/>;
       const rawDelta=before===undefined||after===undefined?undefined:after-before;
       const delta=rawDelta===undefined?undefined:round(rawDelta);
       const deltaUnit=unit==='%'?' 百分點':unit==='×'?'×':unit;
       return <tr key={label}><th scope="row">{label}</th><td>{show(before)}</td><td>{show(after)}</td>
        <td data-change={delta===undefined||delta===0?undefined:delta>0?'up':'down'}>{delta===undefined?'—':delta===0?'0':<CompactNumber value={rawDelta} digits={decimals??2} sign suffix={deltaUnit}/>}</td></tr>;
      })}</tbody>
     </table>
     <p className="loadout-comparison-note">單次命中倍率依目前傷害試算的目標與特殊效果計算。</p>
     <button type="button" onClick={()=>switchWorkspaceView('stats')}>查看完整角色狀態</button>
    </aside>
   </section>}
   {workspaceView==='talents'&&<section className="loadout-section" aria-label="配裝天賦樹">
    {talentError ? <p role="alert">{talentError}</p> : !talentCatalog ? <p role="status">載入天賦資料…</p>
     : talentCatalog.jobs.some(entry=>entry.job===context.job) ?
      <TalentSimulator key={JSON.stringify([characters.activeId,weaponPlans.active,context.job])} jobId={context.job} loadoutJob={context.job} token="" packed={packedTalent}
       onRoute={(_,__,packed)=>{setTalentBuilds(current=>({...current,[context.job]:packed}));setFit(null);}}/>
     : <p>請先選擇有天賦資料的職業。</p>}
    <button type="button" onClick={()=>switchWorkspaceView('stats')}>查看角色狀態</button>
   </section>}
   {workspaceView==='stats'&&<aside className="loadout-status-column loadout-section" aria-label="角色狀態">
    <header className="loadout-status-header">
     <h2>角色狀態</h2>
     <dl className="loadout-stats loadout-equipment-totals">
      {equipmentTotals.map(({field,label,total,count})=><div key={field}>
       <dt>{label} <small>{count}／{equipmentCount} 件</small></dt>
       <dd>{count ? total.toLocaleString('zh-TW') : '—'}</dd>
      </div>)}
     </dl>
    </header>
    <RoleStatusTools sets={<>
     {activeSets.length>0?
     <dl className="loadout-stats">{activeSets.map(set=><div key={set.id}><dt>{set.name} {set.pieces} 件</dt><dd>{set.effects.join('、')}</dd></div>)}</dl>
     :<p>目前沒有生效的裝備套裝。</p>}
     </>} observed={<>
      {(hasObservedPanel(statPlan)||observationMismatch)?<>
      <p className="loadout-effects">原始紀錄職業：{rules.jobs.find(job=>job.id===statPlan.observedJob)?.name??'未記錄'}。下方角色狀態依目前配置即時計算。</p>
      {observationMismatch?<p role="status">原始紀錄職業與目前角色不同；只保留原值，不使用其基礎 HP／寵物輸入，也不計算差額。</p>:observation.status==='incomplete'?<p role="status">基準待確認：{observation.missing.join('、')}。只顯示原值，不計算未知差額。</p>:<p className="loadout-effects">已記錄基準不等同遊戲同版驗證；此處只顯示原值。</p>}
      <dl className="loadout-stats">{panelFields.filter(([key])=>statPlan.panel[key]!==undefined&&(observationMismatch||key!=='baseHp'&&key!=='petDamage')).map(([key,label])=>
       <div key={key}><dt>{label}</dt><dd>{formatValue(statPlan.panel[key]!)}</dd></div>)}</dl>
      </>:<p>目前沒有已記錄的遊戲面板。</p>}

     </>} advanced={<>
     <h3>實測裝備 GS 覆寫</h3>
     <p>未填欄位沿用試算值；實測最終 GS 隨插卡調整。</p>
     {equippedGear.map(item=>{
      const scores=item.gear?item.gear.actualGs:equipmentGs[item.partKey];
      return <section key={item.id}><strong>{item.label}</strong>    <div className="loadout-equipment-gs">
     {equipmentGsFields.map(([field,label])=><label key={field}>{label}
      <input type="number" inputMode="numeric" min="0" step="1" placeholder={String(item.scores?.[field] ?? "—")}
       aria-label={item.label+' '+label} value={(field==='final' && scores?.final!==undefined ? item.scores?.final : scores?.[field]) ?? ''}
       onChange={event=>{
        const input = event.currentTarget;
        const value = input.valueAsNumber;
        if (input.validity.badInput || (input.value !== '' && !countValue(value))) return;
        const score = input.value === '' ? undefined : value;
        if (item.gear) {
         const gear = item.gear;
         setGearLoadout(current=>({...current,[item.partKey]:{...gear,actualGs:updateGearPanelGs(gear.actualGs,field,score,item.cardGs)}}));
        } else {
         setEquipmentGs(current=>({...current,[item.partKey]:{...current[item.partKey],[field]:score}}));
        }
       }}/>
     </label>)}
    </div></section>;
     })}

    </>}/>
    <HansRoleStackPreview key={JSON.stringify([characters.activeId,weaponPlans.active,context.job])} cardIds={slots.flatMap(slot=>slot.current?[slot.current.card.id]:[])} crit={panel.crit} unresolved={!!readError||archivedActive||slots.some(slot=>!!selected[slot.id]&&!slot.current)}/>
    <div className="loadout-fields">
     <button type="button" aria-pressed={!!statPlan.mountEnabled}
      onClick={()=>{
       stopFit();setFit(null);
       setStatPlan(previous=>({...previous,mountEnabled:!previous.mountEnabled,
        mountReference:previous.mountReference ?? !!previous.mountEnabled}));
      }}>
      {statPlan.mountEnabled?'已騎乘坐騎 · 六圍各＋5':'未騎乘坐騎'}
     </button>
    </div>
    {observedPanel&&<section className="loadout-section" aria-label="遊戲面板匯入預覽">
     <h3>遊戲面板匯入預覽</h3>
     <p>匯入目前配點、坐騎狀態和寵物傷害，並保留遊戲面板供對照。套用前請核對目前配裝。</p>
     {vitLink&&<p>符合截圖的裝備 {vitMatches.length}／{vitLink.expectedCount} 件，會一併更新這些裝備的 VIT。</p>}
     <details>
      <summary>查看 {Object.keys(observedPanel.panel).length} 項遊戲數值</summary>
      <dl className="loadout-stats">{panelFields.filter(([key])=>observedPanel.panel[key]!==undefined).map(([key,label])=>
       <div key={key}><dt>{label}</dt><dd>{formatValue(observedPanel.panel[key]!)}</dd></div>)}</dl>
     </details>
     {observedPanel.job!==context.job&&<p>這份基準適用於{rules.jobs.find(job=>job.id===observedPanel.job)?.name ?? '另一個職業'}，請先核對配裝職業。</p>}
     <div className="loadout-fields">
      <button type="button" className="loadout-primary" disabled={observedPanel.job!==context.job} onClick={applyObservedPanel}>匯入遊戲面板資料</button>
      <button type="button" onClick={clearObservedPanel}>略過校正</button>
     </div>
    </section>}
    {vitLink&&!observedPanel&&<section className="loadout-section" aria-label="裝備 VIT 校正預覽">
     <h3>裝備 VIT 校正預覽</h3>
     <p>目前配裝符合 {vitMatches.length}／{vitLink.expectedCount} 件。套用後會更新符合的裝備與坐騎設定。</p>
     <ul>{vitMatches.map(({partKey,item,vit})=><li key={partKey}>{item.name}　VIT ＋{vit}</li>)}</ul>
     <div className="loadout-fields">
      <button type="button" className="loadout-primary" disabled={!vitMatches.length} onClick={applyVitLink}>套用 VIT 校正</button>
      <button type="button" onClick={clearVitLink}>關閉預覽</button>
     </div>
    </section>}
    <LoadoutCharacterStatus plan={livePlan} panel={panel} cards={panelCards} gear={totalGearMetrics(itemEffects)} sets={totalGearMetrics(setEffects)} talents={talentEffects}
     tier={damage.tier} jobFactor={jobFactor} gearSkillDamage={gearSkillDamage} gearVitSources={gearVitSources}/>
    <LoadoutJobSkillReference job={context.job} gearSkillDamage={gearSkillDamage} talents={talentEffects} packedTalent={packedTalent} levels={recordedSkillLevels[context.job]??{}} onLevel={(id,raw)=>setRecordedSkillLevels(previous=>recordSkillLevel(previous,context.job,id,raw))}/>
    {(talentError||talentEffects.error)&&<p role="status">{talentError||talentEffects.error}</p>}
    <p className="loadout-effects">角色狀態依目前的配點、裝備、卡片、天賦和坐騎估算。未收錄的套裝與詞綴會造成試算差異。</p>
    <button type="button" onClick={()=>switchWorkspaceView('points')}>設定配點與額外加成</button>
    <details className="loadout-stat-baseline">
     <summary>卡片加成與特殊效果</summary>
     <StatGrid totals={totals}/>
     <CardSpecialEffectList cards={equipped}/>
    </details>
   </aside>}
  </div>

  <div className="loadout-management-area" hidden={workspaceView==='dummy'}>
  <section className="loadout-section" id={privateCurrent?'loadout-role-manager':undefined} aria-label="配裝存檔碼">
   <h2>配裝存檔碼</h2>
   <div className="loadout-fields">
    <button onClick={() => void copyBackup()}>產生代碼</button>
    <button disabled={!backupCode.trim()} onClick={importBackup}>帶入代碼</button>
   </div>
   <label className="loadout-backup">存檔碼
    <textarea aria-label="存檔碼" ref={backupField} rows={4} value={backupCode} onChange={event => {
     setBackupCode(event.target.value);setBackupStatus('');
    }} placeholder="貼上從另一台裝置複製的存檔碼"/>
   </label>
   {backupStatus && <p role="status">{backupStatus}</p>}
  </section>
  {!privateCurrent&&<div id="loadout-role-manager">
  <SimulationProfiles workspace={characters} draft={draft} currentResult={snapshotResult} snapshotBlocked={!!readError||!snapshotResult} onCommitWorkspace={commitProfileWorkspace}/>
  <details className="loadout-section" aria-label="新增角色匯入">
   <summary>新增角色匯入（不覆蓋存檔）</summary>
   <p>只接受 <code>{roleImportFormat}</code> 角色 JSON，新增獨立模擬角色；不匯入或扣除真實卡冊、價格、庫存歷史、收藏或其他角色。完整備份帶入仍在頁尾。</p>
   <label className="loadout-backup">選擇角色 JSON 檔案（1 MB 以下）<input type="file" aria-label="選擇角色 JSON 檔案" accept=".json,application/json"
    disabled={!!readError||externalConflict||!inventoryJournal||!!favoritesState.error} onChange={event=>{const file=event.currentTarget.files?.[0];event.currentTarget.value='';void loadRoleImportFile(file);}}/></label>
   <label className="loadout-backup">角色匯入碼<textarea aria-label="角色匯入碼" rows={4} value={roleImportCode}
    onChange={event=>{roleImportFileRequest.current++;setRoleImportCode(event.target.value);setRoleImportStatus('');}} placeholder="貼上單一角色 JSON"/></label>
   <button type="button" className="loadout-primary" disabled={!roleImportCode.trim()||!!readError||externalConflict||!inventoryJournal||!!favoritesState.error} onClick={importRole}>新增並選取角色</button>
   {roleImportStatus&&<p role="status">{roleImportStatus}</p>}
  </details>
</div>}
  <details className="loadout-section" onToggle={event=>{if(event.currentTarget.open)setDriveOpened(true);}}>
   <summary>Google Drive 雲端存檔</summary>
   <p className="loadout-effects">儲存配裝、庫存、裝備收藏和設定。換電腦登入同一帳號，就能取回雲端存檔。</p>
   {driveOpened&&favoritesState.error&&<p role="alert">{favoritesState.error}</p>}
   {driveOpened&&!favoritesState.error&&<LoadoutDriveBackup snapshot={packBackup()} pristine={pristineLoadout} onRestore={restoreBackup} readCurrentSnapshot={readCurrentDriveSnapshot}/>}
  </details>
  </div>
  {showFit && <Panel title="自動配卡" onClose={() => {stopFit();setShowFit(false);}}>
   <fieldset className="loadout-fit-settings" disabled={searching}>
   {sharedPanel&&<div className="loadout-section">
    <p>從連結帶入{rules.jobs.find(job=>job.id===sharedPanel.job)?.name}的未插卡基準。請核對估算值，再按「計算配法」。</p>
    <button type="button" onClick={()=>{
     changeJob(sharedPanel.job);
     setSettings(previous=>({...previous,...sharedPanel.values,mode:'damage',ranking:'damage',damageKind:undefined,damageTarget:'boss',
      damageLinks:0,damageMarked:false,damageBurning:false,damageCanCrit:true,baselineCardGs:null,baselineCards:undefined}));
     history.replaceState(history.state,'',location.pathname+location.search);
     setSharedPanel(null);setFit(null);
    }}>套用面板基準</button>
   </div>}
   <div className="loadout-fields" role="group" aria-label="配卡目標">
    <label>目標 GS<input type="number" min="0" value={settings.target} placeholder="不限"
     onChange={event=>update('target',event.currentTarget.value)}/></label>
    <label>結果排序<select aria-label="結果排序" value={ranking} onChange={event=>{
     update('ranking',event.currentTarget.value as Settings['ranking']);
    }}>
     <option value="damage">傷害優先</option><option value="gs">GS 優先</option><option value="attribute">指定屬性優先</option>
    </select></label>
    {ranking==='attribute'&&<label>優先屬性<select value={settings.priority} onChange={event=>update('priority',event.currentTarget.value)}>
     {metrics.map(key=><option key={key} value={key}>{metricLabel(key)} {metricUnit(key)}</option>)}
    </select></label>}
    <label>同款卡上限（未鎖定孔位）<input type="number" min="0" value={settings.damageCopyLimit ?? ''}
     placeholder="1" onChange={event=>{
      const value=event.currentTarget.value;
      if (value==='' || countValue(Number(value))) update('damageCopyLimit',value==='' ? undefined : Number(value));
     }}/></label>
   </div>
   {hasTarget&&<>
    <div className="loadout-fields">
     <label>目前總 GS<input type="number" min="0" value={settings.baseline} onChange={event=>{
      const baseline=event.currentTarget.value;
      setSettings(previous=>({...previous,baseline,baselineCardGs:null,baselineCards:undefined}));setFit(null);
     }}/></label>
     <button type="button" disabled={!settings.baseline || unknown || !countValue(Number(settings.baseline)) || Number(settings.baseline)<totalGs} onClick={()=>{
      setSettings(previous=>({...previous,baselineCardGs:rawCardGs,
       baselineCards:Object.fromEntries(slots.map(hole=>[hole.id,hole.current?.key]))}));
      setFit(null);
     }}>記錄目前配裝</button>
    </div>
    <p className="loadout-effects">填遊戲面板的目前總 GS，記錄配裝後即可用總 GS 判斷是否達標。</p>
   </>}
   <details className="loadout-stat-baseline">
    <summary>傷害試算設定</summary>
    <div className="loadout-fields">
     <label>傷害目標<select value={damage.target} onChange={event=>update('damageTarget',event.target.value as LoadoutDamage['target'])}>
      <option value="boss">頭目</option><option value="normal">一般怪（非不死系）</option>
     </select></label>
     <label>技能威力類型<select value={damage.kind} onChange={event=>update('damageKind',event.target.value as LoadoutDamage['kind'])}>
      <option value="melee">近戰 ATK</option><option value="ranged">遠程 ATK</option><option value="magic">MATK</option>
     </select></label>
     {([
      ['damageAtk','未插卡 ATK／MATK',damage.atk],
      ['damageBonus','未插卡傷害加成（%）',damage.damage],
      ['damageCrit','未插卡暴擊率（%）',damage.crit],
      ['damageCritBonus','未插卡額外暴擊傷害（%）',damage.critDamage],
      ['damageBossElite','未插卡對頭目與菁英怪傷害（%）',damage.bossElite],
      ['damageBossUndead','未插卡對頭目與不死系傷害（%）',damage.bossUndead],
      ['damageMinGs','最低卡片 GS',settings.damageMinGs],
     ] as const).map(([key,label,value])=>{
      const whole = key==='damageMinGs';
      return <label key={key}>{label}
      <input type="number" inputMode={whole?'numeric':'decimal'} min="0" step={whole?1:'any'} value={settings[key] ?? ''} placeholder={String(value ?? 0)}
       onChange={event=>{
        const input = event.currentTarget;
        if (!input.validity.badInput && (input.value==='' || (whole?countValue:ratingValue)(input.valueAsNumber)))
         update(key,input.value==='' ? undefined : input.valueAsNumber);
       }}/>
     </label>;})}
     <label className="loadout-check"><input type="checkbox" checked={damage.canCrit} onChange={event=>update('damageCanCrit',event.target.checked)}/>技能可暴擊</label>
     {damage.target==='boss'&&<label className="loadout-check"><input type="checkbox" checked={damage.marked} onChange={event=>update('damageMarked',event.target.checked)}/>夢魘標記生效</label>}
     <label className="loadout-check"><input type="checkbox" checked={damage.burning} onChange={event=>update('damageBurning',event.target.checked)}/>目標正在燃燒</label>
     <label>能量線連到的其他敵人<select value={damage.linkedTargets} onChange={event=>update('damageLinks',Number(event.target.value))}>
      <option value={0}>0（單一目標）</option>
      {[1,2,3,4].map(count=><option key={count} value={count}>{count} 隻</option>)}
     </select></label>
    </div>
    <p className="loadout-effects">同一技能、同一目標的單次命中試算。空白欄使用目前配裝、素質與天賦的未插卡試算數值。夢魘、死靈騎士和貝思波依所選情境計入，持續傷害與武器／盾牌修正尚未換算。</p>
   </details>
   <p className="loadout-effects">先滿足目標 GS 和最低屬性要求，再依選定方式排序。GS 或屬性相同時比較預估傷害。同款卡各版本合計，鎖定孔位不計。上限填 0 代表不限。</p>
   {hasTarget && settings.baselineCardGs !== null && settings.baselineCards && <details>
    <summary>查看基準插卡</summary>
    {Object.values(settings.baselineCards).filter(Boolean).length ? <ul>{Object.entries(settings.baselineCards).map(([id,key]) => {
     const hole = slots.find(item => item.id === id);
     return key && <li key={id}>{hole ? hole.name+' 第 '+(hole.index+1)+' 孔：' : ''}{byKey.get(key)?.name ?? key}</li>;
    })}</ul> : <p>基準配裝沒有插卡。</p>}
   </details>}
   <div className="loadout-fields">
    <label>卡片來源<select value={settings.source} onChange={event => update('source',event.target.value as Settings['source'])}>
     <option value="all">全圖鑑</option><option value="owned">僅用持有卡</option>
    </select></label>
    <label>卡片類型<select aria-label="卡片類型" value={settings.kind} onChange={event => update('kind',event.target.value)}>
     {cardKinds.map(([id,label])=><option key={id} value={id}>{label}</option>)}
    </select></label>
    <label>最遠可打到的章節<select aria-label="最遠可打到的章節" value={settings.maxChapter ?? 0} onChange={event => update('maxChapter',Number(event.target.value))}>
     <option value="0">不限章節</option>{['一','二','三','四','五'].map((label,index) =>
      <option key={label} value={index+1}>第{label}章</option>)}
     <option value="60">無際篇章 · 其一</option>
    </select></label>
    <label>自動推薦的最高合成等級<select value={settings.maxPlus} onChange={event => update('maxPlus',Number(event.target.value))}>
     <option value="0">不使用＋1～＋5</option>{[1,2,3,4,5].map(level => <option key={level} value={level}>最高＋{level}</option>)}
    </select></label>
   </div>
   <details className="loadout-stat-baseline">
    <summary>禁用卡片{bannedCards.length>0 && '（'+bannedCards.length+'）'}</summary>
    <div className="loadout-fields"><label>搜尋要禁用的卡片<input type="search" value={banQuery}
     onChange={event=>setBanQuery(event.currentTarget.value)}/></label></div>
    {banMatches.length>0&&<div className="loadout-ban-buttons">{banMatches.map(([id,card])=>
     <button type="button" key={id} onClick={()=>{update('bannedCards',[...bannedCards,id]);setBanQuery('');}}>禁用 {card.name}</button>)}</div>}
    {banQuery.trim()&&!banMatches.length&&<p className="loadout-effects">找不到符合的可禁用卡片。</p>}
    {bannedCards.length>0&&<div className="loadout-ban-buttons" aria-label="已禁用卡片">{bannedCards.map(id=>
     <button type="button" key={id} onClick={()=>update('bannedCards',bannedCards.filter(cardId=>cardId!==id))}>解除禁用 {banChoices.get(id)?.name ?? id}</button>)}</div>}
    <p className="loadout-effects">禁用會排除該卡的所有改造與副本版本。</p>
   </details>
   <div className="loadout-fields">
     <label>最多花多少點<input type="number" min="0" step="1" value={settings.maxPoints ?? ''} placeholder="不限"
      onChange={event => {
       const value = event.target.value;
       if (value === '' || countValue(Number(value))) update('maxPoints',value === '' ? undefined : Number(value));
      }}/></label>
    </div>
    <p className="loadout-effects">預算含補卡、合成及打孔折算。每孔用一個打孔器（{SOCKET_MEDAL_FEE} 枚遠征勳章）。每枚勳章按 {formatPrice(SOCKET_MEDAL_POINT_ESTIMATE)} 點推估。</p>
    <p className="loadout-effects">均價被截掉時採用截圖最低掛價。沒有價格的改⁵單卡按 45 萬推估。</p>
    {budget !== undefined && <p className="loadout-effects">補卡與合成的點數預算上限 {formatPrice(budget)} 點。有改⁵估價的方案會標示，無法估價的方案先略過。</p>}
   <div className="loadout-fields">
    <label>最多新開幾孔<select aria-label="最多新開幾孔" value={openingLimit}
     onChange={event => update('maxOpenings',Number(event.target.value))}>
     <option value={0}>0 孔（不打孔）</option>
     {Array.from({length:availableOpenings.length},(_,index) =>
      <option key={index+1} value={index+1}>{index+1} 孔</option>)}
    </select></label>
   </div>
   <p className="loadout-effects">這是整套配裝的新開孔上限，每件裝備依類型計算可開孔數。</p>
   {!!settings.maxChapter && <p className="loadout-effects">章節限制用於搜尋一般卡及英雄卡。已插的卡與鎖定的指定卡可保留；團隊副本卡用「卡片類型」篩選。</p>}
   {settings.source === 'owned' && <p className="loadout-effects">可在「我的庫存」或選卡面板修改卡冊張數。已插卡由目前配裝帶入。</p>}
   <section aria-label="指定試算卡">
    <h3>指定試算卡</h3>
    <p className="loadout-effects">在選卡面板按「指定給自動配卡」，先指定要使用的卡，再搜尋其餘孔位。</p>
    {specifiedSlots.length > 0 && <>
     <ul>{specifiedSlots.map(hole => {
      const exceedsPlus = hole.required.plus > settings.maxPlus;
      const lower = exceedsPlus ? byKey.get(cardVersionKey(hole.required.card,context.lap,settings.maxPlus)) : undefined;
      const canUseLower = lower && lower.gs !== null && (lower.key === hole.current?.key ||
       (!candidateRestriction(lower,!locked[hole.id]) && (!inventory || (inventory[lower.key] ?? 0) > 0)));
      return <li key={hole.id}>
      {hole.name} 第 {hole.index+1} 孔：{hole.current?.name ?? '空孔'}
      {' → '+hole.required.name+'（'+hole.required.version+'）'}
      {locked[hole.id] && ' · 已鎖定指定卡'}
      <button onClick={() => {setRequiredCards({...requiredCards,[hole.id]:undefined});setFit(null);}}>取消指定</button>
      {exceedsPlus && <p className="loadout-effects">這張指定卡可照用，其餘孔位依自動推薦的合成上限搜尋。
       {canUseLower && <button onClick={() => {
        setRequiredCards(previous => ({...previous,[hole.id]:lower.key}));setFit(null);
       }}>改用{settings.maxPlus ? '＋'+settings.maxPlus : ' '+lower.version}</button>}
      </p>}
     </li>;
     })}</ul>
     <p>只套用指定卡後，卡片 GS {totalGs} → {guidedGs}
      {hasTarget && (hasGsBaseline || hasEquipmentGs) && '，預估總 GS '+(fitInput.base+guidedGs)}</p>
     {!!minimums.length && <>
      <small>僅套用指定卡的屬性（搜尋前）</small>
      <dl className="loadout-stats">{minimums.map((minimum,index) =>
       <div key={index}><dt>{metricLabel(minimum.key)}（至少 {formatValue(minimum.value)}{metricUnit(minimum.key)}）</dt>
        <dd>{formatValue(guidedTotals.get(minimum.key) ?? 0)}{metricUnit(minimum.key)}</dd></div>)}</dl>
     </>}
     {forcingConflicts.map(({hole,message}) => <div key={hole.id}>
      <p role="alert">{hole.name} 第 {hole.index+1} 孔。{message}</p>
     </div>)}
    </>}
   </section>
   <h3>最低屬性要求</h3>
   {minimums.map((minimum,index) => <div className="loadout-fields" key={index}>
    <label>屬性<select aria-label="屬性" value={minimum.key} onChange={event => {
     setMinimums(minimums.map((item,i) => i === index ? {...item,key:event.target.value} : item));setFit(null);
    }}>{metrics.map(key => <option key={key} value={key}>{metricLabel(key)} {metricUnit(key)}</option>)}</select></label>
    <label>最低值<input type="number" step="any" value={minimum.value} onChange={event => {
     setMinimums(minimums.map((item,i) => i === index ? {...item,value:Number(event.target.value)} : item));setFit(null);
    }}/></label>
    <button onClick={() => {
     setMinimums(minimums.map((item,i) => i === index ? {...item,value:totals.get(item.key) ?? 0} : item));setFit(null);
    }}>維持現值</button>
    <button onClick={() => {setMinimums(minimums.filter((_,i) => i !== index));setFit(null);}}>移除條件</button>
   </div>)}
   <button onClick={() => {setMinimums([...minimums,{key:metrics.find(key => key.startsWith('pickupRadius')) ?? metrics[0],value:0}]);setFit(null);}}>新增條件</button>
   {(currentEffects.length > 0 || preserve.length > 0) && <details>
    <summary>必須保留的特殊效果</summary>
    {[...new Set([...currentEffects.map(card => card.key),...preserve])].map(key => <label key={key} className="loadout-effect-toggle">
     <input type="checkbox" checked={preserve.includes(key)} onChange={event => {
      setPreserve(event.target.checked ? [...preserve,key] : preserve.filter(item => item !== key));setFit(null);
     }}/>保留 {byKey.get(key)?.name} 的特殊效果
    </label>)}
   </details>}
   {exceedsCopyLimit && <p role="status">未鎖定孔位指定的同款卡已超過上限，請取消部分指定或調高上限。</p>}
   {remainingAttributePoints(statPlan)<0 && <p role="status">請先將角色素質配點調回預算內。</p>}
   {bannedEffect&&<p role="status">禁用卡片有勾選必須保留的效果，請先取消該效果或解除禁用。</p>}
   {bannedFixed.length>0&&<p role="status">禁用卡片仍有鎖定或指定孔位，請解除鎖定或取消指定後再計算。</p>}
   {unknown && <p role="status">請先移除 GS 未確認的卡片，才能精確估算。</p>}
   <button className="loadout-primary loadout-wide" onClick={() => runFit()}
    disabled={forcingConflicts.length>0 || bannedFixed.length>0 || bannedEffect || exceedsCopyLimit || unknown ||
     remainingAttributePoints(statPlan)<0 || (hasTarget && (!hasGsBaseline || !countValue(Number(settings.target))))}>
    計算配法
   </button>
   </fieldset>
   {searching && <div className="loadout-fields" role="status">
    <span>正在背景搜尋符合條件的配法…</span>
    <button onClick={stopFit}>停止搜尋</button>
   </div>}
   {fitError && <p role="alert">{fitError}</p>}
   {fit && <section aria-label="配卡預覽" aria-live="polite">
    <h3>配卡預覽</h3>
    {costAware && !pricesDirty && fit.best?.cost && fit.alternate?.cost && <div className="loadout-fields" aria-label="成本方案比較">
     {[fit.best,fit.alternate].map((plan,index) => <button key={index} disabled={searching}
      aria-pressed={useAlternate === Boolean(index)} onClick={() => setUseAlternate(Boolean(index))}>
      {index === 0 ? '目前排第一' : '另一方案'} · {plan.opened ? '打孔' : '不打孔'} · {fitInput.base+plan.gs} GS
      {' · '+(plan.cost!.medals ? '已知折算' : '已知費用')+' '+formatPrice(plan.cost!.points+plan.cost!.purchasePoints+plan.cost!.medalPoints)+' 點 / '+plan.cost!.medals+' 勳章'}
      {plan.cost!.missingCount > 0 && ' · 缺 '+plan.cost!.missingCount+' 張'}
      {plan.cost!.unpricedCards > 0 && '（'+plan.cost!.unpricedCards+' 張未填價格）'}
      {plan.cost!.estimatedCards > 0 && ' · '+plan.cost!.estimatedCards+' 張推估'}
     </button>)}
    </div>}
    {!best && fit.closestGs !== undefined && <p>符合預算和屬性條件的最高已找到 GS 為 <strong>{fitInput.base+fit.closestGs}</strong>，距目標還差 {Number(settings.target)-fitInput.base-fit.closestGs} GS。</p>}
    {costAware && planCost && (planCost.unpricedCards > 0 || planCost.unknownFees > 0) &&
     <p>這套的費用還沒算齊。可以先補上成交均價，再重新比較。</p>}
    {!fit.complete && <p>搜尋已達時間上限，結果尚未證明是最優解。</p>}
    {!best ? <p>{fit.complete ? (budget !== undefined ? '預算內沒有能算出費用的達標方案。' : hasTarget ? '目前條件下無法達到目標 GS。' : '目前條件下無解。') : costAware ? (searching ? '尚未找到達標方案。' : '停止前尚未找到達標方案。') : '搜尋期限內未找到符合條件的配法。'}</p> : <>
     <p>{hasGsBaseline ? '預估總 GS' : '預估卡片總 GS'} <strong>{fitTotal}</strong> · 變更 {best.changes} 孔{slots.some(hole => hole.locked) && ' · 保留鎖定 ' + slots.filter(hole => hole.locked).length + ' 孔'}</p>
     {best.damage !== undefined && <p>預估單次命中倍率 <strong>
      ×{formatValue(loadoutDamage(damage,key=>damageBefore?.get(key) ?? 0))} → ×{formatValue(best.damage)}
     </strong>（{damage.linkedTargets ? '含能量線轉移的合計傷害' : '同一技能、同一目標'}）</p>}
     {abilityFactors.length>0&&<p>已計入的特殊效果 {abilityFactors.map(({name,factor})=>name+' ×'+formatValue(factor)).join('、')}</p>}
     {best.cards.some(card=>card?.special.length)&&<details>
      <summary>推薦配裝的特殊效果</summary>
      <ul>{[...new Map(best.cards.filter(card=>card?.special.length).map(card=>[card!.key,card!])).values()].map(card=>
       <li key={card.key}><LoadoutCardEffects card={card} fallback={card.name}/></li>)}</ul>
     </details>}
     {hasTarget && <p>基準 {fitBaseline} → 預估 {fitTotal}（{fitTotal-fitBaseline >= 0 ? '+' : ''}{fitTotal-fitBaseline}） · 目標 {settings.target}</p>}

     {!!minimums.length && <section aria-label="完整配法的屬性條件">
      <h4>完整配法的屬性條件</h4>
      {minimumResults.map(({key,value,minimum,met},index) => {
       const unit = metricUnit(key);
       return <details key={index}><summary>
        {metricLabel(key)} <strong>{formatValue(value)}{unit}</strong>／至少 {formatValue(minimum)}{unit}
        {met ? ' · 達標' : ' · 未達標'}
       </summary><ul>{best.cards.flatMap((card,index) => {
        const contribution = card?.metrics.get(key) ?? 0;
        return card && contribution !== 0 ? [<li key={index}>
         <LoadoutCardEffects card={card} fallback={card.name}/> {contribution > 0 && '+'}{formatValue(contribution)}{unit}
        </li>] : [];
       })}</ul></details>;
      })}
      {!meetsMinimums && <p role="alert">這套配法有屬性未達標，請重新計算。</p>}
     </section>}
     <StatGrid totals={recommendedTotals} before={totals}/>
     {planCost && <section className="loadout-plan" aria-label="這套配法怎麼做">
      <h3>這套配法怎麼做</h3>
      {acquisition && <LoadoutCostComparison comparison={acquisition} config={costInput} cards={byKey} cardPrices={cardPrices}/>}
      <div className="loadout-plan-summary">
       <div>
        <h4>你還缺的卡</h4>
        {planCost.missing.length ? <>
         <ul>{planCost.missing.map(({key,count}) => <li key={key}>
          <LoadoutCardEffects card={byKey.get(key)} fallback={key}/> <strong>{count} 張</strong>
          <small> · </small><CardTradePrice tradeKey={key} average={cardPrices[key]} estimate={Object.hasOwn(estimatedPrices,key)}/>
          {costAware && <label className="loadout-market-price">成交均價（點／張）
           <input type="number" min="0" step="0.1" value={cardPrices[key] ?? ''} disabled={searching}
            aria-label={(byKey.get(key)?.name ?? key)+' 最近成交均價'}
            placeholder="輸入點數" onChange={event => changePrice(key,event.target.value)}/>
          </label>}
         </li>)}</ul>
        </> : <p>手上的卡就夠了。</p>}
        {!!planCost.supply?.onHand.length && <>
         <h4 className="loadout-stock-heading">這套會用到的現有卡</h4>
         <ul>{planCost.supply.onHand.map(({key,count}) => <li key={key}>
          <LoadoutCardEffects card={byKey.get(key)} fallback={key}/> <strong>{count} 張</strong>
         </li>)}</ul>
        </>}
       </div>
       <div>
        <h4>要花多少</h4>
        <p>合成 <strong>{formatPrice(planCost.points)} 卡普拉點數</strong></p>
        {planCost.missingCount > 0 && <p>補卡 <strong>{planCost.unpricedCards === planCost.missingCount
         ? '尚無報價' : formatPrice(planCost.purchasePoints)+' 卡普拉點數'}</strong>
         {planCost.unpricedCards > 0 && ' · '+planCost.unpricedCards+' 張價格未填'}</p>}
        <p>{planCost.unpricedCards || planCost.unknownFees ? '已知補卡與合成費' : planCost.estimatedCards > 0 ? '補卡與合成推估' : '補卡與合成合計'} <strong>{formatPrice(planCost.points+planCost.purchasePoints)} 卡普拉點數</strong></p>
        <p>打孔 <strong>{planCost.medals.toLocaleString('zh-TW')} 遠征勳章</strong></p>
        {planCost.medals > 0 && <>
         <p>打孔折算 <strong>約 {formatPrice(planCost.medalPoints)} 點</strong>（每枚 {formatPrice(SOCKET_MEDAL_POINT_ESTIMATE)} 點）</p>
         <p>{planCost.unpricedCards || planCost.unknownFees ? '已知費用折算' : '折算總成本'} <strong>約 {formatPrice(planCost.points+planCost.purchasePoints+planCost.medalPoints)} 點</strong></p>
        </>}
        {planCost.estimatedCards > 0 && <small>含 {planCost.estimatedCards} 張按每張 45 萬推估的改⁵卡。</small>}
        {planCost.unknownFees > 0 && <small>另有 {planCost.unknownFees} 次合成費用未確認。</small>}
       </div>
      </div>
      {costAware && planCost.missingCount > 0 && <small>站內價格採用 {TRADE_SNAPSHOT_DATE} 至 {LISTING_SNAPSHOT_DATE} 收錄的成交均價、掛價及玩家回報，可填入新的成交均價。</small>}
      {pricesDirty && costAware && <p>價格已修改。<button disabled={searching} onClick={() => runFit()}>按新價格重算</button></p>}
      {changes.length ? <ol className="loadout-plan-actions">
       {changes.some(hole => hole.current) && <li><strong>先拔卡</strong>
        <ul>{changes.filter(hole => hole.current).map(hole => <li key={hole.id}>
         從 {hole.name} 第 {hole.index+1} 孔拔下 {hole.current?.name}{forMaterials.has(hole.id) && '，這張要拿去合成'}
        </li>)}</ul>
       </li>}
       {planCost.steps.length > 0 && <li><strong>再合成</strong>
        {planCost.missing.length > 0 && <p>先補齊上面列出的缺卡，再照順序合。</p>}
        <ul>{fusionGroups.map(group => {
         const first = group[0];
         const last = group[group.length-1];
         const instructions = group.map(step => <li key={step.output}>
          用 {step.count*step.quantity} 張 {byKey.get(step.source)?.name ?? step.source}，合出 <strong>{step.quantity} 張 {byKey.get(step.output)?.name ?? step.output}</strong>
          <small className="loadout-plan-fee">{step.fee === null ? '費用未確認' : '花 '+formatPrice(step.fee*step.quantity)+' 卡普拉點數'}</small>
         </li>);
         return group.length === 1 ? instructions[0] : <li key={last.output}><details>
          <summary>用 {first.count*first.quantity} 張 {byKey.get(first.source)?.name ?? first.source}，一路合出 <strong>{last.quantity} 張 {byKey.get(last.output)?.name ?? last.output}</strong>（展開看每一步）</summary>
          <ol>{instructions}</ol>
         </details></li>;
        })}</ul>
       </li>}
       {openings.size > 0 && <li><strong>開孔</strong>
        <ul>{[...openings].map(([key,{name,count}]) => <li key={key}>{name}開 {count} 個新孔</li>)}</ul>
       </li>}
       {changes.some(hole => hole.card) && <li><strong>把卡插上</strong>
        <ul>{changes.flatMap(hole => {
         if (!hole.card) return [];
         const supply = planCost.supply?.sockets.get(hole.card.key);
         const sources = [[supply?.stock,'現有卡'],[supply?.buy,'購買成品'],[supply?.fusion,'合成取得']] as const;
         const used = sources.flatMap(([count,label]) => count ? [label+(count > 1 ? ' '+count+' 張' : '')] : []);
         return [<li key={hole.id}>
          {hole.name} 第 {hole.index+1} 孔，插 <LoadoutCardEffects card={hole.card} fallback={hole.card.name}/>
          {!!used.length && <small>（{used.join('、')}）</small>}
         </li>];
        })}</ul>
       </li>}
      </ol> : <p>目前配裝已符合方案。</p>}
     </section>}
     <button className="loadout-primary" disabled={!meetsMinimums || (costAware && pricesDirty)} onClick={() => {
      stopFit();
      setUndo({selected,extra,locked,owned});
      // Applying a simulated plan must never purchase, craft or change the real cardbook.
      setSelected(previous => ({...previous,...Object.fromEntries(changes.filter(hole => !hole.locked)
       .map(hole => [hole.id,hole.card?.key]))}));
      if (openings.size) {
       setExtra(previous => ({...previous,...Object.fromEntries([...openings]
        .map(([key,{count}]) => [key,(previous[key] ?? 0)+count]))}));
       setLocked(previous => ({...previous,...Object.fromEntries(changes.filter(hole => hole.newHole)
        .map(hole => [hole.id,false]))}));
      }
      setShowFit(false);
     }}>套用配卡</button>
    </>}

   </section>}
  </Panel>}
 </section>;
}
