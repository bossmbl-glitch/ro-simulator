import {OWNER_OBSERVED_LOCAL_ITEMS,OWNER_OBSERVED_T11} from './owner-observed-t11-overlay';
import {ownerObservedT11Options,ownerObservedGearEvidence} from './owner-observed-t11';
import {displayCardScore,displayCappedPlus,displayCardEffects,displayCardPlusLimit} from './latest-card-math';
import {latestHellGearDisplay} from './latest-hell-gear-display';
import {releaseHell5AffixExample} from './game-release-rules';
import {JERRY_REFERENCE_CHECKPOINT} from './jerry-reference-checkpoint';
import {SITE_BUILD_VERSION} from './site-build-version';
import {CatalogOfficialArtwork} from './CatalogOfficialArtwork';
import {catalogArtworkCandidates} from './catalog-artwork-display';
import {BD1_NEW_SOURCE,isBoundlessNewEquipment,dropOptions,dropValueFor,dropPatch,gearDropRules,gearDropKeys} from './equipment-drops';
import {FilterSheet,lockPageScroll} from './FilterSheet';
import {legacyDestination} from './combat-topics';
import {useCallback,useEffect,useMemo,useRef,useState} from 'react';
import {createRoot} from 'react-dom/client';
import {ArrowLeft,BookOpen,ChevronDown,ChevronRight,Gem,Map as MapIcon,MessageSquarePlus,Search,Shield,SlidersHorizontal,Swords,Target,WandSparkles,X} from 'lucide-react';
import type {Card,Catalog,Equipment,Kind,Monster,Page,Source,Stage} from './types';
import './styles.css';
import './search.css';
import './wiki-theme.css';
import './dark.css';
import {ATTRIBUTE_GROUPS,PRIMARY_ATTRIBUTES,entryMatches,matchedEffect,toggleAttribute} from './search';
import {matchesStageType,parseStageType} from './stage-type';
import type {StageType} from './stage-type';
import {CardSetsView} from './cards/CardSetsView';
import {abilityTriggers} from './card-abilities';
import {equipmentChapterSuffix} from './equipment-name';
import {equipmentNameGroups,equipmentGroupPage} from './equipment-groups';
import {GEAR_SORTS,GEAR_ATTRIBUTES,parseGearSort,parseGearAttribute,parseGearClass,gearThreshold,rankEquipment,type GearSort} from './equipment-sort';
import {GS_CLASSES,type GsClass} from './equipment-gs';
import type {GearHandoff} from './gear-handoff';
import {favoriteKey,loadoutStorageKey,readFavoritesState,updateGearFavorite,type GearFavorite} from './gear-favorites';
import {parseStageChapter,sourceChapterMatches,stageChapterGroups,stageChapterLabels} from './stage-chapter';
import type {StageChapter} from './stage-chapter';
import {SiteFooter,SiteTopLinks} from './SiteFooter';
import {TalentSimulator} from './TalentSimulator';
import {SkillsEncyclopedia} from './SkillsEncyclopedia';
import {CombatGuide} from './CombatGuide';
import {BalanceHistory} from './BalanceHistory';
import {equipmentTier,equipmentEnhancedPreviews,equipmentMatchesVersion,formatEquipmentTiers,parseTierFilter,TIER_FILTER_OPTIONS} from './tier';
import type {GearTierOption} from './tier';
import {currentGearVersions,archivedRaidRawRoll} from './current-equipment-versions';
import {CHAPTER4_T10_TEXT,CHAPTER4_ENHANCED_TEXT,CHAPTER5_T10_TEXT,CHAPTER5_FESTIVAL_T10_TEXT,isChapter5Festival,chapter4LapLootText,chapter4GearTierText,chapter5LapLootText,chapter5StageMechanics,gearVersionKey,gearVersionLabel,gearVersionSuffix,raidGearDifficulty,raidRollDifficulty,stageEquipmentTiers,gearSetPieceEligible,isChapter4FestivalStage} from './equipment-difficulty';
import {usageEvents} from './usage-events';
import {trackUsage} from './usage-tracker';
import {equipmentBaseStats,fixedEquipmentEffects,fixedAffixes,equipmentOtherEffects,equipmentAffixPools,difficultyAffixOptions,gearRecord,isOneHandedGear,type OneHandGrip,EQUIPMENT_QUALITIES,HELL_AFFIX_RANGES} from './equipment-stats';
import type {DifficultyAffix} from './equipment-stats';
import {hasConfirmedAcquisition,isEncyclopediaEquipment} from './acquisition';
import {editorGearTiers,editorGearVersions,editorVersionForTier,editorVersionLabel} from './gear-editor-version-selection';
import './equipment-rc40.css';
import {intruderLabel} from './stage-intruder';
import {thornsStageNote} from './thorns-bosses';
import {equipmentMatchesSlot,equipmentUsableBy,normalizeEquipmentSlot,weaponOptions,weaponLabel,isWeaponSubtype} from './weapon-filters';
import {canonicalEquipmentJob,equipmentJobLabel,loadSavedEquipmentJob,pauseAutoEquipmentJob,shouldAutoRestoreEquipmentJob} from './equipment-jobs';
import {EquipmentJobPicker,EquipmentSlotPills} from './components/EquipmentJobPicker';
import {cappedPlus,cardName,clampLap,stageLapInfo,stageTierLabel} from './laps';
import type {LapRules} from './types';
import {plusCardScore} from './laps.ts';
import {RAID_DIFFICULTIES} from './raid-difficulties';
import {cardGsContribution,catalogCardVariants,raidCardId,rankCardsByGs} from './card-ranking';
import {FestivalNotes,GameNotes} from './game-notes';
import {CHAPTER4_V0220_TEXT,FESTIVAL_V0220_TEXT} from './v0220';
import {addRaidSources,parseRaid,raids,raidUrl} from './raids';
import {RaidEntryFee} from './RaidEntryFee';
import {TraitChips,raidFeeText} from './RaidTraits';
import {RaidDifficultyRules} from './RaidDifficultyRules';
import {RaidRulesDrawer} from './RaidRulesDrawer';
import {feedbackUrl} from './feedback';
import gearSets from './data/hans-gear-sets.json' with {type:'json'};
import {parseSetId,setBonusLines,type GearSet} from './gear-sets';
import {GearSetGuide} from './GearSetGuide';
import {EquipmentDifficulty} from './EquipmentDifficulty';
import {PrivateUpdates} from './PrivateUpdates';
import {GameReleaseData} from './GameReleaseData';
import {Hans039LatestPanel} from './Hans039UpdatePanel';
import {Hans039GameplayPanel} from './Hans039GameplayPanel';
import {loadReleaseIndex,loadReleasePack,type ReleaseBundle,type ReleaseCatalogKind,type GameReleaseSnapshot} from './game-release-data';
import {frozenJerryReference,frozenJerryCatalogBundle} from './jerry-reference-checkpoint';
import {checkpointCardCoverage} from './checkpoint-card-coverage';
import {GameAnnouncements} from './GameAnnouncements';
import {EquipmentSkillAffixBox} from './SkillAffixGuide';
import {SiteLookup} from './SiteLookup';
import {buildLookupIndex} from './site-lookup';
import type {LookupResult} from './site-lookup';
import './raids.css';
import './wiki-layout.css';
import {BoundlessChapterNote,BoundlessStageElementNote,BoundlessStageQuickNote,BoundlessSummary,WeaponElementForgeNote} from './BoundlessSummary';
import {CARD_SOURCES,readCardSources,writeCardSources} from './card-sources';
import type {CardSource} from './card-sources';
import {CARD_QUICK_KEYS,defaultCardQuick,loadCardQuick,saveCardQuick,readCardQuick,writeCardQuick,matchesCardQuick,highestCardVersions} from './card-quick-filters';
import type {CardQuickFilters} from './card-quick-filters';
import {effectiveCardSort,parseCardSort,sortCardRows} from './card-sort';
import type {CardSort} from './card-sort';

import {CardDetail} from './cards/CardDetail';
import CardLoadout,{isBackup} from './CardLoadout';
import {CardMarket} from './CardMarket';
import {CardVersionPrice} from './CardTradePrice';
import {CardToolbar} from './cards/CardToolbar';
import {CardList,CardWorkbench,cardRowKey} from './cards/CardWorkbench';
import type {CardRow} from './cards/CardWorkbench';
import {CatalogSelect,Chip,cardSlot,GsClassPicker,CARD_SLOTS} from './cards/controls';

import './jerry-light.css';
import './jerry-semantic-theme.css';

type View=CardQuickFilters&{setId?:string|null;gearSort:GearSort;gearGsClass:GsClass;gearAttribute:string;gearMinGs:string;gearMinAttribute:string;sort:CardSort;minGs:string;allLaps:boolean;includePlus:boolean;page:Page;slot:string;job:string;tier:string;source:string;cardSources:readonly CardSource[];query:string;attr:string;mode:'list'|'stages'|'gs'|'sets';stageType:StageType;stageChapter:StageChapter;lap:number;gsJob:string;showUnknown:boolean;detail:string|null;stage:string|null;raid:string|null;raidDifficulty:string;gearPreview:string;plus:number;tj:string;tb:string;t:string;skillJob:string;skillRank:number;skillId:string|null};
type GameEntry=Equipment|Card;
const SLOTS:Record<string,string>={weapon:'武器',head_top:'頭飾（上）',head_mid:'頭飾（中）',head_low:'頭飾（下）',armor:'衣服',shield:'盾牌',garment:'披肩',shoes:'鞋子',acc:'飾品'};
const STAGE_TYPES:[StageType,string][]=[['all','全部'],['normal','一般遠征'],['event','活動關卡'],['story','劇情關卡']];
function autoJobFor(page:Page,raid:string|null):string{
 if(page!=='items'&&!(page==='stages'&&Boolean(raid)))return 'all';
 const saved=loadSavedEquipmentJob();
 return saved?.auto?saved.job:'all';
}
const SOURCES:Record<string,string>={monsterDrop:'怪物掉落',bossDrop:'Boss 掉落',story:'劇情',event:'活動',reward:'獎勵',starter:'初始裝備',raid:'團隊遠征副本',bd1new:'無際專屬新裝'};
const matchesBd1New=(filter:string,kind:string,id:number)=>filter!==BD1_NEW_SOURCE||kind==='item'&&isBoundlessNewEquipment(id);
const NAV_GROUP:Partial<Record<Page,Page>>={sets:'items','gear-difficulty':'items',events:'stages',talents:'skills',balance:'skills','card-market':'cards'};
const SUB_TABS:Partial<Record<Page,[Page,string][]>>={items:[['items','裝備'],['sets','套裝'],['gear-difficulty','階級與難度']],stages:[['stages','關卡'],['events','活動與玩法']],skills:[['skills','技能'],['talents','天賦'],['balance','職業平衡']],cards:[['cards','卡片'],['card-market','卡片物價']]};
const LABELS:Record<Page,string>={items:'裝備',cards:'卡片',stages:'關卡',skills:'技能',talents:'天賦',balance:'職業平衡',sets:'裝備套裝',events:'活動與玩法',notes:'遊戲公告',combat:'遊戲機制','card-loadout':'角色模擬','card-market':'卡片物價','gear-difficulty':'階級與難度','private-updates':'私人更新管理'};
// Game data remains HANS-only; artwork uses bundled vector icons.
const PUBLIC_MODE=import.meta.env.VITE_PUBLIC_MODE==='1';
const defaultGearRanking={gearSort:'catalog' as GearSort,gearGsClass:'melee' as GsClass,gearAttribute:'',gearMinGs:'',gearMinAttribute:''};
const EMPTY:View={...defaultCardQuick(),...defaultGearRanking,sort:'auto',minGs:'',allLaps:false,includePlus:false,page:'items',slot:'all',job:'all',tier:'all',source:'all',cardSources:CARD_SOURCES,query:'',attr:'all',mode:'list',stageType:'all',stageChapter:'all',lap:1,gsJob:'swordsman',showUnknown:false,detail:null,stage:null,raid:null,raidDifficulty:'all',gearPreview:'',plus:0,tj:'swordsman',tb:'',t:'',skillJob:'all',skillRank:0,skillId:null};
function readLocation(allowAutoJob=false):View{
 let q=new URLSearchParams(location.search);
 const destination=legacyDestination(q.get('page'),location.hash);
 if(destination){
  history.replaceState(history.state,'',destination);
  q=new URLSearchParams(location.search);
 }
 // 合成計算頁已併入卡片頁（屬性排序與卡片詳情的合成表）；副本卡倍率連結改開副本卡列表。
 if(q.get('page')==='fusion'){q.set('page','cards');if(location.hash==='#raid-fusion'){q.set('cv','none');q.set('rm','0');}}
 const page=q.get('page')||(q.has('t')?'talents':'items');
 const resolvedPage=(Object.prototype.hasOwnProperty.call(LABELS,page)?page:'items') as Page;
 const source=q.get('source')||'all';
 const parsedRaid=parseRaid(q.get('raid'));
 const rawRd=q.get('rd');
 const raidDifficulty=rawRd==='all'&&parsedRaid?'every':RAID_DIFFICULTIES.some(d=>String(d.id)===rawRd)?rawRd!:'all';
 const quick=page==='cards'&&q.get('mode')!=='stages'?readCardQuick(q,loadCardQuick()):defaultCardQuick();
 const legacyEffect:Record<string,string>={cooldown:'cooldown',crit:'crit',damage:'damage',defense:'armor',hp:'hp'};
 const urlJob=q.has('job')?canonicalEquipmentJob(q.get('job')!):null;
 const savedJob=allowAutoJob&&urlJob===null&&shouldAutoRestoreEquipmentJob(q,resolvedPage,parsedRaid)?loadSavedEquipmentJob():null;
 const restoredJob=savedJob?.auto?savedJob.job:'all';
 const mode=q.get('mode')==='stages'?'stages':page==='cards'?(q.get('mode')==='sets'||location.hash==='#card-sets'?'sets':'gs'):'list';
 const isBd1New=resolvedPage==='items'&&source==='bd1new';
 const normalizedRd=isBd1New?'all':raidDifficulty;
 const stageChapter=isBd1New||(resolvedPage==='items'&&mode==='list'&&normalizedRd!=='all')?'all':parseStageChapter(q.get('ch'));
 const gearAttribute=parseGearAttribute(q.get('gAttr')),rawGearSort=parseGearSort(q.get('gSort'));
 const gearSort=!gearAttribute&&rawGearSort.startsWith('attr')?'catalog':rawGearSort;
 const gMin=gearThreshold(q.get('gMinGs'),true),aMin=gearThreshold(q.get('gMinAttr'));
 return {...quick,gearAttribute,gearSort,gearGsClass:parseGearClass(q.get('gClass')),gearMinGs:gMin===null?'':String(gMin),gearMinAttribute:!gearAttribute||aMin===null?'':String(aMin),sort:parseCardSort(q.get('sort')),minGs:q.get('minGs')&&Number(q.get('minGs'))>0?String(Number(q.get('minGs'))):'',allLaps:q.get('allLaps')==='1',includePlus:q.get('allLaps')==='1'&&q.get('includePlus')==='1',page:resolvedPage,setId:resolvedPage==='sets'?parseSetId(q):null,slot:q.get('slot')||'all',job:urlJob??restoredJob,
 tier:parseTierFilter(q.get('tier'),import.meta.env.VITE_JERRY_PRIVATE_SITE==='1'),source:page==='cards'&&q.get('mode')!=='stages'?'all':source,cardSources:page==='cards'?readCardSources(q.get('sources'),source,q.has('cv')?'all':normalizedRd):CARD_SOURCES,query:q.get('q')||'',attr:q.get('attr')||legacyEffect[q.get('effect')||'']||'all',mode,stageType:parseStageType(q.get('sg'),q.get('open')),stageChapter,lap:clampLap(Number(q.get('lap')||1)),gsJob:q.get('gsjob')||'swordsman',showUnknown:q.get('unknown')==='1',detail:q.get('detail')||null,stage:q.get('stage')||null,raid:parsedRaid,raidDifficulty:page==='cards'&&q.get('mode')!=='stages'?'all':normalizedRd,gearPreview:q.get('gv')||'',plus:[1,2,3,4,5].includes(Number(q.get('plus')))?Number(q.get('plus')):0,tj:q.get('tj')||'swordsman',tb:q.get('tb')||'',t:q.get('t')||'',skillJob:q.get('sj')||'all',skillRank:[0,1,2,3].includes(Number(q.get('sr')))?Number(q.get('sr')):0,skillId:q.get('sk')||null};
}
function pathFor(v:View){
 const q=new URLSearchParams();
 if(v.page!=='items')q.set('page',v.page);
 if(v.page==='card-loadout'&&new URLSearchParams(location.search).get('dummy')==='1')q.set('dummy','1');
 if(v.page==='sets'&&v.setId)q.set('set',v.setId);
 if(v.slot!=='all')q.set('slot',v.slot);
 if(v.job!=='all')q.set('job',v.job);
 if(v.tier!=='all'&&(v.page==='items'||v.page==='stages'))q.set('tier',v.tier);
 if(v.source!=='all')q.set('source',v.source);
 if(v.page==='cards'){
  const sources=writeCardSources(v.cardSources,v.mode==='stages'&&v.raidDifficulty!=='every'?v.raidDifficulty:'all');
  if(v.mode==='gs')writeCardQuick(q,v);
  if(v.mode==='gs'){if(Number(v.minGs)>0)q.set('minGs',v.minGs);if(v.allLaps)q.set('allLaps','1');if(v.allLaps&&v.includePlus)q.set('includePlus','1');}
  if(sources)q.set('sources',sources);
 }
 if(v.page==='items'&&v.mode==='list'){
  if(v.gearSort!=='catalog')q.set('gSort',v.gearSort);
  if(v.gearGsClass!=='melee')q.set('gClass',v.gearGsClass);
  if(v.gearAttribute)q.set('gAttr',v.gearAttribute);
  if(gearThreshold(v.gearMinGs,true)!==null)q.set('gMinGs',v.gearMinGs);
  if(v.gearAttribute&&gearThreshold(v.gearMinAttribute)!==null)q.set('gMinAttr',v.gearMinAttribute);
 }
 if(v.query.trim())q.set('q',v.query.trim());
 if(v.attr!=='all'&&!(v.page==='cards'&&v.mode==='sets'))q.set('attr',v.attr);
 if(v.mode==='stages')q.set('mode','stages');
 if(v.page==='cards'&&v.mode==='sets')q.set('mode','sets');
 if(v.page==='cards'&&v.mode==='gs'&&v.sort!=='auto')q.set('sort',v.sort);
 if(v.stageType!=='all')q.set('sg',v.stageType);
 if(v.stageChapter!=='all')q.set('ch',v.stageChapter);
 if(v.lap!==1)q.set('lap',String(v.lap));
 if(v.gsJob!=='swordsman')q.set('gsjob',v.gsJob);
 if(v.showUnknown)q.set('unknown','1');
 if(v.page==='cards'&&!v.detail&&v.plus)q.set('plus',String(v.plus));
 if(v.detail){q.set('detail',v.detail);if(v.plus)q.set('plus',String(v.plus));if(v.detail.startsWith('item:')&&v.gearPreview)q.set('gv',v.gearPreview);}
 if(v.stage)q.set('stage',v.stage);
 if(v.raid&&(v.page==='stages'||v.mode==='stages'))q.set('raid',v.raid);
 if(v.raidDifficulty==='every'&&v.raid)q.set('rd','all');
 else if(v.raidDifficulty!=='all'&&v.raidDifficulty!=='every'&&(v.page==='items'||v.raid||v.page==='cards'&&v.mode==='stages'))q.set('rd',v.raidDifficulty);
 if(v.page==='talents'){if(v.t)q.set('t',v.t);else{if(v.tj!=='swordsman')q.set('tj',v.tj);if(v.tb)q.set('tb',v.tb);}}
 if(v.page==='skills'){if(v.skillJob!=='all')q.set('sj',v.skillJob);if(v.skillRank!==0)q.set('sr',String(v.skillRank));if(v.skillId)q.set('sk',v.skillId);}
 return location.pathname+(q.size?'?'+q.toString():'');
}
function EquipmentSlotSelect({label,items,job,value,onChange}:{label:string;items:readonly Equipment[];job:string;value:string;onChange:(slot:string)=>void}){
 const options=useMemo(()=>weaponOptions(items,job),[items,job]);
 const selected=isWeaponSubtype(value)&&!options.some(([key])=>key===value)?'weapon':value;
 return <CatalogSelect label={label} value={selected} onChange={onChange} options={[['all','全部部位']]} groups={[
  {label:'武器',options:[['weapon','全部武器'],...options]},
  {label:'其他裝備',options:Object.entries(SLOTS).filter(([key])=>key!=='weapon')},
 ]}/>;
}
function CardGsBadge({score}:{score:number|null}){
 return <span className="ranking-score" aria-label={score===null?'此卡片尚無可計算的 GS':'卡片 GS 貢獻 +'+score+' GS'}>
  {score===null?'—':'+'+score}<small>GS</small>
 </span>;
}
function clockText(seconds:number):string{
 const s=Math.max(0,Math.round(seconds));
 return String(Math.floor(s/60)).padStart(2,'0')+':'+String(s%60).padStart(2,'0');
}

