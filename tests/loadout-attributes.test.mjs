import test from 'node:test';
import assert from 'node:assert/strict';
import {allocatedAttackDelta,attributeChangeCost,capturePanelMetrics,clearObservedRecord,defaultStatPlan,importObservedPanel,isStatPlan,levelAttributePoints,liveStatPlan,maxAffordableAttribute,nextAttributeCost,observationReferenceState,planStart,projectedPanel,readObservedPanel,recordPanelReference,remainingAttributePoints,statBonuses,validatePlannedAttributeInput} from '../src/loadout-attributes.ts';
import {characterJobDamageFactor,loadoutDamage} from '../src/loadout-damage.ts';
import {computeOverflowDamage} from '../src/overflow-damage.ts';

test('HANS point brackets use the value before the increase',()=>{
 assert.deepEqual([1,10,11,62,100,101,110,111].map(nextAttributeCost),[2,2,3,8,11,12,12,13]);
});

test('the current balance already includes rebirth, while a new build adds it',()=>{
 const current={...defaultStatPlan,budget:80,startingBudget:30,rebirths:6};
 assert.equal(remainingAttributePoints(current),80);
 assert.equal(remainingAttributePoints({...current,mode:'new'}),480);
});

test('the observed assassin budget and attack match the second point allocation',()=>{
 const base={...defaultStatPlan.base,str:100,agi:62};
 const planned={...base,str:63,vit:26};
 const plan={...defaultStatPlan,base,planned,budget:2};
 assert.equal(remainingAttributePoints(plan),285);
 assert.equal(allocatedAttackDelta(plan,'melee'),-109.5);
 assert.equal(allocatedAttackDelta(plan,'ranged'),-36.5);
 assert.ok(isStatPlan(plan));
 assert.ok(!isStatPlan({...plan,planned:{...planned,vit:151}}));
});

test('the observed HP, regeneration and haste match after adjusting VIT and AGI',()=>{
 const cards=new Map([['agi',4],['maxHpPct%',49.99]]);
 const base={...defaultStatPlan.base,agi:51};
 const planned={...base,agi:62,vit:26};
 const plan={...defaultStatPlan,base,planned,reference:capturePanelMetrics(cards),
  panel:{hp:1643,baseHp:775.2,recovery:3.78,haste:180.1}};
 const result=projectedPanel(plan,cards);
 assert.equal(result.hp,2031);
 assert.equal(result.recovery.toFixed(2),'6.28');
 assert.equal(result.haste.toFixed(1),'187.5');
});

test('the observed 11 AGI spend leaves two of the original 80 points',()=>{
 const base={...defaultStatPlan.base,agi:51};
 assert.equal(remainingAttributePoints({...defaultStatPlan,base,planned:{...base,agi:62},budget:80}),2);
});

test('level rewards are cumulative from Lv. 2 and capped at Lv. 99',()=>{
 assert.deepEqual([1,2,5,6,10,11,95,96,99,100].map(levelAttributePoints),[0,3,12,16,32,37,1137,1159,1225,1225]);
 const plan={...defaultStatPlan,mode:'new',baseLevel:99,rebirths:6,startingBudget:10};
 assert.equal(remainingAttributePoints(plan),1685);
 assert.equal(remainingAttributePoints({...plan,mode:'current',budget:80}),80);
 assert.ok(isStatPlan(plan));
 assert.ok(!isStatPlan({...plan,baseLevel:100}));
});

test('ten stat points sum costs across brackets and refund the same amount',()=>{
 assert.equal(attributeChangeCost(64,74),83);
 assert.equal(attributeChangeCost(74,64),-83);
 assert.equal(attributeChangeCost(95,105),114);
 const base={...defaultStatPlan.base,str:64};
 const plan={...defaultStatPlan,base,planned:{...base,str:74},budget:83};
 assert.equal(remainingAttributePoints(plan),0);
 assert.equal(remainingAttributePoints({...plan,planned:base}),83);
});

