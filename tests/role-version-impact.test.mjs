import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {test} from 'node:test';
import {CURRENT_MODEL} from '../src/equipment-comparison.ts';
import {roleDifficultyReferences,compareRoleBaseGear,roleSourceReferences} from '../src/role-version-impact.ts';
import {catalogCardVariants} from '../src/card-ranking.ts';
import {cardOptions} from '../src/card-loadout.ts';
import {cardParameterCoverage} from '../src/card-parameter-version.ts';
import {equipmentVersions,PREVIEW_MODEL} from '../src/equipment-comparison.ts';
import {stageRuleSnapshot} from '../src/version-management.ts';
import {equipmentBaseGs} from '../src/equipment-gs.ts';
import {equipmentBaseValues} from '../src/equipment-stats.ts';
const catalog=JSON.parse(readFileSync(new URL('../public/data/catalog.json',import.meta.url),'utf8'));
const items=new Map(catalog.items.map(item=>[item.id,item])),stages=new Map(catalog.stages.map(stage=>[stage.id,stage]));
const known=new Set(['difficulty:5']);
test('saved role exact difficulty references preserve shared equipment and separate weapon plans',()=>{
 const gear={itemId:5170,version:'raid:10:5'};
 const unknown={itemId:5170,version:'raid:98:5'};
 const draft={gearLoadout:{'head-top':gear,main:unknown},weaponPlans:{active:0,stored:[{gearLoadout:{main:gear}}, {gearLoadout:{'head-top':gear,main:gear}},null,{gearLoadout:{main:{itemId:999999,version:'raid:10:5'}}}]}};
 const result=roleDifficultyReferences(draft,items,stages,known,CURRENT_MODEL);
 assert.deepEqual(result.map(({plan,slot,key,status})=>({plan,slot,key,status})),[
 {plan:null,slot:'head-top',key:'difficulty:5',status:'tracked'},
 {plan:0,slot:'main',key:null,status:'unknown'},
 {plan:1,slot:'main',key:'difficulty:5',status:'tracked'},
 {plan:3,slot:'main',key:null,status:'unknown'}]);
 assert.equal(roleDifficultyReferences(draft,items,stages,new Set(),CURRENT_MODEL)[0].status,'unknown');
 assert.deepEqual(roleDifficultyReferences({},items,stages,known,CURRENT_MODEL),[]);
 const regular=roleDifficultyReferences({gearLoadout:{main:{itemId:1104,version:'normal:4'}}},items,stages,known,CURRENT_MODEL);
 assert.equal(regular[0].status,'untracked');assert.equal(regular[0].key,null);
});
test('unconnected older role rule versions never infer current-catalog difficulty or names',()=>{
 const gear={itemId:5170,version:'raid:10:5'};
 const older=roleDifficultyReferences({gearLoadout:{'head-top':gear},weaponPlans:{active:0,stored:[null,{gearLoadout:{main:gear}},null,null]}},items,stages,known,'fixture:older-rules');
 assert.deepEqual(older.map(({plan,slot,itemId,name,version,key,status})=>({plan,slot,itemId,name,version,key,status})),[
  {plan:null,slot:'head-top',itemId:5170,name:'裝備 5170',version:'raid:10:5',key:null,status:'unknown'},
  {plan:1,slot:'main',itemId:5170,name:'裝備 5170',version:'raid:10:5',key:null,status:'unknown'}]);
});

