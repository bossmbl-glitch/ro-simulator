import type {Card,Catalog,Kind} from './types';

import {hasConfirmedAcquisition} from './acquisition.ts';

export type LookupKind=Kind|'raid';
export const LOOKUP_LABELS:Record<LookupKind,string>={item:'裝備',card:'卡片',stage:'關卡',monster:'怪物',raid:'團隊副本'};

type LookupType={kind:'stage';chapter:1|2|3|4}|{kind:'item';unconfirmed:boolean}|{kind:Exclude<LookupKind,'stage'|'item'>};
export type LookupResult={id:string;name:string;href:string;terms:string[];idTerm:string}&LookupType;

const normalize=(value:string)=>value.normalize('NFKC').trim().toLowerCase().replace(/\s+/g,' ');
const order:Record<LookupKind,number>={item:0,card:1,stage:2,monster:3,raid:4};
const collator=new Intl.Collator('zh-TW',{numeric:true});

export function buildLookupIndex(catalog:Catalog,cards:readonly Card[]=catalog.cards,raids:readonly {id:string;name:string;href:string}[]=[]):LookupResult[]{
 return [
  ...catalog.items.map(item=>indexEntry({kind:'item',unconfirmed:!hasConfirmedAcquisition(item)},item,'')),
  ...cards.map(card=>indexEntry({kind:'card'},{
   id:card.id,
   name:card.name+(card.raidVariant?card.raid?.suffix??'':''),
   originalName:card.raidVariant?undefined:card.originalName,
   nameAliases:card.raidVariant?card.nameAliases:[card.name.replace(/卡片$/,''),...(card.nameAliases??[])],
  },'cards')),
  ...catalog.stages.map(stage=>indexEntry({kind:'stage',chapter:stage.chapter},stage,'stages')),
  ...catalog.monsters.map(monster=>indexEntry({kind:'monster'},monster,'stages')),
  ...raids.map(raid=>indexEntry({kind:'raid'},raid,'stages')),
 ];
}

function indexEntry(type:LookupType,entry:{id:string|number;name:string;originalName?:string;nameAliases?:string[];href?:string},page:string):LookupResult{
 const id=String(entry.id);
 const params=new URLSearchParams();
 if(page)params.set('page',page);
 if(type.kind==='stage'){
  params.set('ch',String(type.chapter));
  params.set('stage',id);
 }else params.set('detail',type.kind+':'+id);
 const names=[entry.name,entry.originalName,...(entry.nameAliases??[])];
 return {...type,id,idTerm:normalize(id),name:entry.name,href:entry.href??'?'+params,terms:[...new Set(names.filter((name):name is string=>!!name).map(normalize))]};
}

export function findLookupResults(index:readonly LookupResult[],query:string,kind:LookupKind|'all'='all'):LookupResult[]{
 const term=normalize(query);
 if(!term)return [];
 return index.flatMap(result=>{
  if(kind!=='all'&&kind!==result.kind)return [];
  const {terms,idTerm}=result;
  if(terms[0]===term)return [{result,rank:0}];
  if(terms.includes(term)||idTerm===term||'#'+idTerm===term)return [{result,rank:1}];
  if(terms.some(name=>name.startsWith(term)))return [{result,rank:2}];
  if(terms.some(name=>name.includes(term)))return [{result,rank:3}];
  return [];
 }).sort((a,b)=>a.rank-b.rank||order[a.result.kind]-order[b.result.kind]||
  collator.compare(a.result.name,b.result.name)||collator.compare(a.result.id,b.result.id)).map(match=>match.result);
}