test('the character panel projects attack, critical overflow and caps from the equipped baseline',()=>{
 const cards=new Map([['critChance%',22],['areaMult%',70]]);
 const base={...defaultStatPlan.base,str:100};
 const plan={...defaultStatPlan,base,planned:{...base,str:63},reference:capturePanelMetrics(cards),
  panel:{hp:1643,meleeAtk:1140,rangedAtk:692,matk:51,crit:140.8,critMult:4.34,rawRange:193.3,rawFlee:158.3}};
 assert.ok(isStatPlan(plan));
 assert.equal(projectedPanel({...plan,planned:base},cards).critMult,4.34);
 const result=projectedPanel(plan,new Map());
 assert.equal(result.meleeAtk,1030.5);
 assert.equal(result.rangedAtk,655.5);
 assert.equal(result.crit.toFixed(1),'118.8');
 assert.equal(result.critMult.toFixed(2),'3.24');
 assert.equal(result.range.toFixed(1),'76.3');
 assert.equal(result.flee,50);
 assert.equal(result.hp,1643);
 assert.equal(result.haste.toFixed(4),'0.6734');
});


test('the reference offers 48 initial points and supports 15 rebirths',()=>{
 const plan={...defaultStatPlan,mode:'new',rebirths:15};
 assert.equal(remainingAttributePoints(plan),1173);
 assert.equal(remainingAttributePoints({...plan,baseLevel:99}),2398);
 assert.ok(isStatPlan(plan));
 assert.ok(!isStatPlan({...plan,rebirths:16}));
});

test('six allocated attributes use the reference effect values and the attack soft cap',()=>{
 const start=statBonuses(defaultStatPlan.base);
 assert.deepEqual([start.meleeAtk,start.rangedAtk,start.matk,start.vitDamage,start.crit,
  start.lukCritMultiplier,start.haste.toFixed(4),start.doubleCast.toFixed(2)],
 [3,4,3,.2,.3,.0015,'0.6734','0.15']);
 const high=statBonuses({str:101,agi:99,vit:20,int:103,dex:99,luk:20});
 assert.deepEqual([high.meleeAtk,high.rangedAtk,high.matk,high.vitDamage,high.crit,high.lukCritMultiplier],
  [300,397,303,4,6,.03]);
 assert.equal(high.haste.toFixed(4),'66.6667');
 assert.equal(high.doubleCast.toFixed(2),'10.90');
});

test('the live panel combines gear, cards and allocation, including recorded source changes',()=>{
 const gear=new Map([['atk',70],['str',10],['def',40],['critChance%',5],['maxHp',50]]);
 const cards=new Map([['str',2],['critChance%',10],['maxHpPct%',20]]);
 const planned={...defaultStatPlan.base,str:11,vit:6};
 const plan={...defaultStatPlan,planned,panel:{baseHp:1000}};
 const live=projectedPanel(plan,cards,gear);
 assert.equal(live.meleeAtk,139);
 assert.equal(live.hp,1386);
 assert.equal(live.def,40);
 assert.equal(live.crit,18.3);
 const recorded={...plan,reference:capturePanelMetrics(cards),gearReference:capturePanelMetrics(gear),
  panel:{baseHp:1000,hp:1270,meleeAtk:115,crit:40,def:60}};
 const changed=projectedPanel(recorded,new Map(),new Map([['atk',90],['str',12],['def',50],['critChance%',7]]));
 assert.equal(changed.meleeAtk,165);
 assert.equal(changed.hp,1109);
 assert.equal(changed.crit,32);
 assert.equal(changed.def,70);
});

test('recorded and unrecorded panels include only the relevant change in talent bonuses',()=>{
 const planned={...defaultStatPlan.base,agi:11};
 const gear=new Map([['haste',10]]);
 const talents=new Map([['haste',6],['critChance%',2]]);
 const plain=projectedPanel({...defaultStatPlan,planned},new Map(),gear,talents);
 assert.equal(plain.haste.toFixed(3),'23.407');
 assert.equal(plain.crit,5.3);
 const plan={...defaultStatPlan,planned,talentReference:capturePanelMetrics(talents),panel:{haste:100,crit:20}};
 assert.equal(projectedPanel(plan,new Map(),gear,talents).haste.toFixed(3),'106.734');
 const changed=projectedPanel(plan,new Map(),gear,new Map());
 assert.equal(changed.haste.toFixed(3),'100.734');
 assert.equal(changed.crit,18);
});

