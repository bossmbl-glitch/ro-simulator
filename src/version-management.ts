import {difficultyDisplayOnly} from './difficulty-rule-comparison.ts';
import {assertKey,canonicalJson,createVersionRegistry,immutableJson,resolveRule} from './version-core.ts';
import type {VersionRegistry,RuleSnapshot} from './version-core.ts';

/** Original v1 comparison retained for strict backup replay. */
export function rawVersionImpact<T>(registry:VersionRegistry<T>,left:string,right:string,keys:readonly string[]){
 const values:string[]=[],evidence:string[]=[];
 for(const key of new Set(keys)){
  const a=resolveRule(registry,left,key),b=resolveRule(registry,right,key);
  const payload=(r:typeof a)=>r.status==='known'?{status:r.status,value:r.value}:{status:r.status};
  if(canonicalJson(payload(a))!==canonicalJson(payload(b)))values.push(key);
  const disclosure=(r:typeof a)=>{const {versionId:_v,key:_k,definedIn:_d,...cell}=r;return cell;};
  if(canonicalJson(disclosure(a))!==canonicalJson(disclosure(b)))evidence.push(key);
 }
 return immutableJson({values,evidence});
}

export function versionImpact<T>(registry:VersionRegistry<T>,left:string,right:string,keys:readonly string[]){
 const raw=rawVersionImpact(registry,left,right,keys);
 const values=raw.values.filter(key=>{
  if(!key.startsWith('difficulty:'))return true;
  const a=resolveRule(registry,left,key),b=resolveRule(registry,right,key);
  return a.status!=='known'||b.status!=='known'||!difficultyDisplayOnly(key,a.value,b.value);
 });
 return immutableJson({values,evidence:raw.evidence});
}

/** Staging never changes the Jerry pointer and never accesses inventory or profiles. */
export function stageRuleSnapshot<T>(registry:VersionRegistry<T>,candidate:RuleSnapshot<T>):VersionRegistry<T>{
 if(!candidate||typeof candidate!=='object'||Array.isArray(candidate))throw Error('候選快照須為物件');
 const allowed=['id','channel','evidence','baseVersionId','entries'];
 if(Object.keys(candidate).some(key=>!allowed.includes(key)))throw Error('快照含未知欄位');
 if(Object.hasOwn(registry.snapshots,candidate.id))throw Error('版本ID已存在，不可覆寫');
 if(candidate.channel!=='hans-preview'&&candidate.channel!=='history')throw Error('候選只能是 preview 或 history，不能切換正式版');
 if(Object.hasOwn(candidate,'baseVersionId')&&(typeof candidate.baseVersionId!=='string'||!candidate.baseVersionId.trim()))throw Error('缺少有效基準版本');
 if(!candidate.entries||typeof candidate.entries!=='object'||Array.isArray(candidate.entries))throw Error('缺少規則 entries');
 for(const cell of Object.values(candidate.entries)){
  if(!cell||typeof cell!=='object'||Array.isArray(cell)||cell.status==='known'&&!Object.hasOwn(cell,'value'))throw Error('規則欄位不完整');
 }
 // Reuse the canonical validator: evidence, unique IDs, missing bases and cycles.
 return createVersionRegistry([...Object.values(registry.snapshots),candidate],registry.currentJerryVersionId);
}

export type DependencyConsumer=Readonly<{id:string;keys:readonly string[]|null}>;
export function affectedConsumers(consumers:readonly DependencyConsumer[],changed:readonly string[]){
 return consumers.map(consumer=>({id:consumer.id,status:consumer.keys===null?'untracked' as const:
  consumer.keys.some(key=>changed.includes(key))?'affected' as const:'unchanged' as const}));
}

export type UpdateRecord=Readonly<{id:string;kind:'site'|'game-rules';at:string;title:string;from:string;to:string;valueKeys:readonly string[];evidenceKeys:readonly string[]}>;
export const privateUpdateStorageKey='ro-simulator:private-updates:v1';

