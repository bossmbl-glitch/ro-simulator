import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {catalogCardVariants,rankCardsByGs} from '../src/card-ranking.ts';
import {defaultCardQuick,readCardQuick,writeCardQuick,matchesCardQuick,cardVersion,highestCardVersions,baseCardId,isHeroCard,cardRankOf,loadCardQuick} from '../src/card-quick-filters.ts';
const catalog=JSON.parse(readFileSync(new URL('../public/data/catalog.json',import.meta.url),'utf8'));
const rules=catalog.lapRules,cards=catalogCardVariants(catalog.cards,rules);
const base={cardNormal:true,cardRaidMax:'0',cardRank:'all',cardUnique:false,cardNoHero:true};
test('defaults: 一般卡片＋普通副本卡, no nightmare+ and no Hero cards',()=>{
 assert.deepEqual(defaultCardQuick(),base);
 // 393 張既有變體＋無際篇章 75 張，扣除 41 張英雄卡。
 assert.equal(cards.filter(c=>matchesCardQuick(c,base)).length,393+75-41);
 for(const c of cards)assert.equal(matchesCardQuick(c,base),cardVersion(c)!=='hard'&&!isHeroCard(c.id));
});
test('副本卡「以下」lists every difficulty from 普通 up to the chosen one',()=>{
 const raid=cards.filter(c=>c.raidVariant);
 assert.equal(raid.length,15*7,'15 raid cards × 7 difficulties');
 for(const max of ['0','1','2','3','4','5','6']){
  const shown=raid.filter(c=>matchesCardQuick(c,{...base,cardNormal:false,cardRaidMax:max}));
  assert.equal(shown.length,15*(Number(max)+1));
  assert.ok(shown.every(c=>(c.raidDifficulty??0)<=Number(max)));
 }
 assert.equal(cards.filter(c=>matchesCardQuick(c,{...base,cardNormal:false,cardRaidMax:'none'})).length,0);
});
test('rank filter intersects with versions',()=>{
 for(const rank of ['normal','mini','mvp','all'])for(const max of ['none','0','3','5']){
  const f={...base,cardNoHero:false,cardRank:rank,cardRaidMax:max};
  const expected=cards.filter(c=>(rank==='all'||cardRankOf(c)===rank)&&(c.raidVariant?max!=='none'&&(c.raidDifficulty??0)<=Number(max):true));
  assert.deepEqual(cards.filter(c=>matchesCardQuick(c,f)),expected);
 }
});
test('小怪／小王／MVP follow the client card-tier table (sealed = hidden king → MVP; raid boss/elite)',()=>{
 const rank=name=>[...new Set(cards.filter(c=>c.name===name).map(cardRankOf))];
 assert.deepEqual(rank('封印伊夫利特卡片'),['mvp']);
 assert.deepEqual(rank('死神 安庫卡片'),['mvp']);
 assert.deepEqual(rank('邪惡章魚卡片'),['mvp']);
 assert.deepEqual(rank('章魚腳卡片'),['mini']);
 assert.deepEqual(rank('狂暴蟻后卡片'),['mini']);
 assert.deepEqual(rank('波利卡片'),['normal']);
 const normals=cards.filter(c=>cardRankOf(c)==='normal');
 assert.ok(normals.every(c=>!/^封印/.test(c.name)&&!c.raidVariant),'no sealed or raid cards under 小怪');
});
test('deduplicate only after filters and sorting, using base IDs across versions and laps',()=>{
 for(const job of ['swordsman','archer','mage'])for(const lap of [1,6]){
  for(const f of [base,{...base,cardRaidMax:'5'},{...base,cardNormal:false,cardRaidMax:'2'}]){
   const ranked=rankCardsByGs(cards.filter(c=>matchesCardQuick(c,f)),rules,lap,job);
   const unique=highestCardVersions(ranked,rules);
   assert.equal(unique.length,new Set(ranked.map(r=>baseCardId(r.card,rules))).size);
   for(const row of unique){
    const same=ranked.filter(r=>baseCardId(r.card,rules)===baseCardId(row.card,rules));
    assert.equal(row.score,Math.max(...same.map(r=>r.score)));
   }
  }
 }
});
test('Hero cards follow their own toggle, independent of 一般卡片',()=>{
 const heroes=cards.filter(c=>/^英雄(精英)?・/.test(c.name));
 assert.equal(heroes.length,41);
 const onlyHero={...base,cardNormal:false,cardRaidMax:'none',cardNoHero:false};
 assert.deepEqual(cards.filter(c=>matchesCardQuick(c,onlyHero)).map(c=>c.id).sort(),heroes.map(c=>c.id).sort());
 assert.ok(cards.filter(c=>matchesCardQuick(c,{...base,cardRaidMax:'5'})).every(c=>!isHeroCard(c.id)));
});
test('URL roundtrip; explicit settings override stored preference',()=>{
 const saved={cardNormal:false,cardRaidMax:'5',cardRank:'mvp',cardUnique:true,cardNoHero:false};
 assert.deepEqual(readCardQuick(new URLSearchParams(),saved),saved);
 for(const cardNormal of [true,false])for(const cardRaidMax of ['none','0','1','5']){
  const filters={cardNormal,cardRaidMax,cardRank:'mini',cardUnique:true,cardNoHero:false};
  const q=new URLSearchParams();writeCardQuick(q,filters);
  assert.deepEqual(readCardQuick(q,saved),filters);
 }
});
test('legacy cv／rd／nh links map onto the merged list',()=>{
 const read=s=>readCardQuick(new URLSearchParams(s));
 assert.equal(read('cv=all').cardRaidMax,'6');
 assert.equal(read('cv=normal,raid').cardRaidMax,'0');
 assert.equal(read('cv=normal').cardRaidMax,'none');
 assert.equal(read('cv=hard&rd=3').cardRaidMax,'3');
 assert.equal(read('cv=hard&rd=3').cardNormal,false);
 assert.equal(read('rd=0').cardRaidMax,'0');
 assert.equal(read('rd=0').cardNormal,false);
 assert.equal(read('rd=5&sources=all').cardNormal,true);
 assert.equal(read('rd=5&sources=all').cardRaidMax,'5');
 // nh 時期英雄卡還算「一般卡片」：舊的副本卡連結不能帶出英雄卡。
 assert.equal(read('cv=raid,hard&nh=0').cardNoHero,true);
 assert.equal(read('cv=normal&nh=0').cardNoHero,false);
 assert.equal(read('q=x&nh=0').cardNoHero,false);
 assert.equal(read('cv=raid&hc=1').cardNoHero,false);
 const q=new URLSearchParams();writeCardQuick(q,{...base,cardNoHero:false});
 assert.equal(q.get('hc'),'1');assert.equal(q.has('nh'),false);
});
test('saved settings: one key, migrated from the old GS ranking settings only',()=>{
 const store=new Map();
 globalThis.localStorage={getItem:k=>store.get(k)??null,setItem:(k,v)=>store.set(k,String(v))};
 try{
  store.set('hans-card-quick-v2:list','cv=all&cr=all&cu=0&hc=1');
  assert.deepEqual(loadCardQuick(),base,'the old 查卡片「全部版本」 setting is not carried over');
  store.set('hans-card-quick-v2:gs','cv=normal,raid,hard&rd=2&cr=mvp&cu=1&hc=0');
  assert.deepEqual(loadCardQuick(),{cardNormal:true,cardRaidMax:'2',cardRank:'mvp',cardUnique:true,cardNoHero:true});
  store.set('hans-card-quick-v3','cv=normal&rm=none&cr=all&cu=0&hc=0');
  assert.equal(loadCardQuick().cardRaidMax,'none');
 }finally{delete globalThis.localStorage;}
});
