// Historical HANS wiki reference snapshots are independent of the current Jerry model.
// They cannot alter cards/equipment owned, role saves, or damage calculations.
export const RELEASE_DATA_PATH='data/game-releases/';
export const RELEASE_BOUNDARY_KEY='jerry:game-release-reference-boundary:v1';
export type ReleasePackKind='catalog'|'profession'|'mechanics';
export type ReleaseCatalogKind='items'|'cards'|'stages'|'monsters'|'skills'|'talents'|'cardSets'|'gearSets'|'mechanics';
export type ReleasePack={file:string;sha256:string;bytes:number;compressedBytes:number};
export type ReleaseFile={pack:ReleasePackKind;gitBlob:string;sourceSha256:string;sourceVersion:string|null};
export type GameReleaseSnapshot={version:string;commit:string;date:string;description:string;coverage:'wiki-reference';packs:Record<ReleasePackKind,ReleasePack>;files:Record<string,ReleaseFile>;counts:Record<string,number>};
export type GameReleaseIndex={schemaVersion:1;sourceRepository:string;sourceSite:string;latestReference:string;snapshots:GameReleaseSnapshot[]};
export type ReleaseRecord=Record<string,unknown>;
export type ReleaseBundle=Record<string,unknown>;
export type ReleaseRow={id:string;name:string;path:string;record:ReleaseRecord};
export type ReleaseChange={id:string;name:string;status:'added'|'removed'|'changed'|'same';fields:string[];before:ReleaseRow|null;after:ReleaseRow|null};
const kinds=['catalog','profession','mechanics'] as const;
const hash=/^[0-9a-f]{64}$/;
const gitHash=/^[0-9a-f]{40}$/;
export function versionParts(value:string){if(!/^(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)$/.test(value))throw Error('版本格式錯誤');return value.split('.').map(Number);}
export function compareGameVersions(a:string,b:string){const x=versionParts(a),y=versionParts(b);for(let i=0;i<3;i++)if(x[i]!==y[i])return Math.sign(x[i]-y[i]);return 0;}
function plain(value:unknown):value is ReleaseRecord{return !!value&&typeof value==='object'&&!Array.isArray(value);}
export function validateReleaseIndex(value:unknown):GameReleaseIndex{
 if(!plain(value)||value.schemaVersion!==1||value.sourceRepository!=='https://github.com/hans-ro-fanwiki/hans-ro-fanwiki.github.io'||value.sourceSite!=='https://hans-ro-fanwiki.github.io/'||!Array.isArray(value.snapshots)||!value.snapshots.length)throw Error('版本清單無法核對');
 const seen=new Set<string>();let previous:string|undefined;
 for(const raw of value.snapshots){
  if(!plain(raw)||typeof raw.version!=='string'||typeof raw.commit!=='string'||!gitHash.test(raw.commit)||typeof raw.date!=='string'||!/^[0-9]{4}-[0-9]{2}-[0-9]{2}$/.test(raw.date)||typeof raw.description!=='string'||raw.coverage!=='wiki-reference'||!plain(raw.packs)||!plain(raw.files)||!plain(raw.counts))throw Error('版本節點無法核對');
  if(seen.has(raw.version)||previous&&compareGameVersions(previous,raw.version)>=0)throw Error('版本順序不符');
  versionParts(raw.version);seen.add(raw.version);previous=raw.version;
  for(const kind of kinds){
   const p=raw.packs[kind];if(!plain(p)||typeof p.sha256!=='string'||!hash.test(p.sha256)||p.file!==kind+'-'+p.sha256+'.json.gz'||typeof p.bytes!=='number'||typeof p.compressedBytes!=='number'||!Number.isSafeInteger(p.bytes)||!Number.isSafeInteger(p.compressedBytes)||p.bytes<=0||p.compressedBytes<=0||p.bytes>30_000_000)throw Error('版本資料包無效');
  }
  for(const [path,f] of Object.entries(raw.files)){
   if(!/^(?:public\/data\/(?:catalog|skills|talents|balance)\.json|docs\/HANS_(?:SOURCE_AUDIT|BALANCE_RELEASES)\.json|src\/data\/hans-[a-z0-9-]+\.json)$/.test(path)||!plain(f)||!kinds.includes(f.pack as ReleasePackKind)||typeof f.gitBlob!=='string'||!gitHash.test(f.gitBlob)||typeof f.sourceSha256!=='string'||!hash.test(f.sourceSha256)||(f.sourceVersion!==null&&typeof f.sourceVersion!=='string'))throw Error('版本來源無效');
  }
  for(const n of Object.values(raw.counts))if(typeof n!=='number'||!Number.isSafeInteger(n)||n<0)throw Error('版本數量無效');
 }
 if(value.latestReference!==previous)throw Error('最新版本節點不符');
 return value as unknown as GameReleaseIndex;
}
export function exactRelease(index:GameReleaseIndex,version:string){return index.snapshots.find(s=>s.version===version)??null;}
export function readReleaseBoundary(storage:Pick<Storage,'getItem'>,index:GameReleaseIndex):string{
 try{const v=storage.getItem(RELEASE_BOUNDARY_KEY);return v&&exactRelease(index,v)?v:'';}catch{return '';}
}
export function saveReleaseBoundary(storage:Pick<Storage,'setItem'|'removeItem'>,index:GameReleaseIndex,version:string):boolean{
 try{if(!version)storage.removeItem(RELEASE_BOUNDARY_KEY);else{if(!exactRelease(index,version))return false;storage.setItem(RELEASE_BOUNDARY_KEY,version);}return true;}catch{return false;}
}
export function releaseSide(version:string,boundary:string){return !boundary?'unassigned':compareGameVersions(version,boundary)>0?'preview':'through-boundary';}
export function releasePackKind(kind:ReleaseCatalogKind):ReleasePackKind{return kind==='skills'||kind==='talents'?'profession':kind==='cardSets'||kind==='gearSets'||kind==='mechanics'?'mechanics':'catalog';}
const bundleCache=new Map<string,Promise<ReleaseBundle>>();
export async function loadReleaseIndex(){const r=await fetch(import.meta.env.BASE_URL+RELEASE_DATA_PATH+'index.json',{cache:'no-cache'});if(!r.ok)throw Error('版本清單讀取失敗');return validateReleaseIndex(await r.json());}
export async function loadReleasePack(snapshot:GameReleaseSnapshot,kind:ReleasePackKind):Promise<ReleaseBundle>{
 const p=snapshot.packs[kind];
 if(!p||!hash.test(p.sha256)||p.file!==kind+'-'+p.sha256+'.json.gz')throw Error('資料包來源無效');
 const key=p.sha256;
 if(!bundleCache.has(key)){
  const request=(async()=>{
   const response=await fetch(import.meta.env.BASE_URL+RELEASE_DATA_PATH+p.file,{cache:'force-cache'});
   if(!response.ok)throw Error('版本資料讀取失敗');
   const buffer=await response.arrayBuffer();
   // Hosting may transparently decode a gzip response; always verify the exact decompressed hash.
   let raw=buffer;
   if(buffer.byteLength!==p.bytes){
    if(buffer.byteLength!==p.compressedBytes)throw Error('版本資料包大小不符');
    const stream=new Blob([buffer]).stream().pipeThrough(new DecompressionStream('gzip'));
    raw=await new Response(stream).arrayBuffer();
   }
   if(raw.byteLength!==p.bytes)throw Error('版本資料原始大小不符');
   const digest=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',raw)),b=>b.toString(16).padStart(2,'0')).join('');
   if(digest!==p.sha256)throw Error('版本資料完整性無法核對');
   const bundle:unknown=JSON.parse(new TextDecoder().decode(raw));
   if(!plain(bundle))throw Error('版本資料格式不符');
   const expected=Object.entries(snapshot.files).filter(([,m])=>m.pack===kind).map(([path])=>path).sort();
   if(JSON.stringify(Object.keys(bundle).sort())!==JSON.stringify(expected))throw Error('版本來源檔案不符');
   return bundle;
  })().catch(error=>{bundleCache.delete(key);throw error;});
  bundleCache.set(key,request);
  if(bundleCache.size>8)bundleCache.delete(bundleCache.keys().next().value!);
 }
 return bundleCache.get(key)!;
}
const paths:Record<Exclude<ReleaseCatalogKind,'mechanics'>,[string,string]>={items:['public/data/catalog.json','items'],cards:['public/data/catalog.json','cards'],stages:['public/data/catalog.json','stages'],monsters:['public/data/catalog.json','monsters'],skills:['public/data/skills.json','skills'],talents:['public/data/talents.json','jobs'],cardSets:['src/data/hans-card-sets.json','sets'],gearSets:['src/data/hans-gear-sets.json','sets']};
export function releaseRows(bundle:ReleaseBundle,kind:ReleaseCatalogKind):ReleaseRow[]{
 if(kind==='mechanics')return Object.entries(bundle).sort(([a],[b])=>a.localeCompare(b)).map(([path,value])=>({id:path,name:path.split('/').at(-1)!,path,record:plain(value)?value:{data:value}}));
 const [path,key]=paths[kind],source=bundle[path];
 if(!plain(source)||!Array.isArray(source[key]))return [];
 const rows:ReleaseRow[]=[];const seen=new Set<string>();
 for(const item of source[key]){
  if(!plain(item))continue;
  const id=String(item.id??item.job??'');
  if(!id||seen.has(id))throw Error('版本資料身分重複：'+kind+' '+id);
  seen.add(id);rows.push({id,name:typeof item.name==='string'?item.name:id,path,record:item});
 }
 return rows;
}
const ignoreFields=new Set(['image','icon','sprite','spriteFrame','fieldProvenance','provenance','source','sourceVersion','official','policy','generatedAt','reviewedAt','checkedAt','sha256','sourceCommit','sourceDate']);
function normalizedContent(value:unknown):unknown{
 if(Array.isArray(value))return value.map(normalizedContent);
 if(plain(value))return Object.fromEntries(Object.keys(value).sort().filter(k=>!ignoreFields.has(k)&&k!=='evidence').map(k=>[k,normalizedContent(value[k])]));
 return value;
}
export function releaseChanges(before:readonly ReleaseRow[],after:readonly ReleaseRow[]):ReleaseChange[]{
 const a=new Map(before.map(r=>[r.id,r])),b=new Map(after.map(r=>[r.id,r]));
 return [...new Set([...a.keys(),...b.keys()])].map(id=>{
  const left=a.get(id)??null,right=b.get(id)??null;
  const fields=left&&right?[...new Set([...Object.keys(left.record),...Object.keys(right.record)])].sort().filter(k=>!ignoreFields.has(k)&&k!=='evidence'&&JSON.stringify(normalizedContent(left.record[k]))!==JSON.stringify(normalizedContent(right.record[k]))):[];
  return {id,name:right?.name??left!.name,status:!left?'added':!right?'removed':fields.length?'changed':'same',fields,before:left,after:right};
 });
}

