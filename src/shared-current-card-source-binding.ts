import {createLatestRoleCardOptions,type LatestRoleCardOptionsResult} from './latest-role-card-options.ts';
import {latestCompatibleDummyAbility} from './latest-compatible-dummy-ability.ts';
import {latestAbilityDisplay,latestAbilityRank} from './latest-card-ability.ts';
import {releaseCardEvidence,type GameReleaseSnapshot,type ReleaseBundle} from './game-release-data.ts';
import {JERRY_REFERENCE_CHECKPOINT,isJerryReferenceCheckpoint} from './jerry-reference-checkpoint.ts';
import {dummyCardIds,type DummyAbility} from './dummy-v2-engine.ts';
import {frozenV2CardReference} from './frozen-v2-card-reference.ts';
import {canonicalJson} from './version-core.ts';
import {prepareLatestExplicitCardRow} from './latest-explicit-card-events.ts';
export type EquippedCardReference=Readonly<{slotId:string;slotType:string;cardKey:string}>;
/** Serializable, source-bound operands for the current 4145 next-cast rule.
 * Created only at the existing frozen catalog boundary; never reconstructed
 * from worker scene inputs. No actual event readiness or CD is asserted. */
export type Frozen4145Binding=Readonly<{
 slotId:string;cardKey:string;rank:number;params:Readonly<{cut:number;every:number}>;
 description:string;source:Readonly<{version:string;mechanicsSha:string;terminologyCommit:string}>;
}>;
export type Frozen4985Binding=Readonly<{
 slotId:string;cardKey:string;rank:number;params:Readonly<{boss:number;hp:number;mult:number}>;
 description:string;source:Frozen4145Binding['source'];
}>;
export type FrozenExplicitBounceBinding=Readonly<{
 slotId:string;cardKey:string;rank:number;params:Readonly<Record<string,number>>;
 description:string;source:Frozen4145Binding['source'];
}>;
export type Frozen4134Binding=FrozenExplicitBounceBinding;
export type Frozen4490Binding=FrozenExplicitBounceBinding;
const object=(v:unknown):v is Record<string,unknown>=>!!v&&typeof v==='object'&&!Array.isArray(v);
const cooldownRow=(v:unknown):v is {cut:number;every:number}=>object(v)&&Object.keys(v).sort().join(' ')==='cut every'&&
 typeof v.cut==='number'&&Number.isFinite(v.cut)&&v.cut>=0&&v.cut<=1&&typeof v.every==='number'&&Number.isFinite(v.every)&&v.every>0;
/** Reuse the binding's already resolved exact row, and verify the remaining
 * 4145-only registration invariant instead of rebuilding every card option or
 * preparing unrelated explicit event rules. */
function bind4145Rows(bundle:ReleaseBundle,rows:readonly {slotId:string;cardKey:string;catalogId:number|null;rank:number|null;params:Record<string,number>|null;description?:string|null;source:Frozen4145Binding['source']}[]):Frozen4145Binding[]{
 const selected=rows.filter(r=>r.catalogId===4145);
 if(!selected.length)return [];
 const catalog=bundle['public/data/catalog.json'],registered=releaseCardEvidence(bundle,'4145');
 if(!object(catalog)||!Array.isArray(catalog.cards)||catalog.cards.filter(c=>object(c)&&c.id===4145&&!c.raidVariant).length!==1||
  registered.levels.length!==22||!registered.levels.every(cooldownRow))return [];
 return selected.flatMap(r=>{
  const p=r.rank===null?null:registered.levels[r.rank-1];
  return r.rank!==null&&r.description&&cooldownRow(p)&&cooldownRow(r.params)&&r.params.cut===p.cut&&r.params.every===p.every?
   [{slotId:r.slotId,cardKey:r.cardKey,rank:r.rank,params:{cut:p.cut,every:p.every},description:r.description,source:{...r.source}}]:[];
 });
}

/** Current low-target-HP modifier: exact registered changed rank only.
 * The existing model's old fixed-primary-HP card may never be combined. */
function bind4985Rows(snapshot:GameReleaseSnapshot,bundle:ReleaseBundle,rows:readonly {slotId:string;cardKey:string;catalogId:number|null;rank:number|null;params:Record<string,number>|null;description?:string|null;source:Frozen4985Binding['source'];status:string}[]):Frozen4985Binding[]{
 return rows.flatMap(r=>{
  if(r.catalogId!==4985||r.status==='compatible-v2'||r.rank===null||!r.params||!r.description)return [];
  const ref=frozenV2CardReference(snapshot,bundle,bundle,4985,r.rank);
  if(ref.status!=='known'||!ref.paramsChangedFromLegacyAtA5839||ref.description!==r.description||canonicalJson(ref.ability.params)!==canonicalJson(r.params))return [];
  const {boss,hp,mult}=ref.ability.params;
  if(!(boss>=1&&mult>=1&&hp>=0&&hp<=1))return [];
  return [{slotId:r.slotId,cardKey:r.cardKey,rank:r.rank,params:{boss,hp,mult},description:r.description,source:{...r.source}}];
 });
}
function bindExplicitBounceRows(snapshot:GameReleaseSnapshot,bundle:ReleaseBundle,id:4134|4490,rows:readonly {slotId:string;cardKey:string;catalogId:number|null;rank:number|null;params:Record<string,number>|null;description?:string|null;source:Frozen4134Binding['source']}[]):Frozen4134Binding[]{
 return rows.flatMap(r=>{
  if(r.catalogId!==id||r.rank===null||!r.params||!r.description)return [];
  const exact=prepareLatestExplicitCardRow(snapshot,bundle,id,r.rank);
  if(!exact||exact.description!==r.description||canonicalJson(exact.params)!==canonicalJson(r.params))return [];
  return [{slotId:r.slotId,cardKey:r.cardKey,rank:r.rank,params:exact.params,description:exact.description,source:{...r.source}}];
 });
}
/** Use exactly the same verified frozen catalog + mechanics overlay as
 * role editor and catalog display (obtained through loadReleasePack/hash +
 * frozenJerryCatalogBundle before calling). No hand-entered effect table.
 * Changed/new params remain pending until that effect schema/formula is
 * verified for the selected source and implemented explicitly. */