test('explicit difficulty coefficients re-use base formulas without affecting current or unknown models',()=>{
 const gear={itemId:5170,version:'raid:10:5',quality:4};
 const ref=roleDifficultyReferences({gearLoadout:{'head-top':gear}},items,stages,known,CURRENT_MODEL)[0];
 const option={tier:10,raid:true,difficulty:5};
 const original=equipmentBaseGs(items.get(5170),option,4);
 const evidence={reference:'synthetic',sourceVersion:'fixture',confidence:'unverified',scope:'not game data'};
 const baseline=equipmentVersions.snapshots[CURRENT_MODEL].entries['difficulty:5'].value;
 const snapshot={id:'fixture:base',channel:'hans-preview',baseVersionId:CURRENT_MODEL,evidence,
  entries:{'difficulty:5':{status:'known',value:{...baseline,multiplier:1.5},evidence}}};
 const registry=stageRuleSnapshot(equipmentVersions,snapshot);
 const comparison=compareRoleBaseGear(ref,items,stages,registry,CURRENT_MODEL,snapshot.id);
 assert.deepEqual(comparison.a.gs,original);
 assert.deepEqual(comparison.a.values,equipmentBaseValues(items.get(5170),option,4));
 assert.ok(comparison.b.gs.values.melee>comparison.a.gs.values.melee);
 assert.ok(comparison.b.values.def>comparison.a.values.def);
 assert.deepEqual(equipmentBaseGs(items.get(5170),option,4),original);
 assert.equal(compareRoleBaseGear(ref,items,stages,registry,CURRENT_MODEL,PREVIEW_MODEL),null);
 const invalid=stageRuleSnapshot(registry,{...snapshot,id:'fixture:invalid',entries:{'difficulty:5':{status:'known',value:{...baseline,multiplier:1.5,extra:5},evidence}}});
 assert.equal(compareRoleBaseGear(ref,items,stages,invalid,CURRENT_MODEL,'fixture:invalid'),null);
 assert.equal(compareRoleBaseGear({...ref,version:'raid:999:5'},items,stages,registry,CURRENT_MODEL,snapshot.id),null);
 assert.equal(compareRoleBaseGear({...ref,quality:null},items,stages,registry,CURRENT_MODEL,snapshot.id),null);
 const old=roleDifficultyReferences({gearLoadout:{'head-top':gear}},items,stages,known,'fixture:old')[0];
 assert.equal(compareRoleBaseGear(old,items,stages,registry,CURRENT_MODEL,snapshot.id),null);
});

test('saved role source references follow exact class, card variants, registration level and shared versus alternate weapon selections',()=>{
 const cards=catalogCardVariants(catalog.cards,catalog.lapRules);
 const outsider=cardOptions(cards,catalog.lapRules,'merchant').find(o=>!cardParameterCoverage.includes(o.card.id%catalog.lapRules.cardStep)).key;
 const draft={job:'merchant',selected:{'accessory-left:0':'4430:0:6','head-top:0':outsider,'main:0':'34004985:0','main:1':'unknown:0'},weaponPlans:{active:1,stored:[
  {selected:{'accessory-left:0':'4978:0:6','main:0':'4978:0:6'}},null,null,{selected:{'off:weapon:0':'4430:0:6'}}]}};
 const original=JSON.stringify(draft);
 const result=roleSourceReferences(draft,cards,catalog.lapRules,CURRENT_MODEL);
 assert.equal(result.jobId,'merchant');
 const es=result.jobRows.find(row=>row.label==='ES');
 assert.deepEqual([es.left,es.right],[1.74,2.15]);
 assert.deepEqual(result.shared.map(row=>row.key),['4430:0:6',outsider]);
 assert.ok(result.shared[0].rows.every(row=>row.delta===0));
 assert.equal(result.shared[1].rows,null);
 assert.match(result.shared[1].reason,/未經來源表核對/);
 assert.deepEqual(result.plans.map(p=>[p.active,p.configured,p.refs.map(row=>row.key)]),[
  [false,true,['4978:0:6']],[true,true,['34004985:0','unknown:0']],[false,false,[]],[false,true,['4430:0:6']]]);
 assert.equal(result.plans[0].refs[0].parameterId,4978,'hero identity must not be reduced to base effect ID');
 const changed=result.plans[1].refs[0];
 assert.equal(changed.cardId,34004985);assert.equal(changed.parameterId,4985);assert.equal(changed.level,17);
 assert.deepEqual(changed.rows.find(row=>row.field==='boss'),{field:'boss',before:2,after:2.6,delta:2.6-2});
 assert.equal(result.plans[1].refs[1].rows,null);
 assert.equal(result.plans[1].refs[1].cardId,null);
 assert.equal(JSON.stringify(draft),original,'no role mutation');
 const older=roleSourceReferences(draft,cards,catalog.lapRules,'fixture:older-rule');
 assert.equal(older.jobRows,null);
 assert.ok([...older.shared,...older.plans.flatMap(p=>p.refs)].every(row=>row.rows===null&&row.cardId===null&&row.level===null));
});
