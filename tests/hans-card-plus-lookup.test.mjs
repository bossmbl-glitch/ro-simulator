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