test('expanded HANS panel uses the movement cap, multiplicative pickup and source totals',()=>{
 const cards=new Map([['speedMult%',70],['stunChance%',95.2],['pickupRadiusFactor',1405/130],['castHaste',266.5]]);
 const gear=new Map([['speedMult%',38],['stunChance%',20.8]]);
 const talents=new Map([['speedMult%',22.5],['projSpeedMult%',20]]);
 const panel=projectedPanel(defaultStatPlan,cards,gear,talents);
 assert.equal(panel.moveSpeed.toFixed(1),'79.0');
 assert.equal(panel.pickupRadius,1535);
 assert.equal(panel.castHaste,266.5);
 assert.equal(panel.stun,116);
 assert.equal(panel.projectileSpeed,20);
});

test('mount toggle adds five to each attribute without duplicating a recorded mount bonus',()=>{
 const gear = new Map([['vit',124]]);
 const base = {...defaultStatPlan.base,vit:132};
 const plan = {...defaultStatPlan,base,planned:base};
 assert.equal(projectedPanel(plan,new Map(),gear).vit,256);
 const mounted=projectedPanel({...plan,mountEnabled:true},new Map(),gear);
 assert.equal(mounted.vit,261);
 assert.equal(mounted.meleeAtk,18);
 assert.equal(mounted.matk,18);
 const captured={...plan,mountEnabled:true,mountReference:true,panel:{totalVit:261,meleeAtk:1868}};
 assert.equal(projectedPanel(captured,new Map(),gear).meleeAtk,1868);
 const dismounted=projectedPanel({...captured,mountEnabled:false},new Map(),gear);
 assert.equal(dismounted.vit,256);
 assert.equal(dismounted.meleeAtk,1853);
});

test('maximum HP uses the selected job and updates when dismounting without a manual base HP',()=>{
 const cards = new Map([['maxHpPct%',189.23]]);
 const gear = new Map([['vit',124],['maxHp',239.49]]);
 const base = {...defaultStatPlan.base,vit:132};
 const plan = {...defaultStatPlan,base,planned:base,mountEnabled:true,mountReference:true};
 const project = (value)=>projectedPanel(value,cards,gear,undefined,'guillotine_cross');
 const mounted = project(plan);
 assert.equal(mounted.baseHp,375);
 assert.equal(mounted.hp,4985);
 const dismounted = project({...plan,mountEnabled:false});
 assert.equal(dismounted.hp,4923);
 assert.equal(dismounted.vitHpBonus,512);

 const recorded = {...plan,panel:{hp:5046,totalVit:261}};
 assert.equal(project(recorded).hp,5046);
 assert.equal(project({...recorded,mountEnabled:false}).hp,4985);
});

test('an observed game panel is saved with its allocation, gear and talent baselines',()=>{
 const snapshot = readObservedPanel('#game-panel=assassin,1,80,1,45,1,1,1;totalStr=124,totalVit=90,totalInt=10,damageBonus=372.5,haste=12.5');
 assert.ok(snapshot);
 assert.equal(readObservedPanel('#game-panel=assassin,1,80,1,45,1,1,1;totalVit=90.5'),null);
 assert.equal(readObservedPanel('#game-panel=assassin,1,80,1,45,1,1,1;haste=10,haste=15'),null);
 const cards = new Map([['vit',10]]);
 const gear = new Map([['str',30]]);
 const talents = new Map([['haste',8]]);
 const {base,panel,mountEnabled,job} = snapshot;
 const plan=recordPanelReference({...defaultStatPlan,base,planned:base,panel,mountEnabled,observedJob:job},cards,gear,talents);
 assert.ok(isStatPlan(JSON.parse(JSON.stringify(plan))));
 const mounted=projectedPanel(plan,cards,gear,talents,job);
 assert.deepEqual([mounted.stats.str,mounted.stats.vit,mounted.stats.int,mounted.haste],[124,90,10,12.5]);
 assert.equal(mounted.damageBonus.toFixed(1),'372.5');
 const changed=projectedPanel({...plan,mountEnabled:false},new Map(),gear,talents,job);
 assert.deepEqual([changed.stats.str,changed.stats.vit,changed.stats.int],[119,75,5]);
 assert.equal(changed.damageBonus.toFixed(1),'360.5');
});

