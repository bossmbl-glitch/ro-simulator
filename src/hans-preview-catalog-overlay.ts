import type {Catalog,Card,Equipment} from './types.ts';
import type {GameReleaseSnapshot,ReleaseBundle,ReleaseRecord} from './game-release-data.ts';
import {releaseCardEvidence} from './game-release-data.ts';

const snapshotCommit='19a55cb6c2401529d029b9e7bbc49d4fb918d463';
const catalogHash='fe735811e96b45e43d56cb6f365b65d4af1a56c7769908098206e781a0a95458';
const mechanicsHash='185a248c1d98198162b08bf7eec05a4e25d45c827f434cf2756b66022fdd2106';
const terminologyCommit='f404f5de8093f12de939ae952249e837e4527f98';
const terminologyIds=[4065,4182,4267,4276,4327,4398,4440,4457,4669,4705,27030,300001,300145] as const;
const newGearIds=[18691,15014,2532,2483,2779,2780,5227,15008,2568,2469,2861,2894,5138,15055,2589,2447,2891,2858] as const;
const newCardIds=[4693,4694,4695,4696,4697,4699,4700,4701,4702,4703,4704,4705,4706,4707,4708] as const;
const record=(v:unknown):v is ReleaseRecord=>!!v&&typeof v==='object'&&!Array.isArray(v);
const integer=(v:unknown):v is number=>typeof v==='number'&&Number.isSafeInteger(v)&&v>0;
const textArray=(v:unknown):v is string[]=>Array.isArray(v)&&v.every(x=>typeof x==='string');
function uniqueRows<T extends {id:number}>(v:unknown,count:number):Map<number,T>|null{
 if(!Array.isArray(v)||v.length!==count)return null;
 const found=new Map<number,T>();
 for(const x of v){
  if(!record(x)||!integer(x.id)||found.has(x.id)||typeof x.name!=='string'||!textArray(x.bonuses)||!Array.isArray(x.sources))return null;
  found.set(x.id,x as unknown as T);
 }
 return found;
}
function freeze<T>(v:T):T{
 if(v&&typeof v==='object'&&!Object.isFrozen(v)){
  for(const x of Object.values(v as Record<string,unknown>))freeze(x);
  Object.freeze(v);
 }
 return v;
}

/** Construct a detached preview only, from the exact archived 0.38 snapshot
 * whose decompressed SHA-256 has already been verified by loadReleasePack.
 * The only post-snapshot changes are the 13 confirmed f404 text corrections
 * and one stat-label alias. No current JERRY catalog input, no writes, no
 * implicit fallback, no generated raid/rank ID and no automatic promotion.
 * This cannot be used as evidence that any runtime skill or card is modeled. */
export function hansPreviewCatalogOverlay(snapshot:GameReleaseSnapshot,catalogBundle:ReleaseBundle,mechanicsBundle:ReleaseBundle){
 if(snapshot.version!=='0.38.0'||snapshot.commit!==snapshotCommit||snapshot.coverage!=='wiki-reference'||
  snapshot.packs.catalog.sha256!==catalogHash||snapshot.packs.mechanics.sha256!==mechanicsHash)return null;
 const raw=catalogBundle['public/data/catalog.json'];
 if(!record(raw)||raw.server!=='hans'||raw.schemaVersion!==2||!record(raw.lapRules)||
  !Array.isArray(raw.stages)||raw.stages.length!==46||!Array.isArray(raw.monsters)||raw.monsters.length!==487)return null;
 const catalog=structuredClone(raw) as unknown as Catalog;
 const mechanics=structuredClone(mechanicsBundle);
 const cards=uniqueRows<Card>(catalog.cards,482),items=uniqueRows<Equipment>(catalog.items,878);
 if(!cards||!items||newGearIds.some(id=>!items.has(id))||newCardIds.some(id=>!cards.has(id))||cards.get(4698)?.name!=='變異晶片卡片')return null;
 const stat=mechanics['src/data/hans-stat-labels.json'];
 if(!record(stat)||!record(stat.dotDmg)||stat.dotDmg.label!=='持續傷害'||!textArray(stat.dotDmg.aliases))return null;
 const abilities=mechanics['src/data/hans-card-abilities.json'];
 const cardSets=mechanics['src/data/hans-card-sets.json'];
 const gearSets=mechanics['src/data/hans-gear-sets.json'];
 if(!record(abilities)||!record(cardSets)||!Array.isArray(cardSets.sets)||cardSets.sets.length!==17||
  !record(gearSets)||!Array.isArray(gearSets.sets)||gearSets.sets.length!==27)return null;
 for(const id of newCardIds){
  const card=cards.get(id)!;
  if(card.bossRank!=='mini'||card.gsFloorRank!=='normal'||releaseCardEvidence(mechanics,String(id)).levels.length!==22)return null;
 }
 for(const id of newGearIds){
  if(!items.get(id)!.sources.some(s=>s.sourceType==='raid'&&s.sourceTier===10&&(s as unknown as ReleaseRecord).hell5===true))return null;
 }
 for(const id of terminologyIds){
  const card=cards.get(id);
  if(!card||card.bonuses.filter(x=>x.startsWith('持續傷害 +')).length!==1)return null;
  card.bonuses=card.bonuses.map(x=>x.startsWith('持續傷害 +')?x.replace('持續傷害','中毒、燃燒與出血傷害'):x);
 }
 stat.dotDmg.label='中毒、燃燒與出血傷害';
 stat.dotDmg.aliases=['持續傷害',...stat.dotDmg.aliases.filter(alias=>alias!=='持續傷害')];
 const itemIndex=items,cardIndex=cards,setRows:readonly unknown[]=gearSets.sets;
 freeze(catalog);freeze(mechanics);
 function equipment(id:number){
  const item=itemIndex.get(id);
  if(!item)return null;
  return freeze({item,sourceVersions:item.sources.filter(s=>s.sourceTier!==undefined).map(s=>({sourceTier:s.sourceTier!,
    hell5:(s as unknown as ReleaseRecord).hell5===true,sourceType:s.sourceType,raidId:s.raidId})),
    setReferences:setRows.filter(s=>record(s)&&Array.isArray(s.pieces)&&s.pieces.some(group=>Array.isArray(group)&&group.some(i=>record(i)&&i.id===id)))});
 }
 function card(id:number){
  const card=cardIndex.get(id);
  if(!card)return null;
  const evidence=releaseCardEvidence(mechanics,String(id));
  return freeze({card,registeredRankCount:evidence.levels.length||null,
    rawRankEvidence:evidence.levels,rawRankDescriptions:evidence.special.length?evidence.special:evidence.descriptions,sets:evidence.memberships});
 }
 function cardRank(id:number,rankIndex:number){
  if(!Number.isSafeInteger(rankIndex)||rankIndex<0)return null;
  const selected=card(id);
  if(!selected||rankIndex>=selected.rawRankEvidence.length)return null;
  return freeze({id,rankIndex,parameters:selected.rawRankEvidence[rankIndex],description:selected.rawRankDescriptions[rankIndex]??null});
 }
 return freeze({
  channel:'hans-preview' as const,version:'0.38.0',sourceCommit:snapshotCommit,terminologyCommit,
  catalog,mechanics,card,cardRank,equipment,
  addedEquipmentIds:[...newGearIds],addedCardIds:[...newCardIds],
  scope:'唯讀 HANS 先行資料：不會覆蓋現行 JERRY、角色、庫存、版本或傷害。'
 });
}
