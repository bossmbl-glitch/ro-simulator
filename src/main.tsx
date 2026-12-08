import CardLoadout from './CardLoadout';
import {CardMarket} from './CardMarket';
import {CardTradePrice} from './CardTradePrice';
import {observedCardPrice} from './card-trade-prices';
import {canFuse,fusionTier,levelCost} from './card-fusion';
import {formatPrice} from './format-price';
import './card-catalog.css';
import {cardVersionKey} from './card-loadout';
import {lazy,Suspense,useCallback,useEffect,useMemo,useRef,useState} from 'react';
import {createRoot} from 'react-dom/client';
import {ArrowLeft,BookOpen,Check,ChevronDown,ChevronRight,Gem,Map as MapIcon,MessageSquarePlus,Search,Shield,SlidersHorizontal,Swords,Target,WandSparkles,X} from 'lucide-react';
import type {Card,Catalog,Equipment,ImageEvidence,Kind,Monster,Page,Source,Stage} from './types';
import './styles.css';
import './search.css';
import './wiki-theme.css';
import './dark.css';
import {ATTRIBUTE_GROUPS,entryMatches,matchedEffect} from './search';
import {matchesStageType,parseStageType} from './stage-type';
import type {StageType} from './stage-type';
import {CardAbilityPanel,CardSetPreview} from './CardAbilityPanel';
import {abilityTags,abilityTriggers} from './card-abilities';
import {equipmentChapterSuffix} from './equipment-name';
import {parseStageChapter,stageChapterGroups,stageChapterLabels} from './stage-chapter';
import type {StageChapter} from './stage-chapter';
import {SiteFooter,SiteTopLinks} from './SiteFooter';
import {HandoverNotice} from './HandoverNotice';
import {TalentSimulator} from './TalentSimulator';
import {SkillsEncyclopedia} from './SkillsEncyclopedia';
import {CombatGuide} from './CombatGuide';
import {BalanceHistory} from './BalanceHistory';
import {equipmentTier,equipmentVersionOptions,equipmentMatchesVersion,formatEquipmentTiers,parseTierFilter,TIER_FILTER_OPTIONS} from './tier';
import type {GearTierOption} from './tier';
import {CHAPTER4_LOOT,CHAPTER4_T10_TEXT,CHAPTER4_ENHANCED_TEXT,CHAPTER4_ENHANCED_PREVIEW,chapter4LapLootText,chapter4GearTierText,gearVersionKey,gearVersionLabel,gearVersionSuffix,raidGearDifficulty,stageEquipmentTiers,gearSetPieceEligible} from './equipment-difficulty';
import {usageEvents} from './usage-events';
import {trackUsage} from './usage-tracker';
import {GS_CLASSES,equipmentBaseGs} from './equipment-gs';
import {equipmentBaseStats,fixedEquipmentEffects,equipmentAffixPools,difficultyAffixOptions,equipmentSearchEffects,gearRecord,EQUIPMENT_QUALITIES,HELL_AFFIX_RANGES} from './equipment-stats';
import type {DifficultyAffix} from './equipment-stats';
import {hasConfirmedAcquisition} from './acquisition';
import {intruderLabel} from './stage-intruder';
import {equipmentMatchesSlot,equipmentUsableBy,normalizeEquipmentSlot,weaponOptions,weaponLabel,isWeaponSubtype,jobFamily} from './weapon-filters';
import {cardPlusLimit,cardPlusMultiplier,hpPenaltyOverflow,cardEffects,cardId,cardMultiplier,cardName,clampLap,gsRepresentativeJob,gsScalingForJob,GS_SCALING_LABELS,stageLapInfo,stageTierLabel} from './laps';
import type {LapRules} from './types';
import {plusCardScore} from './laps.ts';
import {RAID_DIFFICULTIES} from './raid-difficulties';
import {cardGsContribution,catalogCardVariants,raidCardId,rankCardsByGs} from './card-ranking';
import {FestivalNotes,GameNotes,gameSite} from './game-notes';
import {CHAPTER4_V0220_TEXT,FESTIVAL_V0220_TEXT,V0221} from './v0220';
import {addRaidSources,parseRaid,raidFeeNote,raids,raidUrl} from './raids';
import {RaidEntryFee} from './RaidEntryFee';
import {TraitChips,raidFeeText} from './RaidTraits';
import {RaidDifficultyRules} from './RaidDifficultyRules';
import {feedbackUrl} from './feedback';
import gearSets from './data/hans-gear-sets.json';
import {GearSetGuide} from './GearSetGuide';
import {GameAnnouncements} from './GameAnnouncements';
import {SiteLookup} from './SiteLookup';
import {buildLookupIndex} from './site-lookup';
import type {LookupResult} from './site-lookup';
import './raids.css';
import './experience.css';
import './wiki-layout.css';
import {CARD_SOURCES,readCardSources,writeCardSources} from './card-sources';
import type {CardSource} from './card-sources';
import {CARD_VERSIONS,NORMAL_KIND_VERSIONS,RAID_KIND_VERSIONS,cardKind,raidChoice,raidChoicePatch,defaultCardQuick,loadCardQuick,saveCardQuick,readCardQuick,writeCardQuick,matchesCardQuick,highestCardVersions,baseCardId} from './card-quick-filters';
import type {CardQuickFilters,CardVersion,CardRank,CardQuickMode} from './card-quick-filters';

const ExperienceCalculator=lazy(()=>import('./ExperienceCalculator').then(module=>({default:module.ExperienceCalculator})));
const FusionModes=lazy(()=>import('./RaidFusionPreview').then(module=>({default:module.FusionModes})));
const FusionPlanner=lazy(()=>import('./FusionPlanner').then(module=>({default:module.FusionPlanner})));

type View=CardQuickFilters&{minGs:string;allLaps:boolean;includePlus:boolean;page:Page;slot:string;job:string;tier:string;source:string;cardSources:readonly CardSource[];query:string;attr:string;mode:'list'|'stages'|'gs';stageType:StageType;stageChapter:StageChapter;lap:number;gsJob:string;showUnknown:boolean;detail:string|null;stage:string|null;raid:string|null;raidDifficulty:string;gearPreview:string;plus:number;tj:string;tb:string;t:string;skillJob:string;skillRank:number;skillId:string|null};
type GameEntry=Equipment|Card;
const SLOTS:Record<string,string>={weapon:'武器',head_top:'頭飾（上）',head_mid:'頭飾（中）',head_low:'頭飾（下）',armor:'衣服',shield:'盾牌',garment:'披肩',shoes:'鞋子',acc:'飾品'};
const CARD_SLOTS:Record<string,string>={weapon:'武器',armor:'盔甲',shield:'盾牌',garment:'披肩',shoes:'鞋子',accessory:'飾品',headgear:'頭飾'};
const cardSlot=(card:Card)=>CARD_SLOTS[card.equipSlot||'']||card.equipSlot||'部位未確認';
const STAGE_TYPES:[StageType,string][]=[['all','全部'],['normal','一般遠征'],['event','活動關卡'],['story','劇情關卡']];
function EquipmentJobSelect({label,data,value,onChange}:{label:string;data:Catalog;value:string;onChange:(job:string)=>void}){
 const groups=useMemo(()=>{
  const jobs=data.lapRules.jobs;
  return jobs.filter(job=>jobFamily(job.id)===job.id).map(root=>({root,jobs:jobs.filter(job=>jobFamily(job.id)===root.id).sort((a,b)=>a.rank-b.rank)}));
 },[data]);
 return <label className="catalog-select"><span>{label}</span><select aria-label={label} value={value} onChange={e=>onChange(e.target.value)}>
  <option value="all">全部職業</option>
  {groups.map(({root,jobs})=><optgroup key={root.id} label={root.name+'系'}>{jobs.map(job=><option key={job.id} value={job.id}>{job.name}</option>)}</optgroup>)}
 </select><ChevronDown aria-hidden="true" size={16}/></label>;
}
const SOURCES:Record<string,string>={monsterDrop:'怪物掉落',bossDrop:'Boss 掉落',story:'劇情',event:'活動',reward:'獎勵',starter:'初始裝備',raid:'團隊遠征副本'};
const NAV_GROUP:Partial<Record<Page,Page>>={sets:'items',events:'stages',talents:'skills',balance:'skills',experience:'stages',fusion:'cards','card-loadout':'cards','card-market':'cards'};
const SUB_TABS:Partial<Record<Page,[Page,string][]>>={items:[['items','裝備'],['sets','套裝']],stages:[['stages','關卡'],['experience','經驗計算機'],['events','活動與玩法']],skills:[['skills','技能'],['talents','天賦'],['balance','職業平衡']],cards:[['cards','卡片'],['fusion','合成計算'],['card-loadout','模擬插卡'],['card-market','卡片物價']]};
const LABELS:Record<Page,string>={items:'裝備',cards:'卡片',stages:'關卡',skills:'技能',talents:'天賦',balance:'職業平衡',sets:'裝備套裝',events:'活動與玩法',notes:'遊戲公告',experience:'經驗計算機',combat:'遊戲機制',fusion:'合成計算','card-loadout':'模擬插卡','card-market':'卡片物價'};
// HANS-only. All artwork is loaded by reference from the HANS image host;
// the public repository and Pages artifact never contain game image files.
const PUBLIC_MODE=import.meta.env.VITE_PUBLIC_MODE==='1';
const ASSET_ROOT='https://ro.hans-webgametw.com/assets/';
const raidDifficultyOptions:ReadonlyArray<readonly [string,string]>=[['all','不限難度'],...RAID_DIFFICULTIES.map(({id,name})=>[String(id),name] as const)];
const EMPTY:View={...defaultCardQuick('list'),minGs:'',allLaps:false,includePlus:false,page:'items',slot:'all',job:'all',tier:'all',source:'all',cardSources:CARD_SOURCES,query:'',attr:'all',mode:'list',stageType:'all',stageChapter:'all',lap:1,gsJob:'swordsman',showUnknown:false,detail:null,stage:null,raid:null,raidDifficulty:'all',gearPreview:'',plus:0,tj:'swordsman',tb:'',t:'',skillJob:'all',skillRank:0,skillId:null};
function readLocation():View{
 const q=new URLSearchParams(location.search);
 const page=q.get('page')||(q.has('t')?'talents':'items');
 const source=q.get('source')||'all';
 const raidDifficulty=RAID_DIFFICULTIES.some(d=>String(d.id)===q.get('rd'))?q.get('rd')!:'all';
 const quickMode:CardQuickMode=q.get('mode')==='gs'?'gs':'list';
 const quick=page==='cards'&&q.get('mode')!=='stages'?readCardQuick(q,quickMode,loadCardQuick(quickMode)):defaultCardQuick('list');
 const legacyEffect:Record<string,string>={cooldown:'cooldown',crit:'crit',damage:'damage',defense:'armor',hp:'hp'};
 return {...quick,minGs:q.get('minGs')&&Number(q.get('minGs'))>0?String(Number(q.get('minGs'))):'',allLaps:q.get('allLaps')==='1',includePlus:q.get('allLaps')==='1'&&q.get('includePlus')==='1',page:(Object.prototype.hasOwnProperty.call(LABELS,page)?page:'items') as Page,slot:q.get('slot')||'all',job:q.get('job')||'all',
 tier:parseTierFilter(q.get('tier')),source:page==='cards'&&q.get('mode')!=='stages'?'all':source,cardSources:page==='cards'?readCardSources(q.get('sources'),source,q.has('cv')?'all':raidDifficulty):CARD_SOURCES,query:q.get('q')||'',attr:q.get('attr')||legacyEffect[q.get('effect')||'']||'all',mode:q.get('mode')==='stages'?'stages':page==='cards'&&q.get('mode')==='gs'?'gs':'list',stageType:parseStageType(q.get('sg'),q.get('open')),stageChapter:parseStageChapter(q.get('ch')),lap:clampLap(Number(q.get('lap')||1)),gsJob:q.get('gsjob')||'swordsman',showUnknown:q.get('unknown')==='1',detail:q.get('detail')||null,stage:q.get('stage')||null,raid:parseRaid(q.get('raid')),raidDifficulty:page==='cards'&&q.get('mode')!=='stages'?quick.raidDifficulty:raidDifficulty,gearPreview:q.get('gv')||'',plus:[1,2,3,4,5].includes(Number(q.get('plus')))?Number(q.get('plus')):0,tj:q.get('tj')||'swordsman',tb:q.get('tb')||'',t:q.get('t')||'',skillJob:q.get('sj')||'all',skillRank:[0,1,2,3].includes(Number(q.get('sr')))?Number(q.get('sr')):0,skillId:q.get('sk')||null};
}
function pathFor(v:View){
 const q=new URLSearchParams();
 if(v.page!=='items')q.set('page',v.page);
 if(v.slot!=='all')q.set('slot',v.slot);
 if(v.job!=='all')q.set('job',v.job);
 if(v.tier!=='all'&&(v.page==='items'||v.page==='stages'))q.set('tier',v.tier);
 if(v.source!=='all')q.set('source',v.source);
 if(v.page==='cards'){
  const sources=writeCardSources(v.cardSources,v.mode==='stages'?v.raidDifficulty:'all');
  if(v.mode!=='stages')writeCardQuick(q,v);
  if(v.mode==='gs'){if(Number(v.minGs)>0)q.set('minGs',v.minGs);if(v.allLaps)q.set('allLaps','1');if(v.allLaps&&v.includePlus)q.set('includePlus','1');}
  if(sources)q.set('sources',sources);
 }
 if(v.query.trim())q.set('q',v.query.trim());
 if(v.attr!=='all')q.set('attr',v.attr);
 if(v.mode==='stages')q.set('mode','stages');
 if(v.page==='cards'&&v.mode==='gs')q.set('mode','gs');
 if(v.stageType!=='all')q.set('sg',v.stageType);
 if(v.stageChapter!=='all')q.set('ch',v.stageChapter);
 if(v.lap!==1)q.set('lap',String(v.lap));
 if(v.gsJob!=='swordsman')q.set('gsjob',v.gsJob);
 if(v.showUnknown)q.set('unknown','1');
 if(v.page==='cards'&&!v.detail&&v.plus)q.set('plus',String(v.plus));
 if(v.detail){q.set('detail',v.detail);if(v.plus)q.set('plus',String(v.plus));if(v.detail.startsWith('item:')&&v.gearPreview)q.set('gv',v.gearPreview);}
 if(v.stage)q.set('stage',v.stage);
 if(v.raid&&(v.page==='stages'||v.mode==='stages'))q.set('raid',v.raid);
 if(v.raidDifficulty!=='all'&&(v.page==='items'||v.raid||v.page==='cards'&&v.mode==='stages'))q.set('rd',v.raidDifficulty);
 if(v.page==='talents'){if(v.t)q.set('t',v.t);else{if(v.tj!=='swordsman')q.set('tj',v.tj);if(v.tb)q.set('tb',v.tb);}}
 if(v.page==='skills'){if(v.skillJob!=='all')q.set('sj',v.skillJob);if(v.skillRank!==0)q.set('sr',String(v.skillRank));if(v.skillId)q.set('sk',v.skillId);}
 return location.pathname+(q.size?'?'+q.toString():'');
}
function CatalogSelect({label,value,options,onChange}:{
 label:string;value:string;options:ReadonlyArray<readonly [string,string]>;onChange:(value:string)=>void;
}){
 return <label className="catalog-select"><span>{label}</span><select aria-label={label} value={value} onChange={event=>onChange(event.target.value)}>
  {options.map(([id,name])=><option key={id} value={id}>{name}</option>)}
 </select><ChevronDown aria-hidden="true" size={16}/></label>;
}
function EquipmentSlotSelect({label,items,job,value,onChange}:{label:string;items:readonly Equipment[];job:string;value:string;onChange:(slot:string)=>void}){
 const options=useMemo(()=>weaponOptions(items,job),[items,job]);
 const selected=isWeaponSubtype(value)&&!options.some(([key])=>key===value)?'weapon':value;
 return <label className="catalog-select"><span>{label}</span><select aria-label={label} value={selected} onChange={e=>onChange(e.target.value)}>
  <option value="all">全部部位</option>
  <optgroup label="武器"><option value="weapon">全部武器</option>{options.map(([key,name])=><option key={key} value={key}>{name}</option>)}</optgroup>
  <optgroup label="其他裝備">{Object.entries(SLOTS).filter(([key])=>key!=='weapon').map(([key,name])=><option key={key} value={key}>{name}</option>)}</optgroup>
 </select><ChevronDown aria-hidden="true" size={16}/></label>;
}
function Chip({active,children,onClick}:{active:boolean;children:React.ReactNode;onClick:()=>void}){
 return <button type="button" className={'chip '+(active?'selected':'')} aria-pressed={active} onClick={onClick}>{children}</button>;
}
function CardGsBadge({score}:{score:number|null}){
 return <span className="ranking-score" aria-label={score===null?'此卡片尚無可計算的 GS':'卡片 GS 貢獻 +'+score+' GS'}>
  {score===null?'—':'+'+score}<small>GS</small>
 </span>;
}
function LapPicker({rules,lap,setLap}:{rules:LapRules;lap:number;setLap:(lap:number)=>void}){
 return <div className="lap-picker" role="group" aria-label="選擇週目">
  <div className="filter-label">週目</div>
  <div className="chips">{rules.labels.map((label,index)=><Chip key={index} active={lap===index+1} onClick={()=>setLap(index+1)}>{label}</Chip>)}</div>
 </div>;
}
function safeImageUrl(x:ImageEvidence|null|undefined):string|null{
 if(!x || !/^(items|cards)\/[a-zA-Z0-9_-]+(?:_art)?\.png$/.test(x.officialPath))return null;
 return ASSET_ROOT+x.officialPath;
}
function StageArtwork({name,path:src}:{name:string;path?:string}){
 const url=src&&/^maps\/[a-z0-9_]+\/minimap\.png$/.test(src)?ASSET_ROOT+src:null;
 const [failed,setFailed]=useState(false);
 useEffect(()=>setFailed(false),[url]);
 return <span className="art stage">{url&&!failed?
  <img className="stage-map-image" src={url} alt={name+'地圖縮圖'} loading="lazy" decoding="async" referrerPolicy="no-referrer" onError={()=>setFailed(true)}/>:
  <MapIcon size={26} strokeWidth={1.7}/>}</span>;
}
function Artwork({kind,entity,large=false,eager=false}:{kind:Kind;entity?:Equipment|Card|Monster|null;large?:boolean;eager?:boolean}){
 const item=kind==='item'?entity as Equipment:undefined;
 const card=kind==='card'?entity as Card:undefined;
 const monster=kind==='monster'?entity as Monster:undefined;
 const backup=safeImageUrl(item?.icon);
 const initial=safeImageUrl(item?.image??card?.image)??backup;
 const [imageUrl,setImageUrl]=useState(initial);
 useEffect(()=>setImageUrl(initial),[initial]);
 const Icon=kind==='card'?BookOpen:kind==='monster'?Target:kind==='stage'?MapIcon:item?.slot==='acc'?Gem:item?.slot==='weapon'?Swords:Shield;
 const frame=null as Monster['spriteFrame']|null;
 const edge=large?112:58;
 const scale=frame?Math.min((edge-8)/frame.width,(edge-8)/frame.height,large?1.5:1):1;
 return <span className={'art '+kind+(large?' large':'')}>
  {imageUrl?<img loading={large||eager?'eager':'lazy'} decoding="async" referrerPolicy="no-referrer" src={imageUrl} alt={entity?.name||'裝備圖片'}
   className={kind==='card'?'card-image':kind==='monster'?'art-image':imageUrl.endsWith('_art.png')?'art-image':'art-icon-image'}
   onError={()=>setImageUrl(imageUrl===initial&&backup!==initial?backup:null)}/>
  :frame&&/^sprites\/[\w-]+\.png$/.test(frame.url)?<span className="sprite-frame" role="img" aria-label={monster?.name||'怪物'}
   style={{width:frame.width*scale,height:frame.height*scale,
    backgroundImage:`url("${ASSET_ROOT+frame.url}")`,backgroundSize:`${frame.sheetWidth*scale}px ${frame.sheetHeight*scale}px`,
    backgroundPosition:`-${frame.x*scale}px -${frame.y*scale}px`}}/>
  :<Icon size={large?35:25} strokeWidth={1.5}/>}
 </span>;
}
function effects(e:GameEntry):string[]{
 return 'slot'in e?equipmentSearchEffects(e):e.bonuses;
}
function shortStats(e:GameEntry,max=3){return effects(e).slice(0,max).join(' · ')||('slot'in e?'無固定附加屬性':'效果未收錄');}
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
function sourceChapterMatches(source:Source,chapter:StageChapter,stages:Map<string,Stage>){
 return chapter==='all'||source.stageRefs.some(ref=>ref.verified&&String(stages.get(ref.stageId)?.chapter)===chapter);
}
function matchesSource(s:Source,filter:string,stages:Map<string,Stage>,stageId?:string){
 if(filter==='all')return true;
 if(s.verificationState!=='official')return false;
 if(s.sourceType!=='monsterDrop')return s.sourceType===filter;
 return s.stageRefs.some(ref=>ref.verified&&(!stageId||ref.stageId===stageId)&&
  (filter==='bossDrop'?ref.boss:filter==='monsterDrop'?!ref.boss:filter==='event'&&stages.get(ref.stageId)?.season));
}
const CARD_CATALOG_DESKTOP='(min-width: 1024px)';
const isCardDetail=(detail:string|null)=>detail?.startsWith('card:')||detail?.startsWith('card-base:');

