import assert from 'node:assert/strict';
import {test} from 'node:test';
import catalog from '../public/data/skills.json' with {type:'json'};
import {hansPreviewExplicitEvents as calc,HANS_PREVIEW_EXPLICIT_TARGET_LIMIT} from '../src/hans-preview-explicit-events.ts';
const input=(job,skill,mechanic,primaryHits,secondaryHits=[])=>({version:'hans-preview',job,skill,mechanic,targetCount:secondaryHits.length+1,primaryHits,secondaryHits});
test('朔月腳 main and each actual nearby target, never duplicate secondary on primary',()=>{
 const r=calc(catalog,input('star_emperor','new_moon_kick','landing-kick',1,[1,0,1]));
 assert.equal(r.owner,'star_gladiator');assert.equal(r.primaryBaseTotal,440);assert.equal(r.secondaryBaseTotal,440);assert.equal(r.allBaseTotal,880);
 assert.deepEqual(r.targets.map(t=>t.baseTotal),[440,220,0,220]);assert.equal(r.fullDamage,null);assert.equal(r.dps,null);
 assert.equal(calc(catalog,input('star_gladiator','new_moon_kick','landing-kick',0,[0])).allBaseTotal,0);
});
test('ordinary falcon and warg have explicit bounded hit counts and separate splash base',()=>{
 const r=calc(catalog,input('hunter','blitz_beat','falcon-dive',3,[3,1,0]));
 assert.equal(r.primaryBaseTotal,99);assert.equal(r.secondaryBaseTotal,92.4);assert.equal(r.allBaseTotal,191.4);
 assert.deepEqual(r.targets.map(t=>t.baseTotal),[99,69.3,23.1,0]);assert.equal(r.source.channel,'hans-preview');
 assert.equal(calc(catalog,input('ranger','blitz_beat','falcon-dive',0,[1])).allBaseTotal,23.1);
 const w=calc(catalog,input('ranger','warg_strike','warg-bite',2,[2,1]));
 assert.equal(w.primaryBaseTotal,336);assert.equal(w.secondaryBaseTotal,252);assert.equal(w.allBaseTotal,588);
 assert.deepEqual(w.targets.map(t=>t.basePerHit),[168,84,84]);
});
test('exactly one selected normal OR timed trap explosion, not both',()=>{
 let r=calc(catalog,input('hunter','claymore_trap','normal-trap',1,[1,1,0]));
 assert.equal(r.allBaseTotal,207);assert.deepEqual(r.targets.map(t=>t.basePerHit),[69,69,69,69]);
 r=calc(catalog,input('hunter','claymore_trap','timed-trap',1,[1,1,0]));
 assert.equal(r.allBaseTotal,621);assert.deepEqual(r.targets.map(t=>t.basePerHit),[207,207,207,207]);
 assert.equal(calc(catalog,input('hunter','claymore_trap','timed-trap',0,[])).allBaseTotal,0);
});
test('unknown jobs, wrong version/mechanic, missing or impossible counts never calculate',()=>{
 const good=input('hunter','blitz_beat','falcon-dive',2,[2]);
 for(const bad of [
  {...good,version:'jerry-current'}, {...good,job:'assassin'}, {...good,job:'archer'}, {...good,skill:'warg_strike'},
  {...good,mechanic:'death-dive'}, {...good,mechanic:'__proto__'}, {...good,primaryHits:4},
  {...good,primaryHits:-1},{...good,primaryHits:1.5},{...good,primaryHits:'2'},{...good,primaryHits:undefined},
  {...good,secondaryHits:undefined},{...good,secondaryHits:[4]},{...good,secondaryHits:new Array(1)},
  {...good,secondaryHits:[NaN]},{...good,targetCount:1},{...good,targetCount:0},
  {...good,targetCount:HANS_PREVIEW_EXPLICIT_TARGET_LIMIT+1,secondaryHits:Array(HANS_PREVIEW_EXPLICIT_TARGET_LIMIT).fill(0)},
  input('ranger','warg_strike','warg-bite',3,[]),input('hunter','claymore_trap','normal-trap',2,[]),
  input('star_gladiator','new_moon_kick','landing-kick',1,[2])
 ])assert.equal(calc(catalog,bad),null);
 assert.equal(calc({...catalog,source:{...catalog.source,sha256:'wrong'}},good),null);
});
