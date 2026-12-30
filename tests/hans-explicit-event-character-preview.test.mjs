import assert from 'node:assert/strict';
import {test} from 'node:test';
import fs from 'node:fs';
import catalog from '../public/data/skills.json' with {type:'json'};
import {hansExplicitMechanics,hansExplicitEventInput as input,hansExplicitCharacterPreview as calc} from '../src/hans-explicit-event-character-preview.ts';
const context={panel:{meleeAtk:0,rangedAtk:0,matk:0,damageBonus:0,critMult:1,haste:0},mode:'expedition',boss:false};
const close=(a,b)=>assert.ok(Math.abs(a-b)<1e-8,[a,b].join(' != '));
test('all counts and mechanic require explicit selections; 0 does not imply a missing count',()=>{
 assert.equal(input('hunter','blitz_beat','',2,['1','2']),null);
 for(const hits of [['','1'],['0',''],['1'],['1','1','0'],['0','4'],['0',' 1'],['0',1],new Array(2)])assert.equal(input('hunter','blitz_beat','falcon-dive',2,hits),null);
 assert.equal(input('hunter','claymore_trap','timed-trap',1,['2']),null);
 assert.deepEqual(input('hunter','blitz_beat','falcon-dive',2,['0','1']).secondaryHits,[1]);
 assert.equal(hansExplicitMechanics('tiger_cannon').length,0);
});
test('existing estimator drives actual profession ordinary-hit preview, exact adjacent ratios',()=>{
 let r=calc(catalog,input('hunter','blitz_beat','falcon-dive',3,['3','2','0']),context);
 // Hunter is second-rank: attackPower(0,2) = 1.5, so use 52.14 * 1.5.
 close(r.character.normalPrimaryHit,52.14*1.5);
 close(r.character.normalSecondaryHit,52.14*1.5*23.1/33);
 close(r.character.primaryTotal,52.14*1.5*3);
 close(r.character.secondaryTotal,52.14*1.5*23.1/33*2);
 close(r.character.allTotal,r.character.primaryTotal+r.character.secondaryTotal);
 assert.equal(r.character.dps,null);
 const ranger=calc(catalog,input('ranger','blitz_beat','falcon-dive',2,['1','1']),context);
 close(ranger.character.normalPrimaryHit,40.26*1.5);
 const allMiss=calc(catalog,input('hunter','blitz_beat','falcon-dive',2,['0','0']),context);
 assert.equal(allMiss.character.allTotal,0);
});
test('missing role branch or unverified target context returns base-only with explanation',()=>{
 let r=calc(catalog,input('hunter','claymore_trap','timed-trap',2,['1','1']),context);
 assert.equal(r.character,null);assert.equal(r.base.allBaseTotal,414);
 assert.match(r.reason,/此觸發分支/);
 r=calc(catalog,input('star_emperor','new_moon_kick','landing-kick',2,['1','1']),context);
 assert.equal(r.character,null);assert.equal(r.base.allBaseTotal,660);
 const normal=input('hunter','claymore_trap','normal-trap',2,['1','1']);
 for(const patch of [{mode:'raid'},{boss:true},{signatureSelected:true}]){
  r=calc(catalog,normal,{...context,...patch});assert.equal(r.character,null);assert.equal(r.base.allBaseTotal,138);assert.ok(r.reason);
 }
 assert.equal(calc(catalog,{...normal,version:'jerry-current'},context),null);
});
test('component retains blank defaults, explicit zero option, selected branch resets counts, version gate',()=>{
 const s=fs.readFileSync(new URL('../src/HansExplicitEventPreview.tsx',import.meta.url),'utf8');
 assert.match(s,/version!=='hans-preview'/);
 assert.match(s,/Array<string>\(targetCount\)\.fill\(''\)/);
 assert.match(s,/useState\(''\)/);
 assert.match(s,/setMechanic\(e.target.value\);setHits\(emptyHits\(targetCount\)\)/);
 assert.match(s,/Array\.from\(\{length:selected\.maxHits\+1\}/);
 assert.match(s,/沒有命中請選 0 次/);
});
