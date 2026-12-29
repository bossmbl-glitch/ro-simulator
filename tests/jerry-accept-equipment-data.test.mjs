import test from 'node:test';
import assert from 'node:assert/strict';
import catalog from '../public/data/catalog.json' with {type:'json'};
import {equipmentHpStat} from '../src/equipment-stats.ts';
import {equipmentBaseGs} from '../src/equipment-gs.ts';
import {loadoutGearVersions,observedGearVersion,evaluateLoadoutGear,loadoutGearScores,totalGearMetrics} from '../src/loadout-equipment.ts';
import {equipmentVersionOptions} from '../src/tier.ts';
import {gearVersionKey} from '../src/equipment-difficulty.ts';
import {defaultStatPlan,projectedPanel} from '../src/loadout-attributes.ts';
import {catalogCardVariants,cardGsContribution} from '../src/card-ranking.ts';
import {cardOptions} from '../src/card-loadout.ts';
import {cardEffects,cardScore,cardStatValue,cardMultiplier,cardPlusMultiplier,plusCardScore} from '../src/laps.ts';
import {RAID_FUSION_PREVIEW} from '../src/raid-fusion-preview.ts';
import {entryMatches} from '../src/search.ts';

const stages=new Map(catalog.stages.map(s=>[s.id,s]));
const item=id=>catalog.items.find(i=>i.id===id);
const rules=catalog.lapRules;

test('reported normal T10 brooch is selectable for simulation without inventing acquisition',()=>{
 const brooch=item(2718);
 assert.ok(brooch);
 const originals=equipmentVersionOptions(brooch,stages);
 assert.ok(!originals.some(o=>gearVersionKey(o)==='normal:10'));
 const versions=loadoutGearVersions(brooch,stages);
 const t10=versions.find(o=>gearVersionKey(o)==='normal:10');
 assert.ok(t10&&observedGearVersion(brooch,t10));
 assert.deepEqual(equipmentVersionOptions(brooch,stages),originals);
 const draft={itemId:2718,version:'normal:10',quality:4,refine:0,stars:0,affixes:[]};
 const result=evaluateLoadoutGear(brooch,draft,stages,'melee','shield');
 assert.equal(gearVersionKey(result.version),'normal:10');
 // Synthetic manual panel inputs exercise the correction contract. They must not
 // become global gear stats; the empty observed slot still uses the old model.
 assert.deepEqual(loadoutGearScores(result,{base:151,final:194,cardGs:0,panelCardGs:0},0),{base:151,cards:0,upgrade:43,final:194,gear:194});
 assert.notEqual(loadoutGearScores(result,undefined,0).base,151);
});
test('unit-aware maximum HP uses absolute value in GS and panel, percentages remain separate',()=>{
 const brooch=item(2718),version={tier:10,raid:false};
 const score=(affix)=>equipmentBaseGs(brooch,version,4,undefined,'shield',{multiplier:1,affixes:[affix]});
 assert.deepEqual(score('最大 HP +40'),score('HP +40'));
 assert.deepEqual(score('最大HP +40'),score('HP +40'));
 assert.notDeepEqual(score('最大 HP +40'),score('最大 HP +40%'));
 assert.equal(equipmentHpStat('最大 HP',undefined),'maxHp');
 assert.equal(equipmentHpStat('最大 HP','%'),'maxHpPct');
 const metrics=totalGearMetrics([['最大 HP +40','HP +20','最大 HP +8%']]);
 assert.equal(metrics.get('maxHp'),60);assert.equal(metrics.get('maxHpPct%'),8);
 assert.ok(!metrics.has('maxHpPct'));
 const baseline=projectedPanel(defaultStatPlan,new Map(),undefined,undefined,'swordsman');
 const a=projectedPanel(defaultStatPlan,new Map(),totalGearMetrics([['最大 HP +40']]),undefined,'swordsman');
 const b=projectedPanel(defaultStatPlan,new Map(),totalGearMetrics([['HP +40']]),undefined,'swordsman');
 assert.equal(a.hp,b.hp);assert.equal(a.hpBonus,baseline.hpBonus);
 assert.ok(a.hp>baseline.hp);
});
test('exact Jerry ordinary Beelzebub variant recomputes effects and GS without duplicate or HANS contamination',()=>{
 const variants=catalogCardVariants(catalog.cards,rules);
 const card=variants.find(c=>c.id===6004145);
 assert.equal(variants.filter(c=>c.id===6004145).length,1);
 assert.ok(entryMatches(card,'別西卜改⁵','all'));
 assert.equal(card.raid.mult,4.2,'raw HANS registration is unchanged');
 assert.equal(cardMultiplier(card,rules,6),3.5);
 assert.deepEqual(cardEffects(card,rules,6),['詠唱速度 +21','急速 +28','傷害 +17.5%']);
 assert.equal(cardStatValue(card,rules,6,0,['haste']),.28);
 assert.equal(cardGsContribution(card,rules,6,'swordsman'),127);
 assert.equal(cardGsContribution(card,rules,6,'mage'),157,'different class remains a model estimate');
 const rows=cardOptions([card],rules,'swordsman');
 assert.deepEqual(rows.map(r=>r.key),Array.from({length:6},(_,i)=>'6004145:'+i));
 assert.deepEqual(rows.map(r=>r.gs),[127,249,420,628,815,977]);
 for(let plus=1;plus<=5;plus++){
  const factor=RAID_FUSION_PREVIEW.mvp.levels[plus-1]/RAID_FUSION_PREVIEW.mvp.base;
  const mult=cardPlusMultiplier(card,rules,plus);
  assert.ok(Math.abs(mult-3.5*factor)<1e-10);
  assert.equal(rows[plus].gs,plusCardScore(card,rules,plus,'swordsman'));
  assert.deepEqual(rows[plus].lines,cardEffects(card,rules,6,mult));
  assert.notEqual(rows[plus].gs,Math.round(127*factor),'recalculate, not multiply captured GS');
 }
 assert.equal(cardMultiplier(card,rules,6,'hans-reference'),4.2);
 assert.deepEqual(cardEffects(card,rules,6,cardMultiplier(card,rules,6,'hans-reference')),['詠唱速度 +25.2','急速 +33.6','傷害 +21%']);
 assert.equal(cardScore(card,rules,6,'swordsman',undefined,0,'hans-reference'),176);
 assert.equal(cardScore(card,rules,6,'mage',undefined,0,'hans-reference'),187);
 for(const other of variants.filter(c=>c.id%rules.cardStep===4145&&c.id!==card.id)){
  assert.equal(cardMultiplier(other,rules,6),cardMultiplier(other,rules,6,'hans-reference'));
  assert.equal(cardScore(other,rules,6,'swordsman'),cardScore(other,rules,6,'swordsman',undefined,0,'hans-reference'));
 }
});