test('live calculations use the current build even when a different game panel is recorded',()=>{
 const allocation = {...defaultStatPlan.planned,str:20,vit:10};
 const cards = new Map([['damageMult%',100],['haste',20]]);
 const gear = new Map([['atk',50],['vit',10],['def',8]]);
 const talents = new Map([['damageMult%',10]]);
 const saved = recordPanelReference({...defaultStatPlan,base:allocation,planned:allocation,
  panel:{hp:9999,totalVit:200,meleeAtk:4000,def:200,damageBonus:7000,petDamage:9}},cards,gear,talents);
 const simulate=(plan,gear,cards)=>projectedPanel(liveStatPlan(plan),cards,gear,talents,'knight');
 const current=simulate(saved,gear,cards);
 assert.deepEqual([current.hp,current.vit,current.meleeAtk,current.def,current.armor],[504,20,110,8,1]);
 assert.equal(current.damageBonus.toFixed(2),'127.76');
 const changed=simulate({...saved,planned:{...allocation,str:22,vit:8}},new Map([['atk',12],['vit',4]]),new Map());
 assert.deepEqual([changed.hp,changed.vit,changed.meleeAtk,changed.def,changed.armor],[446,12,78,0,1]);
 assert.equal(changed.damageBonus.toFixed(2),'21.86');
 assert.equal(saved.panel.hp,9999);
});

test('VIT multiplies equipment damage and a recorded panel only applies the change',()=>{
 const gear = new Map([['damageMult%',200],['vit',45]]);
 const cards = new Map([['vit',20],['damageMult%',100]]);
 const planned = {...defaultStatPlan.base,vit:100};
 const plan = {...defaultStatPlan,base:planned,planned,other:{...defaultStatPlan.other,vit:100}};
 const combined = projectedPanel(plan,cards,gear);
 assert.equal(combined.vit,265);
 assert.equal(combined.vitDamage,53);
 assert.equal(combined.damageBonus.toFixed(2),'512.00');
 const baseline = {...plan,panel:{damageBonus:512},
  reference:capturePanelMetrics(cards),gearReference:capturePanelMetrics(gear)};
 const withoutCards = projectedPanel(baseline,new Map(),gear);
 assert.equal(withoutCards.damageBonus.toFixed(2),'347.00');
 const hit = loadoutDamage({kind:'melee',tier:1,target:'normal',atk:0,damage:withoutCards.damageBonus,
  vit:withoutCards.vit,crit:0,critDamage:0,canCrit:false},key=>cards.get(key) ?? 0);
 assert.equal(hit.toFixed(2),'6.12');
});

test('the pierce snapshot reproduces 75% cap with 230.4 points of conditional overflow',()=>{
 const cards = new Map([['pierceChance%',175]]);
 const gear = new Map([['pierceChance%',130.4]]);
 const live=projectedPanel(defaultStatPlan,cards,gear);
 assert.equal(live.rawPierce,305.4);
 const recorded = {...defaultStatPlan,reference:capturePanelMetrics(cards),
  gearReference:capturePanelMetrics(gear),panel:{rawPierce:live.rawPierce}};
 assert.ok(isStatPlan(recorded));
 assert.equal(projectedPanel(recorded,new Map(),gear).rawPierce.toFixed(1),'130.4');
 const overflow=computeOverflowDamage({pierceChancePct:live.rawPierce,canPierce:true,
  doubleChancePct:0,canDouble:false,castHastePts:0,dex:0,castKind:'none',pvp:false});
 assert.equal(overflow.pierceOverflowPct,230.4);
 assert.equal(overflow.pierceMult,11.52);
});

