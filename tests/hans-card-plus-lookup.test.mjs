import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
const catalog=JSON.parse(fs.readFileSync(new URL('../public/data/catalog.json',import.meta.url),'utf8'));
test('card plus lookup covers raid variants and normal cards',async()=>{
 const {cardPlusLimit,cardPlusMultiplier}=await import('../src/laps.ts');
 const {catalogCardVariants}=await import('../src/card-ranking.ts');
 const variants=catalogCardVariants(catalog.cards,catalog.lapRules).filter(c=>c.raidVariant);
 assert.ok(variants.length>0);
 const rules=catalog.lapRules;
 const mvp=variants.find(c=>c.raidDifficulty===0&&cardPlusLimit(c,rules)===5);
 const mini=variants.find(c=>c.raidDifficulty===0&&cardPlusLimit(c,rules)===3);
 assert.ok(mvp&&mini);
 assert.ok(Math.abs(cardPlusMultiplier(mvp,rules,1)-8.4)<1e-9);
 assert.ok(Math.abs(cardPlusMultiplier(mvp,rules,5)-33.432)<1e-9);
 assert.ok(Math.abs(cardPlusMultiplier(mini,rules,3)-16.8)<1e-9);
 const normal=catalog.cards.find(c=>!c.raid&&cardPlusLimit(c,rules)===3);
 assert.ok(normal&&cardPlusMultiplier(normal,rules,1)>1);
});
test('raid card plus reads the raid plus ability level, not the normal card ladder',async()=>{
 const {cardAbilityLevel}=await import('../src/raid-difficulties.ts');
 assert.equal(cardAbilityLevel(7,0,0,true),7);
 assert.equal(cardAbilityLevel(7,0,1,true),18);
 assert.equal(cardAbilityLevel(7,0,5,true),22);
 assert.equal(cardAbilityLevel(6,0,1,false),8);
 assert.equal(cardAbilityLevel(7,2,3,true),14);
});
test('normal raid card plus GS matches the in-game sample; higher difficulties stay unscored',async()=>{
 const {plusCardScore,cardPlusLimit,gsRepresentativeJob}=await import('../src/laps.ts');
 const {catalogCardVariants}=await import('../src/card-ranking.ts');
 const rules=catalog.lapRules;
 const variants=catalogCardVariants(catalog.cards,rules).filter(c=>c.raidVariant);
 const job=gsRepresentativeJob(rules,'melee');
 const amdarais=variants.find(c=>c.raidDifficulty===0&&c.id%rules.cardStep===4601);
 assert.deepEqual([1,2,3,4,5].map(n=>plusCardScore(amdarais,rules,n,job)),[255,433,649,844,1013]);
 assert.equal(plusCardScore(amdarais,rules,6,job),null);
 for(const card of variants){
  const max=cardPlusLimit(card,rules);
  const scores=Array.from({length:max},(_,i)=>plusCardScore(card,rules,i+1,job));
  if(card.raidDifficulty)assert.ok(scores.every(s=>s===null));
  else assert.ok(scores.every((s,i)=>s>0&&(!i||s>=scores[i-1])),String(card.id));
  assert.equal(plusCardScore(card,rules,max+1,job),null);
 }
});