/** Exact snapshot card ID only. Never resolve another, later, or base card variant. */
export function releaseCardEvidence(bundle:ReleaseBundle,id:string){
 const abilities=bundle['src/data/hans-card-abilities.json'];
 const sets=bundle['src/data/hans-card-sets.json'];
 const card=plain(abilities)&&Object.hasOwn(abilities,id)&&plain(abilities[id])?abilities[id]:null;
 const desc=bundle['src/data/hans-mvp-descriptions.json'];
 const descriptions=plain(desc)&&plain(desc.descriptions)&&Object.hasOwn(desc.descriptions,id)&&Array.isArray(desc.descriptions[id])?desc.descriptions[id].filter((v):v is string=>typeof v==='string'):[];
 const special=plain(sets)&&plain(sets.special)&&Object.hasOwn(sets.special,id)&&Array.isArray(sets.special[id])?sets.special[id].filter((v):v is string=>typeof v==='string'):[];
 const memberships=plain(sets)&&Array.isArray(sets.sets)?sets.sets.filter((v):v is ReleaseRecord=>plain(v)&&Array.isArray(v.members)&&v.members.some(member=>String(member)===id)):[];
 return {levels:card&&Array.isArray(card.levels)?card.levels:[],discovery:card?.discovery,special,descriptions,memberships};
}


