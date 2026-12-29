import test from 'node:test';
import assert from 'node:assert/strict';
import {optimizeCards} from '../src/card-loadout.ts';
import {loadoutDamage} from '../src/loadout-damage.ts';
import {attackPower} from '../src/damage-formula.ts';

const damage={kind:'melee',tier:2,target:'boss',atk:100,damage:0,crit:0,critDamage:0,canCrit:false};
const weapon=(key,id,gs,stats)=>({key,card:{id,equipSlot:'weapon'},gs,metrics:new Map(Object.entries(stats))});
const slot=(id,current=null,locked=false)=>({id,type:'weapon',current,locked});
const gs=weapon('gs',1,800,{});
const strength=weapon('str',2,200,{str:20});
const strengthRaid=weapon('str-raid',102,200,{str:18});
const boss=weapon('boss',3,300,{'bossEliteMult%':30});
const input={slots:[slot('a'),slot('b')],candidates:[gs,strength,strengthRaid,boss],inventory:null,minimums:[],
 mode:'damage',priority:'',target:0,base:0,damage};

test('damage ranking uses stat conversion and target multipliers, with GS only a floor',()=>{
 const best=optimizeCards(input).best;
 assert.deepEqual(best.cards,[strength,strength]);
 assert.equal(best.damage,attackPower(220,2));
 const threshold=optimizeCards({...input,target:950}).best;
 assert.equal(threshold.gs,1000);
 assert.ok(threshold.cards.includes(strength));
 assert.ok(threshold.cards.includes(gs));
 const guarded=optimizeCards({...input,minimums:[{key:'bossEliteMult%',value:30}]}).best;
 assert.ok(guarded.cards.includes(boss));
});

test('same-card limit exempts locked sockets and counts unlocked variants together',()=>{
 const fit={...input,copyLimit:{count:1,cardStep:100}};
 const best=optimizeCards({...fit,slots:[slot('a',strength,true),slot('b',strengthRaid,true),slot('c'),slot('d')]}).best;
 assert.deepEqual(best.cards.slice(0,2),[strength,strengthRaid]);
 assert.equal(best.cards.slice(2).filter(card=>card?.card.id%100===2).length,1);
 assert.ok(best.cards.slice(2).includes(boss));

 const lockedAssignment={...slot('a'),required:strength,copyLimitExempt:true};
 const result=optimizeCards({...fit,slots:[lockedAssignment,slot('b')]}).best;
 assert.deepEqual(result.cards,[strength,strength]);
 const counted=optimizeCards({...fit,slots:[{...lockedAssignment,copyLimitExempt:false},slot('b')]}).best;
 assert.deepEqual(counted.cards,[strength,boss]);
});

test('damage mode enforces folded opening costs, and keeps equally strong cards installed',()=>{
 const current=weapon('current',4,25,{});
 const best=optimizeCards({...input,slots:[slot('a',current),{...slot('b'),unopened:true}],candidates:[gs,strength],
  cost:{stock:{gs:2,current:1},prices:{str:1},recipes:[],ownedOnly:false,medalPointEstimate:17_000,maxPoints:0}}).best;
 assert.deepEqual(best.cards,[current,null]);
});

test('expected critical hit uses excess critical rate and respects skills that cannot crit',()=>{
 assert.equal(loadoutDamage({...damage,crit:104.5},()=>0),attackPower(100,2));
 assert.ok(Math.abs(loadoutDamage({...damage,crit:104.5,canCrit:true},()=>0)/attackPower(100,2)-1.825)<1e-8);
});

test('nightmare mark makes a lower-GS set partner worth selecting',()=>{
 const sealed={...weapon('sealed',4485,30,{}),abilityDamage:new Map([['nightmareMark',.75],['nightmareSetMark',1.05]])};
 const partner={...weapon('partner',4407,10,{}),abilityDamage:new Map([['nightmarePartner',1]])};
 const result=optimizeCards({...input,candidates:[gs,sealed,partner],damage:{...damage,marked:true},
  copyLimit:{count:1,cardStep:1000000}}).best;
 assert.ok(result.cards.includes(sealed));
 assert.ok(result.cards.includes(partner));
 assert.equal(result.damage,attackPower(100,2)*2.05);
 const solo=optimizeCards({...input,candidates:[gs,sealed,partner],damage:{...damage,marked:true}}).best;
 assert.equal(solo.damage,result.damage);
});