test('damage detail calibration preserves known changes in cards, talents, pets and VIT',()=>{
 const cards=new Map([['damageMult%',2612.64]]);
 const talents=new Map([['damageMult%',0]]);
 const plan={...defaultStatPlan,reference:capturePanelMetrics(cards),talentReference:capturePanelMetrics(talents),
  panel:{cardDamage:2609.1,talentDamage:3,petDamage:9,totalVit:261}};
 assert.ok(isStatPlan(plan));
 const panel=projectedPanel(plan,cards,new Map(),talents);
 assert.deepEqual(panel.damageSources,{gear:0,cards:2609.1,talents:3,pet:9});
 assert.equal(panel.vit,261);
 assert.equal(panel.damageBonus.toFixed(2),'4041.51');
 const jobFactor=characterJobDamageFactor('guillotine_cross');
 assert.equal(((1+panel.damageBonus/100)*jobFactor).toFixed(2),'55.50');
 const changed=projectedPanel({...plan,planned:{...plan.planned,vit:11}},
  new Map([['damageMult%',2602.64]]),new Map(),new Map([['damageMult%',1]]));
 assert.equal(changed.vit,271);
 assert.equal(changed.damageSources.cards.toFixed(2),'2599.10');
 assert.equal(changed.damageSources.talents,4);
 const recorded={...plan,petDamageReference:9,panel:{...plan.panel,damageBonus:4041.6,petDamage:0}};
 assert.equal(projectedPanel(recorded,cards,new Map(),talents).damageBonus.toFixed(2),'4027.90');
});


test('legacy observation missing talent reference does not treat it as observed zero or double-count the talent',()=>{
 const plan={...defaultStatPlan,observedJob:'swordsman',panel:{totalStr:20,damageBonus:100,crit:20}};
 const cards=new Map([['str',4]]),gear=new Map([['str',6]]),talents=new Map([['str',5],['damageMult%',10]]);
 const legacy=projectedPanel(plan,cards,gear,talents,'swordsman');
 assert.equal(legacy.stats.str,20);assert.equal(legacy.damageBonus.toFixed(2),'100.00');
 assert.equal(legacy.observation.status,'incomplete');assert.ok(legacy.observation.missing.includes('天賦'));
 const captured=recordPanelReference(plan,cards,gear,talents);
 assert.equal(observationReferenceState(captured,'swordsman').status,'recorded');
 assert.equal(projectedPanel(captured,cards,gear,talents,'swordsman').stats.str,20);
 const removed=projectedPanel(captured,cards,gear,new Map(),'swordsman');
 assert.equal(removed.stats.str,15);
 assert.equal(projectedPanel(captured,cards,gear,talents,'swordsman').damageBonus.toFixed(2),'100.00');
 const live=projectedPanel(liveStatPlan(plan,'swordsman'),cards,gear,talents,'swordsman');
 assert.equal(live.stats.str,16);assert.equal(live.damageBonus.toFixed(2),'10.22');
});
test('import a new observation clears stale references without fabricating a matching build',()=>{
 const prior=recordPanelReference({...defaultStatPlan,observedJob:'swordsman',panel:{damageBonus:100}},new Map(),new Map(),new Map());
 const obs=readObservedPanel('#game-panel=mage,1,1,2,3,4,5,6;totalStr=20,baseHp=9999,petDamage=99');
 assert.ok(obs);
 const next=importObservedPanel(prior,obs);
 assert.deepEqual(next.panel,obs.panel);assert.deepEqual(next.planned,obs.base);
 assert.deepEqual(next.reference,{});assert.equal(next.talentReference,undefined);assert.equal(next.mountReference,undefined);
 assert.equal(observationReferenceState(next,'mage').status,'incomplete');
 assert.equal(observationReferenceState(prior,'swordsman').status,'recorded');
 assert.equal(prior.panel.damageBonus,100);
});
test('mismatched recorded profession retains raw comparison but cannot override other profession live inputs',()=>{
 const plan={...defaultStatPlan,observedJob:'mage',panel:{totalStr:20,hp:9999,baseHp:9999,petDamage:99}};
 const old=JSON.stringify(plan);
 const live=liveStatPlan(plan,'swordsman');
 assert.deepEqual(live.panel,{});assert.equal(live.observedJob,undefined);
 const mismatch=projectedPanel(plan,new Map(),new Map(),new Map(),'swordsman');
 assert.equal(mismatch.observation.status,'mismatched');
 assert.equal(mismatch.stats.str,1);assert.notEqual(mismatch.hp,9999);
 assert.equal(mismatch.damageSources.pet,0);assert.equal(JSON.stringify(plan),old);
 assert.equal(liveStatPlan(plan,'mage').panel.baseHp,9999);
 assert.deepEqual(clearObservedRecord(plan).panel,{});assert.equal(clearObservedRecord(plan).observedJob,undefined);
 assert.equal(projectedPanel(defaultStatPlan,new Map(),new Map(),new Map(),'unverified_job').hp,undefined);
});

