/** Never prune recoveries automatically. Quota failures must block replacement. */
export function preserveBeforeReplace(storage:Pick<Storage,'setItem'>,key:string,raw:string,id:string):string{
 const recoveryKey=key+':recovery:'+id;
 storage.setItem(recoveryKey,raw);
 return recoveryKey;
}
