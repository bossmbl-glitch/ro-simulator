import data from './data/hans-raids.json';
import audit from '../docs/HANS_RAID_SOURCE_20261123.json';
import type {Catalog, Equipment, ImageEvidence, Source} from './types';

/** Christmas variants drop from the Lutie event stage; UA registrations in the 2026-12-07 client. */
const XMAS_DROP_SOURCE = {file:'soul_linker-DllBVIRO.hz850be868.js',sha256:'73b3615396f38b10631fdc7cc0ed7f49e2cc0ae74a38790a609342be288fd948'} as const;

export const raids = data.raids;
export const raidFeeNote = data.entryFeeNote;
export type Raid = (typeof raids)[number];

export function parseRaid(value: string | null): string | null {
 return value === 'all' || raids.some(raid=>raid.id===value) ? value : null;
}

export function raidUrl(id: string): string {
 return '?page=stages&raid='+encodeURIComponent(id);
}

export function addRaidSources(catalog: Catalog,latestSource?:unknown): Catalog {
 const source=latestSource?latestSource as typeof data:data;
 if(!source||!Array.isArray(source.raids)||!source.extraItems)throw Error("副本資料不完整");
 const items = new Map(catalog.items.map(item=>[item.id,item]));
 const cards = new Map(catalog.cards.map(card=>[card.id,card]));
 for (const [rawId, record] of Object.entries(source.extraItems)) {
  const id = Number(rawId);
  if (items.has(id)) continue;
  const base = items.get(record.baseId);
  if (!base) throw Error('Unknown HANS equipment base: '+record.baseId);
  const drop = 'drop' in record ? record.drop : undefined;
  const icon:ImageEvidence = {assetId:rawId,officialPath:record.icon,rights:'not-cleared',renderAllowed:false};
  const item:Equipment = {
   id,name:record.name,originalName:record.originalName,slot:base.slot,jobs:base.jobs,gender:base.gender,
   baseStats:base.baseStats,bonuses:base.bonuses,sources:drop?[{
    sourceType:'monsterDrop',monsterId:drop.monsterId,rawRate:drop.rawRate,verificationState:'official',
    stageRefs:[{stageId:drop.stageId,boss:drop.boss,verified:true,verificationState:'official'}],
    evidence:{file:XMAS_DROP_SOURCE.file,hash:XMAS_DROP_SOURCE.sha256,kind:'hans-static-registration',key:'UA:'+drop.monsterId+':'+rawId},
   }]:[],image:icon,icon,
   fieldProvenance:{registration:'official',name:'official'},
  };
  items.set(id,item);
 }
 const evidence = (key:string):NonNullable<Source['evidence']>=>({
  file:audit.main.file,hash:audit.main.sha256,kind:'hans-raid-preview',key,
 });
 for (const raid of source.raids) {
  for (const id of raid.gear) {
   const item=items.get(id);
   if (!item) throw Error('Unknown HANS raid equipment: '+id);
   items.set(id,{...item,sources:[...item.sources.filter(s=>s.raidId!==raid.id||(s as Source&{hell5?:true}).hell5===true),{
    sourceType:'raid',raidId:raid.id,sourceTier:raid.tier,monsterId:null,stageRefs:[],
    detail:'出現在遊戲內擲骰裝備池',verificationState:'official',evidence:evidence(raid.id+'.pool:'+id),
   }]});
  }
  for (const id of raid.cards) {
   const card=cards.get(id);
   if (!card?.raid) throw Error('Unknown HANS raid card: '+id);
   cards.set(id,{...card,sources:[...card.sources.filter(source=>source.sourceType!=='raid'),{
    sourceType:'raid',raidId:raid.id,monsterId:null,stageRefs:[],
    detail:'遊戲內列為副本掉落；首通後也可用遠征勳章兌換',verificationState:'official',
    evidence:evidence(raid.id+'.cards:'+id),
   }]});
  }
 }
 return {...catalog,items:[...items.values()].sort((a,b)=>a.id-b.id),cards:[...cards.values()]};
}
