import {test} from 'node:test';import assert from 'node:assert/strict';
import {scheduleExactOldMelee as run,OLD_MELEE_SOURCE as s,exactOldMeleeDefinition as def} from '../src/exact-old-melee-scheduler.ts';
const base={version:'0.28.31',mainSha:s.mainSha,soulSha:s.soulSha,job:'assassin',skill:'sonic_blow',level:1,mode:'expedition',duration:1,timing:{hastePct:0,skillCooldownHastePct:0,buffHastePct:0,endlessMultiplier:1,firstReadySeconds:.4},panel:{meleeAtk:0,damageBonus:0,skillBonusPct:0,areaSkillDmgPct:0},targets:[{id:'a',category:'normal',undead:false,primary:true}],casts:[{cast:1,released:true,anchorId:'a'}],receipts:[],scenario:'unmodified-direct-midpoint',cb:1,advanced:false};
const h=(slot,targetId='a',patch={})=>({cast:1,slot,targetId,outcome:'hit',conditionMultiplier:1,...patch});
test('sonic, chain combo, pierce: native segment counts, explicit misses and unknown',()=>{
 for(const [job,skill,n,gap] of [['assassin','sonic_blow',8,.045],['monk','chain_combo',4,.07],['knight','pierce',3,.09]]){
 const r=run({...base,job,skill,receipts:Array.from({length:n},(_,k)=>h(k+1))});assert.equal(r.ledger.length,n);assert.ok(Math.abs(r.ledger.at(-1).time-(.4+gap*(n-1)))<1e-9);assert.equal(r.aggregate.actualGameDps,null);assert.equal(r.aggregate.allDamage,r.ledger[0].damage*n);}
 const m=run({...base,receipts:[h(1),h(2,'a',{outcome:'miss'})]});assert.equal(m.aggregate.allDamage,null);assert.equal(m.ledger[1].damage,0);assert.equal(m.aggregate.unknownEvents,6);
});
test('fan knife independent waves, grimtooth one hit per observed target; no inferred overlap',()=>{
 const targets=[...base.targets,{id:'b',category:'normal',undead:false,primary:false}];
 const a=run({...base,job:'guillotine_cross',skill:'fan_of_knives',casts:[{cast:1,released:true}],targets,receipts:[h(1),h(1,'b'),h(2),h(2,'b',{outcome:'miss'})]});
 assert.equal(a.ledger.length,4);assert.equal(a.aggregate.unknownEvents,0);assert.equal(a.ledger[2].time,.7);assert.equal(a.ledger[3].damage,0);
 const g=run({...base,skill:'grimtooth',targets,casts:[{cast:1,released:true}],receipts:[h(1)]});assert.equal(g.aggregate.unknownEvents,1);assert.equal(g.aggregate.allDamage,null);
});
test('cross ripper needs explicit distinct blade targets and stacks, same-time splash independent',()=>{
 const targets=[...base.targets,{id:'b',category:'normal',undead:false,primary:false}];
 const i={...base,job:'guillotine_cross',skill:'cross_ripper_slasher',targets,casts:[{cast:1,released:true,bladeAnchors:['a','b'],rollingStacks:5}],receipts:[h(1),h(1,'b'),h(2),h(2,'b')]};
 const r=run(i);assert.equal(r.ledger.length,4);assert.equal(r.stackTransitions[0].consumed,5);assert.equal(r.stackTransitions[0].stacksAfter,0);
 assert.ok(r.ledger.every(e=>Math.abs(e.time-.58)<1e-8));assert.equal(r.ledger[0].nativeMultiplier,1.6);assert.equal(r.ledger[1].nativeMultiplier,.96);
 assert.equal(run({...i,casts:[{cast:1,released:true,bladeAnchors:['a','a'],rollingStacks:5}]}),null);
 assert.equal(run({...i,casts:[{cast:1,released:true,bladeAnchors:['a','b']}]}),null);
 assert.equal(run({...i,receipts:[h(3)]}),null);
});
test('version, ancestry, timing, duplicate receipt and unconfirmed cast fences',()=>{
 for(const p of [{version:'jerry-current'},{mainSha:'bad'},{soulSha:'bad'},{level:2},{job:'ranger'},{receipts:[h(1),h(1)]},{receipts:[h(1,'a',{time:1})]}])assert.equal(run({...base,...p}),null);
 const a=run({...base,duration:8,receipts:[h(1)]});assert.ok(a.ledger.some(e=>e.status==='unconfirmed-cast'));assert.equal(a.aggregate.allDamage,null);
 assert.equal(def('bowling_bash'),null);assert.equal(def('hundred_spear').splash,.5);
});
test('first-rank registration scale and cooldown are normalized without multiplying native pulse count twice',()=>{
 for(const [job,skill,raw,rawCd,registeredCd,slots] of [
 ['swordsman','bash',200,.9,5,1],['swordsman','magnum',36.4,4,10,1],
 ['swordsman','sword_dance',14*Math.sqrt(3),9,13,3],['thief','fan_of_knives',32,5,9,2]]){
 const expected=raw*Math.min(1.5,Math.sqrt(registeredCd/rawCd));
 const q=def(skill);assert.ok(Math.abs(q.base-expected)<1e-9);assert.equal(q.cd,registeredCd);assert.equal(q.slots,slots);
 const a=run({...base,job,skill,duration:registeredCd+.4,casts:[{cast:1,released:true,...(q.contact==='single'?{anchorId:'a'}:{})}],receipts:Array.from({length:slots},(_,i)=>h(i+1))});
 assert.equal(a.nominalCasts.length,2);assert.equal(a.nominalCasts[1].release,registeredCd+.4);
 assert.equal(a.ledger.filter(e=>e.cast===1).length,slots);
 assert.equal(a.ledger.filter(e=>e.cast===1&&e.damage!==null).length,slots);
 }
});
test('explicit Ce registrations retain original baseline per native hit and segment count',()=>{
 for(const [skill,base,cd,slots] of [
 ['pierce',68,4.5,3],['sonic_blow',37,7,8],['grimtooth',80,2.41,1],
 ['cross_ripper_slasher',71,7,4],['cross_impact',54,9,7],['hundred_spear',76,7,5],['chain_combo',33,1.81,4]]){
 const q=def(skill);assert.equal(q.base,base);assert.equal(q.cd,cd);assert.equal(q.slots,slots);
 }
});
