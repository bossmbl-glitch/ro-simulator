import type {GameReleaseSnapshot,ReleaseBundle} from './game-release-data.ts';
import {isJerryReferenceCheckpoint} from './jerry-reference-checkpoint.ts';
import type {LatestRoleCardOptionsResult} from './latest-role-card-options.ts';
import {summarizeLatestRoleCards} from './latest-role-card-options.ts';
import type {FitSlot} from './card-loadout.ts';
import {evaluateJerrySetEffects,type SetMembership,type SetScene} from './jerry-set-model.ts';
import {evaluateJerrySetEvent,type SetEventInput} from './jerry-set-event-model.ts';
import audited from './data/hans-card-sets.json' with {type:'json'};
type Group={id:string;name:string;members:readonly number[];tiers:readonly number[];text:string;alias?:Readonly<Record<string,number>>;need?:Readonly<Record<string,number>>;pairs?:readonly (readonly number[])[];pairsAny?:readonly (readonly string[])[];byRegion?:Readonly<Record<string,readonly number[]>>};
type Input=Pick<FitSlot,'id'|'type'|'partKey'|'gsRule'>&{key:string|null|undefined};
const object=(v:unknown):v is Record<string,unknown>=>!!v&&typeof v==='object'&&!Array.isArray(v);
const canon=(x:unknown):unknown=>Array.isArray(x)?x.map(canon):object(x)?Object.fromEntries(Object.keys(x).sort().map(k=>[k,canon(x[k])])):x;
const same=(x:unknown,y:unknown)=>JSON.stringify(canon(x))===JSON.stringify(canon(y));
const ascending=(x:Iterable<number>)=>[...new Set(x)].sort((a,b)=>a-b);
/** Exact membership and tiers from the current archive. Does not apply old or new damage formulas. Caller verifies raw packs first. */
export function latestRoleSetMembership(snapshot:GameReleaseSnapshot,bundle:ReleaseBundle,table:LatestRoleCardOptionsResult,slots:readonly Input[]){
 const root=bundle['src/data/hans-card-sets.json'];
 if(!isJerryReferenceCheckpoint(snapshot)||!object(root)||!Array.isArray(root.sets)||root.sets.length!==17||!same(root.sets,audited.sets)||!same(root.hero,audited.hero)||table.status!=='ready'||table.sourceVersion!==snapshot.version)return {status:'unknown' as const,groups:[],damage:null};
 const summary=summarizeLatestRoleCards(table,slots),unresolved=summary.unresolvedCount;
 const exact=summary.rows.flatMap(r=>r.result.status==='matched'?[{key:r.result.option.key,id:r.result.option.card.raidVariant?r.result.option.card.id%table.rules.cardStep:r.result.option.card.id,rank:r.result.option.rank,cardId:r.result.option.card.id,lap:r.result.option.lap,plus:r.result.option.plus,raidDifficulty:r.result.option.card.raidDifficulty??null,slotId:r.slot.id}]:[]);
 const groups=(root.sets as Group[]).map(set=>{
  const selected=exact.filter(x=>set.members.includes(x.id)),baseIds=ascending(selected.map(x=>x.id)),distinct=ascending(baseIds.map(id=>set.alias?.[id]??id)),have=new Set(distinct);
  const matchedPairs=(set.pairs??[]).filter(pair=>pair.every(id=>have.has(id)));
  const matchedRegionalPairs=(set.pairsAny??[]).filter(pair=>pair.every(region=>set.byRegion?.[region]?.some(id=>have.has(id))));
  const count=set.pairs?matchedPairs.length:distinct.length;
  const reached=set.tiers.filter(tier=>count>=tier&&(!set.pairsAny||matchedRegionalPairs.length>0));
  const missingRequired=reached.filter(tier=>set.need?.[tier]!==undefined&&!have.has(set.need[tier]));
  const active=reached.filter(t=>!missingRequired.includes(t));
  return {id:set.id,name:set.name,text:set.text,selected,distinctMembers:distinct,matchedPairs,matchedRegionalPairs,count,unit:set.pairs?'pairs' as const:'cards' as const,activeTiers:active,missingRequiredTiers:missingRequired,unresolvedSlots:unresolved,remainingTiersKnown:unresolved===0,damage:null,referenceOnly:true as const};
 });
 return {status:unresolved?'partial' as const:'known' as const,groups,damage:null,liveGameVerified:false as const};
}

/** All 17 group definitions are canonically equal, so their explicitly
 * documented rule paths can be called with validated current membership.
 * Current-role damage/automatic runtime is deliberately not claimed. */
export function latestGroupSetEvents(snapshot:GameReleaseSnapshot,bundle:ReleaseBundle,table:LatestRoleCardOptionsResult,slots:readonly Input[],scene:SetScene,event?:SetEventInput){
 const r=latestRoleSetMembership(snapshot,bundle,table,slots);
 if(r.status!=='known')return {status:'unknown' as const,reason:'卡片或套裝組合未完整確認',effects:[],events:[],damage:null};
 const membership: SetMembership[]=r.groups.map(g=>{
  const counts=new Map<string,SetMembership['exactCards'][number]>();
  for (const c of g.selected){if(c.rank===null)throw Error('rank missing');const prior=counts.get(c.key);counts.set(c.key,{key:c.key,baseId:c.id,cardId:c.cardId,lap:c.lap,plus:c.plus,level:c.rank,raidDifficulty:c.raidDifficulty,copies:(prior?.copies??0)+1});}
  return {setId:g.id,name:g.name,kind:'group',count:g.count,unit:g.unit,exactCards:[...counts.values()],matchedBaseIds:ascending(g.selected.map(x=>x.id)),distinctMembers:g.distinctMembers,matchedPairs:g.matchedPairs,regionalPairs:g.matchedRegionalPairs,activatedTiers:g.activeTiers,missingRequiredTiers:g.missingRequiredTiers};
 });
 if(event&&(!membership.some(g=>g.setId===event.setId)))return {status:'unknown' as const,reason:'套裝不符',effects:[],events:[],damage:null};
 try{return {status:'reference' as const,effects:evaluateJerrySetEffects(membership,scene),events:event?evaluateJerrySetEvent(membership,scene.mode,event):[],damage:null,liveGameVerified:false as const};}
 catch{return {status:'unknown' as const,reason:'事件條件或參數無法核對',effects:[],events:[],damage:null};}
}
