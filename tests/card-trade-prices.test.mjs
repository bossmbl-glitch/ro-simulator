import test from 'node:test';
import assert from 'node:assert/strict';
import {estimateEarlierCardPrices,estimateLaterCardPrices,LOWEST_VISIBLE_LISTINGS,MARKET_QUOTES,observedCardPrice,TRADE_AVERAGES} from '../src/card-trade-prices.ts';
import {formatPrice} from '../src/format-price.ts';
import {cardOptions} from '../src/card-loadout.ts';
import {catalogCardVariants} from '../src/card-ranking.ts';
import catalog from '../public/data/catalog.json' with {type:'json'};

const rules = catalog.lapRules;
const cards = catalogCardVariants(catalog.cards.filter(card => [4143,4534].includes(card.id)),rules);
const options = cardOptions(cards,rules,'swordsman');

test('observed prices preserve exact version and distinguish averages from listings', () => {
 const average = observedCardPrice('4143:1');
 assert.deepEqual(average,{kind:'average',value:1456370.3});
 assert.equal(formatPrice(average.value),'145.6 萬');
 assert.equal(formatPrice(14499999),'1,450 萬');
 assert.deepEqual(observedCardPrice('4490:0:6'),{kind:'listing',value:3500000,total:3500000,quantity:1,date:'2026-12-07'});
 assert.equal(observedCardPrice('4490:0:5'),undefined);
 assert.equal(formatPrice(1234.5),'1,234.5');
});

test('auction listings preserve stack quantities and fill gaps in confirmed averages', () => {
 const keys = new Set(cardOptions(catalogCardVariants(catalog.cards,rules),rules,'swordsman').map(card => card.key));
 assert.ok([...LOWEST_VISIBLE_LISTINGS.keys()].every(key => keys.has(key)));
 assert.deepEqual(LOWEST_VISIBLE_LISTINGS.get('4366:0:6'),{value:88888.9,total:800000,quantity:9,date:'2026-12-08'});
 assert.equal(observedCardPrice('4366:0:6').kind,'average');
 assert.deepEqual(observedCardPrice('4396:0:6'),{kind:'listing',value:120000,total:960000,quantity:8,date:'2026-12-08'});
 assert.equal(MARKET_QUOTES['4396:0:6'],120000);
});

test('reported 改⁵ price overrides the snapshot for display and loadout costing', () => {
 const key = '4399:0:6';
 const card = catalog.cards.find(card => card.id === 4399);
 assert.equal(card?.bossRank,'mvp');
 assert.ok(cardOptions([card],rules,'swordsman').some(option => option.key === key));
 assert.deepEqual(observedCardPrice(key),{kind:'reported',value:1500000,date:'2026-12-08'});
 assert.equal(MARKET_QUOTES[key],1500000);
 assert.equal(TRADE_AVERAGES[key],1511225.6);
 assert.notEqual(MARKET_QUOTES['4399:1'],1500000);
});

test('works backwards through regular fusion and retains observed averages', () => {
 const inferred = estimateEarlierCardPrices(options,rules,{'4143:1':4400000});
 assert.deepEqual(inferred.get('4143:0:6'),{value:1200000,reference:'4143:1',steps:1});
 assert.deepEqual(inferred.get('4143:0:5'),{value:200000,reference:'4143:1',steps:2});
 assert.equal(inferred.has('4143:0:4'),false);

 const withObserved = estimateEarlierCardPrices(options,rules,{'4143:1':4400000,'4143:0:6':900000});
 assert.equal(withObserved.has('4143:0:6'),false);
 assert.deepEqual(withObserved.get('4143:0:5'),{value:100000,reference:'4143:0:6',steps:1});
});

test('raid difficulty inference stops at nightmare', () => {
 const inferred = estimateEarlierCardPrices(options,rules,{'31004534:0':700000});
 assert.deepEqual(inferred.get('30004534:0'),{value:200000,reference:'31004534:0',steps:1});
 assert.equal(inferred.has('6004534:0'),false);
});

test('forward inference includes material counts and fees, with an observed price as the next anchor', () => {
 const estimates = estimateLaterCardPrices(options,rules,{'4143:0:6':400000,'4143:2':6500000});
 assert.deepEqual(estimates.get('4143:1'),{value:2000000,reference:'4143:0:6',steps:1});
 assert.equal(estimates.has('4143:2'),false);
 assert.deepEqual(estimates.get('4143:3'),{value:20700000,reference:'4143:2',steps:1});
 const ordinaryRaid = estimateLaterCardPrices(options,rules,{'6004534:0':1000000});
 assert.equal(ordinaryRaid.get('6004534:1').value,3800000);
 assert.equal(ordinaryRaid.has('30004534:0'),false);
});
