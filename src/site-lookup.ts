import sets from './data/hans-card-sets.json' with {type:'json'};
import {cardSets} from './card-abilities.ts';
import type {Card,Catalog,Kind,Stage} from './types';

import {hasConfirmedAcquisition,isEncyclopediaEquipment} from './acquisition.ts';
import {cardVersionKey} from './card-loadout.ts';
import runItems from './data/hans-run-items.json' with {type:'json'};
import bd1 from './data/hans-bd1.json' with {type:'json'};
import gearSets from './data/hans-gear-sets.json' with {type:'json'};

export type LookupKind=Kind|'raid';
export const LOOKUP_LABELS:Record<LookupKind,string>={item:'裝備',card:'卡片',stage:'關卡',monster:'怪物',raid:'團隊副本'};
export type LookupFilter=LookupKind|'route'|'all';

type LookupType={kind:'stage';chapter:Stage['chapter']}|{kind:'item';unconfirmed:boolean}|{kind:'card';tradeKey:string;tradeVersion?:string}|{kind:'raid'|'monster'};
export type LookupResult={id:string;name:string;href:string;terms:string[];idTerm:string}&LookupType;

const normalize=(value:string)=>value.normalize('NFKC').trim().toLowerCase().replace(/\s+/g,' ');
const order:Record<LookupKind|'route',number>={route:0,item:1,card:2,stage:3,monster:4,raid:5};
const collator=new Intl.Collator('zh-TW',{numeric:true});

const route=(name:string,href:string,...aliases:string[])=>({
 kind:'route' as const,name,href,terms:[name,...aliases].map(normalize),
});
type LookupRoute=ReturnType<typeof route>;

const BOUNDLESS_SUMMARY='?page=stages&ch=60#boundless-summary';
const regionNames=bd1.regions.flatMap(region=>[region.name,region.name.replace(/區$/,''),region.nameEn]);
const boundlessGearSets=gearSets.sets.filter(set=>'boundless' in set&&set.boundless).map(set=>set.name);
const lostDragon=bd1.worldBossLostDragon;

export const LOOKUP_SHORTCUTS=[
 route('最新公告','?page=notes','公告','遊戲公告','更新公告','更新紀錄','維修'),
 route('團隊副本','?page=stages&raid=all','團本','遠征副本'),
 route('卡片 GS','?page=cards&mode=gs','卡片GS','GS','卡片排行','卡片戰力'),
];