function LapPicker({rules,lap,setLap}:{rules:LapRules;lap:number;setLap:(lap:number)=>void}){
 return <div className="lap-picker" role="group" aria-label="選擇週目">
  <div className="filter-label">週目</div>
  <div className="chips">{rules.labels.map((label,index)=><Chip key={index} active={lap===index+1} onClick={()=>setLap(index+1)}>{label}</Chip>)}</div>
 </div>;
}
function StageArtwork({name}:{name:string;path?:string}){
 return <span className="art stage" role="img" aria-label={name}><MapIcon size={26} strokeWidth={1.7}/></span>;
}
function Artwork({kind,entity,large=false}:{kind:Kind;entity?:Equipment|Card|Monster|null;large?:boolean}){
 const item=kind==='item'?entity as Equipment:undefined;
 const Icon=kind==='card'?BookOpen:kind==='monster'?Target:kind==='stage'?MapIcon:item?.slot==='acc'?Gem:item?.slot==='weapon'?Swords:Shield;
 const candidates=kind==='item'||kind==='card'?catalogArtworkCandidates(kind,entity as Equipment|Card|null|undefined,{VITE_JERRY_PRIVATE_ARTWORK:import.meta.env.VITE_JERRY_PRIVATE_ARTWORK,VITE_JERRY_PRIVATE_SITE:import.meta.env.VITE_JERRY_PRIVATE_SITE}):[];
 return <span className={'art '+kind+(large?' large':'')} role="img" aria-label={entity?.name||'圖示'}><CatalogOfficialArtwork candidates={candidates} fallback={<Icon size={large?35:25} strokeWidth={1.5}/>}/></span>;
}
function sourceMonsterName(src:Source,monsterMap:Map<string,Monster>){
 return src.monsterId?monsterMap.get(src.monsterId)?.name||src.monsterId:null;
}
function stageRows(data:Catalog,stageId:string){
 const result:{item:GameEntry;kind:'item'|'card';source:Source;boss:boolean}[]=[];
 for(const [kind,list] of [['item',data.items],['card',data.cards]] as const)for(const item of list)for(const source of item.sources){
  const ref=source.stageRefs.find(r=>r.stageId===stageId);
  if(source.sourceType==='monsterDrop'&&ref)result.push({item,kind,source,boss:ref.boss});
 }
 return result.sort((a,b)=>Number(b.source.verificationState==='official')-Number(a.source.verificationState==='official')||a.item.name.localeCompare(b.item.name,'zh'));
}
function matchesSource(s:Source,filter:string,stages:Map<string,Stage>,stageId?:string){
 // 「無際專屬新裝」依裝備 ID 判斷（見 matchesBd1New），來源本身不再限制。
 if(filter==='all'||filter===BD1_NEW_SOURCE)return true;
 if(s.verificationState!=='official')return false;
 if(s.sourceType!=='monsterDrop')return s.sourceType===filter;
 return s.stageRefs.some(ref=>ref.verified&&(!stageId||ref.stageId===stageId)&&
  (filter==='bossDrop'?ref.boss:filter==='monsterDrop'?!ref.boss:filter==='event'&&stages.get(ref.stageId)?.season));
}
/** Older Chromium can ignore scroll-margin on a stage heading within an
 * overflow-hidden card. Preserve the normal anchor/focus flow and correct only
 * a heading actually hidden by the sticky site header. */
function scrollStageHeading(heading:HTMLElement|null,focus=false){
 if(!heading)return;
 heading.scrollIntoView({block:'start',behavior:'instant'});
 if(focus)heading.focus({preventScroll:true});
 const header=document.querySelector('header.topbar');
 const top=heading.getBoundingClientRect().top;
 const headerBottom=header?.getBoundingClientRect().bottom??0;
 if(top<headerBottom){
  const margin=Number.parseFloat(getComputedStyle(heading).scrollMarginTop)||0;
  const offset=Math.max(headerBottom+8,margin);
  window.scrollTo({top:Math.max(0,window.scrollY+top-offset),behavior:'instant'});
 }
}
const CARD_DESKTOP='(min-width: 1024px)';
const isCardDetail=(detail:string|null)=>!!detail?.match(/^card(?:-base)?:/);
const EVENT_ANCHORS=['#chapter-5','#hero-mode','#hero-mode-c5','#hero-pressure','#hero-cards','#festival-c5','#gacha','#advanced-third','#signature-pick','#chapter-4','#battlefield','#v0332','#v02831','#v02827','#v02824','#v0282','#v0280','#world-boss-lost-dragon'];
const STAGE_ANCHORS=['#boundless-summary','#element-forge'];
const pageHash=(page:Page,stageChapter?:StageChapter)=>{
 const hash=location.hash;
 // 舊連結 ?page=cards#card-sets 由 readLocation 轉成 mode=sets，不保留 hash，以免切回卡片列表後又跳回套裝。
 return (page==='card-loadout'&&(hash.startsWith('#damage-panel=')||hash.startsWith('#inventory=')||hash.startsWith('#game-panel=')||hash.startsWith('#gear-vit=')))||(page==='events'&&EVENT_ANCHORS.includes(hash))||(page==='stages'&&stageChapter==='60'&&STAGE_ANCHORS.includes(hash))?hash:'';
};