/** A version-browser-only row; combine catalog and mechanics of ONE verified
 * snapshot to include ability-only updates in version comparisons.  The live
 * catalog/character calculators never call this helper.  No alias fallback. */
export function releaseCardRows(bundle:ReleaseBundle):ReleaseRow[]{
 const mechanics=bundle['src/data/hans-card-abilities.json'];
 const sets=bundle['src/data/hans-card-sets.json'];
 if(!plain(mechanics)||!plain(sets))throw Error('此節點卡片規則尚未核對');
 const model=bundle['src/data/hans-card-model.json'];
 return releaseRows(bundle,'cards').map(row=>{
  const id=row.id,evidence=releaseCardEvidence(bundle,id);
  const exactModel:ReleaseRecord={};
  if(plain(model))for(const field of ['CHM','MV2','MX','raidStatFactors']){
   const table=model[field];
   if(plain(table)&&Object.hasOwn(table,id))exactModel[field]=table[id];
  }
  return {...row,record:{...row.record,
   ...(evidence.levels.length?{abilityLevels:evidence.levels}:{}),
   ...(evidence.discovery!==undefined?{abilityDiscovery:evidence.discovery}:{}),
   ...(evidence.special.length?{specialRules:evidence.special}:{}),
   ...(evidence.memberships.length?{cardSetMemberships:evidence.memberships}:{}),
   ...(evidence.descriptions.length?{abilityDescriptions:evidence.descriptions}:{}),
   ...(Object.keys(exactModel).length?{cardModelRules:exactModel}:{})}};
 });
}


