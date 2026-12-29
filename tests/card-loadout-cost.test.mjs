import test from 'node:test';
test('hypothetical equipped card cannot supply a missing physical copy or negative stock',()=>{
 const card={key:'hypothetical',gs:1},slot={id:'socket',current:card,locked:false};
 const result=loadoutCostEstimator({stock:{},recipes:[],ownedOnly:true},[slot])([card],true);
 assert.equal(result.missingCount,1);
 assert.equal(result.supply.onHand.length,0);
 assert.ok([...result.supply.sockets.values()].every(row=>row.stock>=0));
});
import assert from 'node:assert/strict';
import {compareLoadoutAcquisition,loadoutCostEstimator,loadoutRecipes,SOCKET_MEDAL_POINT_ESTIMATE} from '../src/loadout-cost.ts';
import {cardOptions,optimizeCards,searchLiveTarget,totalMetrics} from '../src/card-loadout.ts';
import {previewLoadoutAscension} from '../src/loadout-ascension.ts';
import {catalogCardVariants} from '../src/card-ranking.ts';
import tradeAverages from '../src/data/hans-card-trade-averages.json' with {type:'json'};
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

test('each new socket uses one punch tool at the same medal cost', () => {
 const estimate = loadoutCostEstimator(config,[
  slot('armor:2','armor',null,{unopened:true,socketIndex:2}),
  slot('main:5','weapon',null,{unopened:true,socketIndex:5}),
 ]);
 assert.equal(estimate([plus1,plus1]).medals,1000);
});

test('estimated socket cost ranks a cheaper fusion before a higher-value opening', () => {
 const fit = optimizeCards({...fitInput,cost:{...fitInput.cost,medalPointEstimate:SOCKET_MEDAL_POINT_ESTIMATE}});
 assert.equal(fit.best?.opened,0);
 assert.equal(fit.best?.cost.points,1000000);
 assert.equal(fit.alternate?.cost.medalPoints,8500000);
});

