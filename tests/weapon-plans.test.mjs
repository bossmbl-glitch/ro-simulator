import test from 'node:test';
import assert from 'node:assert/strict';
import {weaponCandidates,switchPlan,resolveEquipment,dummyInputs,socketCaps} from '../src/weapon-plans.ts';
import {defaultStatPlan} from '../src/loadout-attributes.ts';
import data from '../public/data/catalog.json' with {type:'json'};
const items=new Map(data.items.map(x=>[x.id,x])),stages=new Map(data.stages.map(x=>[x.id,x]));
const gear=(itemId,bonus)=>({itemId,version:'normal:1',quality:2,refine:0,stars:0,affixes:[],skillDamage:{id:'rolling_cutter',bonus}});
const live={off:'weapon',extra:{main:2},selected:{'garment:0':'shared','main:0':'latest','off:weapon:0':'second'},locked:{'garment:0':true},gearLoadout:{main:gear(1104,7),'off:weapon':gear(1105,9)}};
const heavy={...live,extra:{main:99},selected:{...live.selected,'garment:0':'ignored','main:0':'changed'},gearLoadout:{...live.gearLoadout,main:gear(1117,12)}};
const plans={active:2,stored:[heavy,null,{...live,selected:{}},live]};
const cards=new Map(['shared','latest','second','changed'].map(key=>[key,{key,gs:1,metrics:new Map()}]));
const resolve=d=>resolveEquipment(d,items,cards,stages,'melee');
const inputs=d=>dummyInputs(resolve(d),defaultStatPlan,new Map([['skillDamage:rolling_cutter',3]]),'guillotine_cross');
test('exact index, live edits, unchanged shared sockets and real switch round trip',()=>{
 const before=structuredClone({live,plans});
 const [a,b,c,d]=weaponCandidates(live,plans);
 assert.equal(b,null);assert.equal(c.selected['main:0'],'latest');
 assert.equal(a.selected['garment:0'],'shared');assert.equal(a.selected['main:0'],'changed');
 const switched=switchPlan(live,plans,0);
 assert.deepEqual(inputs(a),inputs(switched.next));
 assert.deepEqual(inputs(switchPlan(switched.next,switched.plans,2).next),inputs(c));
 assert.deepEqual(inputs(c),inputs(d));assert.deepEqual({live,plans},before);
});
test('two handed blocks offhand gear, cards and bonuses and caps sockets',()=>{
 const [a,,c]=weaponCandidates(live,plans);
 const r=resolve(a);
 assert.equal(r.slots.filter(s=>s.part==='main').length,socketCaps.twoHand);
 assert.ok(!r.slots.some(s=>s.part==='off'));
 assert.equal(r.equippedGear.find(p=>p.id==='off').gear,undefined);
 assert.equal(inputs(a).skillBonus,15);assert.equal(inputs(c).skillBonus,19);
 assert.notDeepEqual(inputs(a).panel,inputs(c).panel);
});

import {migrateFullSchemes,copyScheme} from '../src/weapon-plans.ts';
test('legacy migration freezes nonweapon equipment, cards, holes, job, stats and talent independently',()=>{
 const full={...live,job:'guillotine_cross',statPlan:structuredClone(defaultStatPlan),talentBuilds:{guillotine_cross:'test'},ascensionTargets:{defaultGoal:2,byCard:{}},gearLoadout:{...live.gearLoadout,armor:gear(1117,0)},extra:{...live.extra,armor:2}};
 const old={active:0,stored:[null,heavy,null,null]};
 const original=structuredClone({full,old});
 const migrated=migrateFullSchemes(full,old);
 assert.equal(migrated.scope,'full-v1');
 assert.equal(migrated.stored.length,4);
 for(const c of migrated.stored.slice(1)){
  assert.deepEqual(c.gearLoadout.armor,full.gearLoadout.armor);
  assert.equal(c.selected['garment:0'],'shared');assert.equal(c.extra.armor,2);
  assert.equal(c.job,full.job);assert.deepEqual(c.statPlan,full.statPlan);
 }
 assert.equal(migrated.stored[1].selected['main:0'],'changed');
 const second=switchPlan(full,migrated,1);
 const edited={...second.next,job:'mage',selected:{...second.next.selected,'garment:0':'changed'},extra:{...second.next.extra,armor:0},statPlan:{...second.next.statPlan,planned:{...second.next.statPlan.planned,str:10}},talentBuilds:{mage:'other'}};
 const back=switchPlan(edited,second.plans,0);
 assert.deepEqual(back.next,full);
 const again=switchPlan(back.next,back.plans,1);
 assert.deepEqual(again.next,edited);
 const copied=copyScheme(edited,again.plans,3);
 assert.deepEqual(copied.stored[3],edited);
 assert.notStrictEqual(copied.stored[3].statPlan,edited.statPlan);
 assert.deepEqual({full,old},original);
});
test('all ten gear positions, explicit GS, affixes, cards, hole counts, locks and skill state remain independent',()=>{
 const keys=['head-top','head-mid','head-low','armor','garment','main','off:shield','shoes','accessory-left','accessory-right'];
 const scheme={...live,job:'guillotine_cross',lap:6,off:'shield',extra:Object.fromEntries(keys.map(k=>[k,1])),
  gearLoadout:Object.fromEntries(keys.map((key,i)=>[key,{...gear(1104+i,i),affixes:['affix-'+i],refine:i,stars:i,actualGs:{base:100+i,final:200+i}}])),
  equipmentGs:Object.fromEntries(keys.map((key,i)=>[key,{final:i+100}])),
  selected:Object.fromEntries(keys.map((key,i)=>[key+':0','version-'+i])),
  locked:Object.fromEntries(keys.map(k=>[k+':0',true])),
  required:{'garment:0':'version-4'},statPlan:structuredClone(defaultStatPlan),talentBuilds:{guillotine_cross:'packed'},
  recordedSkillLevels:{guillotine_cross:{rolling_cutter:10}},dummyPreferences:{gap:'1'},settings:{baseline:'42'},minimums:[],preserve:[]};
 const plans={scope:'full-v1',active:0,stored:[null,null,null,null]};
 const b=switchPlan(scheme,plans,1);
 assert.deepEqual(b.next,scheme);assert.notStrictEqual(b.next.gearLoadout,scheme.gearLoadout);
 const changed=structuredClone(b.next);
 keys.forEach(key=>{changed.gearLoadout[key].quality=4;changed.gearLoadout[key].affixes=['other'];changed.extra[key]=2;changed.selected[key+':0']='replacement';changed.locked[key+':0']=false;});
 changed.job='mage';changed.talentBuilds={mage:'different'};changed.statPlan.planned.int=10;
 const restored=switchPlan(changed,b.plans,0);
 assert.deepEqual(restored.next,scheme);
 assert.deepEqual(switchPlan(restored.next,restored.plans,1).next,changed);
 assert.equal(restored.next.gearLoadout.armor.affixes[0],'affix-3');
});

test('shared role panel consumes the exact catalog metrics without recomputing a second legacy panel',()=>{
 const resolved=resolve(live),talents=new Map([['skillDamage:rolling_cutter',3]]),exact=new Map([['critChance%',123]]);
 const current=dummyInputs(resolved,defaultStatPlan,talents,'guillotine_cross',exact);
 const old=dummyInputs(resolved,defaultStatPlan,talents,'guillotine_cross');
 assert.equal(current.skillBonus,old.skillBonus);
 assert.notEqual(current.panel.crit,old.panel.crit);
 assert.equal(exact.get('critChance%'),123);
});