test('conditional ability factors include fire and linked targets only when enabled',()=>{
 const values=new Map([['burningHit',.30],['linkedHit2',2*1.211]]);
 const stat=key=>values.get(key)??0;
 assert.equal(loadoutDamage(damage,stat),attackPower(100,2));
 assert.ok(Math.abs(loadoutDamage({...damage,burning:true,linkedTargets:2},stat)/attackPower(100,2)-1.3*3.422)<1e-8);
});

test('uncarded boss bonuses combine additively with cards within each separate boss modifier',()=>{
 const config={...damage,bossUndead:50.5,bossElite:7.5};
 const values=new Map([['bossUndeadMult%',20],['bossEliteMult%',30]]);
 const stat=key=>values.get(key)??0;
 assert.ok(Math.abs(loadoutDamage(config,stat)/attackPower(100,2)-1.705*1.375)<1e-8);
 assert.equal(loadoutDamage({...config,target:'normal'},stat),attackPower(100,2));
});

test('combined goals require total GS and attributes before ranking the damage result',()=>{
 const highGs=weapon('high',4,1000,{'areaMult%':40});
 const highDamage=weapon('damage',5,400,{str:30,'areaMult%':30});
 const underGs=weapon('below',6,399,{str:60,'areaMult%':30});
 const underAttribute=weapon('wrong-attribute',7,700,{str:80,'areaMult%':29});
 const fit={...input,slots:[slot('one')],base:2000,target:2400,priority:'areaMult%',
  minimums:[{key:'areaMult%',value:30}],candidates:[highGs,highDamage,underGs,underAttribute]};
 assert.equal(optimizeCards(fit).best.cards[0],highDamage);
 assert.equal(optimizeCards({...fit,ranking:'gs'}).best.cards[0],highGs);
 assert.equal(optimizeCards({...fit,ranking:'attribute'}).best.cards[0],highGs);
});

test('bans exclude upgraded and raid versions, including the fitted card',()=>{
 const otherVersion=weapon('str+2',2,500,{str:60});
 const fit={...input,slots:[slot('one',strengthRaid)],candidates:[strength,otherVersion,boss],
  banned:{ids:[2],cardStep:100}};
 assert.deepEqual(optimizeCards(fit).best.cards,[boss]);
 assert.equal(optimizeCards({...fit,slots:[slot('one',strengthRaid,true)]}).best,undefined);
 assert.equal(optimizeCards({...fit,slots:[{...slot('one'),required:otherVersion}]}).best,undefined);
});

import {characterCardMetrics,cardOptions} from '../src/card-loadout.ts';
import catalog from '../public/data/catalog.json' with {type:'json'};
test('low HP special-card metric stays conditional: strongest model reference, not ordinary damage',()=>{
 const values=characterCardMetrics([{metrics:new Map([['damageMult%',5]]),conditionalLowHpBonus:20},{metrics:new Map(),conditionalLowHpBonus:34}]);
 assert.equal(values.get('conditionalCardLowHp%'),34);
 assert.equal(values.get('damageMult%'),5);
 assert.equal(values.has('lowHpDamage%'),false);
});

test('exact HANS card registration maps conditional effect levels without altering ordinary damage',()=>{
 const options=cardOptions(catalog.cards.filter(card=>card.id===4441),catalog.lapRules,'guillotine_cross');
 const base=options.find(o=>o.key==='4441:0:1');
 const third=options.find(o=>o.key==='4441:0:3');
 assert.equal(base.conditionalLowHpBonus,20);
 assert.equal(third.conditionalLowHpBonus,24);
 const metrics=characterCardMetrics([base,third]);
 assert.equal(metrics.get('conditionalCardLowHp%'),24);
 assert.equal(metrics.get('damageMult%'),base.metrics.get('damageMult%')+third.metrics.get('damageMult%'));
});
