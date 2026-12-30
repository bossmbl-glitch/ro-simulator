import type {Card,Catalog} from './types.ts';
import {exactRelease,loadReleaseIndex,loadReleasePack,type GameReleaseSnapshot,type ReleaseBundle} from './game-release-data.ts';
import {hansPreviewCatalogOverlay} from './hans-preview-catalog-overlay.ts';

const baseVersion='0.33.2',baseCommit='4ac7db6e9b07935c922f945c27352a0be2f0aa4d',baseCatalogHash='88c29eb3f068e05722b791e7513cbb10b5ab5407173250470e6ee31be68af577';
const changedIds=[4145,4533,4601,4603,4980,4981,4982,4983,4984,4985,4986,4987] as const;
export type PreviewOverlay=NonNullable<ReturnType<typeof hansPreviewCatalogOverlay>>;
export type PreviewPanelKind='items'|'cards'|'changed';
const isRecord=(x:unknown):x is Record<string,unknown>=>!!x&&typeof x==='object'&&!Array.isArray(x);
const validCard=(x:unknown):x is Card=>isRecord(x)&&typeof x.id==='number'&&Number.isSafeInteger(x.id)&&typeof x.name==='string'&&
 Array.isArray(x.bonuses)&&x.bonuses.every(v=>typeof v==='string')&&Array.isArray(x.effects)&&x.effects.every(v=>isRecord(v)&&typeof v.stat==='string'&&typeof v.value==='number'&&Number.isFinite(v.value));
function effectKey(card:Card){return JSON.stringify(card.effects.map(e=>[e.stat,e.value]).sort((a,b)=>JSON.stringify(a).localeCompare(JSON.stringify(b))));}
function baseCatalog(snapshot:GameReleaseSnapshot,bundle:ReleaseBundle){
 if(snapshot.version!==baseVersion||snapshot.commit!==baseCommit||snapshot.coverage!=='wiki-reference'||snapshot.packs.catalog.sha256!==baseCatalogHash)return null;
 const raw=bundle['public/data/catalog.json'];
 if(!isRecord(raw)||raw.server!=='hans'||raw.schemaVersion!==2||!Array.isArray(raw.items)||raw.items.length!==860||!Array.isArray(raw.cards)||raw.cards.length!==467||!raw.cards.every(validCard))return null;
 const ids=raw.items.map(x=>isRecord(x)&&Number.isSafeInteger(x.id)?x.id:null);
 if(ids.includes(null)||new Set(ids).size!==ids.length||new Set(raw.cards.map(x=>x.id)).size!==raw.cards.length)return null;
 return raw as unknown as Catalog;
}
/** Both snapshots are read-only SHA-verified packs in production. Baseline is
 * a historical HANS archive, not a user's installed Jerry version or role. */
export function makeHansPreviewCatalogPanelModel(snapshot:GameReleaseSnapshot,catalogPack:ReleaseBundle,mechanicsPack:ReleaseBundle,baseline:GameReleaseSnapshot,baselinePack:ReleaseBundle){
 const overlay=hansPreviewCatalogOverlay(snapshot,catalogPack,mechanicsPack),before=baseCatalog(baseline,baselinePack);
 if(!overlay||!before||!overlay.catalog.cards.every(validCard))return null;
 const oldCards=new Map(before.cards.map(c=>[c.id,c])),oldGear=new Set(before.items.map(c=>c.id));
 const newGear=overlay.catalog.items.filter(c=>!oldGear.has(c.id)),newCards=overlay.catalog.cards.filter(c=>!oldCards.has(c.id));
 if(newGear.length!==overlay.addedEquipmentIds.length||newGear.some(c=>!overlay.addedEquipmentIds.some(id=>id===c.id))||newCards.length!==overlay.addedCardIds.length||newCards.some(c=>!overlay.addedCardIds.some(id=>id===c.id))||overlay.catalog.items.length!==before.items.length+newGear.length||overlay.catalog.cards.length!==before.cards.length+newCards.length)return null;
 const changes=overlay.catalog.cards.flatMap(after=>{
  const old=oldCards.get(after.id);
  if(!old||effectKey(after)===effectKey(old))return [];
  const beforeBonuses=old.bonuses.filter(x=>!after.bonuses.includes(x)),afterBonuses=after.bonuses.filter(x=>!old.bonuses.includes(x));
  return [{id:after.id,name:after.name,slot:after.equipSlot??'',beforeBonuses,afterBonuses}];
 });
 // Fingerprint the exact numeric change set; don't show an incomplete newer
 // overlay as verified or pretend renamed labels are numeric changes.
 if(changes.length!==changedIds.length||changes.some(c=>!changedIds.some(id=>id===c.id)||!c.afterBonuses.length))return null;
 const terminologyChanges=overlay.catalog.cards.filter(after=>{const old=oldCards.get(after.id);return !!old&&effectKey(after)===effectKey(old)&&old.bonuses.some(t=>t.startsWith('持續傷害 +')&&after.bonuses.includes(t.replace('持續傷害','中毒、燃燒與出血傷害')));});
 return {snapshot,baseline,overlay,newGear,newCards,changes,terminologyChanges};
}
export type HansPreviewCatalogPanelModel=NonNullable<ReturnType<typeof makeHansPreviewCatalogPanelModel>>;
export async function loadHansPreviewCatalogPanel(){
 const index=await loadReleaseIndex(),snapshot=exactRelease(index,index.latestReference),baseline=exactRelease(index,baseVersion);
 if(!snapshot||!baseline)throw Error('先行版與比較節點無法核對');
 const [catalog,mechanics,before]=await Promise.all([loadReleasePack(snapshot,'catalog'),loadReleasePack(snapshot,'mechanics'),loadReleasePack(baseline,'catalog')]);
 const model=makeHansPreviewCatalogPanelModel(snapshot,catalog,mechanics,baseline,before);
 if(!model)throw Error('先行資料版本或內容未核對');
 return model;
}
export function previewPanelRows(model:HansPreviewCatalogPanelModel,kind:PreviewPanelKind,query='',slot='all'){
 const rows=kind==='items'?model.newGear.map(item=>({id:item.id,name:item.name,slot:item.slot,searchText:[...(item.nameAliases??[]),item.originalName,...(model.overlay.equipment(item.id)?.setReferences.map(s=>isRecord(s)?String(s.name??''):'')??[])].join(' ')})):
 kind==='cards'?model.newCards.map(card=>({id:card.id,name:card.name,slot:card.equipSlot??'',searchText:[...(card.nameAliases??[]),card.originalName,...card.bonuses].join(' ')})):
 model.changes.map(c=>({id:c.id,name:c.name,slot:c.slot,searchText:[...c.beforeBonuses,...c.afterBonuses].join(' ')}));
 const q=query.trim().toLocaleLowerCase();
 return rows.filter(r=>(slot==='all'||slot===r.slot)&&(!q||(r.name+' '+r.id+' '+r.searchText).toLocaleLowerCase().includes(q)));
}
