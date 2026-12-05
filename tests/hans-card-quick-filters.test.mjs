import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {catalogCardVariants,rankCardsByGs} from '../src/card-ranking.ts';
import {defaultCardQuick,readCardQuick,writeCardQuick,matchesCardQuick,cardVersion,highestCardVersions,baseCardId} from '../src/card-quick-filters.ts';
const catalog=JSON.parse(readFileSync(new URL('../public/data/catalog.json',import.meta.url),'utf8'));
const rules=catalog.lapRules,cards=catalogCardVariants(catalog.cards,rules);
test('GS defaults hide only high difficulty; list retains every version',()=>{
 const f=defaultCardQuick('gs');
 assert.deepEqual(f.cardVersions,['normal','raid']);
 assert.equal(cards.filter(c=>matchesCardQuick(c,f)).length,276);
 assert.equal(cards.filter(c=>matchesCardQuick(c,defaultCardQuick('list'))).length,cards.length);
 for(const c of cards)assert.equal(matchesCardQuick(c,f),cardVersion(c)!=='hard');
});
test('versions and rank intersect independently of exact high difficulty',()=>{
 for(const rank of ['normal','mini','mvp','all'])for(const rd of ['all','1','2','3','4','5']){
  const f={cardVersions:['normal','raid','hard'],cardRank:rank,cardUnique:false,raidDifficulty:rd};
  const actual=cards.filter(c=>matchesCardQuick(c,f));
  const expected=cards.filter(c=>(rank==='all'||c.bossRank===rank)&&(!c.raidVariant||!c.raidDifficulty||rd==='all'||String(c.raidDifficulty)===rd));
  assert.deepEqual(actual,expected);
 }
 assert.equal(cards.filter(c=>matchesCardQuick(c,{...defaultCardQuick('gs'),cardVersions:[]})).length,0);
});
test('deduplicate only after filters and sorting, using base IDs across versions and laps',()=>{
 for(const job of ['swordsman','archer','mage'])for(const lap of [1,6]){
  for(const f of [defaultCardQuick('gs'),defaultCardQuick('list'),{...defaultCardQuick('gs'),cardVersions:['hard'],raidDifficulty:'2'}]){
   const ranked=rankCardsByGs(cards.filter(c=>matchesCardQuick(c,f)),rules,lap,job);
   const unique=highestCardVersions(ranked,rules);
   assert.equal(unique.length,new Set(ranked.map(r=>baseCardId(r.card,rules))).size);
   for(const row of unique){
    const same=ranked.filter(r=>baseCardId(r.card,rules)===baseCardId(row.card,rules));
    assert.equal(row.score,Math.max(...same.map(r=>r.score)));
    assert.ok(matchesCardQuick(row.card,f));
   }
  }
 }
 const a=cards.find(c=>!c.raidVariant),b={...a,id:a.id+1};
 assert.equal(highestCardVersions([{card:a,score:4},{card:a,score:3},{card:b,score:2}],rules).length,2);
});
test('URL roundtrip and explicit settings override stored preference, including all/none and legacy rd',()=>{
 const saved={cardVersions:['hard'],cardRank:'mvp',cardUnique:true,raidDifficulty:'5'};
 assert.deepEqual(readCardQuick(new URLSearchParams(),'gs',saved),saved);
 for(const versions of [[],['normal'],['normal','raid'],['normal','raid','hard']]){
  const filters={cardVersions:versions,cardRank:'mini',cardUnique:true,raidDifficulty:'4'};
  const q=new URLSearchParams();writeCardQuick(q,filters);
  assert.deepEqual(readCardQuick(q,'gs',saved),filters);
 }
 assert.deepEqual(readCardQuick(new URLSearchParams('rd=0'),'gs').cardVersions,['raid']);
 assert.deepEqual(readCardQuick(new URLSearchParams('rd=5'),'gs').cardVersions,['hard']);
 assert.equal(readCardQuick(new URLSearchParams('rd=5'),'gs').raidDifficulty,'5');
 assert.deepEqual(readCardQuick(new URLSearchParams('rd=5&sources=all'),'gs').cardVersions,['normal','hard']);
 assert.deepEqual(readCardQuick(new URLSearchParams('rd=0&sources=monsterDrop,raid'),'gs').cardVersions,['normal','raid']);
});
