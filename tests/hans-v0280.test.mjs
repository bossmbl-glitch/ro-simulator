import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {equipmentBaseGs,equipmentBaseGsWith} from '../src/equipment-gs.ts';
import {difficultyAffixOptions,gearAffixMultiplier,isOneHandedGear,isShieldGear,isTwoHandedGear,shieldBonus} from '../src/equipment-stats.ts';
const read=path=>JSON.parse(readFileSync(new URL(path,import.meta.url),'utf8'));
const catalog=read('../public/data/catalog.json');
const rules=read('../src/data/hans-shield-onehand.json');
const balance=read('../public/data/balance.json');
const item=id=>catalog.items.find(x=>x.id===id);
const CLASSES=['melee','ranged','magic'];

test('shield and one-hand parameters follow the client RO_SHB table (shield card ×1.3 since V0.28.1)',()=>{
  assert.deepEqual(rules.shield,{affixMultiplier:1.5,skillAffixMultiplier:1.5,cardMultiplier:1.3,gsMultiplier:1.11});
  assert.deepEqual(rules.oneHandWithShield,{affixMultiplier:1,skillAffixMultiplier:1,cardMultiplier:1.3,gsMultiplier:1.11});
  assert.deepEqual(rules.oneHandWithoutShield,{affixMultiplier:1.5,skillAffixMultiplier:1.5,cardMultiplier:1.3,gsMultiplier:1});
  assert.equal(rules.shieldCardSlots,5);
  assert.equal(rules.shieldFifthHolePrice,read('../src/data/hans-two-handed.json').holePrice[4]);
});

test('gear classes: shields, one-handed and two-handed weapons are disjoint',()=>{
  assert.equal(isShieldGear(item(2102)),true);
  assert.equal(isOneHandedGear(item(1202)),true);
  for(const id of [1117,1702,1901])assert.equal(isOneHandedGear(item(id)),false,String(id));
  assert.equal(shieldBonus(item(1702)),null);
  assert.equal(gearAffixMultiplier(item(1702)),2);
  assert.equal(gearAffixMultiplier(item(2102)),1.5);
  assert.equal(gearAffixMultiplier(item(1202),'shield'),1);
  assert.equal(gearAffixMultiplier(item(1202),'bare'),1.5);
  assert.equal(shieldBonus(item(1202),'shield').gsMultiplier,1.11);
});

test('shield and one-hand GS = max(pre-update, round(boosted×gk)) and never drops',()=>{
  const raidOpt={tier:9,raid:true,difficulty:3},extra={stat:'str',value:20};
  for(const [id,grip,k,gk] of [[2102,'shield',1.5,1.11],[1202,'shield',1,1.11],[1202,'bare',1.5,1]]){
    for(const [opt,ex] of [[{tier:5,raid:false},undefined],[raidOpt,extra]]){
      const final=equipmentBaseGs(item(id),opt,0,ex,grip),legacy=equipmentBaseGsWith(item(id),opt,0,ex,true,1),boosted=equipmentBaseGsWith(item(id),opt,0,ex,false,k);
      assert.ok(final&&legacy&&boosted,id+' '+grip);
      for(const cls of CLASSES){
        assert.equal(final.values[cls],Math.max(legacy.values[cls],Math.round(boosted.values[cls]*gk)),id+' '+grip+' '+cls);
        assert.ok(final.values[cls]>=legacy.values[cls]);
      }
    }
  }
  // 手算：短劍 #1202 T5 拿盾牌，更新前近戰 72 → round(72×1.11)=80；左手空著且無詞綴時 = 更新前
  assert.equal(equipmentBaseGsWith(item(1202),{tier:5,raid:false},0,undefined,true,1).values.melee,72);
  assert.equal(equipmentBaseGs(item(1202),{tier:5,raid:false},0,undefined,'shield').values.melee,80);
  const bare=equipmentBaseGs(item(1202),{tier:5,raid:false},0,undefined,'bare'),legacy=equipmentBaseGsWith(item(1202),{tier:5,raid:false},0,undefined,true,1);
  assert.deepEqual(bare.values,legacy.values);
});

test('difficulty affix table shows ×1.5 for shields and bare one-hand weapons',()=>{
  const opt={tier:9,raid:true,difficulty:3};
  const str=(id,grip)=>difficultyAffixOptions(item(id),opt,grip).find(x=>x.key==='str');
  const base=str(1202,'shield'),bare=str(1202,'bare'),shield=str(2102);
  assert.ok(base&&bare&&shield);
  assert.notEqual(bare.displayValue,base.displayValue);
  assert.equal(bare.displayValue,shield.displayValue);
  assert.equal(isTwoHandedGear(item(2102)),false);
});

test('V0.28.0 release entry and Chapter 4/5 drop links use the V0.28.0 soul snapshot',()=>{
  assert.ok(balance.releases.some(r=>r.version==='0.28.0'&&r.date==='2026-12-12'));
  const src=read('../docs/HANS_V0280_SOURCE.json');
  const links=catalog.items.flatMap(i=>i.sources.filter(s=>s.sourceType==='monsterDrop'&&s.evidence?.file===src.soul.file).map(s=>[s.monsterId,i.id,s.rawRate]));
  assert.equal(links.length,478);
  assert.equal(new Set(links.map(x=>x[0])).size,79);
  const has=(mob,id,rate)=>links.some(x=>x[0]===mob&&x[1]===id&&x[2]===rate);
  // 用戶端 UA：維斯佩爾（首領）改掉 #1158；越野鼠（小怪）改掉 #2279
  assert.ok(has('vesper',1158,100));
  assert.ok(has('venatu',2279,4));
  assert.ok(!has('vesper',2279,100));
});
