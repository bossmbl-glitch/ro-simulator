/** Versioned rules are opt-in. This module never reads/writes routes, saves or inventory. */
export type Confidence = 'verified'|'reported'|'estimated'|'unverified';
export type Evidence = Readonly<{
 reference:string; sourceVersion:string; confidence:Confidence; scope:string;
}>;
export type RuleCell<T> =
 | Readonly<{status:'known';value:T;evidence:Evidence}>
 | Readonly<{status:'unknown'|'not-existent';reason:string;evidence:Evidence}>;
export type RuleSnapshot<T> = Readonly<{
 id:string;channel:'jerry-current'|'hans-preview'|'history';evidence:Evidence;
 /** Only an explicit, reviewed base is eligible for inheritance. No channel fallback. */
 baseVersionId?:string;entries:Readonly<Record<string,RuleCell<T>>>;
}>;
export type VersionRegistry<T> = Readonly<{
 currentJerryVersionId:string;snapshots:Readonly<Record<string,RuleSnapshot<T>>>;
}>;
export type ResolvedRule<T> = (
 | RuleCell<T>
 | Readonly<{status:'missing';reason:string}>
) & Readonly<{versionId:string;key:string;definedIn?:string}>;

export function assertKey(key:string):void {
 if(typeof key!=='string'||!key.trim()||['__proto__','prototype','constructor'].includes(key))throw Error('Invalid key');
}
/** Canonical JSON is also used for cache/replay identity, never as a cryptographic digest. */
export function canonicalJson(value:unknown):string {
 const seen=new Set<object>();
 function encode(v:unknown):string {
  if(v===null||typeof v==='boolean'||typeof v==='string')return JSON.stringify(v);
  if(typeof v==='number'){
   if(!Number.isFinite(v))throw Error('Non-finite JSON number');
   return JSON.stringify(v);
  }
  if(typeof v!=='object'||seen.has(v))throw Error('Expected acyclic JSON data');
  if(!Array.isArray(v)&&Object.getPrototypeOf(v)!==Object.prototype&&Object.getPrototypeOf(v)!==null)throw Error('Expected plain JSON object');
  seen.add(v);
  let result:string;
  if(Array.isArray(v))result='['+Array.from(v,encode).join(',')+']';
  else result='{'+Object.keys(v).sort().map(key=>{
   assertKey(key);
   return JSON.stringify(key)+':'+encode((v as Record<string,unknown>)[key]);
  }).join(',')+'}';
  seen.delete(v);
  return result;
 }
 return encode(value);
}
export function immutableJson<T>(value:T):T {
 const copy=JSON.parse(canonicalJson(value)) as T;
 function freeze(v:unknown):void {
  if(v&&typeof v==='object'){
   Object.values(v).forEach(freeze);
   Object.freeze(v);
  }
 }
 freeze(copy);
 return copy;
}
function validateEvidence(e:Evidence):void {
 if(!e||!e.reference?.trim()||!e.sourceVersion?.trim()||!e.scope?.trim()||
  !['verified','reported','estimated','unverified'].includes(e.confidence))throw Error('Missing evidence');
}
export function createVersionRegistry<T>(snapshots:readonly RuleSnapshot<T>[],currentJerryVersionId:string):VersionRegistry<T> {
 const records:Record<string,RuleSnapshot<T>>={};
 for(const snapshot of snapshots){
  assertKey(snapshot.id);
  if(Object.hasOwn(records,snapshot.id))throw Error('Duplicate version: '+snapshot.id);
  validateEvidence(snapshot.evidence);
  if(!['jerry-current','hans-preview','history'].includes(snapshot.channel))throw Error('Invalid channel');
  for(const [key,cell] of Object.entries(snapshot.entries)){
   assertKey(key);validateEvidence(cell.evidence);
   if(!['known','unknown','not-existent'].includes(cell.status))throw Error('Invalid rule status');
   if(cell.status!=='known'&&!cell.reason?.trim())throw Error('Missing rule reason');
  }
  records[snapshot.id]=snapshot;
 }
 if(!Object.hasOwn(records,currentJerryVersionId)||records[currentJerryVersionId].channel!=='jerry-current')throw Error('Explicit Jerry default required');
 for(const snapshot of snapshots){
  const seen=new Set<string>();
  let at:RuleSnapshot<T>|undefined=snapshot;
  while(at){
   if(seen.has(at.id))throw Error('Cyclic version base');
   seen.add(at.id);
   if(at.baseVersionId&&!Object.hasOwn(records,at.baseVersionId))throw Error('Missing declared base');
   at=at.baseVersionId?records[at.baseVersionId]:undefined;
  }
 }
 return immutableJson({currentJerryVersionId,snapshots:records});
}
export function resolveRule<T>(registry:VersionRegistry<T>,versionId:string,key:string):ResolvedRule<T> {
 assertKey(key);
 if(!Object.hasOwn(registry.snapshots,versionId))throw Error('Unknown rules version: '+versionId);
 let snapshot:RuleSnapshot<T>|undefined=registry.snapshots[versionId];
 while(snapshot){
  if(Object.hasOwn(snapshot.entries,key))return immutableJson({
   ...snapshot.entries[key],versionId,key,definedIn:snapshot.id,
  });
  snapshot=snapshot.baseVersionId?registry.snapshots[snapshot.baseVersionId]:undefined;
 }
 return immutableJson({status:'missing' as const,versionId,key,reason:'No entry in this version or its declared base'});
}
export function compareVersionRule<T>(registry:VersionRegistry<T>,left:string,right:string,key:string){
 return immutableJson({left:resolveRule(registry,left,key),right:resolveRule(registry,right,key)});
}
/** A dependency list lets consumers invalidate only their affected computations. */
export function changedRuleKeys<T>(registry:VersionRegistry<T>,left:string,right:string,dependencies:readonly string[]):string[]{
 return [...new Set(dependencies)].filter(key=>{
  const content=(version:string)=>{
   const {versionId:_version,key:_key,definedIn:_base,...cell}=resolveRule(registry,version,key);
   return canonicalJson(cell);
  };
  return content(left)!==content(right);
 });
}
/** Stable entity IDs are unchanged. Lists include only explicitly known entries. */
export function listKnownRules<T>(registry:VersionRegistry<T>,versionId:string,prefix:string):ReadonlyArray<ResolvedRule<T>> {
 if(!Object.hasOwn(registry.snapshots,versionId))throw Error('Unknown rules version');
 const keys=new Set<string>();
 let at:RuleSnapshot<T>|undefined=registry.snapshots[versionId];
 while(at){Object.keys(at.entries).filter(key=>key.startsWith(prefix)).forEach(key=>keys.add(key));at=at.baseVersionId?registry.snapshots[at.baseVersionId]:undefined;}
 return Object.freeze([...keys].sort().map(key=>resolveRule(registry,versionId,key)).filter(cell=>cell.status==='known'));
}
