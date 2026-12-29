import {canonicalJson,immutableJson} from './version-core.ts';
import type {VersionRegistry} from './version-core.ts';
import {readManagement} from './version-management.ts';

const format='jerry-management-backup-v1';
type Registry=VersionRegistry<unknown>;
async function checksum(value:unknown){
 const bytes=new TextEncoder().encode(canonicalJson(value));
 const digest=await crypto.subtle.digest('SHA-256',bytes);
 return Array.from(new Uint8Array(digest),n=>n.toString(16).padStart(2,'0')).join('');
}

export async function exportManagement(raw:string|null,base:Registry){
 const {data}=readManagement(raw,base);
 if(!data.snapshots.length)throw Error('沒有完整的候選快照與歷史。');
 const payload={format,baseline:await checksum(base),data};
 return JSON.stringify({...payload,checksum:await checksum(payload)});
}

export async function previewManagementBackup(text:string,localRaw:string|null,base:Registry){
 const parsed=JSON.parse(text);
 if(!parsed||parsed.format!==format||Object.keys(parsed).length!==4||parsed.baseline!==await checksum(base))
  throw Error('管理備份版本或內建基準不相容。');
 const {checksum:expected,...payload}=parsed;
 if(await checksum(payload)!==expected)throw Error('管理備份完整性檢查失敗。');
 const incoming=readManagement(JSON.stringify(payload.data),base).data;
 if(!incoming.snapshots.length)throw Error('沒有完整的候選快照與歷史。');
 const local=readManagement(localRaw,base).data;
 for(const key of ['snapshots','history'] as const){
  if(canonicalJson(local[key])!==canonicalJson(incoming[key].slice(0,local[key].length)))
   throw Error('與本機管理紀錄衝突，不能覆寫或回退。');
 }
 if(local.snapshots.length===incoming.snapshots.length)throw Error('相同管理紀錄已存在，無須還原。');
 return immutableJson({expected:localRaw,next:incoming,added:incoming.snapshots.slice(local.snapshots.length).map(s=>s.id)});
}
