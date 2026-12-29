import {writeLoadoutSnapshot} from './local-recovery.ts';
import {loadoutWriteBaseline,requireLoadoutBaseline} from './loadout-write-baseline.ts';

export const loadoutStorageKey='ro-simulator:card-loadout:v1';
export type GearFavorite={itemId:number;version:string};
type Store=Pick<Storage,'getItem'|'setItem'>;
const object=(x:unknown):x is Record<string,unknown>=>!!x&&typeof x==='object'&&!Array.isArray(x);
export const favoriteKey=(x:GearFavorite)=>x.itemId+'|'+x.version;
export function isGearFavorites(value:unknown):value is GearFavorite[]{
 return Array.isArray(value)&&value.every(x=>object(x)&&Object.keys(x).length===2&&
  typeof x.itemId==='number'&&Number.isSafeInteger(x.itemId)&&x.itemId>0&&
  typeof x.version==='string'&&x.version.length<=80&&/^[a-z0-9]+(?::[0-9]+)+$/i.test(x.version))&&
  new Set(value.map(favoriteKey)).size===value.length;
}
function parseFavoriteEnvelope(raw:string|null){
 const snapshot:unknown=JSON.parse(raw??'{}');
 if(!object(snapshot))throw Error('本機存檔格式無效');
 if(snapshot.gearFavorites!==undefined&&!isGearFavorites(snapshot.gearFavorites))throw Error('收藏格式無效');
 return {snapshot,favorites:(snapshot.gearFavorites??[]) as GearFavorite[]};
}
export function readFavoriteEnvelope(storage:Pick<Storage,'getItem'>){return parseFavoriteEnvelope(storage.getItem(loadoutStorageKey));}
export function isFavoritesOnly(value:unknown):boolean{
 return object(value)&&Object.keys(value).every(k=>k==='gearFavorites')&&
  (value.gearFavorites===undefined||isGearFavorites(value.gearFavorites));
}
export function readFavoritesState(storage:Pick<Storage,'getItem'>):{favorites:GearFavorite[];error:string}{
 try{return {favorites:readFavoriteEnvelope(storage).favorites,error:''};}
 catch{return {favorites:[],error:'收藏或本機存檔無法讀取，請先匯出原始資料。'};}
}
/** Read the latest envelope on each explicit mutation; never overwrite other fields. */
export function updateGearFavorite(storage:Store,candidate:GearFavorite,include:boolean,validFull:(snapshot:unknown)=>boolean):GearFavorite[]{
 if(!isGearFavorites([candidate]))throw Error('裝備版本無效');
 const {snapshot,favorites}=readFavoriteEnvelope(storage);
 if(!isFavoritesOnly(snapshot)&&!validFull(snapshot))throw Error('既有配裝存檔未通過檢查');
 const exists=favorites.some(x=>favoriteKey(x)===favoriteKey(candidate));
 if(exists===include)return favorites;
 const next=include?[...favorites,candidate]:favorites.filter(x=>favoriteKey(x)!==favoriteKey(candidate));
 writeLoadoutSnapshot(storage,loadoutStorageKey,{...snapshot,gearFavorites:next});
 return next;
}
/** Normal loadout and inventory saves carry the latest favorites, not a stale editor copy. */
export function persistLoadoutWithFavorites(storage:Store,snapshot:Record<string,unknown>,expected?:string|null){
 const raw=storage.getItem(loadoutStorageKey);
 if(expected!==undefined)requireLoadoutBaseline(raw,expected);
 const {favorites}=parseFavoriteEnvelope(raw);
 const next={...snapshot,gearFavorites:favorites};
 writeLoadoutSnapshot(storage,loadoutStorageKey,next);
 // Derive from our exact written data, never adopt an unrelated concurrent write.
 return loadoutWriteBaseline(JSON.stringify(next));
}
