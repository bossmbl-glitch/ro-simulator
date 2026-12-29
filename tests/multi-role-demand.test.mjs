import assert from 'node:assert/strict';
import {test} from 'node:test';
import data from '../public/data/catalog.json' with {type:'json'};
import {multiRoleDemand,rolePlanOptions} from '../src/multi-role-demand.ts';
import {CURRENT_MODEL} from '../src/equipment-comparison.ts';
const gearItems=new Map(data.items.map(x=>[x.id,x])),stages=new Map(data.stages.map(x=>[x.id,x]));
const cards=data.cards.filter(c=>[4678,4997,4430].includes(c.id));
const empty={off:'shield',extra:{},selected:{},locked:{}};
const a={id:'a',name:'A',rulesVersionId:CURRENT_MODEL,draft:{...empty,job:'guillotine_cross',selected:{'garment:0':'4678:0:6'},weaponPlans:{active:0,stored:[null,{...empty,selected:{'main:0':'4997:0:6','garment:0':'4430:0:6'}},null,null]},ascensionTargets:{defaultGoal:1,byCard:{}}}};
const b={id:'b',name:'B',rulesVersionId:CURRENT_MODEL,draft:{...empty,job:'mage',selected:{'garment:0':'4678:0:6'},ascensionTargets:{defaultGoal:1,byCard:{}}}};
const calc=(roles,selection,bag)=>multiRoleDemand(roles,selection,bag,cards,data.lapRules,gearItems,stages);
test('one selected plan per role shares card book once for two ascension requests, ignores unselected alternatives and stored shared card',()=>{
 const bag={'4678:0:6':6},before=structuredClone([a,b,bag]);
 const out=calc([a,b],{a:0,b:0},bag);
 assert.equal(out.currentGap,0);
 assert.equal(out.lines.find(x=>x.key==='4678:0:6').current,2);
 assert.equal(out.lines.find(x=>x.key==='4678:1').target,2);
 assert.equal(out.materials.missing.find(x=>x.key==='4678:0:6').count,4);
 assert.equal(out.materials.points,3000000);
 assert.equal(out.lines.some(x=>x.key.startsWith('4997:')),false);
 assert.deepEqual([a,b,bag],before);
 const alt=calc([a,b],{a:1,b:0},bag);
 assert.equal(alt.lines.find(x=>x.key==='4678:0:6').current,2,'shared garment is not variant-stored garment');
 assert.equal(alt.lines.find(x=>x.key==='4997:0:6').currentGap,1);
 assert.equal(alt.materials.missing.find(x=>x.key==='4997:0:6').count,5);
});
test('exact slot target replace/limited goals and two-hand hidden slots are not silently counted as current cards',()=>{
 const heavy=structuredClone(a);
 const plan=heavy.draft.weaponPlans.stored[1];plan.off='weapon';plan.gearLoadout={main:{itemId:1117,version:'normal:1',quality:2,refine:0,stars:0,affixes:[]}};
 plan.selected['off:weapon:0']='4997:0:6';delete plan.selected['main:0'];
 heavy.draft.ascensionTargets.bySlot={'garment:0':{cardId:4678,goal:'replace'}};
 const out=calc([heavy],{a:1},{'4678:0:6':1});
 assert.equal(out.roles[0].replacements,1);assert.equal(out.roles[0].current,1);
 assert.equal(out.roles[0].target,0);assert.equal(out.roles[0].hidden,1);
 assert.equal(out.lines.some(x=>x.key.startsWith('4997:')),false);
});
test('unconfigured alternative, unavailable version and invalid occupied socket fail closed',()=>{
 assert.equal(rolePlanOptions(a)[2].available,false);
 assert.throws(()=>calc([a],{a:2},{}),/無法核對/);
 assert.throws(()=>calc([{...a,rulesVersionId:'other'}],{a:0},{}),/無法核對/);
 assert.throws(()=>calc([{...a,draft:{...a.draft,selected:{'garment:0':'4430:0:6'}}}],{a:0},{}),/孔位無法核對/);
 assert.throws(()=>calc([a,a],{a:0},{}),/無法核對/);
 assert.throws(()=>calc([a],{},{}),/至少一個/);
});
test('only canonical physically possible inactive sockets can be ignored, without rejecting ordinary hidden settings',()=>{
 const withSelected=selected=>({...a,draft:{...a.draft,selected}});
 const hidden=calc([withSelected({'garment:3':'4678:0:6','off:weapon:5':'4997:0:6','main:7':'4997:0:6'})],{a:0},{});
 assert.equal(hidden.roles[0].hidden,3);
 assert.equal(hidden.roles[0].current,0);
 for(const selected of [{'unknown:0':'4678:0:6'},{'garment:4':'4678:0:6'},{'main:08':'4997:0:6'},{'garment:3':'4997:0:6'},{'garment:3':'999999:0:6'}]){
  assert.throws(()=>calc([withSelected(selected)],{a:0},{}),/孔位無法核對/);
 }
});
