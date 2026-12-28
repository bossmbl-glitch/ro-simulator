import {canonicalJson,createVersionRegistry,immutableJson,resolveRule} from './version-core.ts';
import type {VersionRegistry,RuleSnapshot} from './version-core.ts';

/** Evidence changes refresh disclosure without invalidating numeric consumers. */
export function versionImpact<T>(registry:VersionRegistry<T>,left:string,right:string,keys:readonly string[]){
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

/** Staging never changes the Jerry pointer and never accesses inventory or profiles. */
export function stageRuleSnapshot<T>(registry:VersionRegistry<T>,candidate:RuleSnapshot<T>):VersionRegistry<T>{
 if(!candidate||typeof candidate!=='object'||Array.isArray(candidate))throw Error('候選快照須為物件');
 const allowed=['id','channel','evidence','baseVersionId','entries'];
 if(Object.keys(candidate).some(key=>!allowed.includes(key)))throw Error('快照含未知欄位');
 if(Object.hasOwn(registry.snapshots,candidate.id))throw Error('版本ID已存在，不可覆寫');
 if(candidate.channel!=='hans-preview'&&candidate.channel!=='history')throw Error('候選只能是 preview 或 history，不能切換正式版');
 if(!candidate.entries||typeof candidate.entries!=='object'||Array.isArray(candidate.entries))throw Error('缺少規則 entries');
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
