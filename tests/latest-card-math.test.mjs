import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {createHash} from 'node:crypto';
import index from '../public/data/game-releases/index.json' with {type:'json'};
import {frozenJerryReference,frozenJerryCatalogBundle} from '../src/jerry-reference-checkpoint.ts';
import {displayCardScore,displayCardEffects,displayCardMultiplier,displayCardPlusLimit,displayCardStatValue,latestCardRank,latestIsHero} from '../src/latest-card-math.ts';
import {cardMultiplier,cardScore,plusCardScore} from '../src/laps.ts';
import {catalogCardVariants} from '../src/card-ranking.ts';
import {matchesCardQuick,defaultCardQuick} from '../src/card-quick-filters.ts';
const s=frozenJerryReference(index),read=k=>{
 const raw=gunzipSync(readFileSync('public/data/game-releases/'+s.packs[k].file));assert.equal(createHash('sha256').update(raw).digest('hex'),s.packs[k].sha256);
 return JSON.parse(raw);
};
const m=frozenJerryCatalogBundle(s,read('catalog'),read('mechanics')),cat=m['public/data/catalog.json'],r=cat.lapRules,cards=catalogCardVariants(cat.cards,r),get=id=>cards.find(c=>c.id===id);
test('private display uses exact 0.38 hero factors, 22-rank stat values, no old GS or global changes',()=>{
 const c=get(4968);const old=cardMultiplier(c,r,6),oldScore=cardScore(c,r,6,'swordsman');
 assert.equal(old,7.245);assert.equal(oldScore,441);
 assert.equal(displayCardMultiplier(c,r,6,0,m),10.8675);assert.equal(displayCardScore(c,r,6,0,'swordsman',m),644);
 assert.equal(displayCardMultiplier(c,r,6,5,m),59.34);assert.equal(displayCardScore(c,r,6,5,'swordsman',m),3599);
 assert.deepEqual(displayCardEffects(c,r,6,0,m),['閃避 +108.68%','暴擊率 +54.34%','傷害 +108.68%']);
 assert.ok(latestIsHero(c.id,m));assert.equal(displayCardStatValue(c,r,6,0,['flee'],m),1.08675);
 assert.equal(cardMultiplier(c,r,6),old);assert.equal(cardScore(c,r,6,'swordsman'),oldScore);
 assert.equal(displayCardScore(c,r,6,0,'swordsman'),oldScore);
});
test('new mini cards use exact fusion class and separate GS floor; current Jerry +5 path stays available',()=>{
 const c=get(4693);assert.equal(latestCardRank(c,m),'mini');assert.equal(displayCardPlusLimit(c,r,m),5);
 assert.equal(displayCardScore(c,r,6,0,'swordsman',m),60);assert.equal(displayCardMultiplier(c,r,6,5,m),21);
 assert.equal(displayCardScore(c,r,6,5,'swordsman',m),306);
 assert.ok(matchesCardQuick(c,{...defaultCardQuick(),cardRank:'mini'},m));
 assert.equal(displayCardScore(c,r,6,6,'swordsman',m),null);
 assert.ok(displayCardEffects(get(4705),r,6,0,m).includes('中毒、燃燒與出血傷害 +21%'));
});
test('raid factors are applied once, historic Jerry ordinary Beelzebub override preserved without rewriting newer raw stats',()=>{
 const c=get(6004143);assert.equal(displayCardMultiplier(c,r,6,0,m),4.2);
 assert.ok(displayCardEffects(c,r,6,0,m).includes('最大 HP +31.5%'));assert.equal(displayCardScore(c,r,6,0,'swordsman',m),252);
 const b=get(6004145);assert.equal(displayCardMultiplier(b,r,6,0,m),3.5);assert.ok(displayCardEffects(b,r,6,0,m).includes('傷害 +18.9%'));
 assert.equal(displayCardScore(b,r,6,0,'swordsman',m),131);
 const high=get(30004145);assert.ok(high);assert.equal(displayCardPlusLimit(high,r,m),0);
 assert.equal(displayCardScore(high,r,6,1,'swordsman',m),null);
});
test('malformed or unsupported display data does not backfill old score/bonus',()=>{
 assert.equal(displayCardScore(get(4968),r,6,0,'swordsman',{}),null);
 assert.deepEqual(displayCardEffects(get(4968),r,6,0,{}),['此等級能力尚未確認']);
 assert.equal(displayCardScore(get(4968),r,6,0,'no-such-job',m),null);
 const legacy=plusCardScore(get(4968),r,3,'swordsman');assert.equal(displayCardScore(get(4968),r,6,3,'swordsman'),legacy);
});