/** Exact release equipment registration and set membership (reference only). */
export function releaseItemRows(bundle:ReleaseBundle):ReleaseRow[]{
 const rules=bundle['src/data/hans-equipment-rules.json'];
 const sets=bundle['src/data/hans-gear-sets.json'];
 if(!plain(rules)||!plain(rules.records)||!plain(sets)||!Array.isArray(sets.sets))throw Error('此節點裝備規則尚未核對');
 return releaseRows(bundle,'items').map(row=>{
  const id=row.id,rule=Object.hasOwn(rules.records as ReleaseRecord,id)?(rules.records as ReleaseRecord)[id]:undefined;
  const memberships=(sets.sets as unknown[]).filter(s=>plain(s)&&Array.isArray(s.pieces)&&s.pieces.some(group=>Array.isArray(group)&&group.some(piece=>plain(piece)&&String(piece.id)===id)));
  return {...row,record:{...row.record,...(plain(rule)?{equipmentRule:rule}:{}),...(memberships.length?{gearSetMemberships:memberships}:{})}};
 });
}

/** Mapping of the pinned 0.35–0.38 22-row HANS wiki table, not a live game rule. */
export function releaseCardRankLabel(version:string,index:number,count:number):string{
 if(count!==22||compareGameVersions(version,'0.35.0')<0||compareGameVersions(version,'0.38.0')>0||!Number.isInteger(index)||index<1||index>22)return String(index);
 const label=index===1?'未改造':index<=6?'改 '+(index-1):index===7?'副本版':index<=12?'改⁵＋'+(index-7):index<=17?['惡夢','地獄','地獄Ⅱ','地獄Ⅲ','地獄Ⅳ／Ⅴ'][index-13]:'副本＋'+(index-17);
 return label+'（'+index+'）';
}
