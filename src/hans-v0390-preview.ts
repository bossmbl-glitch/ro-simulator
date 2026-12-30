import type {GameReleaseSnapshot,ReleaseBundle} from './game-release-data.ts';
import {releaseRows,releaseCardEvidence} from './game-release-data.ts';
import {JERRY_REFERENCE_CHECKPOINT} from './jerry-reference-checkpoint.ts';

export const HANS039_RELEASE=Object.freeze({version:'0.39.0',commit:'4899d8684f338856d33f17bf90d85e2994f43e15',catalogSha:'282790be468822e32779e05b7e7c513e70094a31e297bd5c82ded4e1d28ad412',mechanicsSha:'f931165c3109ad9ab837f3583a1032664bf39b34bf4ad230b2bfb82c2acab1c3'});
const domainIds=[4425,4451,4507,4574,4575,4576,4580] as const;
const raidIds=[4604,4605,4608] as const;
const specialIds=[4604,4605] as const;
const pausedSets=[{id:'S18',name:'遠征王印',tiers:[2,4,6],members:10},{id:'S19',name:'遠征精英',tiers:[3,5,7],members:8}] as const;
const obj=(v:unknown):v is Record<string,unknown>=>!!v&&typeof v==='object'&&!Array.isArray(v);
const same=(a:unknown,b:unknown)=>JSON.stringify(a)===JSON.stringify(b);
export function isHans039Snapshot(s:GameReleaseSnapshot|null|undefined){return !!s&&s.version===HANS039_RELEASE.version&&s.commit===HANS039_RELEASE.commit&&s.coverage==='wiki-reference'&&s.packs.catalog.sha256===HANS039_RELEASE.catalogSha&&s.packs.mechanics.sha256===HANS039_RELEASE.mechanicsSha&&s.packs.profession.sha256===JERRY_REFERENCE_CHECKPOINT.professionSha;}
/** Reference-only release statuses. This module has no role/catalog mutation,
 * model, numerical effect, acquisition, fusion, or inventory interface. */
export function hans039CardStatus(snapshot:GameReleaseSnapshot,id:string){
 if(!isHans039Snapshot(snapshot))return null;
 return domainIds.some(n=>String(n)===id)?'domain-unopened' as const:raidIds.some(n=>String(n)===id)?'raid-unverified' as const:null;
}
export function hans039SetPaused(snapshot:GameReleaseSnapshot,id:string){return isHans039Snapshot(snapshot)&&pausedSets.some(s=>s.id===id);}
export function makeHans039Preview(snapshot:GameReleaseSnapshot,catalog:ReleaseBundle,mechanics:ReleaseBundle){
 if(!isHans039Snapshot(snapshot))return null;
 const notice=mechanics['src/data/hans-v0390.json'];
 if(!obj(notice)||notice.version!=='0.39.0'||!obj(notice.newCards)||!same(notice.newCards.bossDomain,domainIds)||!same(notice.newCards.raid,raidIds)||!same(notice.raidSetsPaused,pausedSets.map(s=>s.name)))return null;
 const allCards=releaseRows(catalog,'cards'),allSets=releaseRows(mechanics,'cardSets');
 const raidData=mechanics['src/data/hans-raids.json'];
 if(!obj(raidData)||!Array.isArray(raidData.raids))return null;
 const raids=raidData.raids;
 const raidById:Record<number,string>={4604:'r6',4605:'r8',4608:'r1'};
 if(allCards.length!==492||releaseRows(catalog,'items').length!==878||allSets.length!==19)return null;
 const cards=[...domainIds,...raidIds].map(id=>{
  const row=allCards.find(c=>c.id===String(id)),status=hans039CardStatus(snapshot,String(id));
  if(!row||!status||!Array.isArray(row.record.sources)||!row.record.sources.length||
   !row.record.sources.every(s=>obj(s)&&s.verificationState==='candidate'&&(status==='domain-unopened'?s.label==='王域（尚未開放）':s.sourceType==='raid'))||
   !Array.isArray(row.record.bonuses)||!row.record.bonuses.every(x=>typeof x==='string'))return null;
  const evidence=releaseCardEvidence(mechanics,String(id)),special=specialIds.some(x=>x===id);
  if(special&&(evidence.levels.length!==22||evidence.special.length!==22))return null;
  if(!special&&evidence.levels.length!==0)return null;
  const raid=raids.find(r=>obj(r)&&r.id===raidById[id]);
 if(status==='raid-unverified'&&(!obj(raid)||typeof raid.name!=='string'||!Array.isArray(raid.cards)||!raid.cards.includes(id)))return null;
 return {id:String(id),name:row.name,slot:String(row.record.equipSlot),rank:String(row.record.bossRank),bonuses:row.record.bonuses as string[],status,registeredEffectLevels:special?22:0,effectDescriptions:special?evidence.special:[],raidName:status==='raid-unverified'&&obj(raid)?String(raid.name):null};
 });
 const sets=pausedSets.map(meta=>{
  const row=allSets.find(r=>r.id===meta.id);
  if(!row||row.name!==meta.name||!same(row.record.tiers,meta.tiers)||!Array.isArray(row.record.members)||row.record.members.length!==meta.members||new Set(row.record.members).size!==meta.members||typeof row.record.text!=='string'||!row.record.text.includes('套裝效果暫時關閉'))return null;
  const members=row.record.members.map(id=>allCards.find(c=>c.id===String(id)));
  if(members.some(x=>!x))return null;
  return {id:meta.id,name:meta.name,tiers:[...meta.tiers],members:members.map(x=>({id:x!.id,name:x!.name})),status:'paused' as const,announcedRuleText:row.record.text};
 });
 if(cards.some(x=>!x)||sets.some(x=>!x))return null;
 return {version:HANS039_RELEASE.version,commit:HANS039_RELEASE.commit,cards:cards.filter(x=>x!==null),sets:sets.filter(x=>x!==null),scope:'public-wiki-reference-only' as const,runtimeVerified:false as const};
}
