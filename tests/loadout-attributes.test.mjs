import test from 'node:test';
import assert from 'node:assert/strict';
import {allocatedAttackDelta,attributeChangeCost,capturePanelCards,defaultStatPlan,isStatPlan,levelAttributePoints,nextAttributeCost,projectedPanel,remainingAttributePoints} from '../src/loadout-attributes.ts';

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
 const plan={...defaultStatPlan,base,planned,reference:capturePanelCards(cards),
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
 const plan={...defaultStatPlan,base,planned:{...base,str:63},reference:capturePanelCards(cards),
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
 assert.equal(result.haste,undefined);
});
