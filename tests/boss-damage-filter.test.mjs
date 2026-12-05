import test from 'node:test';
import assert from 'node:assert/strict';
import catalog from '../public/data/catalog.json' with {type:'json'};
import {ATTRIBUTE_GROUPS,attributeMatches,entryMatches,matchedEffect,queryMatches} from '../src/search.ts';
import {catalogCardVariants,rankCardsByGs} from '../src/card-ranking.ts';
import {BOSS_GROUP,BOSS_GROUP_DEFINITION} from '../src/boss-damage.ts';
import {fusionRows,statLabel} from '../src/card-fusion.ts';

test('boss damage filter includes exactly the two existing modifier categories in all card variants',()=>{
 const cards=catalogCardVariants(catalog.cards,catalog.lapRules);
 const expected=cards.filter(c=>c.effects.some(e=>Object.hasOwn(BOSS_GROUP_DEFINITION.members,e.stat)));
 const found=cards.filter(c=>attributeMatches(c,BOSS_GROUP));
 assert.deepEqual(found.map(c=>c.id),expected.map(c=>c.id));
 assert.ok(found.length>0);
 assert.ok(found.some(c=>c.raidVariant));
 assert.ok(found.some(c=>c.id===4403)===expected.some(c=>c.id===4403));
 for(const card of found){
  assert.ok(attributeMatches(card,'bossEliteMult')||attributeMatches(card,'bossUndeadMult'));
  assert.ok(card.bonuses.includes(matchedEffect(card,'',BOSS_GROUP)));
  assert.ok(entryMatches(card,'#'+card.id+' 首領增傷',BOSS_GROUP));
 }
 assert.ok(!attributeMatches(catalog.cards.find(c=>c.id===4001),BOSS_GROUP));
 const ranked=rankCardsByGs(found,catalog.lapRules,6,'swordsman');
 assert.ok(ranked.length>0&&ranked.every(row=>attributeMatches(row.card,BOSS_GROUP)));
});

test('keyword synonyms and fusion use the same boss group, without changing granular filters',()=>{
 const cards=catalog.cards;
 const found=cards.filter(c=>attributeMatches(c,BOSS_GROUP)).map(c=>c.id);
 for(const query of ['頭目增傷','首領增傷','首領頭目增傷','頭目傷害','對首領傷害','Boss 增傷','Boss damage','王傷']){
  assert.deepEqual(cards.filter(c=>queryMatches(c,query)).map(c=>c.id),found,query);
 }
 assert.equal(statLabel(BOSS_GROUP),BOSS_GROUP_DEFINITION.label);
 assert.deepEqual(fusionRows(cards,BOSS_GROUP).filter(row=>!found.includes(row.card.id)),[]);
 const options=ATTRIBUTE_GROUPS.flatMap(group=>group.options);
 assert.equal(options.filter(([id])=>id===BOSS_GROUP).length,1);
 assert.ok(options.some(([id,label])=>id===BOSS_GROUP&&label==='頭目增傷'));
 for(const stat of Object.keys(BOSS_GROUP_DEFINITION.members)){
  assert.ok(options.some(([id])=>id===stat));
  assert.deepEqual(cards.filter(c=>attributeMatches(c,stat)).map(c=>c.id),cards.filter(c=>c.effects.some(e=>e.stat===stat)).map(c=>c.id));
 }
});

test('shared equipment selector is equivalent to either granular stat',()=>{
 for(const item of catalog.items)assert.equal(attributeMatches(item,BOSS_GROUP),attributeMatches(item,'bossEliteMult')||attributeMatches(item,'bossUndeadMult'),String(item.id));
});
