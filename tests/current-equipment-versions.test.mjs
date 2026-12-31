import {test} from 'node:test';import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';import {gunzipSync} from 'node:zlib';import {createHash} from 'node:crypto';
import index from '../public/data/game-releases/index.json' with {type:'json'};
import {frozenJerryReference,frozenJerryCatalogBundle} from '../src/jerry-reference-checkpoint.ts';
import {releaseT11Sources} from '../src/game-release-rules.ts';
import {currentGearVersions,archivedRaidRawRoll,specialGearVersionKey,archivedSpecialGearTerms} from '../src/current-equipment-versions.ts';
import {loadoutGearVersions,evaluateLoadoutGear} from '../src/loadout-equipment.ts';
import {gearVersionKey,gearVersionLabel} from '../src/equipment-difficulty.ts';
import {equipmentBaseStats,fixedEquipmentEffects,gearRecord} from '../src/equipment-stats.ts';
import {gearHandoffDraft} from '../src/gear-handoff.ts';
import {catalogDifficultyIdsByTier,itemComparisonOptions} from '../src/equipment-comparison.ts';
const snapshot=frozenJerryReference(index),read=k=>{const raw=gunzipSync(readFileSync('public/data/game-releases/'+snapshot.packs[k].file));assert.equal(createHash('sha256').update(raw).digest('hex'),snapshot.packs[k].sha256);return JSON.parse(raw);};
const c=read('catalog'),m=read('mechanics'),b=frozenJerryCatalogBundle(snapshot,c,m),catalog=c['public/data/catalog.json'],stageMap=new Map(catalog.stages.map(s=>[s.id,s])),item=id=>{const x=catalog.items.find(i=>i.id===id);return {...x,sources:[...x.sources,...b['src/data/hans-raids.json'].raids.filter(r=>r.gear.includes(id)).map(r=>({sourceType:'raid',raidId:r.id,sourceTier:r.tier,verificationState:'official',stageRefs:[]}))]};};
const keys=(id,d='all',bundle=b,filter=()=>true)=>currentGearVersions(item(id),stageMap,bundle,undefined,filter,d).map(gearVersionKey);
test('ordinary registered raid Hell V tiers distinct from IV; true exclusive only one version',()=>{
 assert.deepEqual(keys(1143,'6').sort(),['raid:10:6','raid:8:6','raid:9:6']);assert.deepEqual(keys(1143,'6',b,s=>s.raidId==='r4'),['raid:8:6']);
 assert.ok(keys(1143).includes('raid:8:5'));assert.ok(keys(1143).includes('raid:8:6'));assert.equal(keys(1142,'6').length,0);
 assert.deepEqual(keys(18691,'all'),['raid:10:6']);assert.equal(currentGearVersions(item(18691),stageMap,b)[0].hell5Exclusive,true);
 assert.ok(!currentGearVersions(item(1143),stageMap,b,undefined,()=>true,'6')[0].hell5Exclusive);
 assert.equal(currentGearVersions(item(1143),stageMap,undefined,undefined,()=>true,'6').some(x=>gearVersionKey(x)==='raid:8:5'),true);
 assert.equal(gearVersionLabel(currentGearVersions(item(1143),stageMap,b,undefined,()=>true,'6').find(v=>v.tier===8)),'副本 T8・地獄Ⅴ');
 assert.ok(catalogDifficultyIdsByTier([item(1143)],stageMap,b).get(8).has(6));
 assert.ok(itemComparisonOptions(item(1143),stageMap,b).some(v=>gearVersionKey(v)==='raid:8:6'));
});
test('abstract version sources and raw difficulty values; unsupported stats/tier unknown',()=>{
 assert.deepEqual(['raid-hell5','raid-t11-hell5','gacha-t11','gacha-t11-mythic','boundless-t10'].map((k,i)=>specialGearVersionKey(k,i===0?8:i===4?10:11)),['raid:8:6','raid:11:6','gacha:11','gacha:11:6','bd1:10:6']);
 assert.equal(specialGearVersionKey('unsupported',11),null);assert.equal(releaseT11Sources('0.38.0',b).find(x=>x.name==='T11・地獄Ⅴ').extraAffix,null);
 assert.equal(archivedRaidRawRoll(8,6,'vit',b),21);assert.equal(archivedRaidRawRoll(10,4,'hp',b),105);assert.equal(archivedRaidRawRoll(11,6,'luk',b),null);assert.equal(archivedRaidRawRoll(10,6,'critDmg',b),null);
 assert.deepEqual(archivedSpecialGearTerms(b).map(x=>[x.key,x.whole,x.affix]),[['gacha:11',2.44,1.3],['gacha:11:6',1.94,2.7],['raid:11:6',1.94,null]]);
});
test('ordinary raid Hell V handoff works, missing gear GS not assumed, observed panel overrides explicit affix',()=>{
 assert.ok(loadoutGearVersions(item(1143),stageMap,b).some(v=>gearVersionKey(v)==='raid:8:6'));
 const gear=gearHandoffDraft({itemId:1143,version:'raid:8:6',quality:4},item(1143),stageMap,b);
 assert.ok(gear);assert.ok(!gearHandoffDraft({itemId:1143,version:'raid:8:6',quality:4},item(1143),stageMap));
 const r=evaluateLoadoutGear(item(1143),{...gear,affixes:['difficulty|VIT +21'],panelVit:25},stageMap,'melee','bare',undefined,b);
 assert.equal(r.partial,true);assert.equal(r.gearGs,undefined);assert.deepEqual(r.effects,[...equipmentBaseStats(item(1143),r.version,4,1,1.65,true),...fixedEquipmentEffects(item(1143),r.version,1.65),'VIT +25']);assert.ok(!r.effects.includes('VIT +21'));
});

test('no unverified T11 item acquisition, no normal tier alias',()=>{
 for(const id of [2333,2366,1143,18691]){const entry=item(id);assert.ok(!keys(id).some(k=>/^gacha:11|raid:11:6/.test(k)),'catalog cannot invent T11 acquisition');const options=loadoutGearVersions(entry,stageMap,b).filter(v=>v.t11);assert.equal(options.length,gearRecord(entry)&&!gearRecord(entry).starter?3:0);assert.ok(options.every(v=>v.tier===11));}
 const k=loadoutGearVersions(item(20939),stageMap,b).map(gearVersionKey);
 assert.ok(k.includes('bd1:10:6'));assert.ok(!k.includes('normal:11'));
});
