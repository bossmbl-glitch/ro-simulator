import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {equipmentBaseStats,fixedEquipmentEffects,equipmentAffixPools,equipmentSearchEffects,gearRecord} from '../src/equipment-stats.ts';
import {equipmentTier,equipmentTierOptions,equipmentMatchesTier,parseTierFilter} from '../src/tier.ts';
import {attributeMatches} from '../src/search.ts';
import {activeLoadoutGearSets,evaluateLoadoutGear,loadoutAffixOptions,resolveLoadoutAffix,totalGearMetrics} from '../src/loadout-equipment.ts';
const catalog=JSON.parse(readFileSync(new URL('../public/data/catalog.json',import.meta.url),'utf8'));
const projection=JSON.parse(readFileSync(new URL('../src/data/hans-equipment-rules.json',import.meta.url),'utf8'));
const stages=new Map(catalog.stages.map(s=>[s.id,s]));
const item=id=>catalog.items.find(x=>x.id===id);
const normal=tier=>({tier,raid:false});
test('primary seal values follow the selected attribute and displayed gear tier',()=>{
 const itemAtT8=item(2426);
 const t8=loadoutAffixOptions(itemAtT8,normal(8),'shield');
 assert.equal(resolveLoadoutAffix('seal|@str',t8).text,'STR +8');
 assert.equal(resolveLoadoutAffix('seal|@vit',t8).text,'VIT +8');

 const cap=item(5170);
 const t10=loadoutAffixOptions(cap,{tier:10,raid:true,difficulty:5},'shield');
 assert.equal(resolveLoadoutAffix('seal|@str',t10).text,'STR +10');
 assert.equal(resolveLoadoutAffix('seal|@dex',t10).text,'DEX +10');
 const gear={itemId:5170,version:'raid:10:5',quality:4,refine:0,stars:4,affixes:['seal|@dex']};
 const evaluate=value=>totalGearMetrics([evaluateLoadoutGear(cap,value,stages,'melee','shield').effects]);
 assert.equal(evaluate(gear).get('dex'),12);
 assert.equal(evaluate({...gear,disabledAffixSources:['seal']}).get('dex'),undefined);
});
test('attack seals use the displayed tier while preserving their units and item eligibility',()=>{
 const cap=item(5170);
 const t10=loadoutAffixOptions(cap,{tier:10,raid:true,difficulty:5},'shield');
 assert.deepEqual(['crit','cd','area','pierce'].map(key=>resolveLoadoutAffix('seal|@'+key,t10).text),
  ['暴擊率 +10%','急速 +10','範圍 +10%',undefined]);
 assert.equal(resolveLoadoutAffix('seal|@pierce',loadoutAffixOptions(item(2354),normal(9),'shield')).text,'穿透率 +9%');
 assert.equal(resolveLoadoutAffix('seal|@crit',loadoutAffixOptions(cap,normal(11),'shield')).text,'暴擊率 +11%');
 const gear={itemId:5170,version:'raid:10:5',quality:4,refine:0,stars:4,affixes:['seal|@cd']};
 const evaluate=value=>totalGearMetrics([evaluateLoadoutGear(cap,value,stages,'melee','shield').effects]);
 assert.equal(evaluate(gear).get('haste'),12.16);
 assert.equal(evaluate({...gear,disabledAffixSources:['seal']}).get('haste'),undefined);
});
test('a measured stat is used for the equipped item and disappears with the item',()=>{
 const shoe=item(2426);
 const gear={itemId:shoe.id,version:'normal:8',quality:4,refine:0,stars:0,affixes:['STR +3'],
  panelVit:15,panelStats:{def:30.3,str:0}};
 const {effects}=evaluateLoadoutGear(shoe,gear,stages,'melee','shield');
 const metrics=totalGearMetrics([effects]);
 assert.equal(metrics.get('def'),30.3);
 assert.equal(metrics.get('vit'),15);
 assert.equal(metrics.get('str'),0);
 assert.ok(!totalGearMetrics([]).has('def'));
 assert.equal(totalGearMetrics([evaluateLoadoutGear(shoe,{...gear,panelStats:undefined},stages,'melee','shield').effects]).get('str'),3);
});
test('gear sets count eligible groups and add only the bonuses still active after a swap',()=>{
 const ear={itemId:5068,version:normal(8)};
 const shoes={itemId:2432,version:normal(8)};
 const pieces=[ear,shoes,{itemId:5066,version:normal(8)},{itemId:5072,version:normal(8)}];
 const effects=activeLoadoutGearSets(pieces).find(set=>set.id==='sabbath');
 assert.equal(effects.pieces,3);
 const metrics=totalGearMetrics([effects.effects]);
 assert.deepEqual([metrics.get('int'),metrics.get('dex'),metrics.get('damageMult%')],[4,3,5]);
 assert.deepEqual(activeLoadoutGearSets([ear,{...shoes,version:normal(7)}]),[]);
 assert.deepEqual(activeLoadoutGearSets([ear,ear]),[]);
});
test('all 860 catalog gear records and 45 extra raid entries are represented',()=>{
 assert.equal(Object.keys(projection.records).length,905);
 assert.equal(Object.values(projection.records).filter(r=>r.fixed.length).length,821);
 for(const x of catalog.items){const r=gearRecord(x);assert.equal(r.slot,x.slot);assert.ok(r.fixed.every(k=>Number.isFinite(projection.fixedValues[k])));}
});
test('Shadow Walk gets true DEF and its separate innate DR at T6/T7/T8',()=>{
 const shoe=item(2426);
 assert.equal(shoe.bonuses.length,0);
 for(const tier of [6,7,8]){
  assert.deepEqual(equipmentBaseStats(shoe,normal(tier),4),['DEF +'+tier*2]);
  assert.deepEqual(fixedEquipmentEffects(shoe,normal(tier)),['傷害減免 +'+tier+'%']);
 }
 assert.equal(attributeMatches(shoe,'reduction'),true);
 assert.equal(attributeMatches(shoe,'int'),false,'Random possible affixes must not become innate search matches');
 assert.deepEqual(equipmentTierOptions(shoe,stages),[normal(6),normal(7),normal(8)]);
 assert.deepEqual(equipmentTierOptions(shoe,stages,1),[normal(6)]);
 assert.deepEqual(equipmentTierOptions(shoe,stages,6),[normal(8)]);
 assert.equal(equipmentTier(shoe,stages).text,'T6–T8');
 for(const t of ['6','7','8'])assert.ok(equipmentMatchesTier(shoe,stages,t));
 assert.equal(equipmentMatchesTier(shoe,stages,'5'),false);
 assert.equal(equipmentMatchesTier(shoe,stages,'8',()=>true,1),false);
});
test('tiers follow source, not item id; preserve separate raid grade',()=>{
 const x={...item(2426),sources:[...item(2426).sources,{sourceType:'raid',sourceTier:9,verificationState:'official',stageRefs:[],raidId:'r6'}]};
 assert.deepEqual(equipmentTierOptions(x,stages),[normal(6),normal(7),normal(8),{tier:9,raid:true}]);
 assert.ok(equipmentMatchesTier(x,stages,'9',s=>s.sourceType==='raid'));
 assert.equal(equipmentMatchesTier(x,stages,'9',s=>s.sourceType==='monsterDrop'),false);
 assert.equal(equipmentMatchesTier(x,stages,'8',s=>s.sourceType==='raid'),false);
 assert.deepEqual(equipmentBaseStats(x,{tier:9,raid:true},4),['DEF +20']);
 assert.deepEqual(fixedEquipmentEffects(x,{tier:9,raid:true}),['傷害減免 +10%']);
 assert.equal(parseTierFilter('11'),'all');
 assert.equal(parseTierFilter('8'),'8');
});
test('equipment stats use real HANS formulas rather than manifest flavor numbers',()=>{
 const dagger=item(1202),starter=item(1101);
 assert.deepEqual(equipmentBaseStats(dagger,normal(1),0),['ATK +25']);
 assert.deepEqual(equipmentBaseStats(dagger,normal(8),4),['ATK +58']);
 assert.deepEqual(fixedEquipmentEffects(dagger,normal(8)),['急速 +8']);
 assert.deepEqual(fixedEquipmentEffects(item(2617),normal(8)),['詠唱速度 +8']);
 assert.deepEqual(equipmentBaseStats(starter,normal(1),4),[]);
 assert.equal(equipmentAffixPools(starter,normal(1)),null);
 assert.equal(equipmentSearchEffects(starter).length,0);
});
test('ordinary random affixes reflect tier and eligible equipment category only',()=>{
 const shoe=item(2426);
 const pool=equipmentAffixPools(shoe,normal(8));
 assert.equal(pool.attributes.length,6);
 assert.ok(pool.attributes.includes('INT +8'));
 assert.deepEqual(pool.offensive,['暴擊率 +8%','急速 +8','範圍 +8%']);
 assert.deepEqual(pool.defensive,['HP +40','護甲 +3.2','移動速度 +8%','閃避 +8%']);
 assert.ok(equipmentAffixPools(catalog.items.find(x=>x.slot==='armor'&&!gearRecord(x).starter),normal(8)).offensive.includes('穿透率 +8%'));
 assert.deepEqual(equipmentAffixPools(shoe,{tier:8,raid:true}).offensive,['暴擊率 +9%','急速 +9','範圍 +9%']);
});
test('monster-drop equipment clears legacy bonuses and uses only HANS fixed affixes',()=>{
 const manteau=item(2511);
 assert.deepEqual(manteau.bonuses,[]);
 assert.deepEqual(fixedEquipmentEffects(manteau,normal(8)),['傷害減免 +8%']);
 assert.equal(attributeMatches(manteau,'bossUndeadMult'),false);
 assert.equal(attributeMatches(manteau,'flee'),false);
 assert.equal(attributeMatches(manteau,'reduction'),true);
 for(const gear of catalog.items){
  if(gear.sources.some(s=>s.sourceType==='monsterDrop')){
   assert.deepEqual(gear.bonuses,[],'Monster-drop gear must not keep legacy bonuses: '+gear.id);
   assert.ok(gearRecord(gear),'Monster-drop gear must have an equipment rule record: '+gear.id);
  }
 }
});

import {equipmentBaseValues} from '../src/equipment-stats.ts';
import {projectedPanel,defaultStatPlan} from '../src/loadout-attributes.ts';
test('character weapon attacks retain model precision until display and preserve exact observed overrides',()=>{
 const gear={itemId:1104,version:'normal:1',quality:2,refine:0,stars:0,affixes:[]};
 const evaluate=g=>evaluateLoadoutGear(item(g.itemId),g,stages,'melee','dual');
 const a=evaluate(gear);
 const precise=equipmentBaseValues(item(gear.itemId),a.version,gear.quality,false,1,undefined,true).atk;
 assert.notEqual(precise,Math.round(precise));
 const totals=totalGearMetrics([a.effects,a.effects]);
 assert.equal(totals.get('atk'),2*precise);
 assert.equal(projectedPanel(defaultStatPlan,new Map(),totals).meleeAtk,3+2*precise);
 const observed=totalGearMetrics([evaluate({...gear,panelStats:{atk:31.25}}).effects]);
 assert.equal(observed.get('atk'),31.25);
 // Encyclopedia's existing rounded preview remains unchanged.
 assert.equal(equipmentBaseValues(item(gear.itemId),a.version,gear.quality).atk,Math.round(precise));
});
