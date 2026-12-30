import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {releaseEquipmentRules,releaseT11Sources,releaseHell5AffixExample,releaseNeutralFallback,releaseStackCards,releaseStackExtraGs,releaseRoleStackPreview} from '../src/game-release-rules.ts';
const root='public/data/game-releases/',index=JSON.parse(readFileSync(root+'index.json'));
function bundle(v){const s=index.snapshots.find(s=>s.version===v);return JSON.parse(gunzipSync(readFileSync(root+s.packs.mechanics.file)));}
test('0.37 source coefficients distinct from ordinary difficulty, no unsupported affix or old version fallback',()=>{
 const old=bundle('0.28.35'),newer=bundle('0.37.0'),rows=releaseEquipmentRules('0.37.0',newer);
 assert.deepEqual(releaseEquipmentRules('0.28.35',old).map(r=>[r.name,r.whole,r.affix]),[['惡夢',1.05,.7],['地獄',1.07,1.1],['地獄Ⅱ',1.09,1.5],['地獄Ⅲ',1.11,1.9],['地獄Ⅳ',1.13,2.3]]);
 for(const [name,before,after] of [['地獄Ⅴ',1.36,1.65],['T11・地獄Ⅴ',1.64,1.94],['轉蛋 T11',1.96,2.44]]){
  const item=rows.find(r=>r.name===name);assert.equal(item.before,before);assert.equal(item.whole,after);assert.equal(item.affix,name==='地獄Ⅴ'?2.3:null);
 }
 const eg=releaseHell5AffixExample('0.37.0',newer);assert.equal(eg.rawPrimary,25);assert.equal(eg.displayPrimary,28);assert.ok(Math.abs(eg.displayCritPercent-28.589)<1e-9);
 assert.equal(releaseHell5AffixExample('0.28.35',newer),null);
 assert.equal(releaseNeutralFallback('0.28.35',old),null);
 assert.match(releaseNeutralFallback('0.37.0',newer),/無屬性傷害/);
 // Even with a later data bundle accidentally passed to an earlier version, special rules are ignored.
 assert.equal(releaseEquipmentRules('0.28.35',newer).some(r=>r.name==='地獄Ⅴ'),false);
 assert.equal(releaseNeutralFallback('0.28.35',newer),null);
});
test('0.38 stack examples use source table, partner gate, caps and no fallback',()=>{
 const v='0.38.0',data=bundle(v);
 assert.equal(releaseStackCards('0.37.0',bundle('0.37.0')).length,0);
 assert.equal(releaseStackCards('0.37.0',data).length,0);
 assert.equal(releaseStackCards(v,data).length,6);
 assert.deepEqual([4694,4700,4705,4706,4708].map(id=>releaseStackExtraGs(v,data,id,2,0,true).extraGs),[125,43,35,12,31]);
 assert.equal(releaseStackExtraGs(v,data,4708,5,0,false).extraGs,0);
 for(const card of releaseStackCards(v,data)){
  assert.equal(releaseStackExtraGs(v,data,card.id,1,100,true).extraGs,0);
  assert.equal(releaseStackExtraGs(v,data,card.id,99,100,true).extraGs,releaseStackExtraGs(v,data,card.id,card.max,100,true).extraGs);
  assert.equal(releaseStackExtraGs(v,data,card.id,99,100,true).capped,true);
 }
 assert.equal(releaseStackExtraGs('0.37.0',data,4699,12,100).status,'unknown');
 assert.equal(releaseStackExtraGs(v,data,9999,2,100).status,'unknown');
 assert.equal(releaseStackExtraGs(v,data,4699,2.5,100).status,'unknown');
});
test('鬼牌 exact public formula cap and overshoot, does not change damage or crit',()=>{
 const v='0.38.0',data=bundle(v);
 assert.deepEqual([0,30,80,90,100].map(rate=>releaseStackExtraGs(v,data,4699,9,rate).extraGs),[0,0,244,405,1115]);
 assert.equal(releaseStackExtraGs(v,data,4699,12,100).extraGs,1088);
 assert.equal(releaseStackExtraGs(v,data,4699,12,495).extraGs,1088);
 assert.equal(releaseStackExtraGs(v,data,4699,12,-1).status,'unknown');
});

test('readonly role preview counts only active exact ids, derives partner, blocks unresolved slots',()=>{
 const v='0.38.0',data=bundle(v);
 const ids=[4694,4694,4708,4708,4392,4699,4699];
 const r=releaseRoleStackPreview(v,data,ids,100);
 assert.equal(r.partner,true);
 assert.equal(r.rows.find(row=>row.id===4699).copies,2);
 assert.equal(r.totalExtraGs,125+31+18);
 const variant=releaseRoleStackPreview(v,data,[...ids,1004699],100);assert.equal(variant.rows.find(row=>row.id===4699).copies,2);assert.equal(variant.totalExtraGs,null);assert.deepEqual(variant.unresolvedVariants,[1004699]);
 assert.equal(releaseRoleStackPreview(v,data,[4708,4708],100).totalExtraGs,0);
 assert.equal(releaseRoleStackPreview(v,data,ids,100,true),null);
 assert.equal(releaseRoleStackPreview('0.37.0',data,ids,100),null);
});

test('H5 affix exact rounding/grip and separated T11 sources; no unsupported cost',()=>{
 const data=bundle('0.37.0');
 const values=[1,1.5,2].map(grip=>releaseHell5AffixExample('0.37.0',data,10,grip));
 assert.deepEqual(values.map(x=>x.displayPrimary),[28,42,56]);
 assert.equal(values[0].rawHp,126);
 assert.ok(Math.abs(values[0].displayHp-142.38)<1e-8);
 assert.equal(values[0].criticalDamage,null);
 assert.equal(releaseHell5AffixExample('0.37.0',data,11,1),null,'T11 Hell V needs distinct unverified affix rule');
 const rows=releaseT11Sources('0.37.0',data);
 assert.deepEqual(rows.map(r=>r.whole),[1.65,1.94,2.44,1.94,1.08]);
 assert.deepEqual(rows.map(r=>r.extraAffix),[2.3,null,1.3,2.7,1.3]);
 assert.deepEqual(rows.map(r=>r.chancePercent),[null,5,null,0.01,null]);
 assert.ok(rows.every(r=>r.materialAmount===null&&r.materialCost===null&&r.successPercent===null));
 assert.deepEqual(releaseT11Sources('0.34.0',data),[]);
 assert.deepEqual(releaseT11Sources('0.39.0',data),[]);
});