export function bindFrozenRoleCardSources(snapshot:GameReleaseSnapshot,bundle:ReleaseBundle,job:string,equipped:readonly EquippedCardReference[]){
 return bindFrozenRoleCardSourcesFromTable(snapshot,bundle,job,equipped,createLatestRoleCardOptions(snapshot,bundle,job));
}
/** Lightweight path for memoized current role options from the same snapshot. */
export function bindFrozenRoleCardSourcesFromTable(snapshot:GameReleaseSnapshot,bundle:ReleaseBundle,job:string,equipped:readonly EquippedCardReference[],table:LatestRoleCardOptionsResult){
 if(!isJerryReferenceCheckpoint(snapshot)||equipped.some(s=>!s.slotId.trim()||!s.slotType.trim()||!s.cardKey.trim())||new Set(equipped.map(s=>s.slotId)).size!==equipped.length)return null;
 if(table.status!=='ready'||table.sourceVersion!==snapshot.version||table.job!==job)return null;
 const catalogIds:number[]=[],abilities:DummyAbility[]=[],rows=equipped.map(s=>{
  const resolved=table.resolveSaved(s.cardKey,s.slotType);
  const source={version:JERRY_REFERENCE_CHECKPOINT.version,mechanicsSha:JERRY_REFERENCE_CHECKPOINT.mechanicsSha,terminologyCommit:JERRY_REFERENCE_CHECKPOINT.terminologyCommit};
  if(resolved.status!=='matched')return {...s,source,catalogId:null,rank:null,params:null,effectId:null,ability:null,status:'unresolved-slot' as const};
  const card=resolved.option,id=card.card.id%table.rules.cardStep,rank=latestAbilityRank(card.card,card.lap??6,card.plus);
  const display=latestAbilityDisplay(bundle,id,rank),raw=rank===null?null:releaseCardEvidence(bundle,String(id)).levels[rank-1];
  const exact=display.status==='known'&&raw&&typeof raw==='object'&&!Array.isArray(raw)&&Object.values(raw).every(v=>typeof v==='number'&&Number.isFinite(v))?raw as Record<string,number>:null;
  const ability=latestCompatibleDummyAbility(card,table.rules.cardStep,bundle);
  catalogIds.push(id);
  if(ability)abilities.push({...ability,params:{...exact!}}); // precisely catalog row, not a duplicative manually maintained table
  const status=ability?'compatible-v2':card.effectStatus==='no-registration'?'static-only':card.effectStatus==='fixed-opening-choice'?'support-reference':'unresolved-effect';
  return {...s,source,catalogId:id,rank,params:exact,description:display.status==='known'?display.description:null,effectId:ability?'card:'+dummyCardIds[ability.effect]:null,ability:ability?{...ability,params:{...exact!}}:null,status};
 });
 const groups=new Map<string,typeof rows>();
 for(const row of rows)if(row.effectId&&row.ability){const group=groups.get(row.effectId)??[];group.push(row);groups.set(row.effectId,group);}
 const effectBindings=[...groups].map(([effectId,cards])=>{
  const strongest=cards.reduce((best,card)=>Number(!!card.ability!.hero)>Number(!!best.ability!.hero)||!!card.ability!.hero===!!best.ability!.hero&&card.ability!.level>best.ability!.level?card:best);
  // Same highest rank copies share one V2 canonical effect. Never divide
  // or duplicate shared damage into invented per-copy totals.
  const selected=cards.filter(card=>!!card.ability!.hero===!!strongest.ability!.hero&&card.ability!.level===strongest.ability!.level);
  return {effectId,equipped:cards.map(c=>({slotId:c.slotId,cardKey:c.cardKey,catalogId:c.catalogId,rank:c.rank})),selected: selected.map(c=>({slotId:c.slotId,cardKey:c.cardKey,catalogId:c.catalogId,rank:c.rank})),aggregation:'one-shared-v2-effect' as const};
 });
 return {rows,catalogIds,abilities,effectBindings,current4145:bind4145Rows(bundle,rows),current4985:bind4985Rows(snapshot,bundle,rows),current4134:bindExplicitBounceRows(snapshot,bundle,4134,rows),current4490:bindExplicitBounceRows(snapshot,bundle,4490,rows),sourceVersion:JERRY_REFERENCE_CHECKPOINT.version,completeConfiguration:false as const};
}

/** RoleCombatState.cards is already this data-only binding. The worker DTO
 * intentionally omits display-group metadata and all full catalog/role data. */
export type BoundFrozenRoleCardSources=NonNullable<ReturnType<typeof bindFrozenRoleCardSourcesFromTable>>;
export type SharedEquippedCardDTO=Pick<BoundFrozenRoleCardSources,'rows'|'catalogIds'|'abilities'|'current4145'|'current4985'|'current4134'|'current4490'|'sourceVersion'|'completeConfiguration'>;
export function sharedEquippedCardDTO(bound:BoundFrozenRoleCardSources):SharedEquippedCardDTO {
 const {rows,catalogIds,abilities,current4145,current4985,current4134,current4490,sourceVersion,completeConfiguration}=bound;
 return {rows,catalogIds,abilities,current4145,current4985,current4134,current4490,sourceVersion,completeConfiguration};
}
