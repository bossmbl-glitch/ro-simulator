import test from 'node:test';
import assert from 'node:assert/strict';
import {cardPriceChangeRate,cardPriceTrend,estimateEarlierCardPrices,estimateLaterCardPrices,LOWEST_VISIBLE_LISTINGS,MARKET_QUOTES,observedCardPrice,TRADE_AVERAGES} from '../src/card-trade-prices.ts';
import {formatPrice} from '../src/format-price.ts';
import {cardOptions} from '../src/card-loadout.ts';
import {catalogCardVariants} from '../src/card-ranking.ts';
import catalog from '../public/data/catalog.json' with {type:'json'};

const rules = catalog.lapRules;
const cards = catalogCardVariants(catalog.cards.filter(card => [4143,4534].includes(card.id)),rules);
const options = cardOptions(cards,rules,'swordsman');

test('observed prices preserve exact version and distinguish averages from listings', () => {
 const average = observedCardPrice('4143:1');
 assert.deepEqual(average,{kind:'average',value:1478295.9,date:'2026-12-08'});
 assert.equal(formatPrice(average.value),'147.8 萬');
 assert.equal(formatPrice(14499999),'1,450 萬');
 assert.deepEqual(observedCardPrice('4490:0:6'),{kind:'average',value:2858711,date:'2026-12-08'});
 assert.equal(observedCardPrice('4490:0:5'),undefined);
 assert.equal(formatPrice(1234.5),'1,234.5');
});

test('auction listings preserve stack quantities and fill gaps in confirmed averages', () => {
 const keys = new Set(cardOptions(catalogCardVariants(catalog.cards,rules),rules,'swordsman').map(card => card.key));
 assert.ok([...LOWEST_VISIBLE_LISTINGS.keys(),...Object.keys(TRADE_AVERAGES)].every(key => keys.has(key)));
 assert.deepEqual(LOWEST_VISIBLE_LISTINGS.get('4366:0:6'),{value:60000,total:2160000,quantity:36,date:'2026-12-08'});
 assert.equal(observedCardPrice('4366:0:6').kind,'average');
 assert.deepEqual(observedCardPrice('4396:0:6'),{kind:'listing',value:120000,total:960000,quantity:8,date:'2026-12-08'});
 assert.equal(MARKET_QUOTES['4396:0:6'],120000);
});

test('price trends compare previous quotes for the exact version and price source', () => {
 assert.deepEqual(observedCardPrice('4276:0:6'),{kind:'average',value:1289962.9,date:'2026-12-09'});
 assert.equal(MARKET_QUOTES['4276:0:6'],1289962.9);
 assert.equal(cardPriceTrend('4276:0:6'),'down');
 assert.equal(cardPriceChangeRate('4276:0:6'),(1289962.9-1559162.9)/1559162.9);
 assert.equal(cardPriceTrend('4143:1'),'up');
 assert.deepEqual(LOWEST_VISIBLE_LISTINGS.get('4276:0:6'),{value:1350000,total:1350000,quantity:1,date:'2026-12-09'});
 assert.equal(cardPriceChangeRate('4368:1'),0);
 assert.equal(cardPriceChangeRate('4044:1'),undefined);
 assert.equal(cardPriceTrend('30004987:0'),'down');
 assert.equal(cardPriceTrend('4368:1'),undefined);
 assert.equal(cardPriceTrend('4269:1'),undefined);
 assert.equal(cardPriceTrend('4399:0:6'),'down');
 assert.equal(observedCardPrice('4269:1').kind,'listing');
 assert.equal(observedCardPrice('4269:1').value,666666);
 assert.equal(observedCardPrice('30004986:0').date,'2026-12-07');
 assert.equal(observedCardPrice('6004984:0').value,81783.2);
 assert.equal(LOWEST_VISIBLE_LISTINGS.get('6004984:0').quantity,2);
});

test('new confirmed 改⁵ average supersedes the previous manual quote for display and planning', () => {
 const key = '4399:0:6';
 const card = catalog.cards.find(card => card.id === 4399);
 assert.equal(card?.bossRank,'mvp');
 assert.ok(cardOptions([card],rules,'swordsman').some(option => option.key === key));
 assert.deepEqual(observedCardPrice(key),{kind:'average',value:1380796.2,date:'2026-12-08'});
 assert.equal(MARKET_QUOTES[key],1380796.2);
 assert.equal(TRADE_AVERAGES[key],1380796.2);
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
