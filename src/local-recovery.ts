/** Never prune recoveries automatically. Quota failures must block replacement. */
export function preserveBeforeReplace(storage:Pick<Storage,'setItem'>,key:string,raw:string,id:string):string{
 const recoveryKey=key+':recovery:'+id;
 storage.setItem(recoveryKey,raw);
 return recoveryKey;
}

/** Persist the entire loadout before reporting a committed inventory change. */
export function writeLoadoutSnapshot(storage:Pick<Storage,'getItem'|'setItem'>,key:string,snapshot:unknown):void {
 const serialized=JSON.stringify(snapshot);
 if(typeof serialized!=='string')throw Error('無法序列化配裝存檔。');
 const original=storage.getItem(key);
 if(original&&!storage.getItem(key+':before-v1-core'))storage.setItem(key+':before-v1-core',original);
 storage.setItem(key,serialized);
}