export const LOOKUP_DIRECTORY=[
 {label:'圖鑑',routes:[
  route('裝備','?page=items','裝備圖鑑'),
  route('卡片套裝','?page=cards&mode=sets','卡片套裝效果','王卡套裝',...sets.sets.map(s=>s.name),...cardSets.map(s=>s.name+'套裝')),
  route('套裝','?page=sets','裝備套裝','套裝效果','沙之王朝','沙之王朝套裝'),
  route('卡片','?page=cards','卡片圖鑑','卡冊','魔王之軀'),
  route('關卡','?page=stages','地圖','遠征','怪物圖鑑','第五章'),
  route(bd1.title+'五區速查',BOUNDLESS_SUMMARY,'無際篇章','無際','BD1','五區循環','五區','區域循環','隱藏王',...regionNames),
  route('無際關卡屬性提示',BOUNDLESS_SUMMARY,'屬性剋制','屬性相剋','屬性表','無際屬性','波伊塔塔'),
  route('屬性鍛造','?page=stages&ch=60#element-forge','無際屬性鍛造','鍛造加成','手別倍率','屬性鍛造','武器屬性','屬性石','鐵匠第4分頁','轉屬','屬性轉換器','忽克連',...bd1.eleForge.stones.map(stone=>stone.name)),
  route('無際卡片套裝','?page=cards&mode=sets','無際卡片','無際套裝卡'),
  route('無際裝備套裝','?page=sets','T10・無際','無際精良品',...boundlessGearSets),
  route('世界王・'+lostDragon.name,'?page=events#world-boss-lost-dragon','失落之龍',lostDragon.name,lostDragon.headgear.name,'黃龍'),
  route('副本卡片','?page=cards&mode=stages&raid=all','副本卡','團本卡'),
 ]},
 {label:'角色',routes:[
  route('技能','?page=skills','技能圖鑑','超級初心者'),
  route('天賦','?page=talents','天賦樹','配點'),
  route('職業平衡','?page=balance','職業倍率','職業調整'),
  route('進階三轉','?page=events#advanced-third','進階3轉','招牌技能','轉生職外觀','進階外觀'),
  route('自選招牌技能','?page=events#signature-pick','招牌技能選擇','換招牌技能'),
 ]},
 {label:'計算與攻略',routes:[
  route('尋寶率與掉落','?page=combat#discovery','尋寶','尋寶率','掉落','掉寶','掉寶率','掉落率'),
  route('寶箱道具圖鑑','?page=combat#run-items','寶箱','藥水','靈藥','藥劑','祝福','料理','神格','神祇','局內道具',
   ...runItems.categories.flatMap(category=>category.items.map(item=>item.name))),
  route('裝備強化','?page=combat#refine','精煉','升星','洗鍊','傳說洗鍊','裝備商人','鐵匠'),
  route('世界王','?page=combat#worldboss','世界王','世界王輪替','世界首領','世界王禮包','金禮包','銀禮包','銅禮包'),
  route('承傷與減傷','?page=combat#defense','承傷','減傷'),
  route('範圍與距離','?page=combat#geometry','範圍','距離'),
  route('組隊與掉落','?page=combat#party','組隊'),
  route('怪物合體','?page=combat#merge','合體'),
  route('卡片回收員','?page=combat#recycler','卡片回收'),
  route('近期新功能','?page=events#v0332','轉移卡片','材料分頁','停用神格切換','神格切換','3倍速','三倍速'),
  route('積分賽雕像與稱號','?page=combat#newsys','普隆德拉廣場','積分賽冠軍','積分賽亞軍','積分賽季軍','積分賽十強'),
  route('背包、傭兵與新系統','?page=combat#newsys','背包','上鎖','新系統'),
  route('傭兵系統','?page=combat&merc=1#newsys','傭兵','傭兵團長','傭兵戰力','傭兵裝備','傭兵技能','傭兵養成','傭兵配點','能量外套'),
  route('掛網場','?page=combat&idle=1#newsys','挖礦','挖礦場','釣魚','釣魚場','掛網','離線收穫'),
  route('每日個人王','?page=combat&dboss=1#newsys','每日王','個人王'),
  route('套裝圖鑑','?page=combat&codex=1#newsys','淬鍊','收藏冊','圖鑑加成'),
  route('公會系統與公會王','?page=combat&guild=1#newsys','公會','公會王','公會戰旗','公會圖徽','公會點數','公會倉庫','公會戰','好友上限','公會王同意'),
  route('個人副本（試煉洞窟）','?page=combat&solo=1#newsys','個人副本','試煉洞窟','個人副本惡夢','個人副本地獄'),
  route('卡片合成','?page=combat&fusion=1#newsys','合成計算','合卡','改5'),
  route('王卡掉落率計算機','?page=combat#boss-card-drop','王卡掉率','王卡掉寶','王卡倍率'),
  route('階級與難度','?page=gear-difficulty','裝備比較','難度成長','A/B'),
  route('卡片物價','?page=card-market','成交均價','物價','卡價'),
  route('角色模擬','?page=card-loadout','模擬插卡','庫存','插卡','配卡'),
  route('副本卡倍率','?page=cards&cv=none&rm=0','副本卡合成','副本卡預覽'),
  route('主城與回購','?page=combat#trading','主城','回購','礦石商人','吉芬','geffen','普隆德拉南門外','prt_fild08','存主城','樂透','套裝一律撿','拍賣詞綴'),
  route('洗鍊礦石','?page=combat#reforge','洗鍊詞條','7542','#7542','洗煉礦石','洗練礦石'),
  route('遠征副本規則','?page=stages&raid=all&rules=1','邀請公會','副本擲骰','地獄次數','地獄Ⅰ～Ⅳ','副本結算'),
  route('英雄壓力','?page=events#hero-pressure','英雄大招','英雄中王','前哨MVP','壓力'),
  route('交易手續費','?page=combat#trading','交易與拍賣','手續費','交易','拍賣','擺攤'),
  route('時裝交易、招募與交易頻道','?page=combat#trading','時裝交易','時裝拍賣','招募','招募頻道','交易頻道'),
  route('遊戲機制','?page=combat','戰鬥機制','攻略'),
  route('活動與玩法','?page=events','活動','節慶'),
  route('英雄模式','?page=events#hero-mode','英雄副本','英雄關卡','英雄精英','第四章英雄'),
  route('第五章英雄模式','?page=events#hero-mode-c5','第五章英雄','英雄改+1','英雄改+2'),
  route('英雄卡','?page=events#hero-cards','英雄MVP卡','英雄小王卡','英雄精英卡'),
  route('轉蛋機','?page=events#gacha','轉蛋','扭蛋','轉蛋代幣','抽獎'),
  route('冰原長夜、新春聚會','?page=events#festival-c5','冰原長夜','新春聚會','第五章節慶'),
  route('寵物圖鑑','?page=combat#pets','寵物','寵物GS','稀有寵物'),
  route('外觀與成就','?page=combat#cosmetics','外觀','首領成就','燦爛太陽','無限之塔頭飾'),
  route('三轉洗鍊詞綴','?page=combat#reforge','洗鍊','三轉洗鍊','三轉詞條','技能詞綴','傳說洗鍊'),
  route('遊俠獵鷹與座狼','?page=combat#terms','自由獵鷹','閃電衝擊','座狼突襲','狼突擊'),
  route('溢出轉傷害','?page=combat#overflow','溢出','超標','溢出傷害','雙重溢出','穿透溢出','穿透率','詠唱溢出','施法速度溢出'),
  route('圖書館速查','?page=combat#library','圖書館','無限之塔詛咒','詛咒'),
  route('經驗值計算','?page=combat#experience','經驗','經驗值','經驗計算','經驗計算機','練等','升級'),
 ]},
];

const routes=[...LOOKUP_SHORTCUTS,...LOOKUP_DIRECTORY.flatMap(group=>group.routes)];

export function buildLookupIndex(catalog:Catalog,cards:readonly Card[]=catalog.cards,raids:readonly {id:string;name:string;href:string}[]=[]):LookupResult[]{
 return [
  ...catalog.items.filter(isEncyclopediaEquipment).map(item=>indexEntry({kind:'item',unconfirmed:!hasConfirmedAcquisition(item)},item,'')),
  ...cards.map(card=>indexEntry({kind:'card',tradeKey:cardVersionKey(card,catalog.lapRules.max,0),tradeVersion:card.raidVariant?undefined:'改⁵'},{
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