export type ManagementData={snapshots:RuleSnapshot<unknown>[];history:UpdateRecord[]};
export function readManagement(raw:string|null,base:VersionRegistry<unknown>){
 const data:ManagementData=raw===null?{snapshots:[],history:[]}:JSON.parse(raw);
 canonicalJson(data);
 if(!data||Object.keys(data).some(k=>k!=='snapshots'&&k!=='history')||
  !Array.isArray(data.snapshots)||!Array.isArray(data.history)||data.history.some(r=>
  typeof r.id!=='string'||!['site','game-rules'].includes(r.kind)||typeof r.at!=='string'||!Number.isFinite(Date.parse(r.at))||typeof r.title!=='string'||
  typeof r.from!=='string'||typeof r.to!=='string'||!Array.isArray(r.valueKeys)||!Array.isArray(r.evidenceKeys)||
  ![...r.valueKeys,...r.evidenceKeys].every(k=>typeof k==='string')))throw Error('本機管理紀錄格式無效');
 // Local reads and writes must enforce the same replay contract as backups.
 // Allow zero candidates, but never append to a shape-valid broken history.
 if(data.snapshots.length!==data.history.length)throw Error('沒有完整的候選快照與歷史。');
 let registry=base;
 const ids=new Set<string>();
 for(const [i,snapshot] of data.snapshots.entries()){
  const row=data.history[i];
  assertKey(row.id);
  if(ids.has(row.id))throw Error('歷史編號重複。');
  ids.add(row.id);
  if(!Object.hasOwn(registry.snapshots,row.from))throw Error('候選基準版本不存在。');
  registry=stageRuleSnapshot(registry,snapshot);
  const keys=comparisonKeys(registry);
  const impact=versionImpact(registry,row.from,snapshot.id,keys);
  const expected={id:row.id,kind:'game-rules',at:row.at,title:'候選快照 '+snapshot.id,from:row.from,to:snapshot.id,
   valueKeys:impact.values,evidenceKeys:impact.evidence};
  if(canonicalJson(row)!==canonicalJson(expected)){
   // Honor only the exact earlier history format, including name/suffix value changes.
   const legacy=rawVersionImpact(registry,row.from,snapshot.id,keys);
   if(canonicalJson(row)!==canonicalJson({...expected,valueKeys:legacy.values}))throw Error('候選與歷史差異不一致。');
  }
 }
 return {raw,data,registry};
}
export function comparisonKeys(registry:VersionRegistry<unknown>){
 return [...new Set(Object.values(registry.snapshots).flatMap(s=>Object.keys(s.entries)))];
}
export function previewCandidate(registry:VersionRegistry<unknown>,from:string,snapshot:RuleSnapshot<unknown>){
 if(!Object.hasOwn(registry.snapshots,from))throw Error('請重新選擇 A 版本');
 const staged=stageRuleSnapshot(registry,snapshot);
 const impact=versionImpact(staged,from,snapshot.id,comparisonKeys(staged));
 return immutableJson({snapshot,from,impact});
}
export function appendCandidate(current:ReturnType<typeof readManagement>,preview:ReturnType<typeof previewCandidate>,id:string,at:string):ManagementData{
 const {snapshot,from,impact}=preview;
 if(canonicalJson(previewCandidate(current.registry,from,snapshot))!==canonicalJson(preview))throw Error('比較內容已變更，請重新預覽。');
 const row:UpdateRecord={id,kind:'game-rules',at,title:'候選快照 '+snapshot.id,from,to:snapshot.id,valueKeys:impact.values,evidenceKeys:impact.evidence};
 return {snapshots:[...current.data.snapshots,snapshot],history:[...current.data.history,row]};
}

// Every cooperating tab uses the same exclusive lock. Never replace stale or unreadable bytes.
export function saveManagement(storage:Pick<Storage,'getItem'|'setItem'>,locks:LockManager,base:VersionRegistry<unknown>,expected:string|null,next:ManagementData){
 if(!locks)throw Error('此環境無法安全鎖定跨分頁寫入，未保存。');
 const prepared=readManagement(JSON.stringify(next),base);
 return locks.request(privateUpdateStorageKey,{ifAvailable:true},lock=>{
  if(!lock)throw Error('其他分頁正在寫入，請稍後重試。');
  if(storage.getItem(privateUpdateStorageKey)!==expected)return null;
  storage.setItem(privateUpdateStorageKey,prepared.raw!);
  return prepared;
 });
}
