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

test('damage search counts locked cards and different versions towards the same-card limit',()=>{
 const best=optimizeCards({...input,slots:[slot('a',strength,true),slot('b')],copyLimit:{count:1,cardStep:100}}).best;
 assert.deepEqual(best.cards,[strength,boss]);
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
