import test from 'node:test';
import assert from 'node:assert/strict';
import {loadoutCostEstimator,loadoutRecipes} from '../src/loadout-cost.ts';
import {cardOptions,optimizeCards} from '../src/card-loadout.ts';
import {catalogCardVariants} from '../src/card-ranking.ts';
import catalog from '../public/data/catalog.json' with {type:'json'};

const card = (key,type,gs) => ({key,card:{equipSlot:type},gs,metrics:new Map()});
const slot = (id,type,current = null,extra = {}) => ({id,type,current,locked:false,...extra});
const plus1 = card('mvp+1','weapon',100);
const plus2 = card('mvp+2','weapon',200);
const recipe = {output:plus2.key,source:plus1.key,count:3,fee:1000000,level:2};
const config = {stock:{[plus1.key]:3},recipes:[recipe],ownedOnly:true};
const fitInput = {
 candidates:[plus1,plus2],inventory:null,cost:config,minimums:[],mode:'target',
 priority:'',target:200,base:0,
 slots:[slot('main:0','weapon',plus1),slot('main:4','weapon',null,{unopened:true,partKey:'main',socketIndex:4})],
};

test('existing owned cards take priority over paid opening or crafting', () => {
 const fit = optimizeCards({...fitInput,cost:{...config,stock:{[plus1.key]:3,[plus2.key]:1}}});
 assert.equal(fit.best?.opened,0);
 assert.deepEqual(fit.best?.cards,[plus2,null]);
 assert.equal(fit.best?.cost.points,0);
 assert.ok(fit.alternate?.opened);
});

test('opening with a held +1 is preferred over consuming three +1 cards to craft +2', () => {
 const fit = optimizeCards(fitInput);
 assert.equal(fit.best?.opened,1);
 assert.equal(fit.best?.cost.medals,500);
 assert.equal(fit.best?.cost.points,0);
 assert.equal(fit.alternate?.opened,0);
 assert.equal(fit.alternate?.cost.points,1000000);
 assert.deepEqual(fit.alternate?.cost.pulled,[{id:'main:0',key:plus1.key}]);
 assert.equal(fit.alternate?.cost.inventoryAfter[plus1.key],0);
});

test('a locked material remains reserved and cannot also be consumed', () => {
 const locked = slot('main:0','weapon',plus1,{locked:true});
 const estimate = loadoutCostEstimator(config,[locked,slot('main:1','weapon')]);
 const plan = estimate([plus1,plus2]);
 assert.deepEqual(plan.missing,[{key:plus1.key,count:1}]);
 assert.deepEqual(plan.pulled,[]);
 const fit = optimizeCards({...fitInput,slots:[locked,slot('main:1','weapon')],target:300});
 assert.equal(fit.best,undefined);
});

test('Wiki fees and counts use distinct currencies and ordinary and raid recipes', () => {
 const cards = catalogCardVariants(catalog.cards.filter(card => [4487,4534].includes(card.id)),catalog.lapRules);
 const options = cardOptions(cards,catalog.lapRules,'swordsman');
 const normal = options.find(option => option.card.raidDifficulty === 0);
 const nightmare = options.find(option => option.card.raidDifficulty === 1);
 const ordinary = loadoutRecipes(options,{});
 assert.deepEqual(ordinary.find(row => row.output === '4487:2'),
  {output:'4487:2',source:'4487:1',count:3,fee:1000000,level:2});
 assert.equal(ordinary.some(row => row.output === nightmare.key),false);
 const recipes = loadoutRecipes(options,{[nightmare.key]:{source:normal.key,count:2,fee:null}});
 const replacement = card('replacement','shield',210);
 const fit = optimizeCards({...fitInput,candidates:[nightmare,replacement],target:nightmare.gs+210,
  slots:[slot('shield:0','shield',normal),slot('shield:1','shield',normal)],
  cost:{stock:{[normal.key]:2,replacement:1},recipes,ownedOnly:true},
 });
 assert.equal(fit.best?.cost.unknownFees,1);
 assert.equal(fit.best?.cost.pulled.length,2);
 assert.equal(fit.best?.cost.inventoryAfter[normal.key],0);
 assert.equal(fit.best?.cost.inventoryAfter[nightmare.key],1);
});

test('ordinary fusion costing starts at 改⁵ when no copies are held', () => {
 const options = cardOptions(catalog.cards.filter(card => card.id === 4487),catalog.lapRules,'swordsman');
 const recipes = loadoutRecipes(options,{});
 assert.ok(recipes.every(recipe => recipe.level > 0));
 const estimate = loadoutCostEstimator({stock:{},recipes,ownedOnly:false},[slot('main:0','weapon')]);
 const plan = estimate([options.find(option => option.key === '4487:2')]);
 assert.deepEqual(plan.missing,[{key:'4487:0:6',count:9}]);
 assert.equal(plan.points,3400000);
 const held = loadoutCostEstimator({stock:{'4487:1':3},recipes,ownedOnly:true},[slot('main:0','weapon')]);
 assert.equal(held([options.find(option => option.key === '4487:2')]).points,1000000);
});
