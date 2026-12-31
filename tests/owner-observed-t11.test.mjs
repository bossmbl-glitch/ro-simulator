import {test} from 'node:test';
import assert from 'node:assert/strict';
import {isStoredGearVersion,isObservedT11Key,ownerObservedT11Options,OBSERVED_T11_LABELS} from '../src/owner-observed-t11.ts';
import {gearVersionKey,gearVersionLabel,gearVersionSuffix,gearSetPieceEligible,expandGearVersions} from '../src/equipment-difficulty.ts';
import {formatEquipmentTiers,parseTierFilter} from '../src/tier.ts';
import {loadoutGearVersions,evaluateLoadoutGear,totalGearMetrics,loadoutAffixOptions,validObservedT11Affixes,switchObservedT11Version,loadoutGearScores,updateGearPanelGs} from '../src/loadout-equipment.ts';
const id=9000001;
const item={id,name:'Synthetic test only',slot:'armor',jobs:[],gender:null,bonuses:['VIT +99'],sources:[],originalName:'Fixture',image:null,icon:null,fieldProvenance:{}};
const records=[{itemId:id,key:'obs11:11:1',evidence:'individual'},{itemId:id,key:'obs11:11:4',evidence:'individual'},{itemId:id,key:'obs11:11:1',evidence:'individual'},{itemId:id,key:'obs11:11:3',evidence:'guess'},{itemId:id+1,key:'obs11:11:3',evidence:'individual'},{itemId:id,key:'obs11:11:999',evidence:'individual'}];
const stages=new Map(),mechanics={};
const gear=Object.freeze({itemId:id,version:'obs11:11:1',quality:4,refine:10,stars:10,affixes:['difficulty|VIT +13','seal|LUK +4','ordinary|護甲 +2.5'],panelVit:21,disabledAffixSources:['seal'],panelStats:{luk:7},actualGs:{base:100,panelCardGs:15,final:200,cardGs:20}});
const get=(draft=gear,privateRows=records,bundle=mechanics)=>evaluateLoadoutGear(item,draft,stages,'melee','bare',undefined,bundle,privateRows);
test('Owner observed is exact private instance; no automatic T11 catalog or drop or set membership',()=>{
 const known=ownerObservedT11Options(id,records);assert.deepEqual(known.map(gearVersionKey),['obs11:11:1','obs11:11:4']);
 assert.ok(known.every(v=>!v.raid&&!v.hell5&&!v.enhanced));
 assert.match(OBSERVED_T11_LABELS[known[1].observedT11],/取得來源未確認/);assert.equal(gearVersionLabel(known[1]),'T11・地獄Ⅴ');assert.match(gearVersionSuffix(known[0]),/轉蛋 T11/);assert.doesNotMatch(formatEquipmentTiers(known),/實物|未確認/);
 assert.equal(expandGearVersions(known,'6').length,0);
 assert.equal(gearSetPieceEligible({pieces:[[{id}]],tier:1},id,known[0]),false);
 assert.deepEqual(loadoutGearVersions(item,stages,undefined,records),[]);
 assert.deepEqual(loadoutGearVersions(item,stages,mechanics,[]),[]);
 assert.deepEqual(loadoutGearVersions(item,stages,mechanics,records).map(gearVersionKey),['obs11:11:1','obs11:11:4']);
 assert.ok(isObservedT11Key(gear.version));assert.ok(!isStoredGearVersion('obs11:11:5'));assert.ok(isStoredGearVersion(''));assert.ok(isStoredGearVersion('old-unknown-entry'));assert.ok(isStoredGearVersion('raid:10:6'));assert.ok(isStoredGearVersion('bd1:10:6'));
});
test('Explicit values only; high refine/star, legacy bonus and source pools cannot generate stats',()=>{
 const r=get();assert.equal(r.manualOnly,true);assert.equal(r.partial,true);assert.equal(r.gearGs,undefined);assert.equal(r.baseGs,undefined);assert.equal(r.multiplier,1);
 assert.deepEqual([...totalGearMetrics([r.effects])].sort(),[['armor',2.5],['luk',7],['vit',21]].sort());
 assert.deepEqual(loadoutAffixOptions(item,r.version,'bare'),{ordinary:[],difficulty:[],seal:[]});
 for(const x of [get(gear,[]),get(gear,records,null),get({...gear,version:'obs11:11:999'})]){
  assert.equal(x.manualOnly,true);assert.equal(x.version,undefined);assert.deepEqual(x.effects,[]);assert.equal(x.baseGs,undefined);
 }
 assert.ok(validObservedT11Affixes(gear.affixes));
 for(const bad of [['VIT +2'],['difficulty|@vit'],['difficulty|VIT +2','difficulty|vit +3'],['ordinary|VIT -1'],['seal|unknown +12'],['seal|VIT +NaN'],['seal|VIT +999999999999999']])assert.equal(validObservedT11Affixes(bad),false);
});
test('Recorded GS stays receipt-only; no inferred upgrades or card delta, stale cards require remeasurement',()=>{
 const r=get(),same=loadoutGearScores(r,gear.actualGs,20),stale=loadoutGearScores(r,gear.actualGs,21);
 assert.deepEqual(same,{base:100,cards:15,upgrade:undefined,final:200,gear:undefined});
 assert.deepEqual(stale,{base:100,cards:undefined,upgrade:undefined,final:undefined,gear:undefined});
 const base=updateGearPanelGs(gear.actualGs,'base',101,21,r);assert.equal(base.cardGs,20);assert.equal(base.final,200);
 const next=updateGearPanelGs(gear.actualGs,'final',210,21,r);assert.equal(next.final,210);assert.equal(next.panelCardGs,undefined);assert.equal(next.cardGs,21);
 assert.equal(loadoutGearScores(get(gear,[]),gear.actualGs,20).final,undefined);
});
test('Explicit version change resets only current item manual values (legacy and four-scheme copies preserved)',()=>{
 const copy=JSON.parse(JSON.stringify(gear)),otherScheme=JSON.parse(JSON.stringify(gear)),next=switchObservedT11Version(gear,'normal:10');
 assert.equal(next.version,'normal:10');assert.equal(next.actualGs,undefined);assert.equal(next.panelVit,undefined);assert.equal(next.panelStats,undefined);assert.deepEqual(next.affixes,[]);assert.deepEqual(gear,copy);assert.deepEqual(otherScheme,copy);
 assert.equal(switchObservedT11Version(gear,gear.version),gear);
 const legacy={...gear,version:'normal:10'};const switched=switchObservedT11Version(legacy,'normal:9');assert.equal(switched.panelVit,legacy.panelVit);assert.deepEqual(switched.affixes,legacy.affixes);
});
test('observed T8 and T10 identities preserve tier, distinct source, and fixed values',async()=>{
 const {ownerObservedGearEvidence}=await import('../src/owner-observed-t11.ts');
 const local=[{itemId:id,key:'obsgear:8:6',evidence:'individual',quality:4,whole:1.65,difficultyAffix:'VIT +21'},{itemId:id,key:'obsgear:10:4',evidence:'individual',quality:3,whole:1.11,difficultyAffix:'最大 HP +105'}];
 const opts=ownerObservedT11Options(id,local);assert.deepEqual(opts.map(x=>x.tier),[8,10]);assert.ok(opts.every(x=>!x.raid&&!x.hell5));
 assert.equal(ownerObservedGearEvidence(id,'obsgear:8:6',local).difficultyAffix,'VIT +21');assert.equal(ownerObservedGearEvidence(id+1,'obsgear:8:6',local),null);
 assert.equal(ownerObservedGearEvidence(id,'obsgear:8:6',[...local,local[0]]),null);assert.equal(isStoredGearVersion('obsgear:8:99'),false);
 const r=get({...gear,version:'obsgear:10:4',panelVit:undefined,panelStats:undefined,affixes:['difficulty|最大 HP +105']},local);assert.equal(r.version.tier,10);assert.equal(r.multiplier,1);assert.equal(r.gearGs,undefined);assert.deepEqual(r.effects,['最大 HP +105']);
});

test('T11 filter is opt-in on the owner private surface',()=>{assert.equal(parseTierFilter('11'),'all');assert.equal(parseTierFilter('11',true),'11');assert.equal(parseTierFilter('12',true),'all');});