test('a Firebird contributes double casts while the new Rabbit contributes stun to existing cards', () => {
 const ids = [4276,4386,4321,4431];
 const byKey = new Map(cardOptions(catalog.cards.filter(card => ids.includes(card.id)),catalog.lapRules,'swordsman').map(card => [card.key,card]));
 const cards = ['4276:1','4386:0:6','4431:1','4321:1'].map(key => byKey.get(key));
 assert.equal(totalMetrics(cards.slice(0,3)).get('stunChance%'),77);
 assert.equal(totalMetrics(cards).get('stunChance%'),112);
 assert.equal(totalMetrics(cards).get('doubleChance%'),42);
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

test('purchase, fusion and on-hand explanations distinguish reserved copies and materials', () => {
 const other = card('other','weapon',100);
 const stock = {[plus1.key]:4,[other.key]:1};
 const slots = [slot('main:0','weapon',plus1,{locked:true}),slot('main:1','weapon'),
  slot('main:2','weapon'),slot('main:3','weapon')];
 const estimate = loadoutCostEstimator({...config,stock,ownedOnly:false,prices:{[plus2.key]:2000000}},slots);
 const plan = estimate([plus1,plus2,null,other],true);
 assert.deepEqual(plan.supply.onHand,[{key:other.key,count:1},{key:plus1.key,count:3}]);
 assert.deepEqual(plan.supply.sockets.get(plus1.key),{stock:0,buy:0,fusion:0});
 const direct = loadoutCostEstimator({...config,stock,ownedOnly:false,prices:{[plus2.key]:900000}},slots);
 assert.deepEqual(direct([plus1,plus2,null,other],true).supply.sockets.get(plus2.key),{stock:0,buy:1,fusion:0});
 assert.deepEqual(plan.supply.sockets.get(plus2.key),{stock:0,buy:0,fusion:1});
 assert.equal(estimate([plus1,plus2,null,other]).supply,undefined);
});

test('buy and fusion routes reserve the same equipped cards and compare complete point totals', () => {
 const slots = [slot('main:0','weapon',plus1,{locked:true}),slot('main:1','weapon')];
 const quoted = {...config,prices:{[plus1.key]:300000,[plus2.key]:1500000}};
 const comparison = compareLoadoutAcquisition(quoted,slots,[plus1,plus2]);
 assert.deepEqual(comparison.buy.missing,[{key:plus2.key,count:1}]);
 assert.deepEqual(comparison.fuse.missing,[{key:plus1.key,count:1}]);
 assert.deepEqual(comparison.fuse.pulled,[]);
 assert.equal(comparison.fuse.points,1000000);
 assert.equal(comparison.savings,200000);
 assert.equal(compareLoadoutAcquisition({...quoted,prices:{...quoted.prices,[plus2.key]:900000}},slots,[plus1,plus2]).savings,-400000);
 const incomplete = compareLoadoutAcquisition(config,slots,[plus1,plus2]);
 assert.equal(incomplete.buy.unpricedCards,1);
 assert.equal(incomplete.savings,null);
 assert.equal(compareLoadoutAcquisition(quoted,slots,[plus1,null]),null);
});

test('raid plus and difficulty recipes consume the correct materials and fees', () => {
 const rules = catalog.lapRules;
 const cards = catalogCardVariants(catalog.cards.filter(card => [4487,4534,4984].includes(card.id)),rules);
 const options = cardOptions(cards,rules,'swordsman');
 const variant = (id,difficulty,plus=0) => options.find(option =>
  option.card.id % rules.cardStep === id && option.card.raidDifficulty === difficulty && option.plus === plus);
 const [normal,plusOne,plusTwo,nightmare,hell,hellTwo,mini,miniPlus] = [
  variant(4534,0),variant(4534,0,1),variant(4534,0,2),variant(4534,1),variant(4534,2),variant(4534,3),
  variant(4984,0),variant(4984,0,3),
 ];
 const recipes = loadoutRecipes(options,catalog.lapRules);
 const recipeFor = key => recipes.find(row => row.output === key);
 assert.deepEqual(recipeFor('4487:2'),{output:'4487:2',source:'4487:1',count:3,fee:2_500_000,level:2});
 assert.equal(recipeFor(nightmare.key),undefined);
 assert.deepEqual(recipeFor(plusOne.key),{source:normal.key,output:plusOne.key,count:5,fee:1_500_000,level:1,raid:true});
 assert.deepEqual(recipeFor(plusTwo.key),{source:plusOne.key,output:plusTwo.key,count:4,fee:2_500_000,level:2,raid:true});
 assert.equal(recipeFor(miniPlus.key).count,3);
 assert.equal(recipeFor(miniPlus.key).fee,3_500_000);
 assert.equal(variant(4984,0,4),undefined);
 assert.equal(variant(4534,1,1),undefined);
 assert.ok(plusOne.gs > normal.gs);
 assert.ok(plusTwo.metrics.size > 0);
 assert.equal(recipeFor(hell.key).source,nightmare.key);
 assert.deepEqual([2,3,4,5].map(difficulty => recipeFor(variant(4534,difficulty).key).fee),[100000,200000,400000,600000]);
 const fit = optimizeCards({...fitInput,candidates:[hellTwo],target:hellTwo.gs,
  slots:[slot('shield:0',hellTwo.card.equipSlot)],
  cost:{stock:{[nightmare.key]:9},recipes,ownedOnly:true},
 });
 assert.equal(fit.best?.cost.points,500000);
 assert.equal(fit.best?.cost.inventoryAfter[nightmare.key],0);
 const useEquipped = loadoutCostEstimator({stock:{[normal.key]:5,[mini.key]:1},recipes,ownedOnly:true},
  [slot('a','shield',normal),slot('b','shield',normal),slot('c','shield',null)]);
 const plan = useEquipped([plusOne,mini,null]);
 assert.equal(plan.points,1_500_000);
 assert.equal(plan.pulled.length,2);
 assert.equal(plan.inventoryAfter[normal.key],0);
 const reserveOne = useEquipped([plusOne,normal,null]);
 assert.deepEqual(reserveOne.missing,[{key:normal.key,count:1}]);
});

test('applying a plan writes only leftover card-book copies', () => {
 const spent = card('spent','weapon',100);
 const collected = card('collected','weapon',200);
 const leftover = card('leftover','weapon',50);
 const slots = [slot('main:0','weapon',spent),slot('main:1','weapon',spent),slot('main:2','weapon',leftover)];
 const recipes = [{source:spent.key,output:collected.key,count:3,fee:800000,level:1}];
 // Two installed copies and one in the book are available to fuse.
 const plan = loadoutCostEstimator({stock:{spent:3,leftover:1},recipes,ownedOnly:true},slots)([collected,null,null]);
 assert.deepEqual(plan.pulled.map(({id}) => id),['main:0','main:1']);
 assert.deepEqual(plan.inventoryAfter,{spent:0,leftover:1,collected:0});
 // Recount the new equipped copy for another plan without duplicating it in the book.
 const nextSlots = [slot('main:0','weapon',collected),slot('main:1','weapon')];
 const nextPlan = loadoutCostEstimator({stock:{...plan.inventoryAfter,collected:1},recipes,ownedOnly:true},nextSlots)([collected,collected]);
 assert.deepEqual(nextPlan.missing,[{key:spent.key,count:3}]);
});

test('ordinary fusion costing starts at 改⁵ when no copies are held', () => {
 const poring = cardOptions(catalog.cards.filter(card=>card.id===4001),catalog.lapRules,'swordsman');
 assert.deepEqual(loadoutRecipes(poring,catalog.lapRules).map(({count,fee})=>[count,fee]),[
  [5,1_500_000],[4,2_500_000],[3,3_500_000],[2,4_500_000],[2,5_500_000],
 ]);
 const options = cardOptions(catalog.cards.filter(card => card.id === 4487),catalog.lapRules,'swordsman');
 const recipes = loadoutRecipes(options,catalog.lapRules);
 assert.ok(recipes.every(recipe => recipe.level > 0));
 const estimate = loadoutCostEstimator({stock:{},recipes,ownedOnly:false},[slot('main:0','weapon')]);
 const plan = estimate([options.find(option => option.key === '4487:2')]);
 assert.deepEqual(plan.missing,[{key:'4487:0:6',count:9}]);
 assert.equal(plan.points,7_000_000);
 const held = loadoutCostEstimator({stock:{'4487:1':3},recipes,ownedOnly:true},[slot('main:0','weapon')]);
 assert.equal(held([options.find(option => option.key === '4487:2')]).points,2_500_000);
});

test('target GS weighs ninety unpriced raid cards against nine missing standard cards', () => {
 const raid = card('raid-finish','shield',230);
 const raidOther = card('raid-second','shield',70);
 const normal = card('normal-finish','weapon',150);
 const held = card('held','armor',150);
 const recipes = [
  {source:'raid-base',output:raid.key,count:81,fee:6300000,level:0},
  {source:'raid-base',output:raidOther.key,count:9,fee:500000,level:0},
  {source:'normal-base',output:normal.key,count:9,fee:3400000,level:2},
 ];
 const slots = [slot('shield:0','shield'),slot('shield:1','shield'),slot('weapon:0','weapon'),slot('armor:0','armor')];
 // The attribute constraint makes either both raid cards, or the spread-out pair,
 // qualify. A single higher raid card may also work alongside the held card.
 raid.metrics.set('limit',1);
 raidOther.metrics.set('limit',1);
 normal.metrics.set('limit',1);
 held.metrics.set('limit',1);
 const input = {...fitInput,slots,target:300,minimums:[{key:'limit',value:2}],
  candidates:[raid,raidOther,normal,held],cost:{stock:{held:1},recipes,ownedOnly:false}};
 const estimate = loadoutCostEstimator(input.cost,slots);
 const expensive = estimate([raid,raidOther,null,null]);
 assert.equal(expensive.missingCount,90);
 assert.equal(expensive.unpricedCards,90);
 assert.equal(optimizeCards(input).best?.cost.missingCount,9);
 const priced = optimizeCards({...input,cost:{...input.cost,prices:{'raid-base':1000,'normal-base':500000}}});
 assert.deepEqual(priced.best?.cost.missing,[{key:'raid-base',count:81}]);
 assert.equal(priced.best?.cost.purchasePoints,81000);
});

test('price quotes allow buying a finished card below its known crafting cost', () => {
 const estimate = loadoutCostEstimator({...config,ownedOnly:false,prices:{[plus2.key]:800000}},fitInput.slots);
 const bought = estimate([plus2,null]);
 assert.deepEqual(bought.missing,[{key:plus2.key,count:1}]);
 assert.equal(bought.purchasePoints,800000);
 assert.equal(bought.unpricedCards,0);
 assert.equal(bought.steps.length,0);
 const fromStock = loadoutCostEstimator({...config,prices:{[plus2.key]:800000}},fitInput.slots)([plus2,null]);
 assert.equal(fromStock.purchasePoints,0);
 assert.equal(fromStock.points,1000000);
});

test('market snapshot uses valid card versions and preserves decimal trade averages', () => {
 const rules = catalog.lapRules;
 const options = cardOptions(catalogCardVariants(catalog.cards,rules),rules,'swordsman');
 const byKey = new Map(options.map(option=>[option.key,option]));
 for (const key of Object.keys(tradeAverages)) assert.ok(byKey.has(key),key);
 assert.equal(tradeAverages['4269:1'],undefined);
 assert.equal(tradeAverages['4243:1'],undefined);
 const keys = ['34004534:0','32004534:0'];
 const recipes = loadoutRecipes(options,rules);
 const required = keys.map(key=>byKey.get(key));
 const plan = loadoutCostEstimator({stock:{},prices:tradeAverages,recipes,ownedOnly:false},[])(required);
 assert.equal(plan.purchasePoints,23558332.3);
 assert.equal(plan.steps.length,0);
 const nightmare = '30004534:0';
 const craft = loadoutCostEstimator({stock:{},prices:{[nightmare]:tradeAverages[nightmare]},recipes,ownedOnly:false},[])(required);
 assert.equal(craft.missingCount,90);
 assert.equal(craft.purchasePoints+craft.points,317641649);
 assert.equal(plan.unpricedCards,0);
});

test('point budget rejects unpriced cards and over-budget seeds, but includes the exact limit', () => {
 const available = card('priced','weapon',300);
 const unpriced = card('unpriced','weapon',450);
 const data = {...fitInput,slots:[slot('main:0','weapon')],target:300,candidates:[available,unpriced]};
 const cost = {stock:{},recipes:[],ownedOnly:false,prices:{priced:1250000.5}};
 assert.equal(optimizeCards({...data,cost:{...cost,maxPoints:1250000}}).best,undefined);
 assert.equal(optimizeCards({...data,cost:{...cost,maxPoints:1250000.5}}).best?.cards[0]?.key,available.key);
 assert.equal(optimizeCards({...data,cost:{...cost,maxPoints:0,stock:{unpriced:1}}}).best?.cards[0]?.key,unpriced.key);
});

test('target GS ranks cheaper distributed changes ahead of a costly single card', () => {
 const expensive = card('mvp-shield','shield',300);
 const shield = card('available-shield','shield',160);
 const armor = card('priced-armor','armor',140);
 const slots = [slot('shield:0','shield'),slot('armor:0','armor')];
 for (const candidate of [expensive,shield,armor]) candidate.metrics.set('stat',candidate.gs/10);
 const result = optimizeCards({...fitInput,slots,target:300,minimums:[{key:'stat',value:30}],
  candidates:[expensive,shield,armor],cost:{stock:{[shield.key]:1},recipes:[],ownedOnly:false,
   prices:{[expensive.key]:8400000,[armor.key]:1050000}}});
 assert.deepEqual(result.best?.cards,[shield,armor]);
 assert.equal(result.best?.changes,2);
 assert.equal(result.best?.cost.purchasePoints,1050000);
});

test('an estimated base price counts against budget and yields to a transaction average', () => {
 const fallback = card('base','weapon',200);
 const baseInput = {...fitInput,slots:[slot('main:0','weapon')],candidates:[fallback]};
 const estimatedPrices = {base:450000};
 const cost = {stock:{},recipes:[],ownedOnly:false,estimatedPrices};
 assert.equal(optimizeCards({...baseInput,cost:{...cost,maxPoints:400000}}).best,undefined);
 assert.equal(optimizeCards({...baseInput,cost:{...cost,maxPoints:450000}}).best?.cost.estimatedCards,1);
 const observed = optimizeCards({...baseInput,cost:{...cost,maxPoints:100000,prices:{base:50000}}});
 assert.equal(observed.best?.cost.purchasePoints,50000);
 assert.equal(observed.best?.cost.estimatedCards,0);
});

test('live search publishes the affordable GS shortfall and never reports a disallowed plan', () => {
 const priced = card('priced','weapon',200);
 const unknown = card('unknown','weapon',400);
 priced.metrics.set('required',80);
 unknown.metrics.set('required',80);
 const input = {...fitInput,slots:[slot('main:0','weapon')],target:300,candidates:[priced,unknown],
  minimums:[{key:'required',value:80}],cost:{stock:{},prices:{priced:100},recipes:[],ownedOnly:false,maxPoints:100}};
 const updates = [];
 const result = searchLiveTarget(input,progress=>updates.push(progress));
 assert.ok(updates.some(progress=>progress.closestGs === 200 && !progress.complete));
 assert.equal(result.best,undefined);
 assert.equal(result.closestGs,200);
 assert.equal(result.complete,true);
 const found = searchLiveTarget({...input,target:200},progress=>updates.push(progress));
 assert.ok(updates.some(progress=>progress.best?.cards[0]?.key === priced.key && !progress.complete));
 assert.equal(found.best?.cost.purchasePoints,100);
});

test('opening limits are shared across equipment and do not count existing sockets', () => {
 const owned = card('held','weapon',100);
 const slots = [
  slot('main:0','weapon',owned,{locked:true}),
  slot('main:4','weapon',null,{unopened:true,partKey:'main',socketIndex:4}),
  slot('off:4','weapon',null,{unopened:true,partKey:'off',socketIndex:4}),
 ];
 const input = {...fitInput,slots,candidates:[owned],target:300,
  cost:{stock:{held:3},recipes:[],ownedOnly:true}};
 for (const maxOpenings of [0,1,2]) {
  const live = searchLiveTarget({...input,maxOpenings},()=>{});
  const bounded = optimizeCards({...input,maxOpenings});
  assert.equal(live.best?.opened,maxOpenings === 2 ? 2 : undefined);
  assert.equal(bounded.best?.opened,maxOpenings === 2 ? 2 : undefined);
  if (maxOpenings < 2) assert.equal(live.closestGs,(1+maxOpenings)*100);
 }
});


test('ascension goals share existing copies and keep higher installed cards in place', () => {
 const rules = catalog.lapRules;
 const variants = catalogCardVariants(catalog.cards.filter(card=>[4147,4984].includes(card.id)),rules);
 const options = cardOptions(variants,rules,'guillotine_cross');
 const versions = new Map(options.map(option=>[option.key,option]));
 const base = versions.get('4147:0:6');
 const second = versions.get('4147:2');
 const fifth = versions.get('4147:5');
 const slots = [slot('main:0','weapon',base),slot('main:1','weapon',base),slot('main:2','weapon',fifth)];
 const stock = {[base.key]:10,'4147:1':1,[second.key]:1,[fifth.key]:1};
 const recipes = loadoutRecipes(options,rules);
 const result = previewLoadoutAscension(slots,versions,stock,recipes,2);
 assert.deepEqual(result.materials.missing,[{key:base.key,count:5}]);
 assert.equal(result.materials.points,7_000_000);
 assert.equal(result.delta,2*(second.gs-base.gs));
 assert.equal(result.projectedCardGs,second.gs*2+fifth.gs);
 assert.equal(result.rows[0].proposed.get(fifth),1);
 assert.equal(result.rows[0].limited,0);
 assert.equal(stock[base.key],10);

 const raid = options.find(option=>option.card.raidDifficulty===0&&option.plus===0);
 const capped = previewLoadoutAscension([slot('raid','shield',raid)],versions,{[raid.key]:1},recipes,5);
 assert.equal(capped.rows[0].limited,1);
 assert.equal([...capped.rows[0].proposed.keys()][0].plus,3);
});

test('Katrinn requires nine more base cards when only the installed +1 and six base cards are available',()=>{
 const rules=catalog.lapRules;
 const options=cardOptions(catalog.cards.filter(card=>card.id===4365),rules,'guillotine_cross');
 const versions=new Map(options.map(option=>[option.key,option]));
 const current=versions.get('4365:1');
 const base=versions.get('4365:0:6');
 const slots=[slot('head-top:0',current.card.equipSlot,current)];
 const recipes=loadoutRecipes(options,rules);
 const onlyInstalled=previewLoadoutAscension(slots,versions,{[base.key]:6,[current.key]:1},recipes,2);
 assert.deepEqual(onlyInstalled.materials.missing,[{key:base.key,count:9}]);
 assert.ok(onlyInstalled.rows[0].materials.some(row=>row.key===base.key&&row.used===6));
 const anotherPlusOne=previewLoadoutAscension(slots,versions,{[base.key]:6,[current.key]:2},recipes,2);
 assert.deepEqual(anotherPlusOne.materials.missing,[{key:base.key,count:4}]);
});

test('ascension overrides apply to all copies of one card before costing the whole loadout',()=>{
 const rules = catalog.lapRules;
 const options = cardOptions(catalog.cards.filter(card=>[4147,4276,4365].includes(card.id)),rules,'guillotine_cross');
 const versions = new Map(options.map(option=>[option.key,option]));
 const baphomet = versions.get('4147:0:6');
 const deathKnight = versions.get('4276:0:6');
 const katrinn = versions.get('4365:0:6');
 const baphometOne = versions.get('4147:1');
 const katrinnTwo = versions.get('4365:2');
 const slots = [slot('main:0','weapon',baphomet),slot('main:1','weapon',baphomet),
  slot('main:2','weapon',deathKnight),slot('head-top:0','headgear',katrinn)];
 const recipes = loadoutRecipes(options,rules);
 const stock = {[baphomet.key]:3,[deathKnight.key]:1,[katrinn.key]:1};
 const overrides = {4147:1,4276:0};
 const result = previewLoadoutAscension(slots,versions,stock,recipes,2,overrides);
 assert.deepEqual(result.rows.map(row=>[...row.proposed].map(([option,count])=>[option.key,count])),
  [[[baphometOne.key,2]],[[deathKnight.key,1]],[[katrinnTwo.key,1]]]);
 assert.deepEqual(result.rows.map(row=>row.limited),[0,0,0]);
 assert.deepEqual(result.materials.missing,[{key:baphomet.key,count:7},{key:katrinn.key,count:19}]);
 assert.equal(result.materials.points,11_500_000);
 assert.equal(result.delta,2*(baphometOne.gs-baphomet.gs)+katrinnTwo.gs-katrinn.gs);
 const selectedOnly = previewLoadoutAscension(slots,versions,stock,recipes,0,overrides);
 assert.deepEqual(selectedOnly.materials.missing,[{key:baphomet.key,count:7}]);
 assert.equal(selectedOnly.materials.points,3_000_000);
 const singleCopy = previewLoadoutAscension(slots,versions,stock,recipes,0,overrides,{
  'main:1':{cardId:4147,goal:0},
  'main:2':{cardId:4147,goal:5},
 });
 assert.deepEqual([...singleCopy.rows[0].proposed].map(([card,count])=>[card.key,count]),[[baphometOne.key,1],[baphomet.key,1]]);
 assert.deepEqual(singleCopy.rows[0].copies.map(copy=>[copy.slotId,copy.goal]),[['main:0',1],['main:1',0]]);
 assert.deepEqual(singleCopy.materials.missing,[{key:baphomet.key,count:3}]);
 assert.equal(singleCopy.materials.points,1_500_000);
 assert.equal(singleCopy.delta,baphometOne.gs-baphomet.gs);
 const replacements = {'main:1':{cardId:4147,goal:'replace'}};
 const removed = previewLoadoutAscension(slots,versions,stock,recipes,0,overrides,replacements);
 assert.equal(removed.replacementCount,1);
 assert.equal(removed.rows[0].current.get(baphomet),2);
 assert.deepEqual([...removed.rows[0].proposed],[[baphometOne,1]]);
 assert.deepEqual(removed.materials.missing,[{key:baphomet.key,count:2}]);
 assert.equal(removed.delta,baphometOne.gs-2*baphomet.gs);
 const lockedSlots = slots.map(entry=>entry.id==='main:1'?{...entry,locked:true}:entry);
 const lockedRemoval = previewLoadoutAscension(lockedSlots,versions,stock,recipes,0,overrides,replacements);
 assert.deepEqual(lockedRemoval.materials.missing,singleCopy.materials.missing);
});

test('ascension efficiency uses the exact shared target, finite price coverage and unknown fees',async()=>{
 const {ascensionEfficiency,efficiencyPerMillion}=await import('../src/ascension-efficiency.ts');
 const rules=catalog.lapRules,options=cardOptions(catalog.cards.filter(card=>card.id===4365),rules,'guillotine_cross');
 const versions=new Map(options.map(o=>[o.key,o])),base=versions.get('4365:0:6'),current=versions.get('4365:1');
 const slots=[slot('head-top:0',current.card.equipSlot,current)];
 const stock={[base.key]:6,[current.key]:1},recipes=loadoutRecipes(options,rules);
 const preview=previewLoadoutAscension(slots,versions,stock,recipes,2);
 const knownKeys=new Set(versions.keys()),unknown=()=>undefined,listing=()=>({kind:'listing',value:1000,quantity:2,date:'2026-12-08'});
 const limited=ascensionEfficiency(preview,slots,knownKeys,{},listing);
 assert.equal(limited.changed,1);assert.equal(limited.gs,preview.delta);assert.equal(preview.proposed[0].key,'4365:2');
 assert.equal(limited.missing,9);assert.equal(limited.materialPoints,2000);assert.equal(limited.unpriced,7);assert.equal(limited.total,null);
 assert.equal(efficiencyPerMillion(limited.gs,limited.total),null);
 const priced=ascensionEfficiency(preview,slots,knownKeys,{[base.key]:1000},unknown);
 assert.equal(priced.unpriced,0);assert.equal(priced.total,preview.materials.points+9000);
 assert.equal(efficiencyPerMillion(priced.gs,priced.total),priced.gs/(priced.total/1e6));
 assert.equal(efficiencyPerMillion(2,0),null);assert.equal(efficiencyPerMillion(-5,1000000),-5);
 const feeUnknown=ascensionEfficiency({...preview,materials:{...preview.materials,unknownFees:1}},slots,knownKeys,{[base.key]:1000},unknown);
 assert.equal(feeUnknown.total,null);
 const unknownTarget=ascensionEfficiency({...preview,rows:preview.rows.map(row=>({...row,limited:1}))},slots,knownKeys,{[base.key]:1000},unknown);
 assert.equal(unknownTarget.total,null);
 const exactZero=ascensionEfficiency(previewLoadoutAscension(slots,versions,stock,recipes,0),slots,knownKeys,{},unknown);
 assert.equal(exactZero.changed,0);assert.equal(exactZero.total,0);
 assert.deepEqual(stock,{[base.key]:6,[current.key]:1});assert.equal(slots[0].current,current);
});
