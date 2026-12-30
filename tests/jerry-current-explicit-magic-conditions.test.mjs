import assert from 'node:assert/strict';
import {test} from 'node:test';
import catalog from '../public/data/skills.json' with {type:'json'};
import {jerryCurrentExplicitMagicConditions as get,jerryCurrentMagicConditionOptions as options} from '../src/jerry-current-explicit-magic-conditions.ts';

test('legacy Soul Explosion explicit 0–10 souls and main/nearby single unit, not later version value',()=>{
 const r=(souls,target)=>get(catalog,'soul_reaper','soul_explosion',{souls,target});
 for(let n=0;n<=10;n++){
  const main=r(n,'primary'),near=r(n,'nearby');
  assert.equal(main.base,30+7*n);assert.equal(main.conditionalBase,main.base);
  assert.equal(near.base,main.base);assert.equal(near.conditionalBase,main.base/2);
  assert.deepEqual(near.factors,[{key:'target',multiplier:.5}]);
  assert.equal(near.descriptor.base,near.conditionalBase);assert.equal(near.descriptor.kind,'magic');
  assert.equal(main.dps,null);
 }
 assert.equal(r(0,'primary').conditionalBase,30);
 assert.equal(r(10,'primary').conditionalBase,100);
 assert.equal(r(10,'nearby').conditionalBase,50);
 for(const n of [11,-1,1.5,'4',null,undefined,NaN])assert.equal(r(n,'primary'),null);
 assert.equal(r(3,undefined),null);
 assert.equal(r(3,'unknown'),null);
});
test('exact condition multipliers on isolated old bases, never assumed or applied twice',()=>{
 const g=(job,id,input)=>get(catalog,job,id,input);
 assert.equal(g('warlock','jack_frost',{frozen:false}).conditionalBase,43);
 assert.equal(g('warlock','jack_frost',{frozen:true}).conditionalBase,86);
 assert.equal(g('warlock','jack_frost',{}),null);
 assert.equal(g('soul_reaper','espa',{cursed:true}).conditionalBase,260);
 assert.equal(g('arch_bishop','adoramus',{undead:true}).conditionalBase,148);
 assert.equal(g('arch_bishop','magnus_exorcismus',{undead:true}).conditionalBase,140);
 assert.equal(g('arch_bishop','judex',{target:'nearby',undead:true}).conditionalBase,75);
 assert.equal(g('arch_bishop','judex',{target:'nearby',undead:false}).conditionalBase,37.5);
 assert.equal(g('arch_bishop','judex',{target:'primary',undead:true}).conditionalBase,150);
 assert.equal(g('warlock','summon_spheres',{orbEvent:'launch'}).conditionalBase,69);
 assert.equal(g('warlock','summon_spheres',{orbEvent:'contact'}).conditionalBase,46);
 assert.equal(g('warlock','jack_frost',{frozen:true,cursed:false}),null);
 assert.equal(g('acolyte','signum_crucis',{undead:true}),null,'mark condition is not direct damage');
});
test('known condition cannot backfill an unknown/hybrid/healing base',()=>{
 for(const [job,id,ctx,factor] of [['soul_reaper','curse_explosion',{cursed:true},1.6],['mage','soul_strike',{undead:true},2],['priest','heal',{undead:true},2],['priest','ruwach',{undead:true},2],['arch_bishop','highness_heal',{undead:true},2]]){
  const r=get(catalog,job,id,ctx);assert.ok(r);assert.equal(r.factors[0].multiplier,factor);
  assert.equal(r.base,null);assert.equal(r.conditionalBase,null);assert.equal(r.descriptor,null);assert.equal(r.dps,null);
 }
});
test('reject source/version/description and ancestry mismatches; never borrow another job skill',()=>{
 assert.deepEqual(options(catalog,'soul_reaper','soul_explosion').fields,['souls','target']);
 assert.equal(options(catalog,'soul_linker','soul_explosion'),null);
 assert.equal(get(catalog,'warlock','holy_light',{undead:true}),null);
 const wrongVersion={...catalog,source:{...catalog.source,version:'new'}};
 assert.equal(get(wrongVersion,'warlock','jack_frost',{frozen:true}),null);
 const wrongSha={...catalog,source:{...catalog.source,sha256:'other'}};
 assert.equal(get(wrongSha,'warlock','jack_frost',{frozen:true}),null);
 const wrongDesc={...catalog,skills:catalog.skills.map(s=>s.id==='jack_frost'?{...s,description:'changed'}:s)};
 assert.equal(get(wrongDesc,'warlock','jack_frost',{frozen:true}),null);
});
