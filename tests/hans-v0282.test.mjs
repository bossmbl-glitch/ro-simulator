import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {MERGE_REDUCED_STAGE_PATTERN,mergeThresholdFor,mergeThresholds,mergedUnitHp} from '../src/monster-merge.ts';
import {THORNS,thornsBossForStage,thornsStageNote} from '../src/thorns-bosses.ts';

const read=path=>JSON.parse(readFileSync(new URL(path,import.meta.url),'utf8'));
const audit=read('../docs/HANS_SOURCE_AUDIT.json');
let snapshot=audit.mechanicsLatest;
while(snapshot && snapshot.version!=='0.28.2') snapshot=snapshot.previous;
const balance=read('../public/data/balance.json');
const skills=read('../public/data/skills.json');
const catalog=read('../public/data/catalog.json');
const shieldRules=read('../src/data/hans-shield-onehand.json');
const v0282=read('../src/data/hans-v0282.json');
const updates=read('../src/data/wiki-updates.json');
const mainSrc=readFileSync(new URL('../src/main.tsx',import.meta.url),'utf8');

test('V0.28.2 source audit hashes and previous chain stay intact',()=>{
  assert.equal(snapshot.version,'0.28.2');
  assert.equal(snapshot.date,'2026-12-13');
  assert.equal(snapshot.main.file,'main-BNOcv2PN.hz23428f3c.js');
  assert.equal(snapshot.main.sha256,'59f4df215a996a2f35a8a129a95f2337bca8f1f7d6b3da93417bc4260636b3f0');
  assert.equal(snapshot.soul.file,'soul_linker-DllBVIRO.hz13118159.js');
  assert.equal(snapshot.soul.sha256,'6f2d3f84ef2cd3637e397ad2f70058815b4295595b46f2c2bc2ac5f2b5a19446');
  assert.equal(snapshot.manifest.sha256,'1948040314920409ca74d7b501dc0751e786f1d76f9730025616f8c5aa937f5e');
  assert.equal(snapshot.previous.version,'0.28.0');
  assert.equal(audit.skillHistory.find(s=>s.version==='0.28.2').sha256,snapshot.soul.sha256);
});

test('V0.28.1 shield card multiplier and V0.28.2 puncher / stat cap data match client',()=>{
  assert.equal(shieldRules.version,'0.28.1');
  assert.equal(shieldRules.shield.cardMultiplier,1.3);
  assert.equal(shieldRules.shieldCardMultiplierBefore,1.5);
  assert.equal(v0282.holePunch.itemId,7541);
  assert.equal(v0282.holePunch.perHole,1);
  assert.equal(v0282.holePunch.medalPrice,500);
  assert.equal(v0282.holePunch.weeklyLimited,false);
  assert.deepEqual(v0282.holePunch.perPurchase,[1,99]);
  assert.equal(v0282.holePunch.tradable,true);
  assert.equal(v0282.holePunch.auction,true);
  assert.equal(v0282.holePunch.vending,true);
  assert.equal(v0282.holePunch.guildStorage,false);
  assert.deepEqual(v0282.holePunch.maxSlots,{other:4,shield:5,oneHand:6,twoHand:8});
  assert.equal(v0282.statCap.before,150);
  assert.equal(v0282.statCap.after,300);
  assert.deepEqual(v0282.statCap.agiCooldownCut,[{agi:99,percent:40},{agi:150,percent:50},{agi:300,percent:67}]);
});

test('V0.28.2 monster merge covers Chapter 4 and Chapter 5 (incl. festival and Hero) with floor HP',()=>{
  assert.deepEqual(mergeThresholds.chapter5,{normal:v0282.monsterMerge.normal,perf:v0282.monsterMerge.perf});
  assert.equal(MERGE_REDUCED_STAGE_PATTERN.source,v0282.monsterMerge.pattern);
  for(const id of ['c4_juperos','c4f_dongzhi','c4h1_kiel','c5_sograt','c5f_frost','c5h2_rift']){
    assert.ok(MERGE_REDUCED_STAGE_PATTERN.test(id),id);
    assert.deepEqual(mergeThresholdFor(id),{normal:120,perf:80},id);
  }
  for(const id of ['c1_prontera','c2_payon','c3_thanatos','c5h0_sograt','c5h10_sograt']){
    assert.ok(!MERGE_REDUCED_STAGE_PATTERN.test(id),id);
    assert.deepEqual(mergeThresholdFor(id),{normal:300,perf:150},id);
  }
  assert.equal(mergedUnitHp(100,1,101,1),100);
  assert.equal(mergedUnitHp(100,2,107,1),102);
  assert.equal(mergedUnitHp(1,1,1,2),1);
  assert.throws(()=>mergedUnitHp(0,1,0,1),RangeError);
  assert.throws(()=>mergedUnitHp(100,0,100,1),RangeError);
});

test('V0.28.2 thorns mini-bosses match catalog stage names and hero stages',()=>{
  assert.equal(THORNS.damage,50);
  assert.equal(THORNS.trueDamage,true);
  assert.equal(THORNS.lethal,true);
  assert.equal(THORNS.cooldownSeconds,0.2);
  assert.equal(THORNS.spawnAt,'7:00');
  assert.deepEqual(THORNS.excludedModes,['無盡','故事','PvP']);
  assert.deepEqual(THORNS.bosses.map(b=>b.monsterId),['aliot_guardian','sandman_colossus']);
  assert.deepEqual(THORNS.bosses.map(b=>b.name),['愛麗俄守衛','泥人巨像']);
  assert.deepEqual(THORNS.bosses.flatMap(b=>b.heroStageIds),['c4h1_kiel','c4h2_kiel','c4h3_kiel','c5h1_sograt','c5h2_sograt','c5h3_sograt']);
  for(const b of THORNS.bosses){
    const stage=catalog.stages.find(s=>s.id===b.stageId);
    assert.ok(stage,b.stageId);
    assert.equal(b.stageName,stage.name);
    assert.equal(thornsBossForStage(b.stageId)?.monsterId,b.monsterId);
    assert.ok(thornsStageNote(b.stageId)?.includes('50'));
    for(const hid of b.heroStageIds){
      assert.equal(thornsBossForStage(hid)?.monsterId,b.monsterId);
      assert.ok(thornsStageNote(hid)?.includes('英雄模式同樣'));
    }
  }
  assert.equal(thornsStageNote('c4_juperos'),undefined);
  assert.equal(thornsStageNote('c5_rift'),undefined);
});

test('V0.28.2 balance releases, kunai_splash description, event anchors, and wiki updates are aligned',()=>{
  assert.equal(balance.releases.find(r=>r.version==='0.28.2').version,'0.28.2');
  assert.equal(balance.releases.find(r=>r.version==='0.28.1').version,'0.28.1');
  assert.equal(balance.releases.find(r=>r.version==='0.28.2').date,'2026-12-13');
  const ks=skills.skills.find(s=>s.id==='kunai_splash');
  assert.equal(ks?.description,'向八個方向射出 16 把苦無（每個方向 2 把），每把都會貫穿一個敵人。');
  const update=updates.find(u=>u.date==='2026-12-13');
  assert.equal(update.date,'2026-12-13');
  assert.ok(update.items.some(i=>i.text.includes('打孔器')));
  assert.ok(update.items.some(i=>i.text.includes('×1.3')));
  const anchorList=mainSrc.match(/const EVENT_ANCHORS=\[([^\]]+)\]/)?.[1]||'';
  assert.ok(anchorList.includes("'#v0282'"),'EVENT_ANCHORS must register #v0282');
});
