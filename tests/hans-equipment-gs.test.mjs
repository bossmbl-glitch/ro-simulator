import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {petEffectText} from '../src/pets.ts';
import {equipmentBaseGs,equipmentBaseGsWith} from '../src/equipment-gs.ts';
import {evaluateLoadoutGear,loadoutGearScores,updateGearPanelGs} from '../src/loadout-equipment.ts';
import {equipmentBaseStats,unscaleEquipmentAffixValue} from '../src/equipment-stats.ts';
const catalog=JSON.parse(readFileSync(new URL('../public/data/catalog.json',import.meta.url),'utf8'));
const item=id=>catalog.items.find(x=>x.id===id);
test('base GS follows tier and quality, magic weights differ',()=>{
 const t3=equipmentBaseGs(item(1107),{tier:3,raid:false},0),t3e=equipmentBaseGs(item(1107),{tier:3,raid:false},4),t5=equipmentBaseGs(item(1107),{tier:5,raid:false},0);
 assert.ok(t3e.values.melee>t3.values.melee&&t5.values.melee>t3.values.melee);
 assert.ok(t3.values.melee>t3.values.magic);
 assert.equal(t3.partial,false);
});
test('starter gear has no flat or base score; stats text unchanged',()=>{
 assert.equal(equipmentBaseGs(item(1101),{tier:1,raid:false},0).values.melee,0);
 assert.deepEqual(equipmentBaseStats(item(1107),{tier:3,raid:false},0).length>0,true);
});
test('equipment and pet haste use point units',()=>{
 const book=item(1553);
 assert.ok(book.bonuses.includes('詠唱速度 +5'));
 const bookGs=equipmentBaseGs(book,{tier:3,raid:false},0);
 assert.equal(bookGs.partial,false);
 assert.ok(bookGs.values.magic<200,'Point-unit bonuses must stay scaled by 1/100');
 assert.equal(petEffectText({stat:'haste',value:0.03},1),'急速 +3');
 assert.equal(petEffectText({stat:'castHaste',value:0.05},1),'詠唱速度 +5');
});

test('manual equipment GS keeps the base at zero upgrades and counts known affixes',()=>{
 const weapon=item(1107), version={tier:3,raid:false};
 const base=equipmentBaseGs(weapon,version);
 const preview=(multiplier,affixes=[])=>equipmentBaseGs(weapon,version,0,undefined,'shield',{multiplier,affixes});
 assert.deepEqual(preview(1),base);
 assert.ok(preview(1.5).values.melee>base.values.melee);
 const withStrength=preview(1.5,['STR +8']);
 assert.ok(withStrength.values.melee>preview(1.5).values.melee);
 assert.deepEqual(preview(1.5,['STR +8','STR +1..2','效果待確認']),{...withStrength,partial:true});
});

test('loadout GS combines installed cards and grip modifiers before rounding',()=>{
 const stages=new Map(catalog.stages.map(stage=>[stage.id,stage]));
 const settings={quality:0,refine:0,stars:0,affixes:[],version:'normal:5'};
 const option={tier:5,raid:false};
 const rawCards=137;
 for (const [id,grip,k,ck,gk] of [[1117,'bare',2,1.75,1.3],[1202,'shield',1,1.3,1.11],
  [2102,'shield',1.5,1.3,1.11],[1202,'bare',1.5,1.3,1],[1202,'dual',1,1,1]]) {
  const gear=item(id);
  const result=evaluateLoadoutGear(gear,{...settings,itemId:id},stages,'melee',grip);
  assert.ok(result.version,String(id));
  const old=equipmentBaseGsWith(gear,option,0,undefined,true,1).values.melee;
  const next=equipmentBaseGsWith(gear,option,0,undefined,false,k).values.melee;
  const expected=id===1117 ? Math.max(Math.round((old+rawCards)*1.75),Math.round(next*gk+rawCards*ck)) :
   Math.max(old+rawCards,Math.round((next+rawCards*ck)*gk));
  const scores=loadoutGearScores(result,undefined,rawCards);
  assert.equal(scores.final,expected,String(id)+' '+grip);
  assert.equal(scores.gear+scores.cards,expected);
 }
 const shielded=evaluateLoadoutGear(item(1202),{...settings,itemId:1202},stages,'melee','shield');
 const bare=evaluateLoadoutGear(item(1202),{...settings,itemId:1202},stages,'melee','bare');
 const manual=updateGearPanelGs(undefined,'final',400,137,shielded);
 assert.equal(loadoutGearScores(shielded,manual,137).final,400);
 assert.equal(loadoutGearScores(bare,manual,137).final,loadoutGearScores(bare,undefined,137).final);
});

test('Jerry Feather Beret separates base, upgrade and card GS with the displayed rounding',()=>{
 const gear={itemId:5170,version:'raid:10:5',quality:4,refine:4,stars:8,
  affixes:['AGI +11','STR +51','暴擊率 +11.3%','閃避 +11.3%']};
 const stages=new Map(catalog.stages.map(stage=>[stage.id,stage]));
 const {multiplier}=evaluateLoadoutGear(item(5170),gear,stages,'melee','bare');
 const affixes=[
  ['agi','AGI',19,''],['str','STR',87,''],['crit','暴擊率',19.4,'%'],['flee','閃避',19.4,'%'],
 ].map(([key,name,value,unit])=>name+' +'+unscaleEquipmentAffixValue(key,value,multiplier)+unit);
 assert.equal(affixes[1],'STR +51');
 const result=evaluateLoadoutGear(item(5170),{...gear,affixes},stages,'melee','bare');
 assert.ok(result.effects.includes('DEF +42.6'));
 assert.ok(result.effects.includes('STR +87'));
 assert.deepEqual(loadoutGearScores(result,undefined,1071),{base:377,cards:1071,upgrade:221,final:1669,gear:598});

 const separated=affixes.flatMap(line=>line.startsWith('STR ')?
  ['ordinary|STR +11.3','difficulty|STR +28.4','seal|STR +11.3'] : [line]);
 const detailed=evaluateLoadoutGear(item(5170),{...gear,affixes:separated},stages,'melee','bare');
 assert.deepEqual(loadoutGearScores(detailed,undefined,1071),loadoutGearScores(result,undefined,1071));
 const sealDisabled=evaluateLoadoutGear(item(5170),{...gear,affixes:separated,disabledAffixSources:['seal']},stages,'melee','bare');
 const withoutSeal=evaluateLoadoutGear(item(5170),{...gear,affixes:separated.filter(line=>!line.startsWith('seal|'))},stages,'melee','bare');
 assert.deepEqual(sealDisabled,withoutSeal);

 const recorded={base:377,panelCardGs:1071,final:1669,cardGs:999};
 const updated=loadoutGearScores(result,recorded,1009);
 assert.deepEqual(updated,{base:377,cards:1081,upgrade:221,final:1679,gear:598});
 const edited=updateGearPanelGs(recorded,'base',378,1009);
 assert.deepEqual(loadoutGearScores(result,edited,1009),{base:378,cards:1081,upgrade:220,final:1679,gear:598});
});
