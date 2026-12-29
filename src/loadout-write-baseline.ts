// Compare the persisted editor data, not the independent collection of favorites.
// This is an already-committed stale-write check, not a cross-device or simultaneous CAS.
export function loadoutWriteBaseline(raw:string|null):string {
 try {
  const parsed:unknown=JSON.parse(raw??'{}');
  if(!parsed||typeof parsed!=='object'||Array.isArray(parsed))throw Error('invalid');
  return 'data:'+JSON.stringify(Object.fromEntries(Object.entries(parsed).filter(([key])=>key!=='gearFavorites')));
 }catch{return 'raw:'+String(raw);}
}
export class StaleLoadoutError extends Error {
 constructor(){super('其他分頁的配裝或庫存已更新，本頁未保存。先匯出未保存草稿，再重新載入。');}
}
export function requireLoadoutBaseline(raw:string|null,expected:string|null):void {
 if(expected===null||loadoutWriteBaseline(raw)!==expected)throw new StaleLoadoutError();
}
