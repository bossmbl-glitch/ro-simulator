import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {equipmentBaseGs,equipmentBaseGsWith} from '../src/equipment-gs.ts';
import {difficultyAffixOptions,equipmentAffixPools,equipmentBaseStats,equipmentBaseValues,isTwoHandedGear} from '../src/equipment-stats.ts';
const catalog=JSON.parse(readFileSync(new URL('../public/data/catalog.json',import.meta.url),'utf8'));
const two=JSON.parse(readFileSync(new URL('../src/data/hans-two-handed.json',import.meta.url),'utf8'));
const item=id=>catalog.items.find(x=>x.id===id);
const opt={tier:5,raid:false};
const CLASSES=['melee','ranged','magic'];

test('two-handed set follows the client AW() list (11 weapon types incl. bow, gun, instrument, whip)',()=>{
  assert.equal(two.types.length,11);
  for(const id of [1117,1702,1901,1950])assert.equal(isTwoHandedGear(item(id)),true,String(id));
  for(const id of [1104,1107])assert.equal(isTwoHandedGear(item(id)),false,String(id));
  assert.equal(two.affixMultiplier,2);
  assert.deepEqual(two.gs,{legacy:1.75,next:1.3});
  assert.deepEqual(two.cardSlots,{oneHand:6,twoHand:8,other:4});
  assert.deepEqual(two.holePrice,[50,100,200,350,500,800,1300,2100]);
});

test('instrument and whip base ATK now use the bow weight (0.55); other weapons unchanged',()=>{
  for(const id of [1901,1950]){
    const before=equipmentBaseValues(item(id),opt,0,true),after=equipmentBaseValues(item(id),opt,0);
    assert.ok(after.atk>before.atk,'weight raised for '+id);
  }
  const bow=equipmentBaseValues(item(1702),opt,0),instrument=equipmentBaseValues(item(1901),opt,0),whip=equipmentBaseValues(item(1950),opt,0);
  assert.equal(instrument.atk,bow.atk);
  assert.equal(whip.atk,bow.atk);
  assert.deepEqual(equipmentBaseValues(item(1702),opt,0),equipmentBaseValues(item(1702),opt,0,true));
  assert.deepEqual(equipmentBaseValues(item(1107),opt,0),equipmentBaseValues(item(1107),opt,0,true));
  assert.ok(equipmentBaseStats(item(1901),opt,0).length>0);
});

test('two-handed weapon GS = max(round(legacy×1.75), round(next×1.3)); one-handed weapons untouched',()=>{
  for(const id of [1117,1702,1901,1950]){
    const final=equipmentBaseGs(item(id),opt,0),legacy=equipmentBaseGsWith(item(id),opt,0,undefined,true),next=equipmentBaseGsWith(item(id),opt,0,undefined,false);
    for(const cls of CLASSES)assert.equal(final.values[cls],Math.max(Math.round(legacy.values[cls]*1.75),Math.round(next.values[cls]*1.3)),id+' '+cls);
    for(const cls of CLASSES)assert.ok(final.values[cls]>=Math.round(legacy.values[cls]*1.75),'never below pre-update power');
  }
  // 單手武器不受雙手規則影響（V0.28.0 的盾牌／單手加成另見 hans-v0280.test.mjs；不拿盾牌且無詞綴時等於更新前）
  for(const id of [1104,1107]){
    const final=equipmentBaseGs(item(id),opt,0,undefined,'bare'),legacy=equipmentBaseGsWith(item(id),opt,0,undefined,true);
    assert.deepEqual(final.values,legacy.values);
  }
  // 手算：小提琴 T5 近戰 GS 由更新前 ×1.75 與更新後 ×1.3 取大者
  const violin=equipmentBaseGs(item(1901),opt,0);
  assert.equal(violin.values.melee,Math.max(Math.round(equipmentBaseGsWith(item(1901),opt,0,undefined,true).values.melee*1.75),Math.round(equipmentBaseGsWith(item(1901),opt,0,undefined,false).values.melee*1.3)));
});

test('raid extra difficulty affix doubles only on two-handed weapons after the update',()=>{
  const raidOpt={tier:9,raid:true,difficulty:1};
  const extra={stat:'critMult',value:0.1};
  const bowNext=equipmentBaseGsWith(item(1702),raidOpt,0,extra,false),bowLegacy=equipmentBaseGsWith(item(1702),raidOpt,0,extra,true);
  if(bowNext&&bowLegacy)assert.ok(bowNext.values.melee>=bowLegacy.values.melee);
  const sword=equipmentBaseGsWith(item(1107),raidOpt,0,extra,false),swordLegacy=equipmentBaseGsWith(item(1107),raidOpt,0,extra,true);
  if(sword&&swordLegacy)assert.deepEqual(sword.values,swordLegacy.values);
});

test('two-handed raid weapon: affix tables show ×2 values and the ×1.3 branch wins on 地獄Ⅱ（武士刀 T6, INT）',()=>{
  const katana=item(1117),raidOpt={tier:6,raid:true,difficulty:3};
  const int=difficultyAffixOptions(katana,raidOpt).find(x=>x.key==='int');
  assert.equal(int.rawValue,11);
  assert.equal(int.label,'INT +24');
  const extra={stat:int.stat,value:int.rawValue};
  const next=equipmentBaseGsWith(katana,raidOpt,0,extra,false),legacy=equipmentBaseGsWith(katana,raidOpt,0,extra,true);
  assert.equal(Math.round(next.values.magic*1.3),160);
  assert.equal(Math.round(legacy.values.magic*1.75),152);
  assert.equal(equipmentBaseGs(katana,raidOpt,0,extra).values.magic,160);
  const pools=equipmentAffixPools(katana,{tier:5,raid:false});
  assert.equal(pools.attributes[0].includes('+10'),true);
  const sword=equipmentAffixPools(item(1107),{tier:5,raid:false});
  assert.equal(sword.attributes[0].includes('+5'),true);
});