function App(){
 const [legacyCatalog,setLegacyCatalog]=useState<Catalog|null>(null);
 const [latestCatalog,setLatestCatalog]=useState<Catalog|null>(null);
 const [latestMechanics,setLatestMechanics]=useState<ReleaseBundle|null>(null);
 const [latestSnapshot,setLatestSnapshot]=useState<GameReleaseSnapshot|null>(null);
 const privateDisplay=import.meta.env.VITE_JERRY_PRIVATE_SITE==='1';
 const [releaseBrowse,setReleaseBrowse]=useState(false);
 const releaseBrowseKind:Partial<Record<Page,ReleaseCatalogKind>>={items:'items',cards:'cards',stages:'stages',skills:'skills',talents:'talents',sets:'gearSets','gear-difficulty':'items','card-loadout':'cards',balance:'mechanics',events:'mechanics',notes:'mechanics',combat:'mechanics'} as Partial<Record<Page,ReleaseCatalogKind>>;
 const [error,setError]=useState('');
 const [state,setState]=useState<View>(()=>readLocation(true));
 // Normal encyclopaedia pages use the latest verified game data; the existing
 // role calculator and management tools retain the legacy save contract.
 const displayMechanics=privateDisplay?latestMechanics??undefined:undefined;
 const latestSets=privateDisplay&&latestMechanics?(latestMechanics['src/data/hans-gear-sets.json'] as {sets:GearSet[]}).sets:undefined;
 const catalog=privateDisplay&&state.page!=='card-loadout'&&state.page!=='private-updates'?latestCatalog:legacyCatalog;
 useEffect(()=>{setReleaseBrowse(false)},[state.page]);
 const [gearHandoff,setGearHandoff]=useState<GearHandoff|null>(null);
 const [favoritesState,setFavoritesState]=useState(()=>readFavoritesState(localStorage));
 const [favoriteNotice,setFavoriteNotice]=useState('');
 useEffect(()=>setFavoriteNotice(''),[state.detail,state.gearPreview]);
 const refreshFavorites=()=>setFavoritesState(readFavoritesState(localStorage));
 useEffect(()=>{
  const sync=(event:StorageEvent)=>{if(event.key===loadoutStorageKey||event.key===null)refreshFavorites();};
  window.addEventListener('storage',sync);return ()=>window.removeEventListener('storage',sync);
 },[]);
 function toggleFavorite(candidate:GearFavorite,include:boolean){
  if(!catalog)return;
  try{
   const favorites=updateGearFavorite(localStorage,candidate,include,value=>isBackup(value,catalog.lapRules));
   setFavoritesState({favorites,error:''});setFavoriteNotice(include?'已收藏此裝備版本。':'已移除此裝備版本收藏。');
  }catch{refreshFavorites();setFavoriteNotice('無法保存收藏，原存檔與收藏未變更；請先備份或確認瀏覽器儲存空間。');}
 }

 useEffect(()=>{if(state.page!=='card-loadout')setGearHandoff(null);},[state.page]);
 const [visibleCount,setVisibleCount]=useState(40);
 const [showFilters,setShowFilters]=useState(false);
 const [previewStage,setPreviewStage]=useState<{key:string;lap:number;plus:number}|null>(null);
 const detailTriggerRef=useRef<HTMLElement|null>(null);
 const detailCloseRef=useRef<HTMLButtonElement|null>(null);
 const listRef=useRef<HTMLDivElement>(null);
 const inspectorRef=useRef<HTMLElement>(null);
 const [desktop,setDesktop]=useState(()=>matchMedia(CARD_DESKTOP).matches);
 const cardPage=state.page==='cards';
 const inlineCard=cardPage&&desktop&&isCardDetail(state.detail);
 const modalDetail=state.detail&&!inlineCard?state.detail:null;
 const focusedStage=state.stage;
 const currentDetail=useRef(state.detail);
 useEffect(()=>{currentDetail.current=state.detail},[state.detail]);
 useEffect(()=>{
  const media=matchMedia(CARD_DESKTOP);
  const sync=()=>setDesktop(media.matches);
  media.addEventListener('change',sync);
  return ()=>media.removeEventListener('change',sync);
 },[]);
 useEffect(()=>{
  const ac=new AbortController();
  fetch(import.meta.env.BASE_URL+'data/catalog.json?schema=2',{signal:ac.signal,cache:'no-store'}).then(r=>{if(!r.ok)throw Error(String(r.status));return r.json()}).then(d=>{if(d.server!=='hans'||d.schemaVersion!==2||d.lapRules?.max!==6)throw Error('資料版本不相容');setLegacyCatalog(addRaidSources(d as Catalog))}).catch(e=>{if(e.name!=='AbortError')setError('資料載入失敗，請重新整理。')});
  if(privateDisplay)void (async()=>{
   const snapshot=frozenJerryReference(await loadReleaseIndex());
   if(!snapshot)throw Error('遊戲資料載入失敗');
   const [catalogPack,mechanicsPack]=await Promise.all([loadReleasePack(snapshot,'catalog'),loadReleasePack(snapshot,'mechanics')]);
   const bundle=frozenJerryCatalogBundle(snapshot,catalogPack,mechanicsPack);
   if(!bundle||!checkpointCardCoverage(snapshot,bundle,bundle))throw Error('遊戲資料載入失敗');
   const latest=structuredClone(bundle['public/data/catalog.json']) as Catalog;
   const augmented=addRaidSources(latest,bundle['src/data/hans-raids.json']);
   if(augmented.items.length!==latest.items.length+45||augmented.cards.length!==482)throw Error('遊戲資料不完整');
   if(!ac.signal.aborted){setLatestSnapshot(snapshot);setLatestMechanics(bundle);setLatestCatalog(augmented);}
  })().catch(()=>{if(!ac.signal.aborted)setError('遊戲資料載入失敗，請重新整理。')});
  return ()=>ac.abort();
 },[]);
 useEffect(()=>{
  const syncedUrl=state.job!=='all'&&!new URLSearchParams(location.search).has('job')?pathFor(state)+pageHash(state.page,state.stageChapter):location.href;
  if(!history.state||syncedUrl!==location.href)history.replaceState(history.state??{scroll:0},'',syncedUrl);
  const pop=()=>{
   const saved=history.state;
   const fromCard=isCardDetail(currentDetail.current);
   const next=readLocation(false);
   setVisibleCount(saved?.visibleCount??40);
   setState(next);
   requestAnimationFrame(()=>{
    const anchor=!saved?.scroll&&next.page==='events'&&EVENT_ANCHORS.includes(location.hash)?document.getElementById(location.hash.slice(1)):null;
    if(anchor)anchor.scrollIntoView({block:'start'});else if(!next.setId)scrollTo(0,saved?.scroll||0);
    if(listRef.current)listRef.current.scrollTop=saved?.listScroll||0;
    const trigger=saved?.cardTrigger?document.getElementById(saved.cardTrigger):detailTriggerRef.current;
    if(fromCard&&!next.detail&&trigger?.isConnected)trigger.focus({preventScroll:true});
   });
  };
  window.addEventListener('popstate',pop);return ()=>window.removeEventListener('popstate',pop);
 },[]);
 useEffect(()=>modalDetail?lockPageScroll():undefined,[modalDetail]);
 const usagePrev=useRef<View|null>(null);
 useEffect(()=>{trackUsage(usageEvents(usagePrev.current,state));usagePrev.current=state;},[state]);
 useEffect(()=>setShowFilters(false),[state.page]);
 const {minGs,allLaps,includePlus}=state;
 const minGsValue=Math.max(0,Number(minGs)||0);
 const navigate=useCallback((patch:Partial<View>,top=false,replace=false)=>{
  const next={...state,...patch};
  if(next.page!=='sets')next.setId=null;
  // 查卡片已併入卡片列表（mode=gs）；裝備頁的 list 不受影響。
  if(next.page==='cards'&&next.mode==='list')next.mode='gs';
  if('attr' in patch&&!('sort' in patch))next.sort='auto';
  if(next.page==='cards'&&next.mode!=='stages'&&(state.page!==next.page||state.mode!==next.mode))Object.assign(next,loadCardQuick());
  if(next.page==='cards'&&next.mode==='stages'&&state.mode!=='stages')next.raidDifficulty='all';
  if(next.page==='cards'&&next.mode!=='stages'&&state.page===next.page&&state.mode===next.mode&&CARD_QUICK_KEYS.some(key=>key in patch))saveCardQuick(next);
  const switchingCard=isCardDetail(state.detail)&&isCardDetail(next.detail);
  const openingCard=!state.detail&&isCardDetail(next.detail);
  const detailChange=switchingCard||openingCard;
  const filterKeys=['page','mode','query','slot','job','tier','source','cardSources','attr','stageType','stageChapter','showUnknown','raidDifficulty','cardNormal','cardRaidMax','cardRank','cardUnique','cardNoHero','sort','minGs','allLaps','includePlus','lap','plus','gsJob','gearSort','gearGsClass','gearAttribute','gearMinGs','gearMinAttribute'] as const;
  const reset=filterKeys.some(key=>state[key]!==next[key]&&(!detailChange||(key!=='lap'&&key!=='plus'&&key!=='gsJob')));
  const cardTrigger=openingCard?detailTriggerRef.current?.id||undefined:undefined;
  const saved={...history.state,scroll:scrollY,listScroll:listRef.current?.scrollTop||0,visibleCount,...(openingCard?{cardTrigger}:{})};
  history.replaceState(saved,'',location.href);
  const url=pathFor(next)+(next.page===state.page&&next.stageChapter===state.stageChapter?pageHash(next.page,next.stageChapter):'');
  const nextSaved={scroll:top?0:scrollY,listScroll:reset?0:saved.listScroll,visibleCount:reset?40:visibleCount};
  if((replace&&!openingCard)||(switchingCard&&state.page===next.page))history.replaceState({...saved,...nextSaved,detailParent:next.detail?saved.detailParent:false},'',url);
  else history.pushState({...nextSaved,detailParent:!!next.detail},'',url);
  if(reset){
   setVisibleCount(40);
   if(listRef.current)listRef.current.scrollTop=0;
  }
  setState(next);
  if(top)scrollTo({top:0,behavior:'instant'});
 },[state,visibleCount]);
 useEffect(()=>{const q=new URLSearchParams(location.search);if(state.page==='cards'&&state.mode!=='stages'&&(!q.has('cv')||q.get('page')==='fusion'))history.replaceState(history.state,'',pathFor(state)+pageHash(state.page));},[state]);
 const stages=useMemo(()=>new Map((catalog?.stages||[]).map(x=>[x.id,x])),[catalog]);
 const monsters=useMemo(()=>new Map((catalog?.monsters||[]).map(x=>[x.id,x])),[catalog]);
 const items=useMemo(()=>{const result=new Map((catalog?.items||[]).map(x=>[x.id,x]));if(privateDisplay&&latestMechanics)for(const entry of OWNER_OBSERVED_LOCAL_ITEMS){if(!result.has(entry.id))result.set(entry.id,entry);}return result;},[catalog,privateDisplay,latestMechanics]);
 const roleGearItems=useMemo(()=>{
  if(!privateDisplay||!latestCatalog)return items;
  const result=new Map(items);
  for(const item of latestCatalog.items){
   const existing=result.get(item.id);
   if(item.sources.some(s=>s.hell5===true&&s.verificationState==='official')){result.set(item.id,item);continue;}
   if(!existing)continue;
   const sources=item.sources.filter(s=>s.sourceType==='raid'&&s.verificationState==='official'&&!s.hell5);
   if(sources.length)result.set(item.id,{...existing,sources:[...existing.sources.filter(s=>s.sourceType!=='raid'),...sources]});
  }
  return result;
 },[items,privateDisplay,latestCatalog]);
 const cardVariants=useMemo(()=>catalog?catalogCardVariants(catalog.cards,catalog.lapRules):[],[catalog]);
 const cards=useMemo(()=>new Map(cardVariants.map(card=>[card.id,card])),[cardVariants]);
 const lookupIndex=useMemo(()=>catalog?buildLookupIndex(catalog,cardVariants,raids.map(raid=>({...raid,href:raidUrl(raid.id)}))):null,[catalog,cardVariants]);
 const selectLookupResult=(result:LookupResult,trigger:HTMLButtonElement|null)=>{
  if(result.kind==='raid'){
   navigate({...EMPTY,page:'stages',raid:result.id,lap:state.lap,gsJob:state.gsJob},true);
   return;
  }
  if(result.kind==='stage'){
   const headingId='stage-heading-'+result.id;
   const alreadySelected=state.page==='stages'&&state.stage===result.id&&!state.raid;
   navigate({...EMPTY,page:'stages',stage:result.id,stageChapter:String(result.chapter) as StageChapter,lap:state.lap,gsJob:state.gsJob},true);
   requestAnimationFrame(()=>{
    const heading=document.getElementById(headingId);
    if(alreadySelected&&heading?.getAttribute('aria-expanded')==='false')heading.click();
    scrollStageHeading(heading,true);
   });
   return;
  }
  if(!state.detail)detailTriggerRef.current=trigger;
  const page=result.kind==='item'?'items':result.kind==='card'?'cards':'stages';
  // 保留已儲存的卡片篩選：同頁開啟搜尋結果時不可用預設值覆寫。
  navigate({...EMPTY,...(page==='cards'?loadCardQuick():{}),page,lap:state.lap,gsJob:state.gsJob,showUnknown:state.showUnknown,detail:result.kind+':'+result.id},true);
  if(desktop&&result.kind==='card')requestAnimationFrame(()=>inspectorRef.current?.focus({preventScroll:true}));
 };
 const openDetail=(kind:Kind,id:string|number,plus=0,gearPreview='')=>{
  if(kind!=='stage'&&!state.detail&&document.activeElement instanceof HTMLElement&&!document.activeElement.closest('.sheet,.card-workbench-detail'))
   detailTriggerRef.current=document.activeElement;
  if(kind==='stage'){
   navigate({...EMPTY,page:'stages',stage:String(id),stageChapter:String(stages.get(String(id))?.chapter||'all') as StageChapter,lap:state.lap,gsJob:state.gsJob},true);
   return;
  }
  navigate({detail:(kind==='card'&&showRaids&&cards.get(Number(id))&&!cards.get(Number(id))?.raidVariant?'card-base':kind) +':'+id,plus,gearPreview,...(plus?{lap:catalog?.lapRules.max??6}:{})});
 };
 const closeDetail=()=>{
  if(isCardDetail(state.detail)&&history.state?.detailParent){history.back();return;}
  navigate({detail:null},false,true);
  if(isCardDetail(state.detail))detailTriggerRef.current?.focus({preventScroll:true});
 };
 useEffect(()=>{
  if(!inlineCard)return;
  const onEscape=(event:KeyboardEvent)=>{
   if(event.key!=='Escape'||event.defaultPrevented||document.querySelector('#wiki-lookup[open]'))return;
   event.preventDefault();
   if(history.state?.detailParent)history.back();
   else navigate({detail:null},false,true);
  };
  document.addEventListener('keydown',onEscape);
  return ()=>document.removeEventListener('keydown',onEscape);
 },[inlineCard,navigate]);
 useEffect(()=>{
  if(state.page!=='events'||!EVENT_ANCHORS.includes(location.hash))return;
  const frame=requestAnimationFrame(()=>document.getElementById(location.hash.slice(1))?.scrollIntoView({block:'start'}));
  return()=>cancelAnimationFrame(frame);
 },[catalog,state.page]);
 const backFromDetail=()=>{if(history.state?.detailParent)history.back();else closeDetail();};
 useEffect(()=>{
  if(!modalDetail||!catalog)return;
  const sheet=document.querySelector<HTMLElement>('.sheet');
  if(!sheet)return;
  if(!sheet.contains(document.activeElement))detailCloseRef.current?.focus({preventScroll:true});
  const onDialogKey=(event:KeyboardEvent)=>{
   if(document.querySelector('[data-select-menu-open]'))return;
   if(event.key==='Escape'){
    event.preventDefault();
    detailCloseRef.current?.click();
    return;
   }
   if(event.key!=='Tab')return;
   const focusable=Array.from(sheet.querySelectorAll<HTMLElement>('button:not([disabled]),a[href],input:not([disabled]),select:not([disabled]),textarea:not([disabled]),summary,[tabindex]:not([tabindex="-1"])'))
    .filter(element=>element.getClientRects().length>0);
   if(!focusable.length){event.preventDefault();sheet.focus();return}
   const first=focusable[0],last=focusable[focusable.length-1],current=document.activeElement;
   if(event.shiftKey&&(current===first||!sheet.contains(current))){event.preventDefault();last.focus()}
   else if(!event.shiftKey&&(current===last||!sheet.contains(current))){event.preventDefault();first.focus()}
  };
  document.addEventListener('keydown',onDialogKey);
  return ()=>{
   document.removeEventListener('keydown',onDialogKey);
   if(!document.querySelector('.sheet')&&detailTriggerRef.current?.isConnected)
    detailTriggerRef.current.focus({preventScroll:true});
  };
 },[modalDetail,catalog]);
 useEffect(()=>{
  const oldStage=state.detail?.match(/^stage:(.+)$/);
  if(oldStage&&catalog){
   navigate({...EMPTY,page:'stages',stage:oldStage[1],lap:state.lap,gsJob:state.gsJob},true,true);
  }
 },[state.detail,catalog,stages,navigate]);
 const selectedEquipmentSlot=useMemo(()=>catalog?normalizeEquipmentSlot(state.slot,state.job,catalog.items):state.slot,[catalog,state.slot,state.job]);
 useEffect(()=>{if(catalog&&state.page==='items'&&state.slot!==selectedEquipmentSlot)navigate({slot:selectedEquipmentSlot},false,true)},[catalog,state.page,state.slot,selectedEquipmentSlot,navigate]);
 const matchingEquip=useMemo(()=>[...items.values()].filter(i=>
  isEncyclopediaEquipment(i)&&matchesBd1New(state.source,'item',i.id)&&
  equipmentMatchesSlot(i,selectedEquipmentSlot)&&
  equipmentUsableBy(i,state.job)&&
  (i.sources.some(s=>matchesSource(s,state.source,stages)&&sourceChapterMatches(s,state.stageChapter,stages))||state.source==='all'&&state.stageChapter==='all')&&
  ((privateDisplay&&latestMechanics&&state.source==='all'&&state.stageChapter==='all'&&state.raidDifficulty==='all'&&ownerObservedT11Options(i.id,OWNER_OBSERVED_T11).some(v=>state.tier==='all'||String(v.tier)===state.tier))||(privateDisplay&&latestMechanics&&state.raidDifficulty==='6'?currentGearVersions(i,stages,latestMechanics,undefined,s=>matchesSource(s,state.source,stages)&&sourceChapterMatches(s,state.stageChapter,stages),'6').some(v=>state.tier==='all'||String(v.tier)===state.tier):equipmentMatchesVersion(i,stages,state.tier,state.raidDifficulty,s=>matchesSource(s,state.source,stages)&&sourceChapterMatches(s,state.stageChapter,stages))))&&
  entryMatches(i,state.query,state.attr)
  )||[],[items,selectedEquipmentSlot,state.job,state.tier,state.source,state.stageChapter,state.query,state.attr,state.raidDifficulty,stages,privateDisplay,latestMechanics]);
 const eligibleEquip=useMemo(()=>matchingEquip.filter(i=>state.showUnknown||hasConfirmedAcquisition(i)||!!(privateDisplay&&latestMechanics&&ownerObservedT11Options(i.id,OWNER_OBSERVED_T11).length)),[matchingEquip,state.showUnknown,privateDisplay,latestMechanics]);
 const listGearOptions=useCallback((item:Equipment)=>currentGearVersions(item,stages,privateDisplay?latestMechanics??undefined:undefined,undefined,s=>matchesSource(s,state.source,stages)&&sourceChapterMatches(s,state.stageChapter,stages),state.raidDifficulty).filter(v=>state.tier==='all'||String(v.tier)===state.tier),[stages,state.source,state.stageChapter,state.raidDifficulty,state.tier,privateDisplay,latestMechanics]);
 const gearMinGs=gearThreshold(state.gearMinGs,true),gearMinAttribute=gearThreshold(state.gearMinAttribute);
 const gearRankingActive=state.page==='items'&&state.mode==='list'&&(state.gearSort!=='catalog'||state.gearAttribute!==''||gearMinGs!==null);
 const gearRanking=useMemo(()=>gearRankingActive?rankEquipment(eligibleEquip,listGearOptions,{sort:state.gearSort,gsClass:state.gearGsClass,attribute:state.gearAttribute,minGs:gearMinGs,minAttribute:gearMinAttribute}):null,[gearRankingActive,eligibleEquip,listGearOptions,state.gearSort,state.gearGsClass,state.gearAttribute,gearMinGs,gearMinAttribute]);
 const equip=useMemo(()=>gearRanking?gearRanking.map(row=>row.item):eligibleEquip,[gearRanking,eligibleEquip]);
 const rankedGearById=useMemo(()=>new Map((gearRanking??[]).map(row=>[row.item.id,row])),[gearRanking]);
 const equipGroups=useMemo(()=>equipmentNameGroups(equip),[equip]);
 const equipGroupPage=useMemo(()=>equipmentGroupPage(equipGroups,visibleCount),[equipGroups,visibleCount]);
 const hiddenEquipCount=matchingEquip.length-eligibleEquip.length;
 const cardList=useMemo(()=>cardVariants.filter(c=>(state.slot==='all'||c.equipSlot===state.slot)&&
  (state.cardSources.length===CARD_SOURCES.length||state.cardSources.some(source=>c.sources.some(s=>matchesSource(s,source,stages))))&&
  matchesCardQuick(c,state,displayMechanics)&&
  entryMatches(c,state.query,state.attr,privateDisplay?latestMechanics??undefined:undefined)),[latestMechanics,privateDisplay,cardVariants,state.slot,state.cardSources,state.query,state.attr,state.cardNormal,state.cardRaidMax,state.cardRank,state.cardNoHero,stages]);
 // Score and fully sort the filtered cards before slicing into 40-card pages.
 const rankedCards=useMemo(()=>{
  if(!catalog||state.page!=='cards'||state.mode!=='gs')return [];
  if(displayMechanics)return cardList.map(card=>{
   const plus=state.plus>0&&!allLaps?displayCappedPlus(card,catalog.lapRules,state.plus,state.gsJob,true,displayMechanics):0;
   return {card,score:displayCardScore(card,catalog.lapRules,plus?catalog.lapRules.max:state.lap,plus,state.gsJob,displayMechanics)};
  }).sort((a,b)=>(b.score??-1)-(a.score??-1)||a.card.id-b.card.id);
  if(state.plus>0&&!allLaps){
   return cardList.map(card=>{const p=cappedPlus(card,catalog.lapRules,state.plus,state.gsJob,true);const score=p?plusCardScore(card,catalog.lapRules,p,state.gsJob):cardGsContribution(card,catalog.lapRules,state.lap,state.gsJob);return {card,score:score??0}}).sort((a,b)=>b.score-a.score||a.card.id-b.card.id);
  }
  return rankCardsByGs(cardList,catalog.lapRules,state.lap,state.gsJob);
 },[displayMechanics,catalog,cardList,state.page,state.mode,state.lap,state.plus,allLaps,state.gsJob]);
 // "All laps" expands every card into one row per lap, keeping rows at or above the minimum GS.
 const lapRows=useMemo(()=>{
  if(!catalog||state.page!=='cards'||state.mode!=='gs'||!allLaps)return [];
  const rows:CardRow[]=[];
  for(const card of cardList)for(let lap=card.raidVariant?catalog.lapRules.max:1;lap<=catalog.lapRules.max;lap++){ // raid cards have one fixed score
   const score=displayCardScore(card,catalog.lapRules,lap,0,state.gsJob,displayMechanics);
   if(score!==null&&score>=minGsValue||displayMechanics&&score===null&&minGsValue===0)rows.push({card,lap,plus:0,score});
  }
  if(includePlus)for(const card of cardList)for(let plus=1;plus<=5;plus++){
   const score=displayCardScore(card,catalog.lapRules,catalog.lapRules.max,plus,state.gsJob,displayMechanics);
   if(score!==null&&score>=minGsValue||displayMechanics&&score===null&&minGsValue===0&&plus<=displayCardPlusLimit(card,catalog.lapRules,displayMechanics))rows.push({card,lap:catalog.lapRules.max,plus,score});
  }
  rows.sort((a,b)=>(b.score??-1)-(a.score??-1)||a.card.id-b.card.id||a.lap-b.lap||a.plus-b.plus);
  return state.cardUnique?highestCardVersions(rows,catalog.lapRules):rows;
 },[displayMechanics,catalog,cardList,state.page,state.mode,state.gsJob,allLaps,includePlus,minGsValue,state.cardUnique]);
 const gsRows=useMemo(()=>{const rows=allLaps?[]:rankedCards.filter(({score})=>score!==null?score>=minGsValue:!!displayMechanics&&minGsValue===0);return catalog&&state.cardUnique?highestCardVersions(rows,catalog.lapRules):rows},[displayMechanics,catalog,allLaps,rankedCards,minGsValue,state.cardUnique]);
 const browseLocations=state.page==='stages'||state.mode==='stages';
 const showRaids=browseLocations&&(!!state.raid||state.source==='raid');
 const reportHref=feedbackUrl(location.href);
 const cardCount=state.mode==='gs'?(allLaps?lapRows.length:gsRows.length):cardList.length;
 const unsortedCardRows=useMemo<CardRow[]>(()=>{
  if(!catalog||!cardPage||state.mode!=='gs')return [];
  if(state.mode==='gs'&&allLaps)return lapRows;
  const rules=catalog.lapRules;
  return (state.mode==='gs'?gsRows.map(row=>row.card):cardList).map(card=>{
   const plus=displayCappedPlus(card,rules,state.plus,state.gsJob,state.mode==='gs',displayMechanics);
   const lap=plus?rules.max:state.lap;
   const score=displayCardScore(card,rules,lap,plus,state.gsJob,displayMechanics);
   return {card,lap,plus,score};
  });
 },[displayMechanics,catalog,cardPage,state.mode,state.plus,state.lap,state.gsJob,allLaps,lapRows,gsRows,cardList]);
 const cardRows=useMemo(()=>catalog?sortCardRows(unsortedCardRows,state.sort,state.attr,catalog.lapRules,displayMechanics):unsortedCardRows,[displayMechanics,catalog,unsortedCardRows,state.sort,state.attr]);
 const searchActive=Boolean(state.query.trim()||state.attr!=='all');
 const itemList=state.page==='items'&&state.mode==='list';
 const dropValue=dropValueFor(state);
 const raidSelected=itemList&&dropValue.startsWith('rd:');
 const bd1NewSelected=itemList&&dropValue===BD1_NEW_SOURCE;
 const advancedSource=state.source!=='all'&&!(raidSelected&&state.source==='raid')&&!bd1NewSelected;
 const advancedCount=Number(state.attr!=='all')+Number(advancedSource)+Number(state.page==='items'&&state.showUnknown);
 const attributeName=ATTRIBUTE_GROUPS.reduce<string|undefined>((found,group)=>{
  if(found)return found;
  for(const [key,label] of group.options)if(key===state.attr)return label;
  return undefined;
 },undefined)??(state.attr==='special'?'有特殊能力':Object.entries(abilityTriggers).find(([id])=>state.attr==='trigger:'+id)?.[1]);
 const appliedChips:{label:string;clear:()=>void}[]=[
  ...(state.attr!=='all'?[{label:attributeName||state.attr,clear:()=>navigate({attr:'all'})}]:[]),
  ...(advancedSource?[{label:SOURCES[state.source]||state.source,clear:()=>navigate({source:'all'})}]:[]),
  ...(state.page==='items'&&state.showUnknown?[{label:'含取得方式未確認的裝備',clear:()=>navigate({showUnknown:false})}]:[])
 ];
 const clearSearchFilters=()=>{if(state.job!=='all')pauseAutoEquipmentJob();navigate({plus:0,query:'',slot:'all',job:'all',tier:'all',source:'all',cardSources:CARD_SOURCES,attr:'all',stageChapter:'all',showUnknown:false,...defaultCardQuick(),...defaultGearRanking,raidDifficulty:'all',sort:'auto',minGs:'',allLaps:false,includePlus:false});};

 const [detailKind,...detailParts]=state.detail?.split(':')||[];
 const detailId=detailParts.join(':');
 const selectedItem=detailKind==='item'?items.get(Number(detailId)):undefined;
 const baseDetailId=Number(detailId);
 const selectedCard=(detailKind==='card'||detailKind==='card-base')&&catalog
  ?(detailKind==='card'&&showRaids?cards.get(raidCardId(baseDetailId,catalog.lapRules)):undefined)
   ??cards.get(baseDetailId)??cards.get(raidCardId(baseDetailId,catalog.lapRules))
  :undefined;
 const selectedMonster=detailKind==='monster'?monsters.get(detailId):undefined;
 const otherResults=!catalog?[]:state.page==='items'
  ?cardVariants.filter(card=>entryMatches(card,state.query,state.attr,privateDisplay?latestMechanics??undefined:undefined))
  :catalog.items.filter(item=>isEncyclopediaEquipment(item)&&(state.showUnknown||hasConfirmedAcquisition(item))&&entryMatches(item,state.query,state.attr));
 const sourceLine=(entry:GameEntry)=>{
  const refs=entry.sources.filter(s=>s.sourceType==='monsterDrop'&&s.verificationState==='official').flatMap(s=>s.stageRefs.filter(r=>r.verified));
  const names=[...new Set(refs.map(ref=>{
   const stage=stages.get(ref.stageId);
   const boss='slot'in entry?'':ref.boss?'（Boss）':'';
   return (stage?.name||ref.stageId)+boss;
  }))];
  const raidNames=entry.sources.flatMap(source=>raids.filter(raid=>raid.id===source.raidId).map(raid=>raid.name));
  if('slot'in entry&&state.raidDifficulty!=='all'&&raidNames.length)return [...new Set(raidNames)].slice(0,2).join('、')+(raidNames.length>2?' 等':'');
  if(state.source==='raid'||!names.length)names.unshift(...raidNames);
  if(names.length)return names.slice(0,2).join('、')+(names.length>2?' 等':'');
  const official=entry.sources.find(s=>s.verificationState==='official'&&s.detail);
  if(official)return official.detail!;
  if(entry.sources.length)return '取得方式待確認';
  return '尚無已確認取得管道';
 };
 const preview=cardPage&&state.mode==='gs'&&desktop&&!state.detail&&state.query.trim()?cardRows[0]:undefined;
 const previewKey=preview?state.query+':'+cardRowKey(preview):'';
 const previewSelection=previewStage?.key===previewKey?previewStage:null;
 const inspectedCard=selectedCard??preview?.card;
 useEffect(()=>{if(inspectorRef.current)inspectorRef.current.scrollTop=0},[inspectedCard?.id]);
 const chooseCard=(card:Card,lap=state.lap,plus=0,trigger?:HTMLButtonElement)=>{
  if(!state.detail&&trigger)detailTriggerRef.current=trigger;
  const kind=showRaids&&!card.raidVariant?'card-base':'card';
  navigate({detail:kind+':'+card.id,lap,plus,gearPreview:''});
 };
 const renderCardDetail=(card:Card,row?:CardRow)=>{
  if(!catalog)return null;
  const rules=catalog.lapRules;
  const update=(patch:Partial<View>)=>{
   if(row&&patch.lap!==undefined){
    setPreviewStage({key:previewKey,lap:patch.lap,plus:patch.plus??0});
    return;
   }
   navigate(patch,false,true);
  };
  return <CardDetail key={card.id} latestMechanics={privateDisplay?latestMechanics??undefined:undefined} card={card} allCards={cardVariants} rules={rules} stages={stages} lap={(row&&previewSelection?.lap)??row?.lap??state.lap} plus={(row&&previewSelection?.plus)??row?.plus??(state.plus&&!allLaps&&state.mode!=='stages'?displayCappedPlus(card,rules,state.plus,state.gsJob,state.mode==='gs',displayMechanics):state.plus)}
   setPlus={plus=>update({plus,lap:rules.max})} setLap={lap=>update({lap,plus:0})} gsJob={state.gsJob} setGsJob={gsJob=>update({gsJob})}
   setVersion={version=>{if(version.id!==card.id)chooseCard(version)}} artwork={<Artwork kind="card" entity={card} large/>}
   routes={<DropRoutes sources={card.sources} stages={stages} monsters={monsters} openDetail={openDetail} raidDifficulty={card.raidDifficulty}/>}
   onRelated={id=>openDetail('card',id)}/>;
 };
 const renderStages=()=>catalog&&<StageBrowser latestMechanics={displayMechanics} key={state.page} data={catalog} initialKind={cardPage?'card':'item'} query={state.query} attr={state.attr} stageType={state.stageType} stageChapter={state.stageChapter} onChapterChange={stageChapter=>navigate({stageChapter,stage:null})} onStageTypeChange={stageType=>navigate({stageType,stage:null})} focusedStage={focusedStage} openDetail={openDetail} slot={state.slot} job={cardPage?'all':state.job} onGearChange={cardPage?undefined:(slot,job)=>navigate({slot,job})} tierFilter={cardPage?'all':state.tier} source={state.source} showUnknown={state.showUnknown} gsJob={state.gsJob} lap={state.lap} setLap={lap=>navigate({lap})}/>;
 const raidSwitch=<div className="segment raid-view-switch" role="group" aria-label="關卡瀏覽方式">
      <button type="button" className={!showRaids?'on':''} aria-pressed={!showRaids} onClick={()=>navigate({raid:null,raidDifficulty:state.raidDifficulty==='every'?'all':state.raidDifficulty,source:state.source==='raid'?'all':state.source,detail:null,...(state.page==='stages'?{job:'all',slot:'all'}:{})})}>一般／活動關卡</button>
      <button type="button" className={showRaids?'on':''} aria-pressed={showRaids} onClick={()=>navigate({raid:'all',stage:null,detail:null,...(state.job==='all'&&state.page==='stages'?{job:autoJobFor('stages','all')}:{})})}>團隊副本</button>
     </div>;
 const renderRaid=()=>catalog&&<RaidBrowser latestMechanics={privateDisplay?latestMechanics??undefined:undefined} selected={state.raid} items={items} cards={cards} openDetail={openDetail}
      page={state.page} view={state} data={catalog} onChange={(patch,replace=false)=>navigate(patch,false,replace)}
      onSelect={raid=>navigate({raid})}/>;
 const categoryNav=(placement:string)=><nav className={'bottom-nav '+placement} aria-label="主要分類">
  {([['items',Shield,'裝備'],['cards',BookOpen,'卡片'],['stages',MapIcon,'關卡'],['skills',WandSparkles,'職業'],['card-loadout',Target,'角色模擬'],['combat',SlidersHorizontal,'遊戲機制']] as const).map(([page,Icon,label])=>{
   const group=NAV_GROUP[state.page]??state.page,on=group===page;
   return <button type="button" key={page} className={on?'active':''} onClick={()=>{if(!on)navigate({...EMPTY,page,job:autoJobFor(page,null),lap:state.lap,gsJob:state.gsJob,showUnknown:state.showUnknown},true)}} aria-current={on?'page':undefined}><Icon size={21}/><span>{label}</span></button>;})}
 </nav>;
 const sectionGroup=NAV_GROUP[state.page]??state.page;
 const sectionTabs=SUB_TABS[sectionGroup]?.filter(([page])=>!cardPage||page!=='cards');
 const equipmentModeSwitch=state.page==='items'&&<div className="segment equipment-mode-switch" role="group" aria-label="瀏覽方式">
  <button type="button" aria-pressed={state.mode==='list'} className={state.mode==='list'?'on':''} onClick={()=>navigate({mode:'list'})}>依裝備看</button>
  <button type="button" aria-pressed={state.mode==='stages'} className={state.mode==='stages'?'on':''} onClick={()=>navigate({mode:'stages'})}>依關卡看</button>
 </div>;
 const sectionNavigation=sectionTabs&&<div className={cardPage?'segment sub-tabs card-page-tools':'segment sub-tabs'}
  role="group" aria-label={LABELS[sectionGroup]+'分頁'}>
  {sectionTabs.map(([page,label])=><button type="button" key={page} className={state.page===page?'on':''}
   aria-pressed={state.page===page} onClick={()=>{
    if(page!==state.page)navigate({...EMPTY,page,job:autoJobFor(page,null),lap:state.lap,gsJob:state.gsJob,showUnknown:state.showUnknown},true);
   }}>{label}</button>)}
 </div>;
 return <>
  <a className="wiki-skip" href="#wiki-main">跳到主要內容</a>
  <SiteTopLinks feedbackHref={reportHref}/>
  <header className="topbar">
   <div className="top-inner">
    <span className="brand-mark" aria-hidden="true">J</span>
    <span className="brand-names"><strong>RO 倖存者｜私人維基</strong><small>非官方玩家製作 · {SITE_BUILD_VERSION}{PUBLIC_MODE?'':' · 開發預覽'}</small></span>
    <SiteLookup index={lookupIndex} error={error} blocked={!!modalDetail} onSelect={selectLookupResult}/>
    {categoryNav('bottom-nav-desktop')}
   </div>
  </header>
  {categoryNav('bottom-nav-mobile')}
  <main className={state.page==='card-loadout'?'container loadout-container':'container'} id="wiki-main" tabIndex={-1}>
   <section className={cardPage?'content-section card-page':'content-section'}>
    <div className="section-heading"><div className="section-title"><h1>{LABELS[state.page]}</h1>{!releaseBrowse&&!cardPage&&state.page!=='card-loadout'&&state.page!=='card-market'&&state.page!=='talents'&&state.page!=='skills'&&state.page!=='balance'&&state.page!=='sets'&&state.page!=='gear-difficulty'&&state.page!=='private-updates'&&state.page!=='events'&&state.page!=='notes'&&state.page!=='combat'&&!(state.page==='stages'&&state.query.trim())&&<span className="heading-count">
      {state.page==='items'?equip.length:showRaids?raids.length:catalog?.stages.filter(stage=>matchesStageType(stage,state.stageType)&&(state.stageChapter==='all'||String(stage.chapter)===state.stageChapter)).length||0}
     </span>}{!privateDisplay&&releaseBrowseKind[state.page]&&<button type="button" className="search-more release-entry" aria-expanded={releaseBrowse} onClick={()=>{if(state.detail)navigate({detail:null},false,true);setReleaseBrowse(v=>!v)}}>{releaseBrowse?'返回現有圖鑑／試算':'查看遊戲版本資料'}</button>}</div>{state.page==='items'&&<div className="section-actions"><a href="?page=combat#discovery" className="search-more calculator-entry combat-guide-section-link">尋寶率與掉落</a></div>}{cardPage&&sectionNavigation}</div>
    {!cardPage&&(state.page==='items'?<div className="equipment-nav-row">{sectionNavigation}{equipmentModeSwitch}</div>:sectionNavigation)}
    {privateDisplay&&state.page==='cards'&&<Hans039LatestPanel key={state.page}/>}
    {privateDisplay&&['stages','sets','balance','notes','events','combat','gear-difficulty'].includes(state.page)&&<Hans039GameplayPanel key={state.page} mode={['stages','sets','gear-difficulty'].includes(state.page)?'challenge':['notes','events','balance'].includes(state.page)?'both':'challenge'}/>}

    {!privateDisplay&&releaseBrowse&&releaseBrowseKind[state.page]?<GameReleaseData key={state.page} initialKind={releaseBrowseKind[state.page]}/>:state.page==='private-updates'?(catalog?<PrivateUpdates rules={catalog.lapRules} items={items} stages={stages} cards={cardVariants}/>:<p role="status">{error||'讀取中…'}</p>):state.page==='card-market'?(catalog?<CardMarket cards={cardVariants} rules={catalog.lapRules} stages={stages}/>:<p role="status">{error||'讀取中…'}</p>):state.page==='card-loadout'?(catalog?<CardLoadout latestSnapshot={privateDisplay?latestSnapshot:undefined} latestMechanics={privateDisplay?latestMechanics??undefined:undefined} latestCards={privateDisplay?latestCatalog?.cards:undefined} cards={cardVariants} gearItems={roleGearItems} gearArtwork={item=><Artwork kind="item" entity={item}/>} gearHandoff={gearHandoff} onConsumeGearHandoff={()=>setGearHandoff(null)} favoritesState={favoritesState} onFavoritesChanged={refreshFavorites} stages={stages} rules={catalog.lapRules}
     lap={state.lap} job={state.gsJob} onContext={(lap,gsJob)=>navigate({lap,gsJob},false,true)}/>:<p role="status">{error||'讀取中…'}</p>):state.page==='gear-difficulty'?(catalog?<EquipmentDifficulty items={[...items.values()]} stages={stages} latestMechanics={displayMechanics} privateCurrent={privateDisplay}/>:<p role="status">{error||'讀取中…'}</p>):state.page==='combat'?<CombatGuide/>:state.page==='sets'?<GearSetGuide key={state.setId} target={state.setId} latestSets={latestSets}/>:state.page==='events'?<GameNotes standalone/>:state.page==='notes'?<GameAnnouncements/>:state.page==='balance'?<BalanceHistory/>:state.page==='talents'?<TalentSimulator jobId={state.tj} token={state.tb} packed={state.t} onRoute={(tj,tb,t,replace=false)=>navigate({tj,tb,t,page:'talents'},false,replace)}/>:state.page==='skills'?<SkillsEncyclopedia jobId={state.skillJob} rank={state.skillRank} query={state.query} selectedId={state.skillId} onChange={(patch,replace=true)=>navigate(patch,false,replace)}/>:<>
    {error&&<div className="empty-state">{error}</div>}
    {!catalog&&!error&&<div className="empty-state">讀取中…</div>}
    {catalog&&<>
     {cardPage?<>
      <CardToolbar latestMechanics={displayMechanics} view={state} rules={catalog.lapRules} count={cardCount} sources={SOURCES}
       onChange={(patch,replace)=>navigate(patch,false,replace)} onClear={clearSearchFilters}/>
      <CardWorkbench listRef={listRef} detailRef={inspectorRef}
       detail={desktop&&(inspectedCard||inlineCard)&&<>{inlineCard&&<div className="card-inspector-actions">
        <button type="button" className="icon-button" aria-label="關閉" onClick={closeDetail}><X size={19}/></button>
       </div>}{inspectedCard?renderCardDetail(inspectedCard,preview):<EmptyState>找不到這筆資料</EmptyState>}</>}
       list={state.mode==='stages'?<>
        {raidSwitch}{showRaids?renderRaid():renderStages()}
       </>:state.mode==='sets'?<CardSetsView latestMechanics={privateDisplay?latestMechanics??undefined:undefined} cards={cards} lap={state.lap} query={state.query} active={inspectedCard?.id} open={(id,keyboard)=>{openDetail('card',id);if(desktop&&keyboard)requestAnimationFrame(()=>inspectorRef.current?.focus({preventScroll:true}));}}/>
       :<CardList latestMechanics={displayMechanics} rows={cardRows} count={visibleCount} total={cardCount} rules={catalog.lapRules} gsJob={state.gsJob} ranked={state.mode==='gs'&&effectiveCardSort(state.sort,state.attr)==='gs'}
        active={inspectedCard?{id:inspectedCard.id,lap:preview?.lap??state.lap,plus:preview?.plus??state.plus}:undefined} onOpen={(row,trigger,keyboard)=>{
         chooseCard(row.card,row.lap,allLaps?row.plus:state.plus,trigger);
         if(desktop&&keyboard)requestAnimationFrame(()=>inspectorRef.current?.focus({preventScroll:true}));
        }}
        artwork={card=><Artwork kind="card" entity={card}/>} onMore={()=>setVisibleCount(v=>v+40)}
        empty={<div className="search-empty-recovery"><EmptyState>{state.mode==='gs'&&cardList.length?'目前篩選沒有可計分的卡片。':'目前沒有符合篩選條件的卡片。'}</EmptyState>
         <button type="button" className="search-more" onClick={clearSearchFilters}>清除搜尋與篩選</button>
        </div>}/>}
       footer={<div className="card-list-links">
        <a href="?page=combat#discovery" className="search-more">尋寶率與掉落</a>
       </div>}/>
     </>:<>
     {browseLocations&&raidSwitch}
     {showRaids?renderRaid():<>
     <section className={state.page==='items'?'search-panel equipment-search-panel':'search-panel'} aria-label="本頁搜尋與篩選">
      <div className="search-field">
       <Search size={20} aria-hidden="true"/>
       <input aria-label={state.page==='stages'?'搜尋關卡或掉落':'搜尋裝備、卡片或屬性'} placeholder={state.page==='stages'?'篩選關卡、怪物或掉落物':'篩選名稱或屬性'} value={state.query} onChange={event=>navigate({query:event.target.value,stage:null},false,true)}/>
       {state.query&&<button type="button" className="search-clear" aria-label="清除搜尋" onClick={()=>navigate({query:'',stage:null},false,true)}><X size={18}/></button>}
      </div>
      {state.page!=='stages'&&<div className="primary-filters catalog-filters">
        <EquipmentJobPicker label="職業" value={state.job} onChange={job=>navigate({job,slot:normalizeEquipmentSlot(state.slot,job,catalog.items)})}/>
        <EquipmentSlotSelect label="裝備部位" items={catalog.items} job={state.job} value={state.slot} onChange={slot=>navigate({slot})}/>
        <CatalogSelect label="裝備等級" value={state.tier} options={privateDisplay?[...TIER_FILTER_OPTIONS.filter(([key])=>key!=='unknown'),['11','T11']]:TIER_FILTER_OPTIONS} onChange={tier=>navigate({tier})}/>
        {itemList&&<CatalogSelect label="掉落來源" value={dropValue}
         options={dropValue==='raid'?[...dropOptions,['raid','副本・不限難度']]:dropOptions}
         onChange={value=>navigate(dropPatch(value,state.source))}/>}
      </div>}
      {state.page==='items'&&<div className="primary-attr-filter" role="group" aria-label="主屬性快篩">
       <span className="primary-attr-label" aria-hidden="true">主屬性</span>
       <div className="segment primary-attr-strip">{PRIMARY_ATTRIBUTES.map(([key,label])=><button type="button" key={key} className={state.attr===key?'on':''} aria-pressed={state.attr===key} onClick={()=>navigate({attr:toggleAttribute(state.attr,key)})}>{label}</button>)}</div>
      </div>}
      {itemList&&<details className="loadout-section" open={gearRankingActive||undefined}>
       <summary>裝備數值篩選與排序{gearRankingActive?'（已套用）':''}</summary>
       <p className="tier-note">傳說品質試算、單手持盾，不含卡片、精煉、升星及隨機／額外詞綴。先依來源及階級核對合法版本，再逐版本套用門檻。同件取符合門檻且比較項目最高的版本；同名分組依首筆排序。未確認的數值不列入排名。</p>
       <div className="comparison-controls">
        <label>裝備排序<select aria-label="裝備排序" value={state.gearSort} onChange={e=>navigate({gearSort:parseGearSort(e.target.value)})}>{GEAR_SORTS.map(([id,label])=><option key={id} value={id} disabled={id.startsWith('attr')&&!state.gearAttribute}>{label}</option>)}</select></label>
        <label>裝備 GS 計算類型<select aria-label="裝備 GS 計算類型" value={state.gearGsClass} onChange={e=>navigate({gearGsClass:parseGearClass(e.target.value)})}>{GS_CLASSES.map(([id,label])=><option key={id} value={id}>{label}</option>)}</select></label>
        <label>最低本體 GS<input aria-label="最低本體 GS" type="number" min="0" step="any" placeholder="不限" value={state.gearMinGs} onChange={e=>{if(e.currentTarget.validity.valid)navigate({gearMinGs:e.currentTarget.value},false,true);}}/></label>
        <label>比較屬性<select aria-label="比較屬性" value={state.gearAttribute} onChange={e=>{const gearAttribute=parseGearAttribute(e.target.value);navigate({gearAttribute,gearMinAttribute:'',...(gearAttribute?{}:{gearSort:state.gearSort.startsWith('attr')?'catalog':state.gearSort})});}}>{GEAR_ATTRIBUTES.map(([id,label])=><option key={id} value={id}>{label}</option>)}</select></label>
        <label>最低固定屬性值<input aria-label="最低固定屬性值" disabled={!state.gearAttribute} type="number" step="any" placeholder="不限" value={state.gearMinAttribute} onChange={e=>{if(e.currentTarget.validity.valid)navigate({gearMinAttribute:e.currentTarget.value},false,true);}}/></label>
       </div>
       <p className="tier-note">比較屬性僅含基礎數值及固定詞綴，不合併點數與百分比；GS 類型不改可用職業篩選。實際數值以遊戲為準。</p>
       {gearRankingActive&&<button type="button" className="search-more" onClick={()=>navigate(defaultGearRanking)}>清除裝備數值條件</button>}
      </details>}
      <div className="catalog-actions">

       <div className="search-filter-row">
        <button id="advanced-filter-trigger" className="search-more filter-trigger" type="button" aria-haspopup="dialog" aria-expanded={showFilters} aria-controls="advanced-filters" onClick={()=>setShowFilters(true)}><SlidersHorizontal size={16} aria-hidden="true"/>更多篩選{advancedCount>0?'（'+advancedCount+'）':''}</button>
        {state.page==='items'&&state.mode!=='stages'&&<button type="button" className="search-more" onClick={()=>navigate({mode:'stages',raid:'all',stage:null},true)}>查團隊副本</button>}
       </div>
      </div>
      {advancedCount>0&&<div className="search-filter-row applied-row"><span className="applied-filters" id="applied-label">已套用：</span><ul className="applied-chips" aria-labelledby="applied-label">{appliedChips.map(chip=><li key={chip.label}><button type="button" className="chip selected applied-chip" onClick={chip.clear} aria-label={'移除篩選：'+chip.label}>{chip.label}<X size={14} aria-hidden="true"/></button></li>)}</ul><button className="search-more clear-extra" type="button" onClick={()=>navigate({attr:'all',source:raidSelected?'raid':bd1NewSelected?BD1_NEW_SOURCE:'all',cardSources:CARD_SOURCES,showUnknown:false,...(itemList?{}:{stageChapter:'all',...(state.page==='items'?{raidDifficulty:'all'}:{})})})}>清除進階條件</button></div>}
      <FilterSheet id="advanced-filters" triggerId="advanced-filter-trigger" open={showFilters} count={state.page==='items'&&state.mode!=='stages'?equip.length:undefined} onClose={()=>setShowFilters(false)} onClear={clearSearchFilters}>
       {ATTRIBUTE_GROUPS.map(group=><div key={group.label} className="filter-block"><div className="filter-label">{group.label}</div><div className="chips">{group.options.map(([key,label])=><Chip key={key} active={state.attr===key} onClick={()=>navigate({attr:toggleAttribute(state.attr,key)})}>{label}</Chip>)}</div></div>)}
       <div className="filter-block"><div className="filter-label">取得方式</div><div className="chips"><Chip active={state.source==='all'} onClick={()=>navigate({source:'all',...(state.page==='items'?{raidDifficulty:'all'}:{})})}>全部</Chip>{Object.entries(SOURCES).filter(([v])=>v!==BD1_NEW_SOURCE&&v!=='starter'&&(state.page==='items'||['monsterDrop','bossDrop','event','raid'].includes(v))).map(([v,name])=><Chip key={v} active={state.source===v} onClick={()=>navigate({source:v,...(itemList&&v==='raid'?{stageChapter:'all'}:{}),...(state.page==='items'&&v!=='raid'?{raidDifficulty:'all'}:{})})}>{name}</Chip>)}</div></div>
       {state.page==='items'&&<div className="source-visibility"><label className="toggle"><input type="checkbox" checked={state.showUnknown} onChange={event=>navigate({showUnknown:event.target.checked})}/>顯示取得方式未確認的裝備</label>{!state.showUnknown&&hiddenEquipCount>0&&<small>已隱藏 {hiddenEquipCount} 件未核實裝備</small>}</div>}
      </FilterSheet>
     </section>
     {state.page==='items'&&state.mode!=='stages'&&!selectedItem&&favoriteNotice&&<p className="favorite-notice" role="status">{favoriteNotice}</p>}
     {state.page==='items'&&state.mode!=='stages'&&(favoritesState.favorites.length>0||!!favoritesState.error)&&<details className="equipment-favorites loadout-section">
      <summary>我的裝備收藏（{favoritesState.favorites.length}）</summary>
      <p className="tier-note">收藏以裝備 ID 與版本保存，與實際庫存無關。可隨配裝存檔碼備份。</p>
      {favoritesState.error&&<p role="alert">{favoritesState.error}</p>}
      {!favoritesState.favorites.length&&!favoritesState.error&&<p>尚無收藏。請在裝備詳情中收藏指定版本。</p>}
      <ul>{favoritesState.favorites.map(favorite=>{
       const item=items.get(favorite.itemId);
       const option=item&&[...currentGearVersions(item,stages,privateDisplay?latestMechanics??undefined:undefined),...equipmentEnhancedPreviews(item)].find(x=>gearVersionKey(x)===favorite.version);
       return <li key={favoriteKey(favorite)}><div><strong>{item?.name??'裝備待確認'}</strong><small>{option?gearVersionLabel(option):'版本待確認：'+favorite.version}</small></div>
        <button type="button" disabled={!item||!option} onClick={()=>openDetail('item',favorite.itemId,0,favorite.version)}>查看版本</button>
        <button type="button" aria-label={'移除收藏 '+favorite.itemId+' '+favorite.version} onClick={()=>toggleFavorite(favorite,false)}>移除</button>
       </li>;
      })}</ul>
     </details>}
     {state.page==='items'&&(state.mode!=='stages'?<div className="cards-list">
       {equipGroupPage.visible.map(group=>{
        const rows=group.entries.map(entry=>{
        const ranked=rankedGearById.get(entry.id);
        const versions='slot'in entry?listGearOptions(entry):[],observedVersions=privateDisplay&&latestMechanics&&state.source==='all'&&state.stageChapter==='all'&&state.raidDifficulty==='all'?ownerObservedT11Options(entry.id,OWNER_OBSERVED_T11).filter(v=>state.tier==='all'||String(v.tier)===state.tier):[],chosen=ranked?ranked.version??undefined:versions[0]??observedVersions[0],filteredVersion=state.raidDifficulty!=='all'||state.tier!=='all'||state.stageChapter!=='all';
        const selectedObservation=chosen?.observedT11?ownerObservedGearEvidence(entry.id,chosen.observedT11,OWNER_OBSERVED_T11):null;
        const rankingText=ranked?'比較版本 '+(chosen?gearVersionLabel(chosen):'待核')+' · 本體 GS '+(ranked.gs??'待核')+(state.gearAttribute?' · '+GEAR_ATTRIBUTES.find(([id])=>id===state.gearAttribute)?.[1]+' '+(ranked.attribute??'無可比數值'):''):undefined;
        const suffix='slot'in entry&&chosen?(state.raidDifficulty!=='all'?(versions.length===1?gearVersionSuffix(chosen):'・'+(chosen.hell5?'地獄Ⅴ':raidGearDifficulty(chosen.difficulty)?.name??'普通副本')):state.stageChapter==='5'&&versions.length===1?'・五章T'+chosen.tier:state.stageChapter==='4'&&versions.length===1?'・四章T'+chosen.tier:state.stageChapter==='3'?equipmentChapterSuffix({itemId:entry.id,tier:8,ilvl:71},!!entry.chapterThree,entry.sources.some(src=>src.chapterThree)):undefined):undefined;
        return <LootResult latestMechanics={displayMechanics} key={entry.id} entry={entry} rules={catalog.lapRules} lap={state.lap} compact
         onOpen={openDetail} gearPreview={(ranked||filteredVersion||!versions.length&&observedVersions.length>0)&&chosen?gearVersionKey(chosen):undefined} source={selectedObservation?.sourceLabel??sourceLine(entry)} rankingText={rankingText}
         tier={'slot'in entry?[filteredVersion&&versions.length?formatEquipmentTiers(versions)+(state.raidDifficulty!=='all'?'・'+(chosen?.hell5?'地獄Ⅴ':raidGearDifficulty(chosen?.difficulty)?.name??'普通'):''):(!versions.length&&observedVersions.length?'':equipmentTier(entry,stages).status==='unknown'?'':equipmentTier(entry,stages).text),formatEquipmentTiers(observedVersions)].filter(Boolean).join(' · '):undefined}
         nameSuffix={suffix}
         affixOptions={'slot'in entry?(ranked&&chosen?[chosen].filter(v=>!v.hell5):state.raidDifficulty!=='all'?versions.filter(v=>!v.hell5):versions.filter(v=>!v.raid)):undefined}
         effect={'slot'in entry?(selectedObservation?.difficultyAffix??(state.raidDifficulty!=='all'&&chosen&&!chosen.hell5&&versions.length===1?[...equipmentBaseStats(entry,chosen),...fixedEquipmentEffects(entry,chosen).slice(0,entry.bonuses.length)].slice(0,3).join(' · '):matchedEffect(entry,state.query,state.attr)||undefined)):undefined}/>;
        });
        return group.entries.length>1?<details className="equipment-name-group" key={group.key+'|'+state.query} open={!!state.query.trim()||gearRankingActive}>
         <summary aria-label={'同名裝備 '+group.name+'，'+group.entries.length+' 筆'}><Artwork kind="item" entity={group.entries[0]}/><span className="equipment-group-label"><strong>{group.name}</strong><small>{group.entries.length} 種版本／來源</small></span><ChevronDown size={17} aria-hidden="true"/></summary>
         <div className="equipment-name-entries">{rows}</div>
        </details>:rows[0];
       })}
       {equipGroupPage.remainingGroups>0&&<button type="button" className="load-more" onClick={()=>setVisibleCount(v=>v+40)}>顯示更多（還有 {equipGroupPage.remainingEntries} 件／{equipGroupPage.remainingGroups} 組）</button>}
       {!equip.length&&<div className="search-empty-recovery"><EmptyState>{gearRankingActive&&eligibleEquip.length?'沒有合法版本符合數值門檻；未確認數值未當成零。':hiddenEquipCount>0?'找到的裝備目前沒有核實取得方式，可選擇顯示未確認裝備。':'沒有符合條件的裝備或卡片'}</EmptyState>
        {hiddenEquipCount>0&&<button type="button" className="search-more" onClick={()=>navigate({showUnknown:true})}>顯示未確認裝備</button>}
        <button type="button" className="search-more" onClick={clearSearchFilters}>清除搜尋與篩選</button>
       </div>}
      </div>:renderStages())}
     {state.page==='stages'&&<StageBrowser data={catalog} query={state.query} attr={state.attr} stageType={state.stageType} stageChapter={state.stageChapter} onChapterChange={stageChapter=>navigate({stageChapter,stage:null})} onStageTypeChange={stageType=>navigate({stageType,stage:null})} focusedStage={focusedStage} openDetail={openDetail} source={state.source} gsJob={state.gsJob} lap={state.lap} setLap={lap=>navigate({lap})}/>}
     </>}
     </>}
      {(state.mode==='list'||cardPage&&state.mode==='gs')&&searchActive&&otherResults.length>0&&<details className="search-extra">
       <summary className="search-subtitle">其他{state.page==='items'?'卡片':'裝備'}結果（{otherResults.length}）</summary>
       <div className="cards-list">{otherResults.slice(0,40).map(entry=><LootResult latestMechanics={displayMechanics} key={entry.id} entry={entry} rules={catalog.lapRules}
        lap={state.lap} onOpen={openDetail} source={sourceLine(entry)}
        tier={'slot'in entry&&equipmentTier(entry,stages).status!=='unknown'?equipmentTier(entry,stages).text:undefined}
        score={'slot'in entry?undefined:displayCardScore(entry,catalog.lapRules,state.lap,0,state.gsJob,displayMechanics)}/>)}
       {otherResults.length>40&&<button className="load-more" type="button" onClick={()=>navigate({page:state.page==='items'?'cards':'items',mode:'list',slot:'all',job:'all'},true)}>查看更多{state.page==='items'?'卡片':'裝備'}</button>}</div>
      </details>}
    </>}
    </>}
   </section>
  </main>
  <SiteFooter publicMode={PUBLIC_MODE}/>
  {modalDetail&&catalog&&<div className="sheet-backdrop" onMouseDown={e=>{if(e.target===e.currentTarget)closeDetail()}}>
   <section className={isCardDetail(modalDetail)?'sheet card-sheet':'sheet'} role="dialog" aria-modal="true" aria-label="詳細資訊"><div className="sheet-grab"/>
    <div className="sheet-head"><button className="back-button" onClick={backFromDetail}><ArrowLeft size={19}/>返回</button>{!selectedCard&&<FeedbackLink href={feedbackUrl(location.href)}>回報資料</FeedbackLink>}<button ref={detailCloseRef} className="icon-button" aria-label="關閉" onClick={closeDetail}><X size={19}/></button></div>
    <div className="sheet-body">
     {selectedItem&&<EquipmentDetail key={selectedItem.id} latestMechanics={privateDisplay?latestMechanics??undefined:undefined} latestSets={latestSets} item={selectedItem} sameName={[...items.values()].filter(x=>isEncyclopediaEquipment(x)&&x.slot===selectedItem.slot&&x.name.normalize('NFKC').trim()===selectedItem.name.normalize('NFKC').trim()).map(x=>({item:x,label:sourceLine(x)}))} rules={catalog.lapRules} lap={state.lap} tierFilter={state.page==='items'?state.tier:'all'} raidDifficulty={state.raidDifficulty} gearPreview={state.gearPreview} favoritesState={favoritesState} favoriteNotice={favoriteNotice} onFavorite={toggleFavorite} onGearHandoff={candidate=>{setGearHandoff(candidate);navigate({page:'card-loadout',detail:null},true);}} onGearPreview={gearPreview=>navigate({gearPreview},false,true)} stages={stages} monsters={monsters} openDetail={openDetail}/>}
     {selectedCard&&renderCardDetail(selectedCard)}
     {selectedMonster&&<MonsterDetail latestMechanics={displayMechanics} monster={selectedMonster} data={catalog} lap={state.lap} gsJob={state.gsJob} stages={stages} openDetail={openDetail}/>}
      {!selectedItem&&!selectedCard&&!selectedMonster&&<EmptyState>找不到這筆資料</EmptyState>}
    </div>
   </section>
  </div>}
 </>;
}
function LootResult({latestMechanics,entry,rules,lap,plus=0,source,tier,effect,score,nameSuffix,gearPreview,affixOptions,rankingText,compact=false,onOpen}:{
 latestMechanics?:ReleaseBundle;entry:GameEntry;rules:LapRules;lap:number;plus?:number;source?:string;tier?:string;effect?:string;score?:number|null;nameSuffix?:string;gearPreview?:string;affixOptions?:readonly GearTierOption[];rankingText?:string;compact?:boolean;
 onOpen:(kind:'item'|'card',id:number,plus?:number,gearPreview?:string)=>void;
}){
 const item='slot'in entry?entry:null;
 const card='slot'in entry?null:entry;
 // 固定詞綴另以膠囊顯示；灰字不重複列出同一個屬性名。
 const affixes=item?fixedAffixes(item,affixOptions):[];
 const affixNames=new Set(affixes.map(affix=>affix.name));
 const itemLine=item?(effect&&!affixNames.has(effect.replace(/ [+-][\d.]+.*$/,''))?effect:equipmentOtherEffects(item).slice(0,3).join(' · ')||(affixes.length?'':'無固定附加屬性')):'';
 return <button type="button" className={'result-card loot-result'+(card?' card-with-gs':'')+(compact?' loot-result-compact':'')} onClick={()=>onOpen(item?'item':'card',entry.id,plus,gearPreview)}>
  <Artwork kind={item?'item':'card'} entity={entry}/>
  <span className="result-main"><strong>{card?cardName(card,rules,lap)+(plus?'+'+plus:''):entry.name+(nameSuffix||'')}{plus>0&&<small className="plus-tag"> 試算</small>}</strong>
   <span className="result-sub"><span>{item?weaponLabel(item)||SLOTS[item.slot]||item.slot:cardSlot(card!)}{tier?' · '+tier:''}</span>
    {card?<span>{effect||displayCardEffects(card,rules,lap,plus,latestMechanics).join(' · ')}</span>:itemLine&&<span>{itemLine}</span>}</span>
   {affixes.length>0&&<span className="fixed-affixes" aria-label="固定詞綴">{affixes.map(affix=><span key={affix.key} className="fixed-affix" title="固定詞綴">★ {affix.name}{affix.value&&' '+affix.value}</span>)}</span>}
   {rankingText&&<small className="result-place" style={{overflowWrap:'anywhere'}}>{rankingText}</small>}
   {source&&<small className="result-place">{source}</small>}
   {card&&<CardVersionPrice card={card} rules={rules} lap={lap} plus={plus}/>}
  </span>
  {card?<CardGsBadge score={score??null}/>:<ChevronRight className="list-arrow" size={18}/>}
 </button>;
}
function FeedbackLink({href,children}:{href?:string;children:React.ReactNode}){
 if(!href)return null;
 return <a className="feedback-link" href={href} target="_blank" rel="noopener noreferrer">
  <MessageSquarePlus size={16} aria-hidden="true"/>{children}
 </a>;
}
function RaidBrowser({latestMechanics,selected,items,cards,page,view,data,onChange,onSelect,openDetail}:{latestMechanics?:ReleaseBundle;
 selected:string|null;items:Map<number,Equipment>;cards:Map<number,Card>;page:Page;view:View;data:Catalog;
 onChange:(patch:Partial<View>,replace?:boolean)=>void;onSelect:(id:string)=>void;openDetail:(kind:Kind,id:number)=>void;
}){
 const [kind,setKind]=useState<'all'|'item'|'card'>(page==='cards'?'card':page==='items'?'item':'all');
 const [showAllGear,setShowAllGear]=useState(false);
 const [gearOpenManual,setGearOpenManual]=useState<boolean|null>(null);
 const rulesRef=useRef<HTMLDetailsElement>(null);
 useEffect(()=>{
  if(new URLSearchParams(location.search).get('rules')!=='1'||!rulesRef.current)return;
  rulesRef.current.open=true;
  rulesRef.current.scrollIntoView({block:'start'});
 },[]);
 const embedded=page==='cards';
 const jobNames=new Map(data.lapRules.jobs.map(job=>[job.id,job.name]));
 const selectedSlot=kind!=='card'?normalizeEquipmentSlot(view.slot,view.job,data.items):view.slot;
 const changeKind=(value:typeof kind)=>{
  setKind(value);
  setGearOpenManual(null);
  onChange({slot:'all',...(value==='card'?{job:'all'}:{})});
 };
 const terms=view.query.trim().toLocaleLowerCase();
 const searchMentionsHard=/惡夢|地獄|Ⅱ|Ⅲ|Ⅳ/.test(view.query);
 const effectiveDiff=view.raidDifficulty==='every'?'all':view.raidDifficulty!=='all'?view.raidDifficulty:searchMentionsHard?'all':'0';
 const chooseDiff=(next:string)=>{
  if(next==='all')onChange({raidDifficulty:'every'});
  else onChange({raidDifficulty:next});
 };
 useEffect(()=>{setShowAllGear(false);},[selected]);
 const results=raids.map(raid=>{
  const matchesTitle=[raid.name,raid.boss,'T'+raid.tier].some(value=>value.toLocaleLowerCase().includes(terms));
  const raidGearIds=import.meta.env.VITE_JERRY_PRIVATE_SITE==='1'?[...new Set([...raid.gear,...data.items.filter(item=>item.sources.some(src=>src.raidId===raid.id&&!src.hell5)).map(item=>item.id)])]:raid.gear;
  const baseGear=kind==='card'?[]:raidGearIds.map(id=>items.get(id)!).filter(item=>
   equipmentUsableBy(item,view.job)&&
   (view.tier==='all'||view.tier===String(raid.tier))&&entryMatches(item,matchesTitle?'':view.query,view.attr));
  const gear=baseGear.filter(item=>equipmentMatchesSlot(item,selectedSlot)&&(!latestMechanics||effectiveDiff!=='6'||currentGearVersions(item,new Map(data.stages.map(s=>[s.id,s])),latestMechanics,undefined,src=>src.raidId===raid.id,'6').some(v=>!v.hell5Exclusive)));
  const lootCards=kind==='item'?[]:RAID_DIFFICULTIES.filter(d=>effectiveDiff==='all'||effectiveDiff===String(d.id))
   .flatMap(({id:difficulty})=>raid.cards.map(id=>cards.get(raidCardId(id,data.lapRules,difficulty))))
   .filter((card):card is Card=>!!card&&(kind==='all'||view.slot==='all'||card.equipSlot===view.slot)&&entryMatches(card,matchesTitle?'':view.query,view.attr,latestMechanics));
  return {raid,baseGear,gear,lootCards};
 }).filter(result=>result.baseGear.length||result.lootCards.length);
 const selectedMissing=!!selected&&selected!=='all'&&!results.some(entry=>entry.raid.id===selected);
 const result=results.find(entry=>entry.raid.id===selected)||results[0];
 const {raid,baseGear,gear,lootCards}=result??{raid:raids[0],baseGear:[],gear:[],lootCards:[]};
 const activeDiffNum=effectiveDiff==='all'?0:Number(effectiveDiff);
 const gearOption:GearTierOption={tier:raid.tier,raid:true,...(latestMechanics&&effectiveDiff==='6'?{difficulty:6,hell5:true as const}:activeDiffNum>0?{difficulty:Number(raidRollDifficulty(effectiveDiff))}:{})};
 const gearNarrowed=!!terms||view.slot!=='all'||view.job!=='all'||view.tier!=='all'||view.attr!=='all';
 const explicitGearFilter=!!terms||view.slot!=='all'||view.tier!=='all'||view.attr!=='all';
 const filtered=view.raidDifficulty!=='all'||gearNarrowed;
 const gearOpen=gearOpenManual??(kind==='item'||explicitGearFilter);
 const initialGearLimit=16;
 const visibleGear=gearNarrowed||showAllGear?gear:gear.slice(0,initialGearLimit);
 const filterOptions=kind==='all'?null:kind==='item'?<EquipmentSlotSelect label="副本裝備部位" items={data.items} job={view.job} value={selectedSlot} onChange={slot=>onChange({slot})}/>:<CatalogSelect label="副本卡片部位" value={view.slot} options={[['all','全部部位'],...Object.entries(CARD_SLOTS)]} onChange={slot=>onChange({slot})}/>;
 const openRules=()=>{
  if(!rulesRef.current)return;
  rulesRef.current.open=true;
  rulesRef.current.scrollIntoView({behavior:'smooth',block:'start'});
 };
 const cardsSection=lootCards.length>0&&<section className="raid-loot-section" aria-label="副本卡片">
  <div className="raid-section-head">
   <h3>副本卡片（{lootCards.length} 張）</h3>
   <GsClassPicker rules={data.lapRules} gsJob={view.gsJob} onChange={gsJob=>onChange({gsJob})}/>
  </div>
  <div className="raid-pool raid-pool-cards">{lootCards.map(card=><LootResult latestMechanics={latestMechanics} key={card.id} entry={card} rules={data.lapRules} lap={view.lap}
   source={raid.name} effect={latestMechanics?displayCardEffects(card,data.lapRules,view.lap,0,latestMechanics).join(' · '):undefined} score={displayCardScore(card,data.lapRules,view.lap,0,view.gsJob,latestMechanics)} onOpen={openDetail}/>)}</div>
  <p className="raid-detail-meta">難度決定掉落的卡片版本。惡夢以上精英／中王卡於通關後擲骰；通關對應難度後也可用遠征勳章兌換。</p>
 </section>;
 const hellGear=kind==='card'||!(effectiveDiff==='all'||effectiveDiff==='6')?[]:data.items.filter(item=>item.sources.some(src=>src.raidId===raid.id&&src.hell5===true)&&equipmentUsableBy(item,view.job)&&equipmentMatchesSlot(item,selectedSlot)&&(view.tier==='all'||view.tier==='10')&&entryMatches(item,view.query,view.attr));
 const hellSection=hellGear.length>0&&<section className="raid-loot-section" aria-label="地獄Ⅴ專屬套裝"><h3>地獄Ⅴ專屬套裝（{hellGear.length} 件）</h3><div className="raid-pool raid-gear-pool">{hellGear.map(item=><LootResult key={item.id} entry={item} rules={data.lapRules} lap={view.lap} gearPreview="raid:10:6" source="地獄Ⅴ首領／兌換" onOpen={openDetail}/>)}</div></section>;
 const gearSection=kind!=='card'&&gear.length>0&&<section className={'raid-gear-disclosure'+(gearOpen?' is-open':'')} aria-label="擲骰裝備">
  <button type="button" className="raid-gear-summary" aria-expanded={gearOpen} aria-controls={gearOpen?'raid-gear-'+raid.id:undefined} onClick={()=>setGearOpenManual(!gearOpen)}>
   <span className="raid-gear-summary-main">
    <strong>{gearVersionLabel(gearOption)} {gearOption.hell5?"王掉落裝備":"擲骰裝備"}</strong>
    <span className="raid-gear-summary-badge">{gear.length} 件{view.job!=='all'?' · '+equipmentJobLabel(view.job):''}</span>
   </span>
   <span className="raid-gear-summary-hint">{gearOpen?'收合':'展開篩選'}<ChevronDown size={16} aria-hidden="true"/></span>
  </button>
  {gearOpen&&<div id={'raid-gear-'+raid.id} className="raid-gear-body">
   <p className="raid-detail-meta">王約每 10 人掉 {raid.gearPer10} 件（無條件進位），精英另計，單品掉落機率未公開。{effectiveDiff==='all'?'目前預覽普通版，點上方難度可查看各難度裝備版本。':gearOption.hell5?'此處列副本一般裝備的地獄Ⅴ參考版本；擲骰仍沿用地獄Ⅳ，不代表每件都有實測掉落。':activeDiffNum>0?'只列此難度的擲骰版本；首通、兌換及場內小怪裝備沒有難度。':'首通、兌換及場內小怪裝備沒有難度。'}</p>
   <div className="raid-gear-local-filters">
    {kind!=='item'&&<EquipmentJobPicker label="副本職業" value={view.job} compact onChange={job=>onChange({job,slot:normalizeEquipmentSlot(selectedSlot,job,data.items)})}/>}
    <EquipmentSlotPills items={baseGear} value={selectedSlot} onChange={slot=>onChange({slot})} label="副本裝備部位快篩"/>
   </div>
   {gear.length>0?<>
    <div className="raid-pool raid-gear-pool">{visibleGear.map(item=><LootResult key={item.id} entry={item} rules={data.lapRules} lap={view.lap} compact gearPreview={gearVersionKey(gearOption)} effect={gearOption.hell5?'整件 ×1.65；實際裝備數值以遊戲為準':[...equipmentBaseStats(item,gearOption),...fixedEquipmentEffects(item,gearOption)].slice(0,3).join(' · ')||undefined}
     source={item.jobs.length?item.jobs.map(id=>jobNames.get(id)||id).join('／'):'全職業'} onOpen={openDetail}/>)}</div>
    {gear.length>visibleGear.length&&<button type="button" className="load-more raid-gear-more" onClick={()=>setShowAllGear(true)}>顯示全部 {gear.length} 件裝備（還有 {gear.length-visibleGear.length} 件）</button>}
    {showAllGear&&!gearNarrowed&&gear.length>initialGearLimit&&<button type="button" className="search-more raid-gear-collapse" onClick={()=>setShowAllGear(false)}>收合裝備清單</button>}
   </>:<div className="raid-gear-empty">
    <p>目前職業／部位條件在此副本沒有符合的擲骰裝備。</p>
    <button type="button" className="search-more" onClick={()=>{pauseAutoEquipmentJob();onChange({slot:'all',job:'all'})}}>重設裝備篩選</button>
   </div>}
  </div>}
 </section>;
 return <section className={'raid-browser'+(embedded?' raid-browser-embedded':'')} aria-label="團隊遠征副本">
  {page!=='stages'&&<button type="button" className="search-more raid-return" onClick={()=>onChange({mode:'list',raid:null,raidDifficulty:view.raidDifficulty==='every'?'all':view.raidDifficulty,...(page==='cards'?{source:'all'}:{})})}>返回依{page==='cards'?'卡片':'裝備'}看</button>}
  <div className="raid-toolbar">
   <div className="raid-toolbar-primary">
    <div className="search-field"><Search size={20} aria-hidden="true"/><input aria-label="搜尋副本掉落" placeholder="搜尋副本、首領、掉落名稱或屬性" value={view.query} onChange={event=>onChange({query:event.target.value},true)}/>{view.query&&<button type="button" className="search-clear" aria-label="清除副本搜尋" onClick={()=>onChange({query:''},true)}><X size={18}/></button>}</div>
    {page==='stages'&&<div className="segment raid-kind-tabs" role="group" aria-label="掉落類型">
     <button type="button" className={kind==='all'?'on':''} aria-pressed={kind==='all'} onClick={()=>changeKind('all')}>全部掉落</button>
     <button type="button" className={kind==='item'?'on':''} aria-pressed={kind==='item'} onClick={()=>changeKind('item')}>裝備</button>
     <button type="button" className={kind==='card'?'on':''} aria-pressed={kind==='card'} onClick={()=>changeKind('card')}>卡片</button>
    </div>}
    <button type="button" className="search-more raid-rules-jump" onClick={openRules}>規則與王血</button>
   </div>
   <div className="stage-controls raid-controls">
    {kind==='item'&&<EquipmentJobPicker label="副本職業" value={view.job} compact onChange={job=>onChange({job,slot:normalizeEquipmentSlot(selectedSlot,job,data.items)})}/>}
    {filterOptions}
    {kind!=='card'&&<CatalogSelect label="裝備等級" name="副本裝備等級" value={view.tier} options={TIER_FILTER_OPTIONS} onChange={tier=>onChange({tier})}/>}
    <CatalogSelect label="屬性" value={view.attr} options={[['all','全部屬性']]} groups={ATTRIBUTE_GROUPS} onChange={attr=>onChange({attr})}/>
    {filtered&&<button type="button" className="search-more" onClick={()=>{if(view.job!=='all')pauseAutoEquipmentJob();onChange({query:'',slot:'all',job:'all',tier:'all',attr:'all',raidDifficulty:'all'})}}>清除篩選</button>}
   </div>
   <div className="raid-diff-bar" role="group" aria-label="副本難度">
    <span className="raid-diff-label">難度</span>
    <div className="raid-diff-chips">
     {RAID_DIFFICULTIES.map(d=><button type="button" key={d.id} className={'chip'+(effectiveDiff===String(d.id)?' selected':'')} aria-pressed={effectiveDiff===String(d.id)} onClick={()=>chooseDiff(String(d.id))}>{d.name}</button>)}
     <button type="button" className={'chip'+(effectiveDiff==='all'?' selected':'')} aria-pressed={effectiveDiff==='all'} onClick={()=>chooseDiff('all')}>全部</button>
    </div>
   </div>
  </div>
  {results.length>0&&<div className="raid-mobile-strip" role="group" aria-label="快速切換副本">
   {results.map(({raid:entry})=><button type="button" key={entry.id} className={'chip raid-strip-chip'+(entry.id===result?.raid.id?' selected':'')} aria-pressed={entry.id===result?.raid.id} onClick={()=>onSelect(entry.id)}>
    <span>{entry.name}</span><small>T{entry.tier}</small>
   </button>)}
  </div>}
  {!result?<EmptyState>沒有符合條件的副本掉落</EmptyState>:<div className="raid-workbench">
   {!embedded&&<div className="raid-chooser" role="group" aria-label="選擇副本">
    {results.map(({raid:entry,gear:entryGear,lootCards:entryCards})=><button type="button" key={entry.id} className="raid-choice" aria-pressed={entry.id===result.raid.id} onClick={()=>onSelect(entry.id)}>
     <StageArtwork name={entry.name} path={'maps/'+entry.map+'/minimap.png'}/>
     <span className="raid-choice-copy">
      <span className="raid-choice-title"><strong>{entry.name}</strong><span className="raid-tier-pill">T{entry.tier}</span></span>
      <small>GS {entry.gs.toLocaleString('zh-TW')} · {raidFeeText(entry.entryFee.announced)} · {entry.minutes} 分 · 首領 {entry.boss}</small>
      <TraitChips traits={entry.traits}/>
      <span className="raid-choice-loot">{entry.cards.map(id=>cards.get(raidCardId(id,data.lapRules,RAID_DIFFICULTIES[0].id))).filter((card):card is Card=>!!card).map(card=><span key={card.id} className="raid-tag raid-tag-card">{card.name}</span>)}</span>
      {filtered&&<small className="raid-choice-match">{[entryGear.length?entryGear.length+' 件裝備':'',entryCards.length?entryCards.length+' 張卡片':''].filter(Boolean).join(' · ')}</small>}
     </span>
    </button>)}
   </div>}
   <article className="raid-details" key={raid.id}>
    {selectedMissing&&<p className="raid-detail-meta">目前篩選未包含原選副本，已切換至「{raid.name}」。</p>}
    <header className="raid-detail-head">
     <h2>{raid.name}</h2>
     <FeedbackLink href={feedbackUrl(location.origin+location.pathname+raidUrl(raid.id))}>回報資料</FeedbackLink>
    </header>
    {raid.recommendedRoles.length>0&&<p className="raid-roles-hint">建議組成：{raid.recommendedRoles.map(({label,percent,min})=>label+(percent?' ≥'+percent+'%':'')+(min?' ≥'+min+' 位':'')).join('、')}</p>}
    <div className="raid-detail-mobile-summary">
     <p className="raid-detail-meta">首領 {raid.boss} · T{raid.tier} · GS {raid.gs.toLocaleString('zh-TW')} · 入場費 {raidFeeText(raid.entryFee.announced)} · <span className="raid-nowrap">{raid.minutes} 分</span></p>
     <TraitChips traits={raid.traits}/>
    </div>
    {!raid.entryFee.verified&&<RaidEntryFee fee={raid.entryFee}/>}
    {kind==='item'?<>{gearSection}{hellSection}{cardsSection}</>:<>{cardsSection}{gearSection}{hellSection}</>}
    <div className="raid-secondary-group">
     <RaidDifficultyRules hard={raid.hard}/>
     <details className="stage-lap-note"><summary>關卡流程（{raid.zones.length} 區）</summary>
      <ol>{raid.zones.map(zone=><li key={zone}>{zone}</li>)}</ol>
     </details>
     <details className="stage-lap-note"><summary>通關材料與首通獎勵</summary>
      <p>通關另有遠征勳章{raids.indexOf(raid)>=3?'及遠征刻印':''}。材料預覽：</p>
      <ul>{raid.materials.map(material=><li key={material}>{material}</li>)}</ul>
      <p className="raid-detail-meta">小數沿用遊戲預覽的顯示方式，單場實際數量以結算為準。</p>
      <p><strong>首通</strong>　{raid.firstClear}</p>
     </details>
    </div>
   </article>
  </div>}
  <RaidRulesDrawer detailsRef={rulesRef}/>
 </section>;
}
function StageBrowser({latestMechanics,data,query,attr,stageType,onStageTypeChange,stageChapter,onChapterChange,focusedStage,openDetail,gsJob,lap,setLap,slot='all',job='all',tierFilter='all',source='all',showUnknown=false,initialKind='all',onGearChange}:{
 latestMechanics?:ReleaseBundle;data:Catalog;query:string;attr:string;stageType:StageType;onStageTypeChange:(value:StageType)=>void;stageChapter:StageChapter;onChapterChange:(value:StageChapter)=>void;gsJob:string;lap:number;setLap:(lap:number)=>void;focusedStage:string|null;
 openDetail:(kind:Kind,id:string|number)=>void;slot?:string;job?:string;tierFilter?:string;source?:string;showUnknown?:boolean;initialKind?:'all'|'item'|'card';onGearChange?:(slot:string,job:string)=>void;
}){
 const [expanded,setExpanded]=useState<Set<string>>(()=>new Set());
 const [expandedQuick,setExpandedQuick]=useState<Set<string>>(()=>new Set());
 const [expandedNotes,setExpandedNotes]=useState<Set<string>>(()=>new Set());
 const toggleQuick=(id:string)=>setExpandedQuick(previous=>{const next=new Set(previous);if(next.has(id))next.delete(id);else next.add(id);return next});
 const toggleNote=(id:string)=>setExpandedNotes(previous=>{const next=new Set(previous);if(next.has(id))next.delete(id);else next.add(id);return next});
 const [kind,setKind]=useState(initialKind);
 const [localSlot,setLocalSlot]=useState(initialKind==='card'?'all':slot);
 const [localCardSlot,setLocalCardSlot]=useState(initialKind==='card'?slot:'all');
 const [localJob,setLocalJob]=useState(job);
 const [localAttr,setLocalAttr]=useState('all');
 const effectiveSlot=useMemo(()=>normalizeEquipmentSlot(localSlot,localJob,data.items),[localSlot,localJob,data]);
 const changeGear=(nextSlot:string,nextJob:string)=>{setLocalSlot(nextSlot);setLocalJob(nextJob);onGearChange?.(nextSlot,nextJob)};
 const monsterMap=useMemo(()=>new Map(data.monsters.map(m=>[m.id,m])),[data]);
 const stageMap=useMemo(()=>new Map(data.stages.map(stage=>[stage.id,stage])),[data]);
 useEffect(()=>{
  if(!focusedStage)return;
  setExpanded(prev=>new Set([...prev,focusedStage]));
  const frame=requestAnimationFrame(()=>scrollStageHeading(document.getElementById('stage-heading-'+focusedStage)));
  return ()=>cancelAnimationFrame(frame);
 },[focusedStage]);
 useEffect(()=>{if(initialKind==='card')setLocalCardSlot(slot);else{setLocalSlot(slot);setLocalJob(job)}},[slot,job,initialKind]);
 const eligible=(row:ReturnType<typeof stageRows>[number],stageId:string,dropQuery:string)=>{
   if(kind!=='all'&&row.kind!==kind)return false;
   if(!matchesBd1New(source,row.kind,row.item.id))return false;
   if(row.source.verificationState!=='official'&&!showUnknown)return false;
   if(!matchesSource(row.source,source,stageMap,stageId))return false;
   if(!entryMatches(row.item,dropQuery,attr,latestMechanics)||!entryMatches(row.item,'',localAttr,latestMechanics))return false;
  if(row.kind==='item'){
   const item=row.item as Equipment;
   const stage=stageMap.get(stageId);
   const tierOk=tierFilter==='all'||(tierFilter!=='unknown'&&!!stage&&stageEquipmentTiers(stage,lap).includes(Number(tierFilter)));
   return tierOk&&(showUnknown||hasConfirmedAcquisition(item))&&equipmentMatchesSlot(item,effectiveSlot)&&equipmentUsableBy(item,localJob);
  }
  if(kind==='card')return localCardSlot==='all'||(row.item as Card).equipSlot===localCardSlot;
  return (effectiveSlot==='all'||(row.item as Card).equipSlot===effectiveSlot)&&localJob==='all';
 };
 const terms=query.trim().toLocaleLowerCase().split(/\s+/).filter(Boolean);
 const rowsByStage=new Map<string,ReturnType<typeof stageRows>>();
 const chapterGroups=stageChapterGroups(data.stages,stageChapter,stage=>{
  if(!matchesStageType(stage,stageType))return false;
  if(!terms.length&&(tierFilter==='all'||kind==='card'))return true;
  const names=initialKind==='all'
   ?[stage.name,...[...stage.normalMonsterIds,...stage.bossMonsterIds].map(id=>monsterMap.get(id)?.name||'')]
   :[];
  const matchesName=names.some(name=>terms.every(term=>name.toLocaleLowerCase().includes(term)));
  const rows=stageRows(data,stage.id).filter(row=>eligible(row,stage.id,matchesName?'':query));
  rowsByStage.set(stage.id,rows);
  return ((tierFilter==='all'||kind==='card')&&matchesName)||rows.length>0||stage.id===focusedStage;
 });
 const visible=chapterGroups.flatMap(group=>group.stages);
 const singleSearchResult=terms.length&&visible.length===1?visible[0].id:null;
 useEffect(()=>{
  if(singleSearchResult)setExpanded(previous=>new Set([...previous,singleSearchResult]));
 },[singleSearchResult]);
 return <div className="stage-accordion" aria-label="可收合關卡掉落">
  <div className="stage-filters"><div className="stage-chapter-picker" role="group" aria-label="選擇章節">
   <span className="filter-label">章節</span>
   <div className="chips">{([['all','全部章節'],['1','第一章'],['2','第二章'],['3','第三章'],['4','第四章'],['5','第五章'],['60','無際篇章']] as [StageChapter,string][]).map(([value,label])=>
    <Chip key={value} active={stageChapter===value} onClick={()=>onChapterChange(value)}>{label}<span className="stage-chip-count">（{value==='all'?data.stages.length:data.stages.filter(stage=>String(stage.chapter)===value).length}）</span></Chip>)}</div>
  </div>
  <details className="stage-secondary">
   <summary><strong>關卡類別與週目</strong><small>{STAGE_TYPES.find(([id])=>id===stageType)?.[1]} · {data.lapRules.labels[lap-1]}</small></summary>
   <div className="stage-secondary-options">
    <div className="stage-type-picker" role="group" aria-label="關卡類別">
     <span className="filter-label">關卡類別</span>
     <div className="chips">{STAGE_TYPES.map(([value,label])=><Chip key={value} active={stageType===value} onClick={()=>onStageTypeChange(value)}>{label}</Chip>)}</div>
    </div>
    <LapPicker rules={data.lapRules} lap={lap} setLap={setLap}/>
   </div>
  </details></div>
  <div className="stage-view-toolbar"><span className="search-hint" role="status">目前顯示 {visible.length} 個關卡</span>{visible.length>0&&<div className="stage-expansion-actions"><button type="button" className="search-more" onClick={()=>setExpanded(new Set(visible.map(s=>s.id)))}>全部展開</button><button type="button" className="search-more" onClick={()=>{setExpanded(new Set());setExpandedQuick(new Set());setExpandedNotes(new Set());}}>全部收合</button></div>}</div>
  {stageChapter==='60'&&<BoundlessSummary/>}
  {chapterGroups.map(group=><section className="stage-chapter-section" aria-label={stageChapterLabels[group.chapter]+'關卡'} key={group.chapter}>
   <div className="stage-chapter-heading"><h2>{stageChapterLabels[group.chapter]}</h2><span>{group.stages.length} 個關卡</span><small>{group.chapter===60?'六週目皆為 T10（首領／小王可升級「・T10・無際」）':group.chapter===5?'Lv 97–99 · 六週目皆為 T10（可升級 T10・第五章）':group.chapter===4?'Lv 96–99 · 四至六週目 T10':group.chapter===3?'Lv 95–99 · 六週目皆為 T8':group.chapter===2?'Lv 71–99 · 裝備 Tier 依週目 T6–T8':'依已核對的關卡與週目資料'}</small></div>
   {group.stages.map(stage=>{
   const rows=rowsByStage.get(stage.id)??stageRows(data,stage.id).filter(row=>eligible(row,stage.id,query));
   const opened=expanded.has(stage.id);
   return <section className="stage-entry" key={stage.id}>
    <button type="button" className="stage-heading" id={'stage-heading-'+stage.id} aria-expanded={opened} aria-controls={opened?'stage-'+stage.id:undefined} onClick={()=>setExpanded(previous=>{const next=new Set(previous);if(next.has(stage.id))next.delete(stage.id);else next.add(stage.id);return next})}>
     <StageArtwork name={stage.name} path={stage.image?.officialPath}/>
     <span className="result-main"><strong>{stage.name}</strong><small>{stageLapInfo(stage,lap)?(stage.chapter===4?chapter4GearTierText(stage,lap,'all'):stageTierLabel(stage,lap))+' · GS '+stageLapInfo(stage,lap)!.gs+' · ':stageTierLabel(stage,lap)+' · '}Lv {stage.levels}{stage.season?' · 活動':stage.story?' · 劇情':''}{stage.chapter===4&&stage.planned?' · 開放待確認':''} · {rows.filter(r=>r.source.verificationState==='official').length} 筆掉落{rows.some(r=>r.source.verificationState!=='official')?' · '+rows.filter(r=>r.source.verificationState!=='official').length+' 筆待核關聯':''}</small></span>
     <ChevronDown size={20} style={{transform:opened?'rotate(180deg)':undefined}}/>
    </button>
    {stage.chapter===60&&<BoundlessStageQuickNote stageId={stage.id} stageOpen={opened} panelOpen={expandedQuick.has(stage.id)} onTogglePanel={()=>toggleQuick(stage.id)}/>}
    {opened&&<div id={'stage-'+stage.id} className="stage-body">
     <details className="stage-notes"><summary>關卡說明<small>{stageLapInfo(stage,lap)?['掉落與門檻',stage.lapHp&&'怪物倍率',stage.runLengthSeconds!==undefined&&'時間',stage.unlockAfterStageId&&'前置條件',(isChapter4FestivalStage(stage.id)||isChapter5Festival(stage.id))&&'活動流程'].filter(Boolean).join('・'):'此週目無遠征設定'}</small></summary>
     <p className="stage-lap-note">{stageLapInfo(stage,lap)?'第'+lap+'週目：'+stageTierLabel(stage,lap)+(stage.chapter===1?data.lapRules.suffix[lap-1]:'')+' 裝備'+(isChapter4FestivalStage(stage.id)||isChapter5Festival(stage.id)?'；MVP 與闖入 Boss 掉落'+data.lapRules.suffix[lap-1]+'專屬節慶卡（伺服器擲骰寄信箱），通關另累積節慶點數至節慶司儀抽獎':'、'+data.lapRules.suffix[lap-1]+'卡片')+'。GS '+stageLapInfo(stage,lap)!.gs+' 為入場門檻；實際裝備品質、詞綴與精煉仍為隨機。':'此關卡沒有該週目的遠征設定，不能將下列掉落當作該週目可取得。'}</p>
     {stage.lapHp&&stage.lapDamage&&<p className="stage-lap-note">怪物 HP ×{stage.lapHp[lap-1]} · 傷害 ×{stage.lapDamage[lap-1]}</p>}
     {stage.chapter===4&&<p className="stage-lap-note">{chapter4LapLootText(lap,stage.id)}{!isChapter4FestivalStage(stage.id)&&lap>=5?' '+CHAPTER4_ENHANCED_TEXT:''} 客戶端未登錄固定通關裝備。</p>}
     {stage.chapter===5&&<p className="stage-lap-note">{isChapter5Festival(stage.id)?CHAPTER5_FESTIVAL_T10_TEXT:chapter5LapLootText(lap,stage.id)} 客戶端未登錄固定通關裝備。</p>}
     {stage.chapter===5&&chapter5StageMechanics(stage.id).map((line,idx)=><p className="stage-lap-note" key={idx}>{line}</p>)}
     {thornsStageNote(stage.id)&&<p className="stage-lap-note"><strong>反傷小王（V0.28.2）</strong>：{thornsStageNote(stage.id)}</p>}
     {stage.runLengthSeconds!==undefined&&<p className="stage-lap-note">局內設定時間：{Math.floor(stage.runLengthSeconds/60)} 分 {stage.runLengthSeconds%60} 秒。{stage.unlockAfterStageId&&<>前置條件：{stage.id==='c5_sograt'&&lap>1?'通過第五章上一週目的「次元裂縫・魔王甦醒」（組隊時每位隊員皆須解鎖）':stage.id==='c5_sograt'?'通過第四章六週目「'+(stageMap.get(stage.unlockAfterStageId)?.name??stage.unlockAfterStageId)+'」且戰力達 13,000 以上（組隊時每位隊員皆須解鎖第五章）':isChapter4FestivalStage(stage.id)?'與第四章最後一關（'+(stageMap.get('c4_biolab3')?.name??'生體工學研究所・最深處')+'）相同：擊敗同週目 '+(stageMap.get(stage.unlockAfterStageId)?.name??stage.unlockAfterStageId)+' 的 MVP（冬至與新年不互鎖）':isChapter5Festival(stage.id)?'可打的週目與第五章最後一關相同（兩個節慶關卡不互鎖）':'擊敗 '+(stageMap.get(stage.unlockAfterStageId)?.name??stage.unlockAfterStageId)+' 的 MVP'}。</>}</p>}
     {stage.duoBossIds&&<p className="stage-lap-note"><strong>雙頭目・{stage.duoName}</strong>：{stage.duoBossIds.map(id=>monsterMap.get(id)?.name??id).join(' ＋ ')} 同時登場。</p>}
     <FestivalNotes id={stage.id}/>
     </details>
     {stage.chapter===60&&<BoundlessStageElementNote stageId={stage.id} detailOpen={expandedNotes.has(stage.id)} onToggleDetail={()=>toggleNote(stage.id)}/>}
     <div className="stage-encounters">
      <div className="stage-encounter-group">
       <strong>一般怪物（{stage.normalMonsterIds.length}）</strong>
       <div className="stage-monster-chips">{stage.normalMonsterIds.map(id=><button key={id} type="button" onClick={()=>openDetail('monster',id)}>
        {monsterMap.get(id)?.name||id}
       </button>)}</div>
      </div>
      <div className="stage-encounter-group">
       <strong>Boss（{stage.bossSchedule?.length||stage.bossMonsterIds.length}）{stage.runLengthSeconds!==undefined&&<small className="stage-run-length"> · 局內 {clockText(stage.runLengthSeconds)}</small>}</strong>
       {stage.bossSchedule?.length
        ?<div className="stage-monster-chips stage-boss-schedule">{stage.bossSchedule.map((boss,idx)=><button key={boss.id+'-'+boss.seconds+'-'+idx} type="button" onClick={()=>openDetail('monster',boss.id)}>
          <span className="stage-boss-time">{clockText(boss.seconds)}</span>{' '}{monsterMap.get(boss.id)?.name||boss.id}{boss.intruder?' · 闖入':''}
         </button>)}</div>
        :<div className="stage-monster-chips">{stage.bossMonsterIds.map(id=><button key={id} type="button" onClick={()=>openDetail('monster',id)}>
          {monsterMap.get(id)?.name||id}{stage.intruderBossId===id?' · '+intruderLabel(stage.id):''}
         </button>)}</div>}
      </div>
     </div>
     <div className="search-filter-row">
      {([['all','全部'],['item','裝備'],['card','卡片']] as const).map(([value,label])=><Chip key={value} active={kind===value} onClick={()=>setKind(value)}>{label}</Chip>)}
     </div>
     <div className="stage-controls">
       {kind==='card'?<CatalogSelect label="鑲嵌部位" name="關卡卡片部位" value={localCardSlot} options={[['all','全部部位'],...Object.entries(CARD_SLOTS)]} onChange={setLocalCardSlot}/>:
        <><EquipmentJobPicker label="關卡職業" value={localJob} compact onChange={job=>changeGear(normalizeEquipmentSlot(effectiveSlot,job,data.items),job)}/>
        <EquipmentSlotSelect label="關卡部位" items={data.items} job={localJob} value={effectiveSlot} onChange={slot=>changeGear(slot,localJob)}/></>}
      <CatalogSelect label="屬性" name="關卡屬性" value={localAttr} options={[['all','全部屬性']]} groups={ATTRIBUTE_GROUPS} onChange={setLocalAttr}/>
     </div>
     {kind!=='card'&&(()=>{
      const stageNames=initialKind==='all'?[stage.name,...[...stage.normalMonsterIds,...stage.bossMonsterIds].map(id=>monsterMap.get(id)?.name||'')]:[];
      const dropQuery=terms.length>0&&stageNames.some(name=>terms.every(term=>name.toLocaleLowerCase().includes(term)))?'':query;
      const stageBaseGear=stageRows(data,stage.id).filter(row=>{
       if(row.kind!=='item')return false;
       if(!matchesBd1New(source,row.kind,row.item.id))return false;
       if(row.source.verificationState!=='official'&&!showUnknown)return false;
       if(!matchesSource(row.source,source,stageMap,stage.id))return false;
       if(!entryMatches(row.item,dropQuery,attr,latestMechanics)||!entryMatches(row.item,'',localAttr,latestMechanics))return false;
       const item=row.item as Equipment;
       const tierOk=tierFilter==='all'||(tierFilter!=='unknown'&&stageEquipmentTiers(stage,lap).includes(Number(tierFilter)));
       return tierOk&&(showUnknown||hasConfirmedAcquisition(item))&&equipmentUsableBy(item,localJob);
      }).map(row=>row.item as Equipment);
      return (stageBaseGear.length>0||effectiveSlot!=='all')&&<div className="stage-gear-pills"><EquipmentSlotPills items={stageBaseGear} value={effectiveSlot} onChange={slot=>changeGear(slot,localJob)} label="關卡部位快篩" allLabel={kind==='all'?'全部裝備':'全部'}/></div>;
     })()}
     {rows.length?<div className="compact-results stage-compact-grid">{rows.map((row,i)=><LootResult latestMechanics={latestMechanics} key={row.kind+'-'+row.item.id+'-'+i}
      entry={row.item} rules={data.lapRules} lap={lap} onOpen={openDetail} compact={row.kind==='item'}
      tier={row.kind==='item'?(stage.chapter===4&&stageEquipmentTiers(stage,lap).length>1&&tierFilter==='all'?chapter4GearTierText(stage,lap,tierFilter):undefined):undefined}
      nameSuffix={'slot'in row.item&&stage.chapter===3?equipmentChapterSuffix({itemId:row.item.id,tier:8,ilvl:71},!!row.item.chapterThree,!!row.source.chapterThree):undefined}
      gearPreview={row.kind==='item'&&stageEquipmentTiers(stage,lap).length?gearVersionKey({tier:tierFilter!=='all'&&stageEquipmentTiers(stage,lap).includes(Number(tierFilter))?Number(tierFilter):stageEquipmentTiers(stage,lap)[0],raid:false}):undefined}
      affixOptions={row.kind==='item'?(tierFilter!=='all'&&stageEquipmentTiers(stage,lap).includes(Number(tierFilter))?[Number(tierFilter)]:stageEquipmentTiers(stage,lap)).map(tier=>({tier,raid:false})):undefined}
      effect={row.kind==='item'?matchedEffect(row.item,query,localAttr!=='all'?localAttr:attr)||undefined:undefined}
      score={'slot'in row.item?undefined:displayCardScore(row.item,data.lapRules,lap,0,gsJob,latestMechanics)}
      source={[row.source.verificationState==='official'?'':'取得待確認',row.boss?(stage.intruderBossId===row.source.monsterId?intruderLabel(stage.id):'Boss'):'',
       sourceMonsterName(row.source,monsterMap)].filter(Boolean).join(' · ')}/>)}</div>:<div className="stage-no-results">這個關卡沒有符合條件的掉落物</div>}
    </div>}
   </section>;
  })}
   {group.chapter===60&&<BoundlessChapterNote stages={group.stages} monsterName={id=>monsterMap.get(id)?.name||id}/>}
   {group.chapter===5&&<details className="stage-lap-note stage-chapter-note"><summary>章節解鎖與規則</summary><p>第五章「沙之王朝」已於 V0.25.0 開放：需第四章六週目最後一關「生體工學研究所・最深處」通關且戰力 13,000 以上（組隊時全員須解鎖），各關門檻依所選週目為 13,000～16,600。第二週目起，第 1 關改需通關第五章上一週目的「次元裂縫・魔王甦醒」；同週目其餘關卡需先通關前一關。第 3、4 關為雙頭目，雙王靠近時每秒各回 1.5% HP。{CHAPTER5_T10_TEXT}以上為主線四關；節慶關卡「冰原長夜」「新春聚會」的門檻、解鎖與掉落另見各關卡說明。</p></details>}
   {group.chapter===4&&<details className="stage-lap-note stage-chapter-note"><summary>章節解鎖與規則</summary><p>第四章已開放：需第三章六週目通關且 GS 8,000 以上，各關門檻依所選週目顯示。{CHAPTER4_T10_TEXT} {CHAPTER4_ENHANCED_TEXT} {CHAPTER4_V0220_TEXT} {FESTIVAL_V0220_TEXT}</p><p><a href="?page=events#hero-mode">英雄模式：解鎖、戰力門檻、獎勵與各關機制</a></p></details>}
   {group.chapter===3&&<details className="stage-lap-note stage-chapter-note"><summary>章節解鎖與規則</summary><p>通過第二章五週目「尼芙菲姆原野」後解鎖第三章。四張地圖的入場 GS 依週目為 4500／4950／5400／5900／6450／7000。第三章 n 週目須先打倒 n−1 週目的第 4 關「達納托斯之塔」才會開啟（V0.18.0 公告；已在打高週目的玩家需回頭先打倒前一週目的第 4 關）。</p></details>}
   {group.chapter===2&&<details className="stage-lap-note stage-chapter-note"><summary>章節解鎖與規則</summary><p>帳號任一角色擊敗第一章三週目「迷宮森林・改²」的 MVP 後解鎖。第二章有獨立週目，組隊時所有隊員的帳號都須解鎖欲挑戰的週目。</p></details>}
  </section>)}
  {!visible.length&&<EmptyState>沒有符合條件的關卡</EmptyState>}
 {stageChapter==='all'&&<p className="stage-lap-note"><a href="?page=events#chapter-5">第五章・沙之王朝</a> · <a href="?page=events#chapter-4">第四章・禁忌的實驗</a> · 開放狀態與細項以遊戲公告為準</p>}
 </div>;
}
function EmptyState({children}:{children:React.ReactNode}){return <div className="empty-state">{children}</div>;}
function DropRoutes({sources,stages,monsters,openDetail,raidDifficulty,equipment=false}:{raidDifficulty?:number;equipment?:boolean;sources:Source[];stages:Map<string,Stage>;monsters:Map<string,Monster>;openDetail:(kind:Kind,id:string|number)=>void}){
 if(!sources.length)return <EmptyState>尚無取得資訊</EmptyState>;
 const raidSources=equipment?sources.filter(s=>s.sourceType==='raid'&&s.raidId):[];
 const routes=raidSources.length?sources.filter(s=>!raidSources.includes(s)):sources;
 const rules=equipment?routes.map(gearDropKeys):[];
 const keys=[...new Set(rules.flat())];
 return <div className="route-list">{routes.map((s,i)=><div className="route" key={i}>
   <div className="route-top"><strong>{s.sourceType==='monsterDrop'?(s.verificationState!=='official'?'取得方式待確認':s.stageRefs.every(ref=>ref.boss)?'Boss 掉落':'怪物掉落'):s.label??(SOURCES[s.sourceType]||s.sourceType)}</strong>{raidSources.length>0&&s.sourceType==='monsterDrop'&&<small>一般版</small>}</div>
  {(!equipment||s.sourceType!=='monsterDrop')&&s.detail&&<p className="source-detail">{s.detail}{Number.isInteger(s.sourceTier)?' · Tier '+s.sourceTier:''}</p>}
  {s.raidId&&<a className="raid-route" href={raidUrl(s.raidId)+(raidDifficulty===undefined?'':'&rd='+raidDifficulty)}>{raids.find(raid=>raid.id===s.raidId)?.name}<ChevronRight size={14}/></a>}
  {s.monsterId&&<button onClick={()=>openDetail('monster',s.monsterId!)}><Target size={16}/><span>{sourceMonsterName(s,monsters)}</span><ChevronRight size={16}/></button>}
   {s.stageRefs.map(r=>{
    const stage=stages.get(r.stageId);
    const boss=r.boss?(stage?.intruderBossId===s.monsterId&&stage?' · '+intruderLabel(stage.id):' · Boss'):'';
    return <button key={r.stageId} onClick={()=>openDetail('stage',r.stageId)}><MapIcon size={16}/><span>{stage?.name||r.stageId}{stage?.season?'（活動）':''}{stage?.chapter===4&&stage.planned?'（開放待確認）':''}{boss}</span><ChevronRight size={16}/></button>;
   })}
  {s.sourceType==='monsterDrop'&&!s.stageRefs.length&&<small>出現關卡尚未確認</small>}
  {rules[i]?.map(key=><p key={key} className="source-detail">{gearDropRules[key][0]}</p>)}
  {equipment&&s.sourceType==='monsterDrop'&&s.detail&&<p className="source-detail">{s.detail}</p>}
 </div>)}
 {keys.length>0&&<details className="combat-details">
  <summary>掉落規則明細</summary>
  {keys.map(key=><p key={key}>{gearDropRules[key][1]}</p>)}
  {(keys.includes('chapter5')||keys.includes('festival5'))&&<p>第五章精良品由伺服器認領後判定，開放狀態、機率與每日上限依伺服器設定。有效 Tier 11，整件 ×1.08、額外詞綴 ×1.3。沙之王朝套裝僅採計「T10・第五章」精良品與第五章「T10・英雄」。</p>}
 </details>}
 {raidSources.length>0&&<div className="route equipment-raids">
  <div className="route-top"><strong>團隊遠征副本</strong></div>
  {raidSources.map((s,i)=><a key={(s.raidId??'')+'-'+i} className="raid-route" href={raidUrl(s.raidId!)+(raidDifficulty===undefined?'':'&rd='+raidDifficulty)}>
   {raids.find(raid=>raid.id===s.raidId)?.name??s.raidId}{Number.isInteger(s.sourceTier)?' · T'+s.sourceTier:''}<ChevronRight size={14}/>
  </a>)}
  <p className="source-detail">擲骰池掉落（普通～地獄Ⅳ），首通與兌換不帶難度。</p>
 </div>}
 </div>;
}
function DetailHero({kind,entry,title,sub}:{kind:Kind;entry?:Equipment|Card|Monster;title:string;sub?:string}){
 return <div className="detail-hero"><Artwork kind={kind} entity={entry} large/><div className="hero-info"><h2>{title}</h2>{sub&&<p>{sub}</p>}</div></div>;
}
const AFFIX_SLOTS:string[][]=[[],['能力值'],['能力值','攻擊類'],['能力值','能力值','攻擊類','防禦類'],['能力值','能力值','攻擊類','防禦類','技能傷害']];
function AffixSlotOrder({quality}:{quality:number}){
 const slots=AFFIX_SLOTS[quality]??[];
 return <div className="affix-order">
  <div className="affix-order-title"><strong>詞綴順序</strong><small>{EQUIPMENT_QUALITIES[quality]}</small></div>
  {slots.length?<ol className="affix-slots">{slots.map((label,i)=><li key={i} data-kind={label}><b>{i+1}</b><span>{label}</span></li>)}</ol>:<p className="tier-note">普通裝備沒有隨機詞綴。</p>}
  {slots.length>0&&<p className="tier-note"><strong>兩條能力值不會重複</strong>。傳說裝備可洗鍊指定詞綴（不影響固定效果）。</p>}
 </div>;
}
const DIFFICULTY_AFFIX_GROUPS=[['主屬性','50%'],['攻擊','25%'],['防禦','25%']] as const;
function DifficultyAffixGuide({options}:{options:DifficultyAffix[]}){
 return <>
  {options.length>0&&<div className="difficulty-affix-groups">
   {DIFFICULTY_AFFIX_GROUPS.map(([group,chance])=><section className="difficulty-affix-group" key={group} aria-label={group+'詞綴'}>
    <h4>{group} <span>{chance}</span></h4>
    <dl className="difficulty-affix-values">
     {options.filter(affix=>affix.group===group).map(affix=><div key={affix.key}>
      <dt>{affix.name}</dt><dd>{affix.displayValue??'（未公開）'}</dd>
     </div>)}
    </dl>
   </section>)}
  </div>}
  <details className="combat-details difficulty-affix-reference">
   <summary>地獄至地獄Ⅳ · T8～T10 數值對照</summary>
   <p>區間從副本 T8 到 T10。穿透率只適用於可出該詞綴的部位。</p>
   <div className="difficulty-affix-ranges">
    {HELL_AFFIX_RANGES.map(({name,stats})=><section className="difficulty-affix-group" key={name} aria-label={name+'數值範圍'}>
     <h4>{name}</h4>
     <dl className="difficulty-affix-values">
      {stats.map(stat=><div key={stat.name}><dt>{stat.name}</dt><dd>{stat.min}～{stat.max}</dd></div>)}
     </dl>
    </section>)}
   </div>
   <p className="tier-note">遊戲圖書館有列暴擊傷害，基礎數值未公開。急速會出現在一般詞綴，能否出現在難度詞綴仍待實物核對。</p>
  </details>
 </>;
}
function EquipmentDetail({latestMechanics,latestSets,item,sameName,rules,lap,tierFilter,raidDifficulty,gearPreview,onGearPreview,onGearHandoff,favoritesState,favoriteNotice,onFavorite,stages,monsters,openDetail}:{latestMechanics?:ReleaseBundle;latestSets?:readonly GearSet[];item:Equipment;sameName:readonly {item:Equipment;label:string}[];rules:LapRules;lap:number;tierFilter:string;raidDifficulty:string;gearPreview:string;onGearPreview:(key:string)=>void;onGearHandoff:(candidate:GearHandoff)=>void;favoritesState:{favorites:GearFavorite[];error:string};favoriteNotice:string;onFavorite:(candidate:GearFavorite,include:boolean)=>void;stages:Map<string,Stage>;monsters:Map<string,Monster>;openDetail:(kind:Kind,id:string|number)=>void}){
 const tier=equipmentTier(item,stages),record=gearRecord(item);
 const observed=latestMechanics?ownerObservedT11Options(item.id,OWNER_OBSERVED_T11):[];
 const options=[...currentGearVersions(item,stages,latestMechanics),...observed];
 const previews=[...options,...equipmentEnhancedPreviews(item)];
 const matching=options.filter(x=>(tierFilter==='all'||String(x.tier)===tierFilter)&&(raidDifficulty==='all'||x.raid&&(x.hell5?raidDifficulty==='6':(!latestMechanics||raidDifficulty!=='6')&&String(x.difficulty??0)===raidRollDifficulty(raidDifficulty))));
 const first=(tierFilter!=='all'||raidDifficulty!=='all'?matching[0]:undefined)??currentGearVersions(item,stages,latestMechanics,lap)[0]??options[0];
 const [quality,setQuality]=useState(4);
 const [grip,setGrip]=useState<OneHandGrip>('shield');
 const option=previews.find(x=>gearVersionKey(x)===gearPreview)??first;
 const tierChoices=editorGearTiers(previews),versionChoices=option?editorGearVersions(previews,option.tier):[];
 const chooseVersion=(v:string)=>{const evidence=ownerObservedGearEvidence(item.id,v,OWNER_OBSERVED_T11);if(evidence?.quality!==undefined)setQuality(evidence.quality);onGearPreview(v);};
 const difficulty=option?.raid?raidGearDifficulty(option.difficulty):undefined;
 const extraChoices=difficultyAffixOptions(item,option,grip);
 const latest=option?.hell5&&latestMechanics?latestHellGearDisplay(item,latestMechanics):null;
 const hell5Example=option?.hell5&&latestMechanics?releaseHell5AffixExample(JERRY_REFERENCE_CHECKPOINT.version,latestMechanics,option.tier,1):null;
 const rawHell5=option?.hell5&&latestMechanics?['str','hp','armor','crit'].map(key=>archivedRaidRawRoll(option.tier,6,key,latestMechanics)):null;
 const observedEvidence=option?.observedT11?ownerObservedGearEvidence(item.id,option.observedT11,OWNER_OBSERVED_T11):null;
 const fixed=latest?.fixed??(option?.hell5||option?.observedT11?[]:fixedEquipmentEffects(item,option));
 const base=latest?.base??(option&&!option.hell5&&!option.observedT11?equipmentBaseStats(item,option,quality):[]);
 const affixes=option?.hell5||option?.observedT11?null:equipmentAffixPools(item,option,grip);
 const oneHand=isOneHandedGear(item);
 const favorite=option&&!option.hell5&&!option.observedT11?{itemId:item.id,version:gearVersionKey(option)}:null;
 const favorited=favorite&&favoritesState.favorites.some(x=>favoriteKey(x)===favoriteKey(favorite));
 return <article className="equipment-detail-rc40"><DetailHero kind="item" entry={item} title={item.name+(option?.raid||option?.enhanced||option?.observedT11?gearVersionSuffix(option):'')} sub={[weaponLabel(item)||SLOTS[item.slot]||item.slot,option?.observedT11?gearVersionLabel(option):tier.status==='unknown'?'':tier.text].filter(Boolean).join(' · ')}/>
  {sameName.length>1&&<div className="equipment-same-name-switch" role="group" aria-label="同名裝備切換">{sameName.map(({item:entry,label},index)=><button key={entry.id} type="button" aria-pressed={entry.id===item.id} onClick={()=>{if(entry.id!==item.id)openDetail('item',entry.id);}}>{label}{sameName.filter(x=>x.label===label).length>1?' · 第 '+(index+1)+' 種':''}</button>)}</div>}
  {item.slot==='weapon'&&weaponLabel(item)==='短劍'&&/拳刃/.test(item.name)&&<p className="card-gs-note">此武器名稱為拳刃，但遊戲內歸類為短劍，所以篩選請選「短劍」，拳刃分類裡找不到。</p>}
  <section className="equipment-preview">
   <h3 className="sheet-section">裝備能力預覽</h3>
   {options.length>0&&!record?.starter&&<div className="equipment-preview-selectors" aria-label="裝備版本與品質">
    <CatalogSelect label="裝備階級" value={option?String(option.tier):''} options={tierChoices.map(t=>[String(t),'T'+t])} onChange={v=>{const next=editorVersionForTier(previews,option?gearVersionKey(option):'',Number(v));if(next)chooseVersion(gearVersionKey(next));}}/>
    <CatalogSelect label="裝備版本" value={option?gearVersionKey(option):''} options={versionChoices.map(x=>[gearVersionKey(x),editorVersionLabel(x)])} onChange={chooseVersion}/>
    <CatalogSelect label="裝備品質" value={String(quality)} options={EQUIPMENT_QUALITIES.map((label,index)=>[String(index),label])} onChange={v=>setQuality(Number(v))}/>
    {oneHand&&<CatalogSelect label="左手" value={grip} options={[['shield','拿盾牌'],['bare','空著（不拿盾牌也不拿武器）']]} onChange={v=>setGrip(v==='bare'?'bare':'shield')}/>}
   </div>}
   <div className="equipment-detail-actions">
    {favorite&&<button type="button" className="search-more" aria-pressed={!!favorited} disabled={!!favoritesState.error} onClick={()=>onFavorite(favorite,!favorited)}>{favorited?'已收藏（移除）':'收藏此版本'}</button>}
    {option&&(!option.hell5||!!latestMechanics&&(!option.hell5Exclusive||!!latestHellGearDisplay(item,latestMechanics)))&&<button type="button" className="search-more" onClick={()=>onGearHandoff({itemId:item.id,version:gearVersionKey(option),quality})}>帶入角色模擬預覽</button>}
   </div>
   {favoritesState.error&&<p role="alert">{favoritesState.error}</p>}
   {favoriteNotice&&<p role="status">{favoriteNotice}</p>}
   <div className="equipment-ability-box"><h3 className="sheet-section">基礎能力</h3>
   {observedEvidence&&<section className="stage-lap-note difficulty-affix-preview"><h3>難度詞綴</h3>{observedEvidence.sourceLabel&&<p>{observedEvidence.sourceLabel}</p>}<div className="bonus-list">{observedEvidence.whole!==undefined&&<span>整件 ×{observedEvidence.whole}</span>}{observedEvidence.affixMultiplier!==undefined&&<span>詞綴 ×{observedEvidence.affixMultiplier}</span>}{observedEvidence.difficultyAffix&&<span>{observedEvidence.difficultyAffix}</span>}</div><p></p></section>}
   {option?.hell5&&<p className="tier-note">地獄Ⅴ：整件倍率 ×1.65、額外難度詞綴 ×2.3。擲骰與王掉落分開，未確認的裝備面板值不套用舊倍率。</p>}
   {base.length?<div className="bonus-list">{base.map(t=><span key={t}>{t}</span>)}</div>:<p className="tier-note">{option?.observedT11?'—':option?.hell5&&!latest?'—':latest?'此部位無獨立 DEF。':!record?'尚未核實':record.starter?'初始裝備沒有額外基礎能力。':!option?'取得等級尚未核實，無法計算數值。':'此部位無獨立 ATK、MATK 或 DEF。'}</p>}
   <h3 className="sheet-section">固定專屬效果</h3>
   {fixed.length?<div className="bonus-list">{fixed.map((t,i)=><span key={i}>{t}</span>)}</div>:<p className="tier-note">{option?.observedT11?'—':option?.hell5&&!latest?'此版本的固定效果數值仍需面板核對。':record?'無固定專屬詞條。':'尚未核實固定專屬詞條。'}</p>}
   {record?.fixed.length&& !option?<p className="tier-note">已確認詞條種類；數值依實際 Tier 而定。</p>:null}</div>
   {item.slot==='weapon'&&!option?.observedT11&&<WeaponElementForgeNote item={item}/>}
   {option?.enhanced&&<p className="stage-lap-note">依有效 Tier 11、整件 ×1.08 估算，額外詞綴隨機。{option.enhancedChapter===4&&'第四章強化版實際取得待確認。'}</p>}
   <h3 className="sheet-section">取得方式</h3>{option?.observedT11?<p className="tier-note">{observedEvidence?.sourceLabel??'此實物取得方式待確認。'}</p>:<DropRoutes sources={item.sources} stages={stages} monsters={monsters} openDetail={openDetail} equipment raidDifficulty={option?.raid?option.difficulty??0:undefined}/> }
   {hell5Example&&<section className="stage-lap-note difficulty-affix-preview" aria-label="地獄Ⅴ額外難度詞綴"><h3>地獄Ⅴ額外難度詞綴</h3><p>隨機難度詞綴 ×2.3。以下是基礎數值示例，不代表每件裝備會取得相同詞綴；裝備已強化或持握不同時，以實際面板為準。</p><div className="bonus-list"><span>STR +{rawHell5?.[0]??'—'}</span><span>HP +{rawHell5?.[1]??'—'}</span><span>護甲 +{rawHell5?.[2]??'—'}</span><span>暴擊率 +{rawHell5?.[3]==null?'—':Number((rawHell5[3]*100).toFixed(3))}%</span></div></section>}
   {difficulty&&<section className="stage-lap-note difficulty-affix-preview" aria-label="額外難度詞綴">
    <h3>額外難度詞綴</h3>
    <p className="difficulty-affix-version">{difficulty.name} · 整件 ×{difficulty.multiplier} · 額外詞綴 ×{difficulty.affixMultiplier}</p>
    <p>隨機附帶 1 條（固定不可洗鍊），已套用難度倍率。</p>
    <DifficultyAffixGuide options={extraChoices}/>
   </section>}
   {affixes&&<><h3 className="sheet-section">隨機／可洗鍊詞綴</h3>
    <AffixSlotOrder quality={quality}/>
    <details className="search-extra"><summary className="search-subtitle">查看可出現的隨機詞綴</summary>
     <div className="equipment-affix-group"><strong>能力值</strong><div className="bonus-list">{affixes.attributes.map(t=><span key={t}>{t}</span>)}</div></div>
     <div className="equipment-affix-group"><strong>攻擊類</strong><div className="bonus-list">{affixes.offensive.map(t=><span key={t}>{t}</span>)}</div></div>
     <div className="equipment-affix-group"><strong>防禦類</strong><div className="bonus-list">{affixes.defensive.map(t=><span key={t}>{t}</span>)}</div></div>
     <div className="equipment-affix-group"><strong>技能傷害</strong><EquipmentSkillAffixBox key={item.id} item={item} tier={option?.tier??tier??1}/></div>
     {option?.raid&&<p className="tier-note">副本普通詞綴按 Tier+1 試算，已套用所選難度整件倍率；技能詞綴上列為未乘倍率的基礎值。實際詞綴依伺服器生成。</p>}
    </details>
   </>}
  </section>
  {item.fieldProvenance.name==='unknown'&&<p className="tier-note">來源已登錄此裝備。名稱及圖片索引待確認，目前以遊戲 ID 顯示。</p>}
  {item.jobs.length>0&&<><h3 className="sheet-section">可用職業</h3><div className="bonus-list">{rules.jobs.filter(job=>equipmentUsableBy(item,job.id)).map(job=><span key={job.id}>{job.name}</span>)}</div>{item.gender&&<p className="tier-note">此裝備另有性別限制（{item.gender==='m'?'男性':item.gender==='f'?'女性':item.gender}）。</p>}</>}
  {(()=>{const owned=(latestSets??gearSets.sets).filter(set=>set.pieces.some(slot=>slot.some(piece=>piece.id===item.id)));return owned.length>0&&<><h3 className="sheet-section">所屬套裝</h3>{owned.map(set=>{const needH5='needH5'in set&&Boolean(set.needH5);const needT11='needT11'in set&&Boolean(set.needT11);const boundless='boundless'in set&&Boolean(set.boundless);return <details className="combat-details gear-set" key={set.id}><summary>{set.name}<small>{needH5?'限 T10・地獄Ⅴ · ':boundless?'限 T10・無際 · ':needT11?'限 T10・第五章／英雄 · ':set.tier?'T'+set.tier+' · ':''}{set.pieces.length} 件</small></summary><dl className="gear-set-bonuses">{setBonusLines(set).map((row,i)=><div key={row.pieces+'-'+i}><dt>{row.pieces} 件</dt><dd>{row.text}</dd></div>)}</dl><p className="tier-note">{option?(gearSetPieceEligible(set,item.id,option)?'此版本符合套裝計件條件。':needH5?'只有地獄Ⅴ專屬部件計件。':boundless?'此版本不符合套裝條件（需為「・T10・無際」精良品；本頁可切換預覽）。':needT11?'此版本不符合套裝條件（需為「T10・第五章」精良品或第五章英雄模式的「T10・英雄」裝備；本頁可切換到前者預覽）。':'此版本未達套裝最低 Tier。'):'請先選擇裝備版本。'} {needH5?'三套地獄Ⅴ套裝共用效果上限。':'難度不改變套裝計件或套裝加成。'}<a href={`?page=sets&set=${encodeURIComponent(set.id)}`}>看完整成員與取得方式</a></p></details>;})}</>;})()}
 </article>;
}
function MonsterDetail({latestMechanics,monster,data,lap,gsJob,stages,openDetail}:{latestMechanics?:ReleaseBundle;monster:Monster;data:Catalog;lap:number;gsJob:string;stages:Map<string,Stage>;openDetail:(kind:Kind,id:string|number)=>void}){
 const results=[...data.items,...data.cards].flatMap(entry=>
  entry.sources.filter(source=>source.monsterId===monster.id).map(source=>({entry,source})));
 return <><DetailHero kind="monster" entry={monster} title={monster.name} sub={monster.bossRank==='mvp'?'MVP':monster.bossRank==='mini'?'小王':monster.boss?'Boss':'怪物'}/>
  {monster.stats&&<div className="combat-details"><strong>V0.21.0 怪物基礎資料</strong><p>Lv {monster.stats.level} · HP {monster.stats.hp.toLocaleString('zh-TW')} · 傷害 {monster.stats.damage.toLocaleString('zh-TW')} · 原始 EXP {monster.stats.exp.toLocaleString('zh-TW')}</p><small className="combat-note">客戶端登錄值，未套用周目、難度或局內倍率。</small></div>}
  <h3 className="sheet-section">出現關卡</h3><div className="sub-list">{monster.stages.length===0&&<p className="source-detail">一般遠征的出現關卡尚未登錄。</p>}{monster.stages.map(s=><button key={s.id} onClick={()=>openDetail('stage',s.id)}><MapIcon size={18}/><span>{stages.get(s.id)?.name||s.id}{s.boss?' · Boss':''}{stages.get(s.id)?.chapter===4&&stages.get(s.id)?.planned?' · 開放待確認':''}</span><ChevronRight size={16}/></button>)}</div>
  <h3 className="sheet-section">裝備掉落與卡片關聯</h3>
  <div className="stage-loot-list">{results.map(({entry,source},i)=><LootResult latestMechanics={latestMechanics} key={entry.id+'-'+i} entry={entry}
   rules={data.lapRules} lap={lap} onOpen={openDetail} source={source.verificationState==='official'?undefined:'取得待確認'}
   tier={'slot'in entry&&equipmentTier(entry,stages).status!=='unknown'?equipmentTier(entry,stages).text:undefined}
   score={'slot'in entry?undefined:displayCardScore(entry,data.lapRules,lap,0,gsJob,latestMechanics)}/>)}</div>
  {!results.length&&<EmptyState>目前沒有已收錄掉落物品</EmptyState>}
 </>;
}
createRoot(document.getElementById('root')!).render(<App/>);