function App(){
 const [catalog,setCatalog]=useState<Catalog|null>(null);
 const [error,setError]=useState('');
 const [state,setState]=useState<View>(readLocation);
 const [visibleCount,setVisibleCount]=useState(40);
 const [showFilters,setShowFilters]=useState(false);
 const detailTriggerRef=useRef<HTMLElement|null>(null);
 const detailCloseRef=useRef<HTMLButtonElement|null>(null);
 const focusedStage=state.stage;
 const [desktopCards,setDesktopCards]=useState(()=>matchMedia(CARD_CATALOG_DESKTOP).matches);
 const inspector=useRef<HTMLElement>(null);
 const cardWorkspace=desktopCards&&state.page==='cards'&&state.mode!=='stages';
 const modalDetail=cardWorkspace&&isCardDetail(state.detail)?null:state.detail;
 useEffect(()=>{
  const query=matchMedia(CARD_CATALOG_DESKTOP);
  const sync=()=>setDesktopCards(query.matches);
  query.addEventListener('change',sync);
  return ()=>query.removeEventListener('change',sync);
 },[]);
 useEffect(()=>{
  const ac=new AbortController();
  fetch(import.meta.env.BASE_URL+'data/catalog.json?schema=2',{signal:ac.signal,cache:'no-store'}).then(r=>{if(!r.ok)throw Error(String(r.status));return r.json()}).then(d=>{if(d.server!=='hans'||d.schemaVersion!==2||d.lapRules?.max!==6)throw Error('HANS 資料版本不相容');setCatalog(addRaidSources(d as Catalog))}).catch(e=>{if(e.name!=='AbortError')setError('資料載入失敗，請重新整理。')});
  return ()=>ac.abort();
 },[]);
 useEffect(()=>{
  if(!history.state)history.replaceState({scroll:0},'',location.href);
  const pop=()=>{setState(readLocation());requestAnimationFrame(()=>scrollTo(0,history.state?.scroll||0));};
  window.addEventListener('popstate',pop);return ()=>window.removeEventListener('popstate',pop);
 },[]);
 useEffect(()=>{document.body.style.overflow=modalDetail?'hidden':'';return ()=>{document.body.style.overflow='';};},[modalDetail]);
 const usagePrev=useRef<View|null>(null);
 useEffect(()=>{trackUsage(usageEvents(usagePrev.current,state));usagePrev.current=state;},[state]);
 useEffect(()=>setShowFilters(false),[state.page]);
 const {minGs,allLaps,includePlus}=state;
 const minGsValue=Math.max(0,Number(minGs)||0);
 useEffect(()=>setVisibleCount(40),[minGs,allLaps,includePlus,state.page,state.slot,state.job,state.tier,state.source,state.cardSources,state.query,state.attr,state.mode,state.stageType,state.stageChapter,state.showUnknown,state.lap,state.gsJob,state.raidDifficulty,state.cardVersions,state.cardRank,state.cardUnique]);
 const navigate=useCallback((patch:Partial<View>,top=false,replace=false)=>{
  const next={...state,...patch};
  if(cardWorkspace&&isCardDetail(next.detail)&&
   (next.query!==state.query||next.slot!==state.slot||next.mode!==state.mode||next.attr!==state.attr||
    next.cardVersions!==state.cardVersions||next.cardRank!==state.cardRank||next.cardSources!==state.cardSources||
    next.raidDifficulty!==state.raidDifficulty||next.cardUnique!==state.cardUnique||next.minGs!==state.minGs||
    next.allLaps!==state.allLaps||next.includePlus!==state.includePlus))next.detail=null;
  if(next.page==='cards'&&next.mode!=='stages'&&(state.page!==next.page||state.mode!==next.mode))Object.assign(next,loadCardQuick(next.mode));
  if(next.page==='cards'&&next.mode==='stages'&&state.mode!=='stages')next.raidDifficulty='all';
  if(next.page==='cards'&&next.mode!=='stages'&&state.page===next.page&&state.mode===next.mode&&('cardVersions' in patch||'cardRank' in patch||'cardUnique' in patch||'raidDifficulty' in patch))saveCardQuick(next.mode,next);
  history.replaceState({...history.state,scroll:scrollY},'',location.href);
  const url=pathFor(next);
  if(replace)history.replaceState({scroll:scrollY,detailParent:next.detail?history.state?.detailParent:false},'',url);
  else history.pushState({scroll:top?0:scrollY,detailParent:!!next.detail},'',url);
  setState(next);
  if(top)scrollTo({top:0,behavior:'instant'});
 },[state,cardWorkspace]);
 useEffect(()=>{if(state.page==='cards'&&state.mode!=='stages'&&!new URLSearchParams(location.search).has('cv'))history.replaceState(history.state,'',pathFor(state));},[state]);
 const stages=useMemo(()=>new Map((catalog?.stages||[]).map(x=>[x.id,x])),[catalog]);
 const monsters=useMemo(()=>new Map((catalog?.monsters||[]).map(x=>[x.id,x])),[catalog]);
 const items=useMemo(()=>new Map((catalog?.items||[]).map(x=>[x.id,x])),[catalog]);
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
    heading?.scrollIntoView({block:'start'});
    heading?.focus({preventScroll:true});
   });
   return;
  }
  detailTriggerRef.current=trigger;
  const page=result.kind==='item'?'items':result.kind==='card'?'cards':'stages';
  navigate({...EMPTY,page,lap:state.lap,gsJob:state.gsJob,showUnknown:state.showUnknown,detail:result.kind+':'+result.id},true);
 };
 const openDetail=(kind:Kind,id:string|number,plus=0,gearPreview='')=>{
  if(kind!=='stage'&&document.activeElement instanceof HTMLElement&&!document.activeElement.closest('.sheet,.card-catalog-inspector'))
   detailTriggerRef.current=document.activeElement;
  if(kind==='stage'){
   navigate({...EMPTY,page:'stages',stage:String(id),stageChapter:String(stages.get(String(id))?.chapter||'all') as StageChapter,lap:state.lap,gsJob:state.gsJob},true);
   return;
  }
  navigate({detail:(kind==='card'&&showRaids&&cards.get(Number(id))&&!cards.get(Number(id))?.raidVariant?'card-base':kind) +':'+id,plus,gearPreview,...(plus?{lap:catalog?.lapRules.max??6}:{})},false,cardWorkspace&&kind==='card'&&!!isCardDetail(state.detail));
 };
 const closeDetail=()=>navigate({detail:null},false,true);
 const backFromDetail=()=>{if(history.state?.detailParent)history.back();else closeDetail();};
 useEffect(()=>{
  if(!modalDetail||!catalog)return;
  const sheet=document.querySelector<HTMLElement>('.sheet');
  if(!sheet)return;
  detailCloseRef.current?.focus({preventScroll:true});
  const onDialogKey=(event:KeyboardEvent)=>{
   if(event.key==='Escape'){
    event.preventDefault();
    detailCloseRef.current?.click();
    return;
   }
   if(event.key!=='Tab')return;
   const focusable=Array.from(sheet.querySelectorAll<HTMLElement>('button:not([disabled]),a[href],input:not([disabled]),select:not([disabled]),textarea:not([disabled]),[tabindex]:not([tabindex="-1"])'))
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
 },[modalDetail,state.detail,catalog]);
 useEffect(()=>{
  const oldStage=state.detail?.match(/^stage:(.+)$/);
  if(oldStage&&catalog){
   navigate({...EMPTY,page:'stages',stage:oldStage[1],lap:state.lap,gsJob:state.gsJob},true,true);
  }
 },[state.detail,catalog,stages,navigate]);
 const selectedEquipmentSlot=useMemo(()=>catalog?normalizeEquipmentSlot(state.slot,state.job,catalog.items):state.slot,[catalog,state.slot,state.job]);
 useEffect(()=>{if(catalog&&state.page==='items'&&state.slot!==selectedEquipmentSlot)navigate({slot:selectedEquipmentSlot},false,true)},[catalog,state.page,state.slot,selectedEquipmentSlot,navigate]);
 const matchingEquip=useMemo(()=>catalog?.items.filter(i=>
  equipmentMatchesSlot(i,selectedEquipmentSlot)&&
  equipmentUsableBy(i,state.job)&&
  (i.sources.some(s=>matchesSource(s,state.source,stages)&&sourceChapterMatches(s,state.stageChapter,stages))||state.source==='all'&&state.stageChapter==='all')&&
  equipmentMatchesVersion(i,stages,state.tier,state.raidDifficulty,s=>matchesSource(s,state.source,stages)&&sourceChapterMatches(s,state.stageChapter,stages))&&
  entryMatches(i,state.query,state.attr)
  )||[],[catalog,selectedEquipmentSlot,state.job,state.tier,state.source,state.stageChapter,state.query,state.attr,state.raidDifficulty,stages]);
 const equip=useMemo(()=>matchingEquip.filter(i=>state.showUnknown||hasConfirmedAcquisition(i)),[matchingEquip,state.showUnknown]);
 const hiddenEquipCount=matchingEquip.length-equip.length;
 const cardList=useMemo(()=>cardVariants.filter(c=>(state.slot==='all'||c.equipSlot===state.slot)&&
  (state.cardSources.length===CARD_SOURCES.length||state.cardSources.some(source=>c.sources.some(s=>matchesSource(s,source,stages))))&&
  matchesCardQuick(c,state)&&
  entryMatches(c,state.query,state.attr)),[cardVariants,state.slot,state.cardSources,state.query,state.attr,state.raidDifficulty,state.cardVersions,state.cardRank,stages]);
 // Score and fully sort the filtered cards before slicing into 40-card pages.
 const rankedCards=useMemo(()=>{
  if(!catalog||state.page!=='cards'||state.mode!=='gs')return [];
  if(state.plus>0&&!allLaps){
   return cardList.map(card=>{const p=state.plus<=cardPlusLimit(card,catalog.lapRules)?state.plus:0;const score=p?plusCardScore(card,catalog.lapRules,p,state.gsJob):cardGsContribution(card,catalog.lapRules,state.lap,state.gsJob);return {card,score:score??0}}).sort((a,b)=>b.score-a.score||a.card.id-b.card.id);
  }
  return rankCardsByGs(cardList,catalog.lapRules,state.lap,state.gsJob);
 },[catalog,cardList,state.page,state.mode,state.lap,state.plus,allLaps,state.gsJob]);
 // "All laps" expands every card into one row per lap, keeping rows at or above the minimum GS.
 const lapRows=useMemo(()=>{
  if(!catalog||state.page!=='cards'||state.mode!=='gs'||!allLaps)return [];
  const rows:{card:Card;lap:number;plus:number;score:number}[]=[];
  for(const card of cardList)for(let lap=card.raidVariant?catalog.lapRules.max:1;lap<=catalog.lapRules.max;lap++){ // raid cards have one fixed score
   const score=cardGsContribution(card,catalog.lapRules,lap,state.gsJob);
   if(score!==null&&score>=minGsValue)rows.push({card,lap,plus:0,score});
  }
  if(includePlus)for(const card of cardList)for(let plus=1;plus<=5;plus++){
   const score=plusCardScore(card,catalog.lapRules,plus,state.gsJob);
   if(score!==null&&score>=minGsValue)rows.push({card,lap:catalog.lapRules.max,plus,score});
  }
  rows.sort((a,b)=>b.score-a.score||a.card.id-b.card.id||a.lap-b.lap||a.plus-b.plus);
  return state.cardUnique?highestCardVersions(rows,catalog.lapRules):rows;
 },[catalog,cardList,state.page,state.mode,state.gsJob,allLaps,includePlus,minGsValue,state.cardUnique]);
 const gsRows=useMemo(()=>{const rows=allLaps?[]:rankedCards.filter(({score})=>score>=minGsValue);return catalog&&state.cardUnique?highestCardVersions(rows,catalog.lapRules):rows},[catalog,allLaps,rankedCards,minGsValue,state.cardUnique]);
 const previewGsScores=useMemo(()=>{
  if(!catalog||state.page!=='cards')return new Map<number,number|null>();
  if(state.mode==='gs')return new Map<number,number|null>(rankedCards.map(({card,score})=>[card.id,score]));
  return new Map<number,number|null>(cardList.map(card=>[card.id,cardGsContribution(card,catalog.lapRules,state.lap,state.gsJob)]));
 },[catalog,cardList,rankedCards,state.page,state.mode,state.lap,state.gsJob]);
 const browseLocations=state.page==='stages'||state.mode==='stages';
 const showCardSources=state.page==='cards'&&state.mode!=='stages';
 const showRaids=browseLocations&&(!!state.raid||state.source==='raid');
 const reportHref=feedbackUrl(location.href);
 const rowPlus=(entry:GameEntry):number=>catalog&&state.page==='cards'&&!('slot'in entry)&&state.plus>0&&state.plus<=cardPlusLimit(entry as Card,catalog.lapRules)?state.plus:0;
 const list:GameEntry[]=state.page==='cards'?(state.mode==='gs'?(allLaps?lapRows.map(({card})=>card):gsRows.map(({card})=>card)):cardList):equip;
 const searchActive=Boolean(state.query.trim()||state.attr!=='all');
 const chapterOn=state.page==='items'&&state.mode==='list'&&state.stageChapter!=='all';
 const advancedCount=Number(state.attr!=='all')+Number(state.source!=='all')+Number(state.page==='items'&&state.showUnknown)+Number(chapterOn)+Number(showCardSources&&state.cardSources.length!==CARD_SOURCES.length);
 const attributeName=ATTRIBUTE_GROUPS.reduce<string|undefined>((found,group)=>{
  if(found)return found;
  for(const [key,label] of group.options)if(key===state.attr)return label;
  return undefined;
 },undefined)??(state.attr==='special'?'有特殊能力':Object.entries(abilityTriggers).find(([id])=>state.attr==='trigger:'+id)?.[1]);
 const appliedChips:{label:string;clear:()=>void}[]=[
  ...(state.attr!=='all'?[{label:attributeName||state.attr,clear:()=>navigate({attr:'all'})}]:[]),
  ...(state.source!=='all'?[{label:SOURCES[state.source]||state.source,clear:()=>navigate({source:'all'})}]:[]),
  ...(showCardSources&&state.cardSources.length!==CARD_SOURCES.length?[{label:'取得方式：'+(state.cardSources.map(s=>SOURCES[s]).join('、')||'未選取'),clear:()=>navigate({cardSources:CARD_SOURCES})}]:[]),
  ...(chapterOn?[{label:(state.stageChapter==='all'?'':stageChapterLabels[state.stageChapter]),clear:()=>navigate({stageChapter:'all',stage:null})}]:[]),
  ...(state.page==='items'&&state.showUnknown?[{label:'含取得方式未確認的裝備',clear:()=>navigate({showUnknown:false})}]:[])
 ];
 const clearSearchFilters=()=>navigate({plus:0,query:'',slot:'all',job:'all',tier:'all',source:'all',cardSources:CARD_SOURCES,attr:'all',stageChapter:'all',showUnknown:false,...defaultCardQuick(state.mode==='gs'?'gs':'list'),minGs:'',allLaps:false,includePlus:false});

 const [detailKind,...detailParts]=state.detail?.split(':')||[];
 const detailId=detailParts.join(':');
 const selectedItem=detailKind==='item'?items.get(Number(detailId)):undefined;
 const baseDetailId=Number(detailId);
 const selectedCard=(detailKind==='card'||detailKind==='card-base')&&catalog
  ?(detailKind==='card'&&showRaids?cards.get(raidCardId(baseDetailId,catalog.lapRules)):undefined)
   ??cards.get(baseDetailId)??cards.get(raidCardId(baseDetailId,catalog.lapRules))
  :undefined;
 const firstEntry=list[0];
 const firstListCard=cardWorkspace&&firstEntry&&!('slot' in firstEntry)?firstEntry:undefined;
 const firstRankedRow=state.mode==='gs'&&allLaps?lapRows[0]:undefined;
 const inspectorCard=cardWorkspace&&!modalDetail?(selectedCard??firstListCard):undefined;
 const inspectorPlus=selectedCard?state.plus:firstRankedRow?.plus??(firstListCard?rowPlus(firstListCard):0);
 const inspectorLap=selectedCard?state.lap:firstRankedRow?.lap??state.lap;
 useEffect(()=>{if(inspector.current)inspector.current.scrollTop=0},[inspectorCard?.id]);
 const openCardRow=(card:Card,lap:number,plus:number)=>{
  if(document.activeElement instanceof HTMLElement)detailTriggerRef.current=document.activeElement;
  navigate({detail:'card:'+card.id,lap,plus,gearPreview:''},false,cardWorkspace&&!!isCardDetail(state.detail));
 };
 const renderCardDetail=(card:Card,lap:number,plus:number)=>catalog&&<CardDetail key={card.id} card={card}
  allCards={cardVariants}
  rules={catalog.lapRules} lap={lap} plus={plus} gsJob={state.gsJob}
  setPlus={plus=>navigate({detail:state.detail??'card:'+card.id,plus,lap:catalog.lapRules.max},false,!!state.detail)}
  setLap={lap=>navigate({detail:state.detail??'card:'+card.id,lap,plus:0},false,!!state.detail)}
  setGsJob={gsJob=>navigate({gsJob},false,true)} stages={stages} monsters={monsters} openDetail={openDetail}/>;
 const selectedMonster=detailKind==='monster'?monsters.get(detailId):undefined;
 const otherResults=!catalog?[]:state.page==='items'
  ?cardVariants.filter(card=>entryMatches(card,state.query,state.attr))
  :catalog.items.filter(item=>(state.showUnknown||hasConfirmedAcquisition(item))&&entryMatches(item,state.query,state.attr));
 const listGearOptions=(item:Equipment)=>equipmentVersionOptions(item,stages,undefined,s=>matchesSource(s,state.source,stages)&&sourceChapterMatches(s,state.stageChapter,stages),state.raidDifficulty).filter(v=>state.tier==='all'||String(v.tier)===state.tier);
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
 const categoryNav=(placement:string)=><nav className={'bottom-nav '+placement} aria-label="主要分類">
  {([['items',Shield,'裝備'],['cards',BookOpen,'卡片'],['stages',MapIcon,'關卡'],['skills',WandSparkles,'職業'],['combat',SlidersHorizontal,'遊戲機制']] as const).map(([page,Icon,label])=>{
   const group=NAV_GROUP[state.page]??state.page,on=group===page;
   return <button type="button" key={page} className={on?'active':''} onClick={()=>{if(!on)navigate({...EMPTY,page,lap:state.lap,gsJob:state.gsJob,showUnknown:state.showUnknown},true)}} aria-current={on?'page':undefined}><Icon size={21}/><span>{label}</span></button>;})}
 </nav>;
 return <>
  <a className="wiki-skip" href="#wiki-main">跳到主要內容</a>
  <SiteTopLinks feedbackHref={reportHref}/>
  <HandoverNotice/>
  <header className="topbar">
   <div className="top-inner">
    <span className="brand-mark" aria-hidden="true">H</span>
    <span className="brand-names"><strong>RO 倖存者｜<wbr/><span className="brand-title-suffix">HANS 粉絲維基 <span className="private-use-label">私人用</span></span></strong><small>非官方玩家製作{PUBLIC_MODE?'':' · 開發預覽'}</small></span>
    <SiteLookup index={lookupIndex} error={error} blocked={!!state.detail} onSelect={selectLookupResult}/>
    {categoryNav('bottom-nav-desktop')}
   </div>
  </header>
  {categoryNav('bottom-nav-mobile')}
  <main className="container" id="wiki-main" tabIndex={-1}>
   <section className="content-section">
    <div className="section-heading"><div className="section-title"><h1>{LABELS[state.page]}</h1>{state.page!=='talents'&&state.page!=='skills'&&state.page!=='balance'&&state.page!=='sets'&&state.page!=='events'&&state.page!=='notes'&&state.page!=='experience'&&state.page!=='combat'&&state.page!=='fusion'&&state.page!=='card-loadout'&&state.page!=='card-market'&&!(state.page==='stages'&&state.query.trim())&&<span className="heading-count">
      {state.page==='items'?equip.length:state.page==='cards'?(state.mode==='gs'?(allLaps?lapRows.length:gsRows.length):cardList.length):showRaids?raids.length:catalog?.stages.filter(stage=>matchesStageType(stage,state.stageType)&&(state.stageChapter==='all'||String(stage.chapter)===state.stageChapter)).length||0}
     </span>}</div>{(state.page==='items'||state.page==='cards')&&<div className="section-actions"><a href="?page=combat#discovery" className="search-more calculator-entry combat-guide-section-link">尋寶率與掉落</a></div>}</div>
    {(()=>{const group=NAV_GROUP[state.page]??state.page,tabs=SUB_TABS[group];return tabs&&<div className="segment sub-tabs" role="group" aria-label={LABELS[group]+'分頁'}>{tabs.map(([page,label])=><button type="button" key={page} className={state.page===page?'on':''} aria-pressed={state.page===page} onClick={()=>{if(page!==state.page)navigate({...EMPTY,page,lap:state.lap,gsJob:state.gsJob,showUnknown:state.showUnknown},true)}}>{label}</button>)}</div>;})()}
    {state.page==='card-market'?(catalog?<CardMarket cards={cardVariants} rules={catalog.lapRules}/>:<p role="status">{error||'讀取中…'}</p>):state.page==='card-loadout'?(catalog?<CardLoadout cards={cardVariants} stages={stages} rules={catalog.lapRules}
     lap={state.lap} job={state.gsJob} onContext={(lap,gsJob)=>navigate({lap,gsJob},false,true)}/>:<p role="status">{error||'讀取中…'}</p>):state.page==='combat'?<CombatGuide/>:state.page==='fusion'?(catalog?<Suspense fallback={<p role="status">讀取中…</p>}><FusionModes><FusionPlanner cards={catalog.cards} rules={catalog.lapRules} attr={state.attr} onAttr={attr=>navigate({attr},false,true)}/></FusionModes></Suspense>:<p role="status">讀取中…</p>):state.page==='sets'?<GearSetGuide standalone/>:state.page==='events'?<GameNotes standalone/>:state.page==='notes'?<GameAnnouncements/>:state.page==='experience'?<Suspense fallback={<p role="status">讀取中…</p>}><ExperienceCalculator onClose={()=>navigate({...EMPTY,page:'stages'},true)}/></Suspense>:state.page==='balance'?<BalanceHistory/>:state.page==='talents'?<TalentSimulator jobId={state.tj} token={state.tb} packed={state.t} onRoute={(tj,tb,t,replace=false)=>navigate({tj,tb,t,page:'talents'},false,replace)}/>:state.page==='skills'?<SkillsEncyclopedia jobId={state.skillJob} rank={state.skillRank} query={state.query} selectedId={state.skillId} onChange={(patch,replace=true)=>navigate(patch,false,replace)}/>:<>
    {error&&<div className="empty-state">{error}</div>}
    {!catalog&&!error&&<div className="empty-state">讀取中…</div>}
    {catalog&&<>
     {browseLocations&&<div className="segment raid-view-switch" role="group" aria-label="關卡瀏覽方式">
      <button type="button" className={!showRaids?'on':''} aria-pressed={!showRaids} onClick={()=>navigate({raid:null,source:state.source==='raid'?'all':state.source,detail:null})}>一般／活動關卡</button>
      <button type="button" className={showRaids?'on':''} aria-pressed={showRaids} onClick={()=>navigate({raid:'all',stage:null,detail:null})}>團隊副本</button>
     </div>}
     {showRaids?<RaidBrowser selected={state.raid} items={items} cards={cards} openDetail={openDetail}
      page={state.page} view={state} data={catalog} onChange={(patch,replace=false)=>navigate(patch,false,replace)}
      onSelect={raid=>navigate({raid})}/>:<>
     <section className="search-panel" aria-label="本頁搜尋與篩選">
      <div className="search-field">
       <Search size={20} aria-hidden="true"/>
       <input aria-label={state.page==='stages'?'搜尋關卡或掉落':'搜尋裝備、卡片或屬性'} placeholder={state.page==='stages'?'篩選關卡、怪物或掉落物':'篩選名稱或屬性'} value={state.query} onChange={event=>navigate({query:event.target.value,stage:null},false,true)}/>
       {state.query&&<button type="button" className="search-clear" aria-label="清除搜尋" onClick={()=>navigate({query:'',stage:null},false,true)}><X size={18}/></button>}
      </div>
      {state.page!=='stages'&&<div className="primary-filters catalog-filters">
       {state.page==='items'?<>
        <EquipmentSlotSelect label="裝備部位" items={catalog.items} job={state.job} value={state.slot} onChange={slot=>navigate({slot})}/>
        <EquipmentJobSelect label="職業" data={catalog} value={state.job} onChange={job=>navigate({job,slot:normalizeEquipmentSlot(state.slot,job,catalog.items)})}/>
        <CatalogSelect label="裝備等級" value={state.tier} options={TIER_FILTER_OPTIONS} onChange={tier=>navigate({tier})}/>
        {state.mode==='list'&&<CatalogSelect label="副本裝備難度" value={state.raidDifficulty} options={raidDifficultyOptions} onChange={raidDifficulty=>navigate({raidDifficulty,...(raidDifficulty==='all'?{source:state.source==='raid'?'all':state.source}:{source:'raid',stageChapter:'all',raid:null})})}/>}
       </>:<>
        {!showCardSources&&<CatalogSelect label="團本卡難度" value={state.raidDifficulty} options={raidDifficultyOptions} onChange={raidDifficulty=>navigate({raidDifficulty})}/>}
        <CatalogSelect label="鑲嵌部位" value={state.slot} options={[['all','全部部位'],...Object.entries(CARD_SLOTS)]} onChange={slot=>navigate({slot})}/>
        {state.mode!=='stages'&&<CatalogSelect label="特殊能力" value={state.attr==='special'||state.attr.startsWith('trigger:')?state.attr:'all'} options={[['all','全部卡片'],['special','有特殊能力'],...Object.entries(abilityTriggers).map(([id,label]):[string,string]=>['trigger:'+id,label])]} onChange={attr=>navigate({attr})}/>}
        {state.mode!=='stages'&&<CatalogSelect label="週目" value={String(state.lap)} options={catalog.lapRules.labels.map((label,index)=>[String(index+1),label])} onChange={lap=>navigate({lap:Number(lap),plus:0})}/>}
       </>}
      </div>}
      <div className="catalog-actions">
       {(state.page==='items'||state.page==='cards')&&<div className={'segment'+(state.page==='cards'?' card-view-tabs':'')} role="group" aria-label="瀏覽方式">
        <button type="button" aria-pressed={state.mode==='list'} className={state.mode==='list'?'on':''} onClick={()=>navigate({mode:'list',...(state.page==='cards'?{source:'all'}:{})})}>依{state.page==='items'?'裝備':'卡片'}看</button>
        <button type="button" aria-pressed={state.mode==='stages'} className={state.mode==='stages'?'on':''} onClick={()=>navigate({mode:'stages'})}>依關卡看</button>
        {state.page==='cards'&&<button type="button" aria-pressed={state.mode==='gs'} className={state.mode==='gs'?'on':''} onClick={()=>navigate({mode:'gs',source:'all'})}>GS 高→低</button>}
       </div>}
       {state.page==='cards'&&state.mode!=='stages'&&<CardKindFilter filters={state} onChange={patch=>navigate(patch)}/>}
       <div className="search-filter-row">
        <button className="search-more filter-trigger" type="button" aria-expanded={showFilters} aria-controls="advanced-filters" onClick={()=>setShowFilters(value=>!value)}><SlidersHorizontal size={16} aria-hidden="true"/>更多篩選{advancedCount>0?'（'+advancedCount+'）':''}<ChevronDown size={15} aria-hidden="true"/></button>
        {state.page==='items'&&state.mode!=='stages'&&<button type="button" className="search-more" onClick={()=>navigate({mode:'stages',raid:'all',stage:null},true)}>查團隊副本</button>}
       </div>
      </div>
      {showCardSources&&<CardQuickPanel key={state.mode} filters={state} gs={state.mode==='gs'} count={list.length} onChange={patch=>navigate(patch)} />}
      {advancedCount>0&&<div className="search-filter-row applied-row"><span className="applied-filters" id="applied-label">已套用：</span><ul className="applied-chips" aria-labelledby="applied-label">{appliedChips.map(chip=><li key={chip.label}><button type="button" className="chip selected applied-chip" onClick={chip.clear} aria-label={'移除篩選：'+chip.label}>{chip.label}<X size={14} aria-hidden="true"/></button></li>)}</ul><button className="search-more clear-extra" type="button" onClick={()=>navigate({attr:'all',source:'all',cardSources:CARD_SOURCES,showUnknown:false,stageChapter:'all',...(state.page==='items'?{raidDifficulty:'all'}:{})})}>清除進階條件</button></div>}
      <div className="filter-panel" id="advanced-filters" hidden={!showFilters}>
       {showCardSources&&<div className="card-source-filters filter-block" role="group" aria-labelledby="card-source-label">
        <div className="card-source-heading"><span id="card-source-label" className="filter-label">取得方式</span>
         <button className="search-more" type="button" onClick={()=>navigate({cardSources:state.cardSources.length===CARD_SOURCES.length?[]:CARD_SOURCES})}>{state.cardSources.length===CARD_SOURCES.length?'取消全選':'全選'}</button>
        </div>
        <div className="chips">{CARD_SOURCES.map(source=>{
         const selected=state.cardSources.includes(source);
         return <Chip key={source} active={selected} onClick={()=>navigate({cardSources:selected?state.cardSources.filter(value=>value!==source):[...state.cardSources,source]})}>
          <span className="card-source-check" aria-hidden="true">{selected&&<Check size={15}/>}</span>{SOURCES[source]}
         </Chip>;
        })}</div>
       </div>}
       {state.page==='items'&&state.mode==='list'&&<div className="filter-block"><div className="filter-label">裝備章節</div><div className="chips"><Chip active={state.stageChapter==='all'} onClick={()=>navigate({stageChapter:'all',stage:null})}>全部章節</Chip>{Object.entries(stageChapterLabels).map(([value,label])=><Chip key={value} active={state.stageChapter===value} onClick={()=>navigate({stageChapter:parseStageChapter(value),stage:null,raidDifficulty:'all',source:state.source==='raid'?'all':state.source})}>{label}</Chip>)}</div></div>}
       {ATTRIBUTE_GROUPS.map(group=><div key={group.label} className="filter-block"><div className="filter-label">{group.label}</div><div className="chips">{group.options.map(([key,label])=><Chip key={key} active={state.attr===key} onClick={()=>navigate({attr:state.attr===key?'all':key})}>{label}</Chip>)}</div></div>)}
       {state.page==='cards'&&<div className="filter-block"><div className="filter-label">卡片特殊效果</div><div className="chips">{Object.values(abilityTags).map(label=><Chip key={label} active={state.attr===label} onClick={()=>navigate({attr:state.attr===label?'all':label})}>{label}</Chip>)}</div></div>}
       {!showCardSources&&<div className="filter-block"><div className="filter-label">取得方式</div><div className="chips"><Chip active={state.source==='all'} onClick={()=>navigate({source:'all',...(state.page==='items'?{raidDifficulty:'all'}:{})})}>全部</Chip>{Object.entries(SOURCES).filter(([v])=>state.page==='items'||['monsterDrop','bossDrop','event','raid'].includes(v)).map(([v,name])=><Chip key={v} active={state.source===v} onClick={()=>navigate({source:v,...(state.page==='items'&&v!=='raid'?{raidDifficulty:'all'}:{})})}>{name}</Chip>)}</div></div>}
       {state.page==='items'&&<div className="source-visibility"><label className="toggle"><input type="checkbox" checked={state.showUnknown} onChange={event=>navigate({showUnknown:event.target.checked})}/>顯示取得方式未確認的裝備</label>{!state.showUnknown&&hiddenEquipCount>0&&<small>已隱藏 {hiddenEquipCount} 件未核實裝備</small>}</div>}
       <button className="search-more" type="button" onClick={()=>{clearSearchFilters();setShowFilters(false)}}>清除所有篩選</button>
      </div>
     </section>
     {(state.page==='items'||state.page==='cards')&&<>
      {state.page==='cards'&&state.mode!=='stages'&&<div className="catalog-card-tools">
       {!(state.mode==='gs'&&allLaps)&&<div className="plus-view"><label className="combat-field">合成等級<select value={String(state.plus)} onChange={e=>{const plus=Number(e.target.value);navigate(plus>0?{plus,lap:catalog.lapRules.max}:{plus:0})}}><option value="0">依週目</option>{[1,2,3,4,5].map(n=><option key={n} value={n}>{'改⁵＋'+n}</option>)}</select></label>{state.plus>0&&<p className="card-gs-note">列表每張卡顯示改⁵＋{state.plus}的效果。一般卡、小王卡最高＋3，不能合成到這級的卡維持原樣；副本卡依副本合成倍率試算（首領最高＋5、精英最高＋3），GS 還未確認的卡不顯示分數，排序時放在最後。</p>}</div>}
       <MissingDataPanel reportHref={reportHref}/>
       <details className="combat-details">
        <summary>GS 設定</summary>
        <div className="gs-ranking-panel">
         <GsClassPicker rules={catalog.lapRules} gsJob={state.gsJob} onChange={gsJob=>navigate({gsJob})}/>
         {state.mode==='gs'&&<div className="gs-filter-row">
          <label className="combat-field">最低 GS<input type="number" inputMode="numeric" min="0" value={minGs} placeholder="不限" onChange={e=>navigate({minGs:e.target.value},false,true)}/></label>
          <label className="gs-all-laps"><input type="checkbox" checked={allLaps} onChange={e=>navigate({allLaps:e.target.checked,includePlus:e.target.checked&&includePlus})}/> 同時列出所有週目（一般～改5）</label>
          {allLaps&&<label className="gs-all-laps"><input type="checkbox" checked={includePlus} onChange={e=>navigate({includePlus:e.target.checked})}/> 加列 ・改⁵＋1～＋5（試算）</label>}
          {allLaps&&includePlus&&<p className="card-gs-note">依 V0.19.2 客戶端試算。一般卡、小王卡最高 ＋3，MVP、隱藏王最高 ＋5。點卡片可看該級效果，遊戲面板分數仍待逐張驗證。</p>}
         </div>}
        </div>
       </details>
       <CardSetPreview cards={cards} lap={state.lap} openDetail={openDetail}/>
      </div>}
      {state.mode!=='stages'?<div className={cardWorkspace&&inspectorCard?'card-catalog-workspace':'catalog-list-frame'}><div className="cards-list">
       {state.mode==='gs'&&allLaps&&lapRows.slice(0,visibleCount).map((row,index)=><LootResult eagerArt={index<4} key={row.card.id+':'+row.lap+':'+row.plus} entry={row.card} rules={catalog.lapRules} lap={row.lap} plus={row.plus}
        active={inspectorCard?.id===row.card.id&&inspectorLap===row.lap&&inspectorPlus===row.plus}
        onOpen={()=>openCardRow(row.card,row.lap,row.plus)} source={sourceLine(row.card)} score={row.score}/>)}
       {!(state.mode==='gs'&&allLaps)&&list.slice(0,visibleCount).map((entry,index)=>{
        const versions='slot'in entry?listGearOptions(entry):[],chosen=versions[0],filteredVersion=state.raidDifficulty!=='all'||state.tier!=='all'||state.stageChapter!=='all';
        const suffix='slot'in entry&&chosen?(state.raidDifficulty!=='all'?(versions.length===1?gearVersionSuffix(chosen):'・'+(raidGearDifficulty(chosen.difficulty)?.name??'普通副本')):state.stageChapter==='4'&&versions.length===1?'・四章T'+chosen.tier:state.stageChapter==='3'?equipmentChapterSuffix({itemId:entry.id,tier:8,ilvl:71},!!entry.chapterThree,entry.sources.some(src=>src.chapterThree)):undefined):undefined;
        return <LootResult eagerArt={index<4} key={entry.id} entry={entry} rules={catalog.lapRules} lap={rowPlus(entry)?catalog.lapRules.max:state.lap} plus={rowPlus(entry)}
         active={inspectorCard?.id===entry.id&&inspectorPlus===rowPlus(entry)}
         onOpen={openDetail} gearPreview={filteredVersion&&chosen?gearVersionKey(chosen):undefined} source={sourceLine(entry)} score={rowPlus(entry)?plusCardScore(entry as Card,catalog.lapRules,rowPlus(entry),state.gsJob):previewGsScores.get(entry.id)}
         tier={'slot'in entry?(filteredVersion&&versions.length?formatEquipmentTiers(versions)+(state.raidDifficulty!=='all'?'・'+(raidGearDifficulty(chosen?.difficulty)?.name??'普通'):''):equipmentTier(entry,stages).text):undefined}
         nameSuffix={suffix}
         effect={'slot'in entry?(state.raidDifficulty!=='all'&&chosen&&versions.length===1?[...equipmentBaseStats(entry,chosen),...fixedEquipmentEffects(entry,chosen)].slice(0,3).join(' · '):matchedEffect(entry,state.query,state.attr)||undefined):undefined}/>;
       })}
       {list.length>visibleCount&&<button type="button" className="load-more" onClick={()=>setVisibleCount(v=>v+40)}>顯示更多（還有 {list.length-visibleCount} 件）</button>}
       {!list.length&&<div className="search-empty-recovery"><EmptyState>{state.mode==='gs'&&state.page==='cards'
         ?(cardList.length?'目前篩選沒有可計分的卡片。':'目前沒有符合篩選條件的卡片。')
         :hiddenEquipCount>0&&state.page==='items'?'找到的裝備目前沒有核實取得方式，可選擇顯示未確認裝備。':'沒有符合條件的裝備或卡片'}</EmptyState>
        {hiddenEquipCount>0&&state.page==='items'&&<button type="button" className="search-more" onClick={()=>navigate({showUnknown:true})}>顯示未確認裝備</button>}
        <button type="button" className="search-more" onClick={clearSearchFilters}>清除搜尋與篩選</button>
         {state.mode==='gs'&&<button type="button" className="search-more" onClick={()=>navigate({mode:'list'})}>回依卡片看</button>}
       </div>}
      </div>{inspectorCard&&<aside ref={inspector} className="card-catalog-inspector" aria-label="卡片詳情" tabIndex={0}>
       {renderCardDetail(inspectorCard,inspectorLap,inspectorPlus)}
      </aside>}</div>:<StageBrowser key={state.page} data={catalog} initialKind={state.page==='cards'?'card':'item'} query={state.query} attr={state.attr} stageType={state.stageType} stageChapter={state.stageChapter} onChapterChange={stageChapter=>navigate({stageChapter,stage:null})} onStageTypeChange={stageType=>navigate({stageType,stage:null})} focusedStage={focusedStage} openDetail={openDetail} slot={state.slot} job={state.page==='items'?state.job:'all'} onGearChange={state.page==='items'?(slot,job)=>navigate({slot,job}):undefined} tierFilter={state.page==='items'?state.tier:'all'} source={state.source} showUnknown={state.showUnknown} gsJob={state.gsJob} lap={state.lap} setLap={lap=>navigate({lap})}/>}
      {state.mode==='list'&&searchActive&&otherResults.length>0&&<details className="search-extra">
       <summary className="search-subtitle">其他{state.page==='items'?'卡片':'裝備'}結果（{otherResults.length}）</summary>
       <div className="cards-list">{otherResults.slice(0,40).map(entry=><LootResult key={entry.id} entry={entry} rules={catalog.lapRules}
        lap={state.lap} onOpen={openDetail} source={sourceLine(entry)}
        tier={'slot'in entry?equipmentTier(entry,stages).text:undefined}
        score={'slot'in entry?undefined:cardGsContribution(entry,catalog.lapRules,state.lap,state.gsJob)}/>)}
       {otherResults.length>40&&<button className="load-more" type="button" onClick={()=>navigate({page:state.page==='items'?'cards':'items',mode:'list',slot:'all',job:'all'},true)}>查看更多{state.page==='items'?'卡片':'裝備'}</button>}</div>
      </details>}
     </>}
     {state.page==='stages'&&<StageBrowser data={catalog} query={state.query} attr={state.attr} stageType={state.stageType} stageChapter={state.stageChapter} onChapterChange={stageChapter=>navigate({stageChapter,stage:null})} onStageTypeChange={stageType=>navigate({stageType,stage:null})} focusedStage={focusedStage} openDetail={openDetail} source={state.source} gsJob={state.gsJob} lap={state.lap} setLap={lap=>navigate({lap})}/>}
    </>}
    </>}
    </>}
   </section>
  </main>
  <SiteFooter publicMode={PUBLIC_MODE}/>
  {modalDetail&&catalog&&<div className="sheet-backdrop" onMouseDown={e=>{if(e.target===e.currentTarget)closeDetail()}}>
   <section className="sheet" role="dialog" aria-modal="true" aria-label="詳細資訊"><div className="sheet-grab"/>
    <div className="sheet-head"><button className="back-button" onClick={backFromDetail}><ArrowLeft size={19}/>返回</button><FeedbackLink href={feedbackUrl(location.href,selectedCard?.id)}>回報資料</FeedbackLink><button ref={detailCloseRef} className="icon-button" aria-label="關閉" onClick={closeDetail}><X size={19}/></button></div>
    <div className="sheet-body">
     {selectedItem&&<EquipmentDetail key={selectedItem.id} item={selectedItem} rules={catalog.lapRules} lap={state.lap} tierFilter={state.page==='items'?state.tier:'all'} raidDifficulty={state.raidDifficulty} gearPreview={state.gearPreview} onGearPreview={gearPreview=>navigate({gearPreview},false,true)} stages={stages} monsters={monsters} openDetail={openDetail}/>}
     {selectedCard&&renderCardDetail(selectedCard,state.lap,state.plus)}
     {selectedMonster&&<MonsterDetail monster={selectedMonster} data={catalog} lap={state.lap} gsJob={state.gsJob} stages={stages} openDetail={openDetail}/>}
      {!selectedItem&&!selectedCard&&!selectedMonster&&<EmptyState>找不到這筆資料</EmptyState>}
    </div>
   </section>
  </div>}
 </>;
}
function CardKindFilter({filters,onChange}:{filters:CardQuickFilters;onChange:(patch:Partial<CardQuickFilters>)=>void}){
 const kind=cardKind(filters);
 const kinds:ReadonlyArray<readonly [string,string,Partial<CardQuickFilters>]>=[['all','全部',{cardVersions:CARD_VERSIONS,raidDifficulty:'all'}],['normal','一般卡',{cardVersions:NORMAL_KIND_VERSIONS,raidDifficulty:'all'}],['raid','副本卡',{cardVersions:RAID_KIND_VERSIONS,raidDifficulty:'all'}]];
 return <div className="card-kind-filter">
  <div className="segment card-kind-tabs" role="group" aria-label="卡片種類">{kinds.map(([id,label,patch])=><button key={id} type="button" className={kind===id?'on':''} aria-pressed={kind===id} onClick={()=>onChange(patch)}>{label}</button>)}</div>
  {kind==='raid'&&<CatalogSelect label="副本難度" value={raidChoice(filters)} options={[['all','全部難度'],['0',RAID_DIFFICULTIES[0].name],['hard','高難度（全部）'],...RAID_DIFFICULTIES.filter(d=>d.id>0).map(d=>[String(d.id),d.name] as const)]} onChange={choice=>onChange(raidChoicePatch(choice))}/>}
 </div>;
}
function MissingDataPanel({reportHref}:{reportHref?:string}){
 const gaps:ReadonlyArray<readonly [string,string]>=[
  ['俄塞里斯卡片 改⁵＋2～＋5 的 GS','只有改⁵＋1（240 GS）有遊戲實測。'],
  ['副本卡＋1～＋5 的效果倍率與 GS','倍率取自公開客戶端預設值，高難度卡能否合成＋N 也未證實。'],
  ['扣血卡高等級（如闇●騎士領主 賽依連卡片 改⁵＋5）','最大 HP 減幅放大後超過 100%，遊戲怎麼顯示、怎麼算 GS 還不清楚。'],
  ['卡片 GS 換算','屬試算，尚未和遊戲面板逐張比對。'],
 ];
 return <details className="missing-panel">
  <summary><span className="missing-title">資料缺口，歡迎補充</span><span className="missing-count">{gaps.length} 項</span></summary>
  <ul className="missing-items">{gaps.map(([title,note])=><li key={title}><strong>{title}</strong><span>{note}</span></li>)}</ul>
  <p className="missing-help">手上有遊戲內截圖（卡片詳情的 GS 那一行最有用）或實測數字嗎？按「回報資料」告訴我們，也可以到社群或 Discord 找「大M」。感謝大家一起把資料補齊。</p>
  {reportHref&&<a className="missing-report" href={reportHref} target="_blank" rel="noopener noreferrer">回報資料</a>}
 </details>;
}
function CardQuickPanel({filters,gs,count,onChange}:{filters:CardQuickFilters;gs:boolean;count:number;onChange:(patch:Partial<CardQuickFilters>)=>void}){
 const labels:Record<CardVersion,string>={normal:'一般卡片',raid:'普通團本',hard:'惡夢以上'};
 const ranks:ReadonlyArray<readonly [CardRank,string]>=[['all','全部'],['normal','小怪'],['mini','小王'],['mvp','MVP']];
 const all=CARD_VERSIONS.every(v=>filters.cardVersions.includes(v));
 const versions=all?'全部版本':filters.cardVersions.map(v=>labels[v]).join('、')||'未選版本';
 const rank=ranks.find(([id])=>id===filters.cardRank)?.[1];
 const difficulty=RAID_DIFFICULTIES.find(d=>String(d.id)===filters.raidDifficulty)?.name;
 return <section className="card-quick-panel" aria-label="卡片快速篩選">
  <details open={gs||undefined} className="card-quick-disclosure">
   <summary><strong>卡片版本與類型</strong><small>{versions} · {rank}{difficulty?' · '+difficulty:''}{gs&&filters.cardUnique?' · 僅最高 GS':''}</small></summary>
   <div className="card-quick-options">
    <div className="card-source-heading"><span className="filter-label">卡片版本</span><button className="search-more" type="button" onClick={()=>onChange({cardVersions:all?[]:CARD_VERSIONS,raidDifficulty:'all'})}>{all?'取消版本全選':'版本全選'}</button></div>
    <div className="card-quick-versions" role="group" aria-label="卡片版本篩選">{CARD_VERSIONS.map(v=><label key={v} className={'card-quick-choice'+(filters.cardVersions.includes(v)?' selected':'')}>
     <input type="checkbox" checked={filters.cardVersions.includes(v)} onChange={e=>onChange({cardVersions:CARD_VERSIONS.filter(k=>k===v?e.target.checked:filters.cardVersions.includes(k)),...(v==='hard'?{raidDifficulty:'all'}:{})})}/><span>{labels[v]}</span>
    </label>)}</div>
    <div className="segment card-quick-ranks" role="group" aria-label="卡片類型">{ranks.map(([id,label])=><button key={id} type="button" className={filters.cardRank===id?'on':''} aria-pressed={filters.cardRank===id} onClick={()=>onChange({cardRank:id})}>{label}</button>)}</div>
    {filters.cardVersions.includes('hard')&&<CatalogSelect label="團本卡難度" value={filters.raidDifficulty} options={[['all','所有高難度'],...RAID_DIFFICULTIES.filter(d=>d.id>0).map(d=>[String(d.id),d.name] as const)]} onChange={raidDifficulty=>onChange({raidDifficulty})}/>}
    {gs&&<label className="gs-all-laps card-quick-unique"><input type="checkbox" checked={filters.cardUnique} onChange={e=>onChange({cardUnique:e.target.checked})}/>同卡片僅顯示最高 GS 版本</label>}
   </div>
  </details>
  <div className="card-quick-status" role="status"><strong>{count.toLocaleString('zh-TW')} 筆結果</strong></div>
 </section>;
}
function GsClassPicker({rules,gsJob,onChange}:{rules:LapRules;gsJob:string;onChange:(job:string)=>void}){
 const selected=gsScalingForJob(rules,gsJob);
 return <div className="gs-class-picker" role="group" aria-label="GS 計算類型">
  <span className="gs-class-label">GS 計算類型</span>
  <div className="gs-class-options">{GS_SCALING_LABELS.map(({id,label})=>{
   const representative=gsRepresentativeJob(rules,id);
   if(!representative)return null;
   return <button type="button" key={id} className={'gs-class-choice'+(selected===id?' selected':'')}
    aria-pressed={selected===id} onClick={()=>onChange(representative)}>{label}</button>;
  })}</div>
  {!selected&&<p className="gs-unknown">請重新選擇計算類型。</p>}
 </div>;
}
function LootResult({entry,rules,lap,plus=0,source,tier,effect,score,nameSuffix,gearPreview,eagerArt,active,onOpen}:{
 entry:GameEntry;rules:LapRules;lap:number;plus?:number;source?:string;tier?:string;effect?:string;score?:number|null;nameSuffix?:string;gearPreview?:string;eagerArt?:boolean;active?:boolean;
 onOpen:(kind:'item'|'card',id:number,plus?:number,gearPreview?:string)=>void;
}){
 const item='slot'in entry?entry:null;
 const card='slot'in entry?null:entry;
 return <button type="button" aria-current={active||undefined} className={'result-card loot-result'+(card?' card-with-gs':'')} onClick={()=>onOpen(item?'item':'card',entry.id,plus,gearPreview)}>
  <Artwork kind={item?'item':'card'} entity={entry} eager={eagerArt}/>
  <span className="result-main"><strong>{card?cardName(card,rules,lap)+(plus?'+'+plus:''):entry.name+(nameSuffix||'')}{plus>0&&<small className="plus-tag"> 試算</small>}</strong>
   <span className="result-sub"><span>{item?weaponLabel(item)||SLOTS[item.slot]||item.slot:cardSlot(card!)}{tier?' · '+tier:''}</span>
    <span>{effect||(card?cardEffects(card,rules,lap,plus&&card?cardPlusMultiplier(card,rules,plus):undefined).join(' · '):shortStats(entry,3))}</span></span>
   {source&&<small className="result-place">{source}</small>}
   {card&&<CardVersionPrice card={card} rules={rules} lap={lap} plus={plus}/>}
  </span>
  {card?<CardGsBadge score={score??null}/>:<ChevronRight className="list-arrow" size={18}/>}
 </button>;
}
function CardVersionPrice({card,rules,lap,plus}:{card:Card;rules:LapRules;lap:number;plus:number}){
 const regular=!card.raidVariant&&!plus;
 return <CardTradePrice tradeKey={cardVersionKey(card,lap,plus)} estimate={regular&&lap===rules.max}
  fifthTierKey={regular&&lap<rules.max?cardVersionKey(card,rules.max,0):undefined}/>;
}
function FeedbackLink({href,children}:{href?:string;children:React.ReactNode}){
 if(!href)return null;
 return <a className="feedback-link" href={href} target="_blank" rel="noopener noreferrer">
  <MessageSquarePlus size={16} aria-hidden="true"/>{children}
 </a>;
}
function RaidBrowser({selected,items,cards,page,view,data,onChange,onSelect,openDetail}:{
 selected:string|null;items:Map<number,Equipment>;cards:Map<number,Card>;page:Page;view:View;data:Catalog;
 onChange:(patch:Partial<View>,replace?:boolean)=>void;onSelect:(id:string)=>void;openDetail:(kind:Kind,id:number)=>void;
}){
 const [kind,setKind]=useState<'all'|'item'|'card'>(page==='cards'?'card':page==='items'?'item':'all');
 const resultsRef=useRef<HTMLElement>(null);
 const jobNames=new Map(data.lapRules.jobs.map(job=>[job.id,job.name]));
 const selectedSlot=kind==='item'?normalizeEquipmentSlot(view.slot,view.job,data.items):view.slot;
 const changeKind=(value:typeof kind)=>{setKind(value);onChange({slot:'all',job:'all'})};
 const terms=view.query.trim().toLocaleLowerCase();
 const results=raids.map(raid=>{
  const matchesTitle=[raid.name,raid.boss,'T'+raid.tier].some(value=>value.toLocaleLowerCase().includes(terms));
  const gear=kind==='card'?[]:raid.gear.map(id=>items.get(id)!).filter(item=>
   equipmentMatchesSlot(item,selectedSlot)&&equipmentUsableBy(item,view.job)&&
   (view.tier==='all'||view.tier===String(raid.tier))&&entryMatches(item,matchesTitle?'':view.query,view.attr));
  const lootCards=kind==='item'?[]:RAID_DIFFICULTIES.filter(d=>view.raidDifficulty==='all'||view.raidDifficulty===String(d.id))
   .flatMap(({id:difficulty})=>raid.cards.map(id=>cards.get(raidCardId(id,data.lapRules,difficulty))))
   .filter((card):card is Card=>!!card&&(view.slot==='all'||card.equipSlot===view.slot)&&entryMatches(card,matchesTitle?'':view.query,view.attr));
  return {raid,gear,lootCards};
 }).filter(result=>result.gear.length||result.lootCards.length);
 const result=results.find(entry=>entry.raid.id===selected)||results[0];
 const {raid,gear,lootCards}=result??{raid:raids[0],gear:[],lootCards:[]};
 const gearOption:GearTierOption={tier:raid.tier,raid:true,...(Number(view.raidDifficulty)>0?{difficulty:Number(view.raidDifficulty)}:{})};
 const filtered=view.raidDifficulty!=='all'||!!terms||view.slot!=='all'||view.job!=='all'||view.tier!=='all'||view.attr!=='all';
 const filterOptions=kind==='all'?null:kind==='item'?<EquipmentSlotSelect label="副本裝備部位" items={data.items} job={view.job} value={selectedSlot} onChange={slot=>onChange({slot})}/>:<CatalogSelect label="副本卡片部位" value={view.slot} options={[['all','全部部位'],...Object.entries(CARD_SLOTS)]} onChange={slot=>onChange({slot})}/>;
 return <section className="raid-browser" aria-label="團隊遠征副本">
  {page!=='stages'&&<button type="button" className="search-more raid-return" onClick={()=>onChange({mode:'list',raid:null,...(page==='cards'?{source:'all'}:{})})}>返回依{page==='cards'?'卡片':'裝備'}看</button>}
  <div className="search-field"><Search size={20} aria-hidden="true"/><input aria-label="搜尋副本掉落" placeholder="搜尋副本、首領、掉落名稱或屬性" value={view.query} onChange={event=>onChange({query:event.target.value},true)}/>{view.query&&<button type="button" className="search-clear" aria-label="清除副本搜尋" onClick={()=>onChange({query:''},true)}><X size={18}/></button>}</div>
  {page==='stages'&&<div className="chips" role="group" aria-label="掉落類型">
   <Chip active={kind==='all'} onClick={()=>changeKind('all')}>全部掉落</Chip><Chip active={kind==='item'} onClick={()=>changeKind('item')}>裝備</Chip><Chip active={kind==='card'} onClick={()=>changeKind('card')}>卡片</Chip>
  </div>}
  <div className="stage-controls raid-controls">
   {filterOptions}
   <CatalogSelect label="副本難度" value={view.raidDifficulty} options={raidDifficultyOptions} onChange={raidDifficulty=>onChange({raidDifficulty})}/>
   {kind==='item'&&<EquipmentJobSelect label="副本職業" data={data} value={view.job} onChange={job=>onChange({job,slot:normalizeEquipmentSlot(selectedSlot,job,data.items)})}/>}
   {kind!=='card'&&<label>裝備等級<select aria-label="副本裝備等級" value={view.tier} onChange={e=>onChange({tier:e.target.value})}>{TIER_FILTER_OPTIONS.map(([id,name])=><option key={id} value={id}>{name}</option>)}</select></label>}
   <label>屬性<select value={view.attr} onChange={event=>onChange({attr:event.target.value})}>
    <option value="all">全部屬性</option>{ATTRIBUTE_GROUPS.map(group=><optgroup key={group.label} label={group.label}>{group.options.map(([id,label])=><option key={id} value={id}>{label}</option>)}</optgroup>)}
   </select></label>
   {filtered&&<button type="button" className="search-more" onClick={()=>onChange({query:'',slot:'all',job:'all',tier:'all',attr:'all',raidDifficulty:'all'})}>清除篩選</button>}
  </div>
  <div className="stage-lap-note">
   <strong>團隊副本規則</strong>
   <p>到廣場找「遠征副本管理員」。每團 6～30 人，須 Base Lv 50 且達到該關個人 GS。每天可挑戰次數：第 1～3 個副本各 3 次、第 4～5 個各 2 次、第 6～8 個各 1 次，失敗也計次。</p>
   <p>補師（服事、祭司、大主教）有 ×1.3 加成。</p>
   <p>一般怪裝備拾取上限為 {V0221.gearPickupCap.raid} 件 × 隊伍人數，首領裝備與卡片另計。{V0221.raidDamageHint}</p>
   <p><strong>入場費（V0.18.0）</strong>　{raidFeeNote.announcement}各副本費用見下方詳情。</p>
   <p><strong>地獄與惡夢（V0.19.1）</strong>　已開放：通關普通後可挑戰惡夢，之後每通關一級解鎖下一級。每個副本、每個難度都有隊長戰力門檻（7,050 起，越難越高），以開團畫面為準。</p>
   <details><summary>各難度裝備與卡片倍率</summary>
    <p>普通、惡夢、地獄（Ⅰ～Ⅳ共用）的每日次數分開計算：惡夢、地獄各 1 次，以遊戲內副本 NPC 視窗為準。下表為客戶端預覽，難度裝備附加 1 條隨機難度詞綴。</p>
    <table className="combat-table"><thead><tr><th>難度</th><th>卡片效果</th><th>整件裝備</th><th>額外詞綴</th></tr></thead><tbody>
     {RAID_DIFFICULTIES.map(d=><tr key={d.id}><th>{d.name}</th><td>×{d.cardMultiplier}</td><td>{d.gearMultiplier?'×'+d.gearMultiplier:'原始'}</td><td>{d.affixMultiplier?'×'+d.affixMultiplier:'—'}</td></tr>)}
    </tbody></table>
   </details>
   <details><summary>擲骰、勳章兌換與刻印規則</summary>
    <ul>
     <li>首領和精英的戰利品以「需要／蕭貪／放棄」擲骰分配。通關另得遠征勳章。</li>
     <li>11/30 夜間版：卡片選「需要」多 40 點，與選「蕭貪」的人一起比，不再一定贏；裝備仍需要優先。</li>
     <li>另有單人的「個人副本（試煉洞窟）」與裝備「打孔」，見遊戲機制「背包、上鎖與卡片合成」。</li>
     <li>對王傷害達 5% 或攻擊時間足夠，其中一項達標才能選「需要」，否則只能選「蕭貪」（V0.17.2 起；舊版需兩項都達標）。攻擊時間的分鐘數官方未公開，補師的現行條件也未再公告。</li>
     <li>遠征勳章可兌換材料、刻印、副本品級裝備箱及卡片。卡片須首通對應副本。裝備箱須首通任一副本，依最高首通副本決定 Tier，可自選部位。</li>
     <li>通關可獲遠征刻印（第 1～3 關每次 1 顆，後面的副本較多），第 4 關起首通另有加發。傳說裝備可二選一追加職業適用詞條，之後可重洗，刻印後裝備綁定帳號（V0.18.9：刻印裝無法交易，解除刻印且沒有其他綁定原因才解除）。副本首通拿到的裝備永久綁定。</li>
     <li>隊長分配已在 11/30 維修後移除，改回一般擲骰分配（公告、客戶端設定已關閉）。</li>
     <li>解除刻印：花 12 顆遠征刻印可拿掉裝備上的刻印詞綴（公告）。</li>
     <li>遊戲介面說明首通勳章為 3 倍，加發部分不計入每週上限。實際兌換價格、每週限額與伺服器調整以遊戲內為準。</li>
    </ul>
    <a href={gameSite}>漢斯服最新消息</a>
   </details>
  </div>
  <div className="raid-chooser" role="group" aria-label="選擇副本">
   {results.map(({raid:entry,gear,lootCards})=><button type="button" key={entry.id} className="raid-choice" aria-pressed={entry.id===result?.raid.id} onClick={()=>{
    onSelect(entry.id);
    requestAnimationFrame(()=>resultsRef.current?.scrollIntoView({block:'start'}));
   }}>
    <StageArtwork name={entry.name} path={'maps/'+entry.map+'/minimap.png'}/>
    <span className="raid-choice-copy"><strong>{entry.name}</strong><small>T{entry.tier} · GS {entry.gs.toLocaleString('zh-TW')} · 入場費 {raidFeeText(entry.entryFee.announced)} · {entry.minutes} 分鐘</small><TraitChips traits={entry.traits}/><span className="raid-choice-loot"><span className="raid-tag raid-tag-boss">首領 {entry.boss}</span>{entry.cards.map(id=>cards.get(raidCardId(id,data.lapRules,RAID_DIFFICULTIES[0].id))).filter((card):card is Card=>!!card).map(card=><span key={card.id} className="raid-tag raid-tag-card">{card.name}</span>)}</span>{filtered&&<small>{[gear.length?gear.length+' 件裝備':'',lootCards.length?lootCards.length+' 張卡片':''].filter(Boolean).join(' · ')}</small>}</span>
   </button>)}
  </div>
  {!result&&<EmptyState>沒有符合條件的副本掉落</EmptyState>}
  {result&&<article ref={resultsRef} className="raid-details" key={raid.id}>
   <h2>{raid.name}</h2>
   <p className="raid-detail-meta">首領 {raid.boss} · T{raid.tier} · 個人 GS {raid.gs.toLocaleString('zh-TW')} · {raid.minutes} 分鐘</p>
   <RaidEntryFee fee={raid.entryFee}/>
   <RaidDifficultyRules hard={raid.hard}/>
   {raid.recommendedRoles.length>0&&<p><strong>建議隊伍組成</strong>　{raid.recommendedRoles.map(({label,percent,min})=>label+(percent?' ≥'+percent+'%':'')+(min?' ≥'+min+' 位':'')).join('、')}</p>}
   <TraitChips traits={raid.traits} className="raid-traits-detail"/>
   <details className="stage-lap-note"><summary>關卡流程</summary>
    <ol>{raid.zones.map(zone=><li key={zone}>{zone}</li>)}</ol>
   </details>
   {lootCards.length>0&&<>
    <GsClassPicker rules={data.lapRules} gsJob={view.gsJob} onChange={gsJob=>onChange({gsJob})}/>
    <h3>副本卡片（{lootCards.length} 張）</h3>
    <p className="raid-detail-meta">難度決定掉落的卡片版本。惡夢以上精英／中王卡在通關後才擲骰；通關對應副本及難度後，也可用遠征勳章兌換。</p>
    <div className="raid-pool">{lootCards.map(card=><LootResult key={card.id} entry={card} rules={data.lapRules} lap={view.lap}
     source={raid.name} score={cardGsContribution(card,data.lapRules,view.lap,view.gsJob)} onOpen={openDetail}/>)}</div>
   </>}
   {gear.length>0&&<details className="stage-lap-note" open={filtered||kind==='item'?true:undefined}><summary>{gearVersionLabel(gearOption)} 擲骰裝備（{gear.length} 件）</summary>
    <p>王約每 10 人掉 {raid.gearPer10} 件裝備（無條件進位），精英另計。單品掉落機率未公開。{view.raidDifficulty==='all'?'目前列普通版，選擇上方難度可查看其他五種裝備版本。':'只列此難度的擲骰版本；首通、兌換及場內小怪裝備沒有難度。'}</p>
    <div className="raid-pool">{gear.map(item=><LootResult key={item.id} entry={item} rules={data.lapRules} lap={view.lap} tier={gearVersionLabel(gearOption)} nameSuffix={gearVersionSuffix(gearOption)} gearPreview={gearVersionKey(gearOption)} effect={[...equipmentBaseStats(item,gearOption),...fixedEquipmentEffects(item,gearOption)].slice(0,3).join(' · ')||undefined}
     source={item.jobs.length?item.jobs.map(id=>jobNames.get(id)||id).join('／'):'全職業'} onOpen={openDetail}/>)}</div>
   </details>}
   <h3>通關與首通獎勵</h3>
   <p>通關另有遠征勳章{raids.indexOf(raid)>=3?'及遠征刻印':''}。材料預覽如下：</p>
   <ul>{raid.materials.map(material=><li key={material}>{material}</li>)}</ul>
   <p className="raid-detail-meta">小數沿用遊戲預覽的顯示方式。單場實際數量以結算為準。</p>
   <p><strong>首通</strong>　{raid.firstClear}</p>
   <FeedbackLink href={feedbackUrl(location.origin+location.pathname+raidUrl(raid.id))}>回報此副本資料</FeedbackLink>
  </article>}
 </section>;
}
function StageBrowser({data,query,attr,stageType,onStageTypeChange,stageChapter,onChapterChange,focusedStage,openDetail,gsJob,lap,setLap,slot='all',job='all',tierFilter='all',source='all',showUnknown=false,initialKind='all',onGearChange}:{
 data:Catalog;query:string;attr:string;stageType:StageType;onStageTypeChange:(value:StageType)=>void;stageChapter:StageChapter;onChapterChange:(value:StageChapter)=>void;gsJob:string;lap:number;setLap:(lap:number)=>void;focusedStage:string|null;
 openDetail:(kind:Kind,id:string|number)=>void;slot?:string;job?:string;tierFilter?:string;source?:string;showUnknown?:boolean;initialKind?:'all'|'item'|'card';onGearChange?:(slot:string,job:string)=>void;
}){
 const [expanded,setExpanded]=useState<Set<string>>(()=>new Set());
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
  const frame=requestAnimationFrame(()=>document.getElementById('stage-heading-'+focusedStage)?.scrollIntoView({block:'start'}));
  return ()=>cancelAnimationFrame(frame);
 },[focusedStage]);
 useEffect(()=>{if(initialKind==='card')setLocalCardSlot(slot);else{setLocalSlot(slot);setLocalJob(job)}},[slot,job,initialKind]);
 const eligible=(row:ReturnType<typeof stageRows>[number],stageId:string,dropQuery:string)=>{
   if(kind!=='all'&&row.kind!==kind)return false;
   if(row.source.verificationState!=='official'&&!showUnknown)return false;
   if(!matchesSource(row.source,source,stageMap,stageId))return false;
   if(!entryMatches(row.item,dropQuery,attr)||!entryMatches(row.item,'',localAttr))return false;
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
   <div className="chips">{([['all','全部章節'],['4','第四章'],['3','第三章'],['2','第二章'],['1','第一章']] as [StageChapter,string][]).map(([value,label])=>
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
  <div className="stage-view-toolbar"><span className="search-hint" role="status">目前顯示 {visible.length} 個關卡</span>{visible.length>0&&<div className="stage-expansion-actions"><button type="button" className="search-more" onClick={()=>setExpanded(new Set(visible.map(s=>s.id)))}>全部展開</button><button type="button" className="search-more" onClick={()=>setExpanded(new Set())}>全部收合</button></div>}</div>
  {chapterGroups.map(group=><section className="stage-chapter-section" aria-label={stageChapterLabels[group.chapter]+'關卡'} key={group.chapter}>
   <div className="stage-chapter-heading"><h2>{stageChapterLabels[group.chapter]}</h2><span>{group.stages.length} 個關卡</span><small>{group.chapter===4?'Lv 96–99 · 四至六週目 T10':group.chapter===3?'Lv 95–99 · 六週目皆為 T8':group.chapter===2?'Lv 71–99 · 裝備 Tier 依週目 T6–T8':'依 HANS 實際關卡與週目資料'}</small></div>
   {group.stages.map(stage=>{
   const rows=rowsByStage.get(stage.id)??stageRows(data,stage.id).filter(row=>eligible(row,stage.id,query));
   const opened=expanded.has(stage.id);
   return <section className="stage-entry" key={stage.id}>
    <button type="button" className="stage-heading" id={'stage-heading-'+stage.id} aria-expanded={opened} aria-controls={'stage-'+stage.id} onClick={()=>setExpanded(previous=>{const next=new Set(previous);if(next.has(stage.id))next.delete(stage.id);else next.add(stage.id);return next})}>
     <StageArtwork name={stage.name} path={stage.image?.officialPath}/>
     <span className="result-main"><strong>{stage.name}</strong><small>{stageLapInfo(stage,lap)?(stage.chapter===4?chapter4GearTierText(stage,lap,'all'):stageTierLabel(stage,lap))+' · GS '+stageLapInfo(stage,lap)!.gs+' · ':stageTierLabel(stage,lap)+' · '}Lv {stage.levels}{stage.season?' · 活動':stage.story?' · 劇情':''}{stage.chapter===4&&stage.planned?' · 開放待確認':''} · {rows.filter(r=>r.source.verificationState==='official').length} 筆掉落{rows.some(r=>r.source.verificationState!=='official')?' · '+rows.filter(r=>r.source.verificationState!=='official').length+' 筆待核關聯':''}</small></span>
     <ChevronDown size={20} style={{transform:opened?'rotate(180deg)':undefined}}/>
    </button>
    {opened&&<div id={'stage-'+stage.id} className="stage-body">
     <p className="stage-lap-note">{stageLapInfo(stage,lap)?'第'+lap+'週目：'+stageTierLabel(stage,lap)+(stage.chapter===1?data.lapRules.suffix[lap-1]:'')+' 裝備、'+data.lapRules.suffix[lap-1]+'卡片。GS '+stageLapInfo(stage,lap)!.gs+' 為入場門檻；實際裝備品質、詞綴與精煉仍為隨機。':'此關卡沒有該週目的遠征設定，不能將下列掉落當作該週目可取得。'}</p>
     {stage.lapHp&&stage.lapDamage&&<p className="stage-lap-note">怪物 HP ×{stage.lapHp[lap-1]} · 傷害 ×{stage.lapDamage[lap-1]}</p>}
     {stage.chapter===4&&<p className="stage-lap-note">{chapter4LapLootText(lap)}{lap>=5?' '+CHAPTER4_ENHANCED_TEXT:''} 客戶端未登錄固定通關裝備。</p>}
     {stage.runLengthSeconds!==undefined&&<p className="stage-lap-note">局內設定時間：{Math.floor(stage.runLengthSeconds/60)} 分 {stage.runLengthSeconds%60} 秒。{stage.unlockAfterStageId&&<>圖書館前置條件：擊敗 {stageMap.get(stage.unlockAfterStageId)?.name??stage.unlockAfterStageId} 的 MVP。</>}</p>}
     {stage.duoBossIds&&<p className="stage-lap-note"><strong>雙頭目・{stage.duoName}</strong>：{stage.duoBossIds.map(id=>monsterMap.get(id)?.name??id).join(' ＋ ')} 同時登場。</p>}
     <FestivalNotes id={stage.id}/>
     <div className="stage-encounters">
      {([['一般怪物',stage.normalMonsterIds],['Boss',stage.bossMonsterIds]] as const).map(([label,ids])=><div className="stage-encounter-group" key={label}>
       <strong>{label}（{ids.length}）</strong>
       <div className="stage-monster-chips">{ids.map(id=><button key={id} type="button" onClick={()=>openDetail('monster',id)}>
        {monsterMap.get(id)?.name||id}{stage.intruderBossId===id?' · '+intruderLabel(stage.id):''}
       </button>)}</div>
      </div>)}
     </div>
     <div className="search-filter-row">
      {([['all','全部'],['item','裝備'],['card','卡片']] as const).map(([value,label])=><Chip key={value} active={kind===value} onClick={()=>setKind(value)}>{label}</Chip>)}
     </div>
     <div className="stage-controls">
       {kind==='card'?<label>鑲嵌部位<select aria-label="關卡卡片部位" value={localCardSlot} onChange={e=>setLocalCardSlot(e.target.value)}><option value="all">全部部位</option>{Object.entries(CARD_SLOTS).map(([v,label])=><option key={v} value={v}>{label}</option>)}</select></label>:
        <><EquipmentSlotSelect label="關卡部位" items={data.items} job={localJob} value={effectiveSlot} onChange={slot=>changeGear(slot,localJob)}/>
        <EquipmentJobSelect label="關卡職業" data={data} value={localJob} onChange={job=>changeGear(normalizeEquipmentSlot(effectiveSlot,job,data.items),job)}/></>}
      <label>屬性<select aria-label="關卡屬性" value={localAttr} onChange={e=>setLocalAttr(e.target.value)}><option value="all">全部屬性</option>{ATTRIBUTE_GROUPS.map(group=><optgroup key={group.label} label={group.label}>{group.options.map(([key,label])=><option key={key} value={key}>{label}</option>)}</optgroup>)}</select></label>
     </div>
     {rows.length?<div className="compact-results">{rows.map((row,i)=><LootResult key={row.kind+'-'+row.item.id+'-'+i}
      entry={row.item} rules={data.lapRules} lap={lap} onOpen={openDetail}
      tier={row.kind==='item'?(stage.chapter===4?chapter4GearTierText(stage,lap,tierFilter):stageTierLabel(stage,lap)):undefined}
      gearPreview={row.kind==='item'&&stageEquipmentTiers(stage,lap).length?gearVersionKey({tier:tierFilter!=='all'&&stageEquipmentTiers(stage,lap).includes(Number(tierFilter))?Number(tierFilter):stageEquipmentTiers(stage,lap)[0],raid:false}):undefined}
      nameSuffix={'slot'in row.item?(stage.chapter===4?(stageEquipmentTiers(stage,lap).length>1&&tierFilter==='all'?'':'・四章T'+(tierFilter==='all'?stage.lapTiers[lap-1]:tierFilter)):stage.chapter===3?equipmentChapterSuffix({itemId:row.item.id,tier:8,ilvl:71},!!row.item.chapterThree,!!row.source.chapterThree):undefined):undefined}
      effect={row.kind==='item'?matchedEffect(row.item,query,localAttr!=='all'?localAttr:attr)||undefined:undefined}
      score={'slot'in row.item?undefined:cardGsContribution(row.item,data.lapRules,lap,gsJob)}
      source={[row.source.verificationState==='official'?'':'取得待確認',row.boss?(stage.intruderBossId===row.source.monsterId?intruderLabel(stage.id):'Boss'):'',
       sourceMonsterName(row.source,monsterMap)].filter(Boolean).join(' · ')}/>)}</div>:<div className="stage-no-results">這個關卡沒有符合條件的掉落物</div>}
    </div>}
   </section>;
  })}
   {group.chapter===4&&<details className="stage-lap-note stage-chapter-note"><summary>章節解鎖與規則</summary><p>第四章已開放：需第三章六週目通關且 GS 8,000 以上，各關門檻依所選週目顯示。{CHAPTER4_T10_TEXT} {CHAPTER4_ENHANCED_TEXT} {CHAPTER4_V0220_TEXT} {FESTIVAL_V0220_TEXT}</p></details>}
   {group.chapter===3&&<details className="stage-lap-note stage-chapter-note"><summary>章節解鎖與規則</summary><p>通過第二章五週目「尼芙菲姆原野」後解鎖第三章。四張地圖的入場 GS 依週目為 4500／4950／5400／5900／6450／7000。第三章 n 週目須先打倒 n−1 週目的第 4 關「達納托斯之塔」才會開啟（V0.18.0 公告；已在打高週目的玩家需回頭先打倒前一週目的第 4 關）。</p></details>}
   {group.chapter===2&&<details className="stage-lap-note stage-chapter-note"><summary>章節解鎖與規則</summary><p>帳號任一角色擊敗第一章三週目「迷宮森林・改²」的 MVP 後解鎖。第二章有獨立週目，組隊時所有隊員的帳號都須解鎖欲挑戰的週目。</p></details>}
  </section>)}
  {!visible.length&&<EmptyState>沒有符合條件的關卡</EmptyState>}
 {stageChapter==='all'&&<p className="stage-lap-note"><a href="?page=events#chapter-4">第四章・禁忌的實驗</a> · 圖鑑已收錄，實際開放以遊戲公告為準</p>}
 </div>;
}
function EmptyState({children}:{children:React.ReactNode}){return <div className="empty-state">{children}</div>;}
function DropRoutes({sources,stages,monsters,openDetail,raidDifficulty,equipment=false}:{raidDifficulty?:number;equipment?:boolean;sources:Source[];stages:Map<string,Stage>;monsters:Map<string,Monster>;openDetail:(kind:Kind,id:string|number)=>void}){
 if(!sources.length)return <EmptyState>尚無取得資訊</EmptyState>;
 return <div className="route-list">{sources.map((s,i)=><div className="route" key={i}>
   <div className="route-top"><strong>{s.sourceType==='monsterDrop'?(s.verificationState!=='official'?'取得方式待確認':s.stageRefs.every(ref=>ref.boss)?'Boss 掉落':'怪物掉落'):SOURCES[s.sourceType]||s.sourceType}</strong></div>
  {s.detail&&<p className="source-detail">{s.detail}{Number.isInteger(s.sourceTier)?' · Tier '+s.sourceTier:''}</p>}
  {s.raidId&&<a className="raid-route" href={raidUrl(s.raidId)+(raidDifficulty===undefined?'':'&rd='+raidDifficulty)}>{raids.find(raid=>raid.id===s.raidId)?.name}<ChevronRight size={14}/></a>}
  {equipment&&s.sourceType==='monsterDrop'&&s.stageRefs.some(r=>r.verified&&stages.get(r.stageId)?.chapter===4)&&<p className="source-detail">{CHAPTER4_T10_TEXT} {CHAPTER4_ENHANCED_TEXT}</p>}
  {equipment&&s.sourceType==='raid'&&<p className="source-detail">普通至地獄Ⅳ擲骰版本；首通及兌換不帶難度。</p>}
  {s.monsterId&&<button onClick={()=>openDetail('monster',s.monsterId!)}><Target size={16}/><span>{sourceMonsterName(s,monsters)}</span><ChevronRight size={16}/></button>}
   {s.stageRefs.map(r=>{
    const stage=stages.get(r.stageId);
    const boss=r.boss?(stage?.intruderBossId===s.monsterId&&stage?' · '+intruderLabel(stage.id):' · Boss'):'';
    return <button key={r.stageId} onClick={()=>openDetail('stage',r.stageId)}><MapIcon size={16}/><span>{stage?.name||r.stageId}{stage?.season?'（活動）':''}{stage?.chapter===4&&stage.planned?'（開放待確認）':''}{boss}</span><ChevronRight size={16}/></button>;
   })}
  {s.sourceType==='monsterDrop'&&!s.stageRefs.length&&<small>出現關卡尚未確認</small>}
 </div>)}</div>;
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
  {slots.length>0&&<p className="tier-note">依此順序產生；兩條能力值不會重複。{quality===4?'技能傷害需有合法技能池才會出現。':''}傳說可洗鍊指定詞綴，並非更改固定效果。順序依 V0.17.3 客戶端解析。</p>}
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
      <dt>{affix.name}</dt><dd>{affix.displayValue??'數值未公開'}</dd>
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
function EquipmentDetail({item,rules,lap,tierFilter,raidDifficulty,gearPreview,onGearPreview,stages,monsters,openDetail}:{item:Equipment;rules:LapRules;lap:number;tierFilter:string;raidDifficulty:string;gearPreview:string;onGearPreview:(key:string)=>void;stages:Map<string,Stage>;monsters:Map<string,Monster>;openDetail:(kind:Kind,id:string|number)=>void}){
 const tier=equipmentTier(item,stages),record=gearRecord(item);
 const options=equipmentVersionOptions(item,stages);
 const hasChapter4=item.sources.some(s=>s.sourceType==='monsterDrop'&&s.verificationState==='official'&&s.stageRefs.some(r=>r.verified&&CHAPTER4_LOOT.stages.includes(r.stageId)));
 const previews=hasChapter4?[...options,CHAPTER4_ENHANCED_PREVIEW]:options;
 const matching=options.filter(x=>(tierFilter==='all'||String(x.tier)===tierFilter)&&(raidDifficulty==='all'||x.raid&&String(x.difficulty??0)===raidDifficulty));
 const first=(tierFilter!=='all'||raidDifficulty!=='all'?matching[0]:undefined)??equipmentVersionOptions(item,stages,lap)[0]??options[0];
 const [quality,setQuality]=useState(0);
 const [extraKey,setExtraKey]=useState('');
 const [manualExtra,setManualExtra]=useState('');
 const option=previews.find(x=>gearVersionKey(x)===gearPreview)??first;
 const difficulty=option?.raid?raidGearDifficulty(option.difficulty):undefined;
 const extraChoices=difficultyAffixOptions(item,option);
 const extraChoice=extraChoices.find(x=>x.key===extraKey);
 const rawValue=extraChoice?.rawValue??(extraChoice?.key==='critDmg'&&Number(manualExtra)>0?Number(manualExtra)/100:undefined);
 const extra=extraChoice&&rawValue!==undefined?{stat:extraChoice.stat,value:rawValue}:undefined;
 const fixed=fixedEquipmentEffects(item,option);
 const base=option?equipmentBaseStats(item,option,quality):[];
 const affixes=equipmentAffixPools(item,option);
 const baseGs=option&&record&&!record.starter?equipmentBaseGs(item,option,quality,extra):null;
 return <><DetailHero kind="item" entry={item} title={item.name+(option?.raid||option?.enhanced?gearVersionSuffix(option):'')} sub={(weaponLabel(item)||SLOTS[item.slot]||item.slot)+' · '+tier.text}/>
  {item.slot==='weapon'&&weaponLabel(item)==='短劍'&&/拳刃/.test(item.name)&&<p className="card-gs-note">此武器名稱為拳刃，但遊戲內歸類為短劍，所以篩選請選「短劍」，拳刃分類裡找不到。</p>}
  <section className="equipment-preview">
   <h3 className="sheet-section">裝備能力預覽</h3>
   {options.length>0&&!record?.starter&&<div className="stage-controls equipment-preview-controls">
    <CatalogSelect label="裝備版本" value={option?gearVersionKey(option):''} options={previews.map(x=>[gearVersionKey(x),gearVersionLabel(x)])} onChange={key=>{onGearPreview(key);setExtraKey('');setManualExtra('')}}/>
    <CatalogSelect label="裝備品質" value={String(quality)} options={EQUIPMENT_QUALITIES.map((label,index)=>[String(index),label])} onChange={v=>setQuality(Number(v))}/>
   </div>}
   <p className="tier-note">HANS 裝備等級：按已核實的掉落來源及週目提供預覽。數值未計精煉、升星、卡片與刻印；固定效果與隨機詞綴分開。</p>
   <h3 className="sheet-section">基礎能力</h3>
   {base.length?<div className="bonus-list">{base.map(t=><span key={t}>{t}</span>)}</div>:<p className="tier-note">{!record?'尚未核實':record.starter?'初始裝備沒有額外基礎能力。':!option?'取得等級尚未核實，無法計算數值。':'此部位無獨立 ATK、MATK 或 DEF。'}</p>}
   <h3 className="sheet-section">固定專屬效果</h3>
   {fixed.length?<div className="bonus-list">{fixed.map((t,i)=><span key={i}>{t}</span>)}</div>:<p className="tier-note">{record?'無固定專屬詞條。':'尚未核實固定專屬詞條。'}</p>}
   {record?.fixed.length&& !option?<p className="tier-note">已確認詞條種類；數值依實際 Tier 而定。</p>:null}
   {option?.enhanced&&<p className="stage-lap-note">{CHAPTER4_ENHANCED_TEXT} 此預覽依官方命名分支以副本品級（有效 Tier 11）及整件倍率估算；伺服器實際品級、額外詞綴種類和數值尚未核實，不列為已確認掉落。</p>}
   {difficulty&&<section className="stage-lap-note difficulty-affix-preview" aria-label="額外難度詞綴">
    <h3>額外難度詞綴</h3>
    <p className="difficulty-affix-version">{difficulty.name} · 整件 ×{difficulty.multiplier} · 額外詞綴 ×{difficulty.affixMultiplier}</p>
    <p>擲骰裝備隨機獲得一條，取得後固定、不可洗鍊。數值已套用整件難度倍率，未計精煉及升星。</p>
    <DifficultyAffixGuide options={extraChoices}/>
    {extraChoices.length>0&&<div className="difficulty-affix-calculator">
     <CatalogSelect label="難度詞綴試算" value={extraKey} options={[['','未選擇（基礎 GS）'],...extraChoices.map(x=>[x.key,x.label] as [string,string])]} onChange={key=>{setExtraKey(key);setManualExtra('')}}/>
     {extraChoice?.rawValue===null&&<label className="combat-field"><span>原始額外暴擊傷害（%，未乘整件倍率）</span><input type="number" min="0" step="0.1" value={manualExtra} onChange={e=>setManualExtra(e.target.value)}/></label>}
    </div>}
   </section>}
   {baseGs&&<div className="card-gs-section equipment-gs">
    <div className="card-gs-title"><h3>{extra?'基礎＋難度詞綴 GS':'基礎 GS'}（試算）</h3></div>
    <dl className="equipment-gs-list">{GS_CLASSES.map(([key,label])=><div key={key}><dt>{label}</dt><dd>{baseGs.values[key]}</dd></div>)}</dl>
    <p className="card-gs-note">依 V0.21.0 客戶端公式換算：基礎 ATK／MATK／DEF、固定效果、所選難度詞綴與 Tier、品質加分。副本品級按 Tier+1 計固定分；整件難度倍率不重複乘固定分。不含其他隨機詞綴、精煉、升星、卡片與刻印。T8 近戰樣本曾與實物核對，高難度實物仍待驗證。{baseGs.partial&&'此裝備有未換算的特殊效果，實際分數可能略高。'}</p>
    <p className="card-gs-note"><a href="?page=combat#gs">裝備有詞綴？用「裝備 GS 試算」輸入詞條，算出實際分數</a></p>
   </div>}
   {affixes&&<><h3 className="sheet-section">隨機／可洗鍊詞綴</h3>
    <AffixSlotOrder quality={quality}/>
    <details className="search-extra" open={quality>0}><summary className="search-subtitle">查看可出現的隨機詞綴</summary>
     <div className="equipment-affix-group"><strong>能力值</strong><div className="bonus-list">{affixes.attributes.map(t=><span key={t}>{t}</span>)}</div></div>
     <div className="equipment-affix-group"><strong>攻擊類</strong><div className="bonus-list">{affixes.offensive.map(t=><span key={t}>{t}</span>)}</div></div>
     <div className="equipment-affix-group"><strong>防禦類</strong><div className="bonus-list">{affixes.defensive.map(t=><span key={t}>{t}</span>)}</div></div>
     <div className="equipment-affix-group"><strong>技能傷害</strong><p className="tier-note">傳說裝備依職業、裝備限制與 Tier 產生適用技能；基礎傷害詞綴 +10%～20%。</p></div>
     {option?.raid&&<p className="tier-note">副本普通詞綴按 Tier+1 試算，已套用所選難度整件倍率；技能詞綴上列為未乘倍率的基礎值。實際詞綴依伺服器生成。</p>}
    </details>
   </>}
  </section>
  {item.fieldProvenance.name==='unknown'&&<p className="tier-note">HANS 已登錄此裝備。名稱及圖片索引待確認，目前以遊戲 ID 顯示。</p>}
  {item.jobs.length>0&&<><h3 className="sheet-section">可用職業</h3><div className="bonus-list">{rules.jobs.filter(job=>equipmentUsableBy(item,job.id)).map(job=><span key={job.id}>{job.name}</span>)}</div>{item.gender&&<p className="tier-note">此裝備另有性別限制（{item.gender==='m'?'男性':item.gender==='f'?'女性':item.gender}）。</p>}</>}
  {(()=>{const owned=gearSets.sets.filter(set=>set.pieces.some(slot=>slot.some(piece=>piece.id===item.id)));return owned.length>0&&<><h3 className="sheet-section">所屬套裝</h3>{owned.map(set=><details className="combat-details gear-set" key={set.id}><summary>{set.name}<small>{set.tier?'T'+set.tier+' · ':''}{set.pieces.length} 件</small></summary><dl className="gear-set-bonuses">{set.bonuses.map(bonus=><div key={bonus.pieces}><dt>{bonus.pieces} 件</dt><dd>{bonus.effects.join('、')}</dd></div>)}</dl><p className="tier-note">{option?(gearSetPieceEligible(set,item.id,option)?'此版本符合套裝計件條件。':'此版本未達套裝最低 Tier。'):'請先選擇裝備版本。'} 難度不改變套裝計件或套裝加成。<a href="?page=sets">看完整成員與取得方式</a></p></details>)}</>;})()}
  <h3 className="sheet-section">取得方式</h3><DropRoutes sources={item.sources} stages={stages} monsters={monsters} openDetail={openDetail} equipment raidDifficulty={option?.raid?option.difficulty??0:undefined}/>
 </>;
}
function CardDetail({card,allCards,rules,lap,plus:selectedPlus,setPlus,setLap,gsJob,setGsJob,stages,monsters,openDetail}:{
 card:Card;allCards:Card[];rules:LapRules;lap:number;plus:number;setPlus:(plus:number)=>void;setLap:(lap:number)=>void;gsJob:string;setGsJob:(job:string)=>void;
 stages:Map<string,Stage>;monsters:Map<string,Monster>;openDetail:(kind:Kind,id:string|number)=>void;
}){
 const raidOnly=!!card.raidVariant;
 const maxPlus=cardPlusLimit(card,rules);
 const plus=selectedPlus<=maxPlus?selectedPlus:0;
 const scoreFor=(job:string)=>plus?plusCardScore(card,rules,plus,job):cardGsContribution(card,rules,lap,job);
 const score=scoreFor(gsJob);
 const scoringClass=gsScalingForJob(rules,gsJob);
 const fusionMaterial=canFuse(card)?observedCardPrice(cardVersionKey(card,rules.max,0)):undefined;
 const baseId=baseCardId(card,rules);
 const versions=allCards.filter(candidate=>baseCardId(candidate,rules)===baseId);
 const slotRank=useMemo(()=>{
  if(score===null||!card.equipSlot)return null;
  const higher=new Set<number>();
  for(const candidate of allCards){
   if(candidate.equipSlot!==card.equipSlot||baseCardId(candidate,rules)===baseId)continue;
   const value=plus?plusCardScore(candidate,rules,plus,gsJob):cardGsContribution(candidate,rules,lap,gsJob);
   if(value!==null&&value>score)higher.add(baseCardId(candidate,rules));
  }
  return higher.size+1;
 },[allCards,baseId,card.equipSlot,rules,plus,gsJob,lap,score]);
 const mult=plus?cardPlusMultiplier(card,rules,plus):cardMultiplier(card,rules,lap);
 return <><DetailHero kind="card" entry={card} title={(raidOnly&&card.raid?card.name+card.raid.suffix+(plus?'+'+plus:''):cardName(card,rules,lap)+(plus?'+'+plus:''))} sub={'鑲嵌部位：'+cardSlot(card)}/>
  {versions.length>1&&<div className="lap-detail"><CatalogSelect label="卡片版本" value={String(card.id)} options={versions.map(c=>[String(c.id),c.raidVariant?(RAID_DIFFICULTIES.find(d=>d.id===c.raidDifficulty)?.name??'普通')+'團本':'一般卡片'])} onChange={id=>openDetail('card',Number(id))}/></div>}
  {!raidOnly&&<>
  <div className="lap-detail"><LapPicker rules={rules} lap={lap} setLap={setLap}/>
   {maxPlus>0&&<CatalogSelect label="改⁵合成等級" value={String(plus)} options={[['0','依週目'],...Array.from({length:maxPlus},(_,i)=>[String(i+1),'改⁵＋'+(i+1)] as const)]} onChange={value=>setPlus(Number(value))}/>}
   <div className="lap-meta">卡片 ID：{plus?baseId+(6+plus)*rules.cardStep:cardId(card,rules,lap)} · 效果倍率 ×{mult}</div>
  </div>
  </>}
  {raidOnly&&maxPlus>0&&<div className="lap-detail"><CatalogSelect label="副本合成等級" value={String(plus)} options={[['0','未合成'],...Array.from({length:maxPlus},(_,i)=>[String(i+1),'副本＋'+(i+1)] as const)]} onChange={value=>setPlus(Number(value))}/></div>}
  <p><CardVersionPrice card={card} rules={rules} lap={lap} plus={plus}/></p>
  <h3 className="sheet-section">{raidOnly?'副本卡片效果（×'+Math.round(mult*100)/100+'）':plus>0?'改⁵＋'+plus+' 卡片效果':'此週目卡片效果'}</h3>
  <div className="bonus-list">{cardEffects(card,rules,lap,mult).map((value,index)=><span key={index}>{value}</span>)}</div>
  {raidOnly&&plus>0&&<p className="pending-note"><strong>待驗證</strong>副本卡＋N 的倍率取自公開客戶端的副本合成預設值；高難度卡能否合成＋N、倍率是否直接相乘，都沒有遊戲內佐證。GS 沒有公式，這裡不顯示。</p>}
  {hpPenaltyOverflow(card,mult)&&<p className="pending-note"><strong>待驗證</strong>負面效果和正面一樣會被放大（遊戲實測：闇●騎士領主 賽依連卡片 改⁵＋1 的最大 HP −34.6%）。放大後最大 HP 減幅超過 100%，遊戲怎麼顯示、怎麼算 GS 沒有實測，這裡的數字與 GS 僅供參考。</p>}
  <div className="card-gs-section">
   <div className="card-gs-title"><h3>卡片 GS 貢獻</h3><strong>{score==null?'尚未確認':'+'+score+' GS'}</strong></div>
   {slotRank!==null&&<p className="card-gs-note">同部位 GS 排名第 {slotRank} 名</p>}
   {baseId===4988&&<p className="pending-note"><strong>待驗證</strong>闇●神射手的庇護卡片的倍率與 GS 係數尚未證實，上面的 GS 只是試算；玩家截圖的 GS 是近戰職業的顯示值，遠程職業可能不同。取得方式為玩家回報掉在第四章最後一關，尚未經官方或實測確認。</p>}
   {card.id===4144&&plus>0&&<p className="card-gs-note">改⁵＋1 遊戲內實測為 240 GS；＋2～＋5 還沒有實測，不套用週目的 30% 公式。</p>}
   {card.id===4144&&!plus&&<p className="card-gs-note">此卡的復活次數隨週目增加；GS 依官方特殊公式，每提升一週目增加基礎 GS 的 30%。</p>}
   {raidOnly&&<p className="card-gs-note">副本卡片的 GS 為效果換算分數與該卡專屬保底兩者較高值，不受一般週目選擇影響。</p>}
   <div className="card-catalog-scores" role="group" aria-label="各職業卡片 GS">
    {GS_SCALING_LABELS.map(({id,label})=>{
     const job=gsRepresentativeJob(rules,id);
     if(!job)return null;
     const value=scoreFor(job);
     return <button type="button" key={id} aria-pressed={id===scoringClass} onClick={()=>setGsJob(job)}>
      {label}<strong>{value===null?'尚未確認':'+'+value+' GS'}</strong>
     </button>;
    })}
   </div>
  </div>
  <CardAbilityPanel card={card} lap={lap} baseId={baseId} plus={plus}/>
  {card.fieldProvenance.name==='candidate'&&<p className="tier-note">卡名暫依 HANS 的怪物譯名顯示。卡片原圖待核對。</p>}
  <h3 className="sheet-section">取得方式</h3>
  <DropRoutes sources={card.sources} stages={stages} monsters={monsters} openDetail={openDetail} raidDifficulty={card.raidDifficulty}/>
  {!raidOnly&&<details className="combat-details card-catalog-fusion">
   <summary>各週目 GS</summary>
   <div className="card-fusion-table-wrap" tabIndex={0} role="region" aria-label="各週目 GS 明細"><table>
    <thead><tr><th>週目</th>{GS_SCALING_LABELS.map(({id,label})=><th key={id}>{label}</th>)}</tr></thead>
    <tbody>{rules.labels.map((label,index)=><tr key={label} data-active={!plus&&lap===index+1||undefined}>
     <td><button type="button" aria-pressed={!plus&&lap===index+1} onClick={()=>setLap(index+1)}>{label}</button></td>
     {GS_SCALING_LABELS.map(({id})=>{
      const job=gsRepresentativeJob(rules,id);
      const value=job?cardGsContribution(card,rules,index+1,job):null;
      return <td key={id}>{value===null?'—':'+'+value}</td>;
     })}
    </tr>)}</tbody>
   </table></div>
  </details>}
  {maxPlus>0&&<details className="combat-details card-catalog-fusion" open={plus>0||undefined}>
   <summary>合成各級效果與費用</summary>
   {fusionMaterial&&<p className="card-gs-note">成本以改⁵單張 {formatPrice(fusionMaterial.value)} 點估算，含合成手續費。</p>}
   <div className="card-fusion-table-wrap" tabIndex={0} role="region" aria-label="合成等級明細"><table>
    <thead><tr><th>等級</th><th>效果</th><th>GS</th>{!raidOnly&&<><th>改⁵張數</th><th>手續費（點）</th>{fusionMaterial&&<th>估算成本（點）</th>}</>}</tr></thead>
    <tbody>{Array.from({length:maxPlus+1},(_,level)=>{
     const multiplier=level?cardPlusMultiplier(card,rules,level):cardMultiplier(card,rules,rules.max);
     const gs=level?plusCardScore(card,rules,level,gsJob):cardGsContribution(card,rules,rules.max,gsJob);
     const cost=levelCost(level,fusionTier(card));
     return <tr key={level} data-active={level===plus||undefined}>
      <td><button type="button" aria-pressed={level===plus} onClick={()=>setPlus(level)}>{level?'＋'+level:raidOnly?'副本':'改⁵'}</button></td>
      <td className="card-fusion-effects">{cardEffects(card,rules,rules.max,multiplier).join(' · ')}{hpPenaltyOverflow(card,multiplier)&&<small className="plus-tag">待驗證</small>}</td>
      <td>{gs===null?'—':'+'+gs}</td>
      {!raidOnly&&<><td>{cost.cards}</td><td>{formatPrice(cost.fee)}</td>{fusionMaterial&&<td>{formatPrice(cost.fee+cost.cards*fusionMaterial.value)}</td>}</>}
     </tr>;
    })}</tbody>
   </table></div>
  </details>}
 </>;
}
function MonsterDetail({monster,data,lap,gsJob,stages,openDetail}:{monster:Monster;data:Catalog;lap:number;gsJob:string;stages:Map<string,Stage>;openDetail:(kind:Kind,id:string|number)=>void}){
 const results=[...data.items,...data.cards].flatMap(entry=>
  entry.sources.filter(source=>source.monsterId===monster.id).map(source=>({entry,source})));
 return <><DetailHero kind="monster" entry={monster} title={monster.name} sub={monster.bossRank==='mvp'?'MVP':monster.bossRank==='mini'?'小王':monster.boss?'Boss':'怪物'}/>
  {monster.stats&&<div className="combat-details"><strong>V0.21.0 怪物基礎資料</strong><p>Lv {monster.stats.level} · HP {monster.stats.hp.toLocaleString('zh-TW')} · 傷害 {monster.stats.damage.toLocaleString('zh-TW')} · 原始 EXP {monster.stats.exp.toLocaleString('zh-TW')}</p><small className="combat-note">客戶端登錄值，未套用周目、難度或局內倍率。</small></div>}
  <h3 className="sheet-section">出現關卡</h3><div className="sub-list">{monster.stages.length===0&&<p className="source-detail">一般遠征的出現關卡尚未登錄。</p>}{monster.stages.map(s=><button key={s.id} onClick={()=>openDetail('stage',s.id)}><MapIcon size={18}/><span>{stages.get(s.id)?.name||s.id}{s.boss?' · Boss':''}{stages.get(s.id)?.chapter===4&&stages.get(s.id)?.planned?' · 開放待確認':''}</span><ChevronRight size={16}/></button>)}</div>
  <h3 className="sheet-section">裝備掉落與卡片關聯</h3>
  <div className="stage-loot-list">{results.map(({entry,source},i)=><LootResult key={entry.id+'-'+i} entry={entry}
   rules={data.lapRules} lap={lap} onOpen={openDetail} source={source.verificationState==='official'?undefined:'取得待確認'}
   tier={'slot'in entry?equipmentTier(entry,stages).text:undefined}
   score={'slot'in entry?undefined:cardGsContribution(entry,data.lapRules,lap,gsJob)}/>)}</div>
  {!results.length&&<EmptyState>目前沒有已收錄掉落物品</EmptyState>}
 </>;
}
createRoot(document.getElementById('root')!).render(<App/>);