test('direct allocation charges the exact point brackets and refuses invalid drafts without mutation',()=>{
 const plan={...defaultStatPlan,budget:80};
 const snapshot=structuredClone(plan);
 assert.equal(maxAffordableAttribute(plan,'str'),28);
 assert.deepEqual(validatePlannedAttributeInput(plan,'str','28'),{ok:true,value:28,changeCost:78,remainingAfter:2});
 assert.deepEqual(validatePlannedAttributeInput(plan,'str','29'),{ok:false,reason:'over-budget',cap:300,maxAffordable:28});
 for(const input of ['', '   '])assert.equal(validatePlannedAttributeInput(plan,'str',input).reason,'empty');
 for(const input of ['1.1','1e2','NaN','Infinity','9999999999999999999999','12foo'])assert.equal(validatePlannedAttributeInput(plan,'str',input).reason,'not-integer');
 for(const input of ['0','-1'])assert.equal(validatePlannedAttributeInput(plan,'str',input).reason,'below-min');
 assert.equal(validatePlannedAttributeInput(plan,'str','301').reason,'above-cap');
 assert.equal(validatePlannedAttributeInput(plan,'vit','151').reason,'above-cap');
 assert.deepEqual(plan,snapshot);
});

test('direct allocation validates relative to all six allocated stats, allows refunds, and starts new mode at level-one attributes',()=>{
 const base={...defaultStatPlan.base,str:64};
 const plan={...defaultStatPlan,base,planned:{...base,str:74},budget:83};
 assert.equal(remainingAttributePoints(plan),0);
 assert.deepEqual(validatePlannedAttributeInput(plan,'str','64'),{ok:true,value:64,changeCost:-83,remainingAfter:83});
 assert.equal(validatePlannedAttributeInput(plan,'agi','2').reason,'over-budget');
 const overspent={...plan,budget:0};
 assert.equal(validatePlannedAttributeInput(overspent,'str','73').ok,true);
 assert.equal(validatePlannedAttributeInput(overspent,'str','75').reason,'over-budget');
 const newPlan={...defaultStatPlan,mode:'new',base,baseLevel:99,rebirths:15};
 assert.equal(remainingAttributePoints(newPlan),2398);
 assert.deepEqual(planStart(newPlan),defaultStatPlan.base);
 assert.equal(maxAffordableAttribute(newPlan,'str'),205);
 assert.equal(validatePlannedAttributeInput(newPlan,'str','205').remainingAfter,10);
 const projected={...newPlan,planned:{...planStart(newPlan),str:205}};
 assert.equal(remainingAttributePoints({...projected,planned:planStart(projected)}),2398);
});
