import type {Card,Catalog,Kind} from './types';

import {hasConfirmedAcquisition} from './acquisition.ts';
import {cardVersionKey} from './card-loadout.ts';

export type LookupKind=Kind|'raid';
export const LOOKUP_LABELS:Record<LookupKind,string>={item:'裝備',card:'卡片',stage:'關卡',monster:'怪物',raid:'團隊副本'};
export type LookupFilter=LookupKind|'route'|'all';

type LookupType={kind:'stage';chapter:1|2|3|4}|{kind:'item';unconfirmed:boolean}|{kind:'card';tradeKey:string;tradeVersion?:string}|{kind:'monster'|'raid'};
export type LookupResult={id:string;name:string;href:string;terms:string[];idTerm:string}&LookupType;

const normalize=(value:string)=>value.normalize('NFKC').trim().toLowerCase().replace(/\s+/g,' ');
const order:Record<LookupKind|'route',number>={route:0,item:1,card:2,stage:3,monster:4,raid:5};
const collator=new Intl.Collator('zh-TW',{numeric:true});

const route=(name:string,href:string,...aliases:string[])=>({
 kind:'route' as const,name,href,terms:[name,...aliases].map(normalize),
});
type LookupRoute=ReturnType<typeof route>;

export const LOOKUP_SHORTCUTS=[
 route('最新公告','?page=notes','公告','遊戲公告','更新公告','更新紀錄','維修'),
 route('團隊副本','?page=stages&raid=all','團本','遠征副本'),
 route('卡片 GS','?page=cards&mode=gs','卡片GS','卡片排行','卡片戰力'),
];

export const LOOKUP_DIRECTORY=[
 {label:'圖鑑',routes:[
  route('裝備','?page=items','裝備圖鑑'),
  route('套裝','?page=sets','裝備套裝','套裝效果'),
  route('卡片','?page=cards','卡片圖鑑','卡冊'),
  route('關卡','?page=stages','地圖','遠征','怪物圖鑑'),
  route('副本卡片','?page=cards&mode=stages&raid=all','副本卡','團本卡'),
 ]},
 {label:'角色',routes:[
  route('技能','?page=skills','技能圖鑑'),
  route('天賦','?page=talents','天賦樹','配點'),
  route('職業平衡','?page=balance','職業倍率','職業調整'),
 ]},
 {label:'計算與攻略',routes:[
  route('溢出轉傷害','?page=combat#overflow','溢出','命中','穿透','暴擊溢出'),
  route('三轉洗鍊詞綴','?page=combat#reforge','三轉','洗鍊','詞綴','傳說洗鍊'),
  route('寵物圖鑑','?page=combat#pets','寵物','寵物蛋'),
  route('外觀與成就','?page=combat#cosmetics','外觀','造型','時裝','成就'),
  route('圖書館速查','?page=combat#library','圖書館','規則','速查'),
  route('尋寶率與掉落','?page=combat#discovery','尋寶','尋寶率','掉落','掉寶','掉寶率','掉落率'),
  route('王卡掉落率計算機','?page=combat#boss-card-drop','王卡掉率','王卡掉寶','王卡倍率'),
  route('經驗計算機','?page=experience','經驗','經驗值','升級','練等'),
  route('卡片合成','?page=fusion','合成計算','合卡','改5'),
  route('卡片物價','?page=card-market','成交均價','物價','卡價'),
  route('副本卡倍率','?page=fusion#raid-fusion','副本卡合成','副本卡預覽'),
  route('交易手續費','?page=combat#trading','手續費','交易','拍賣','擺攤'),
  route('裝備 GS 試算','?page=combat#gs','GS','裝備GS','戰力','裝備戰力'),
  route('遊戲機制','?page=combat','戰鬥機制','攻略'),
  route('活動與玩法','?page=events','活動','節慶'),
 ]},
];

const routes=[...LOOKUP_SHORTCUTS,...LOOKUP_DIRECTORY.flatMap(group=>group.routes)];

export function buildLookupIndex(catalog:Catalog,cards:readonly Card[]=catalog.cards,raids:readonly {id:string;name:string;href:string}[]=[]):LookupResult[]{
 return [
  ...catalog.items.map(item=>indexEntry({kind:'item',unconfirmed:!hasConfirmedAcquisition(item)},item,'')),
  ...cards.map(card=>indexEntry({
   kind:'card',tradeKey:cardVersionKey(card,catalog.lapRules.max,0),tradeVersion:card.raidVariant?undefined:'改⁵',
  },{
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

export function findLookupResults(index:readonly LookupResult[],query:string,kind:LookupFilter='all'):(LookupResult|LookupRoute)[]{
 const term=normalize(query);
 if(!term)return [];
 const entries=kind==='all'?[...routes,...index]:kind==='route'?routes:index;
 return entries.flatMap(result=>{
  if(kind!=='all'&&kind!==result.kind)return [];
  const {terms}=result;
  if(terms[0]===term)return [{result,rank:0}];
  if(terms.includes(term)||(result.kind!=='route'&&(result.idTerm===term||'#'+result.idTerm===term)))return [{result,rank:1}];
  if(terms.some(name=>name.startsWith(term)))return [{result,rank:2}];
  if(terms.some(name=>name.includes(term)))return [{result,rank:3}];
  return [];
 }).sort((a,b)=>a.rank-b.rank||order[a.result.kind]-order[b.result.kind]||
  collator.compare(a.result.name,b.result.name)||
  (a.result.kind!=='route'&&b.result.kind!=='route'?collator.compare(a.result.id,b.result.id):0)).map(match=>match.result);
}
