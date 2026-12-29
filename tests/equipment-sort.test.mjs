import test from 'node:test';
import assert from 'node:assert/strict';
import catalog from '../public/data/catalog.json' with {type:'json'};
import {equipmentNameGroups} from '../src/equipment-groups.ts';
import {gearVersionRank,rankEquipment,gearThreshold,parseGearAttribute} from '../src/equipment-sort.ts';
import {equipmentBaseGs} from '../src/equipment-gs.ts';
import {equipmentVersionOptions} from '../src/tier.ts';
import {gearVersionKey} from '../src/equipment-difficulty.ts';

const stages=new Map(catalog.stages.map(stage=>[stage.id,stage]));
const options={gsClass:'melee',sort:'gs-desc',attribute:'str',minGs:null,minAttribute:null};
const versions=item=>equipmentVersionOptions(item,stages);
const find=id=>catalog.items.find(item=>item.id===id);

test('rank only eligible exact versions, preserve identical-name item IDs and match existing base GS',()=>{
 const a=find(1104),b=find(1105),both=[a,b];
 const allowed=item=>versions(item).filter(version=>version.tier===1);
 const low=rankEquipment(both,allowed,options);
 assert.equal(low.length,2);
 assert.equal(equipmentNameGroups(low.map(row=>row.item))[0].entries.length,2);
 assert.notEqual(low[0].item.id,low[1].item.id);
 for(const row of low){
  assert.equal(gearVersionKey(row.version),'normal:1');
  assert.equal(row.gs,equipmentBaseGs(row.item,row.version,4,undefined,'shield').values.melee);
 }
 const high=rankEquipment(both,versions,options);
 assert.ok(high.every(row=>row.gs>low[0].gs));
 assert.deepEqual(rankEquipment(both,allowed,{...options,minGs:low[0].gs+1}),[]);
 assert.equal(rankEquipment(both,versions,{...options,minGs:low[0].gs+1}).length,2);
});
test('both metric directions put missing data last; numeric thresholds never coerce unknown to zero',()=>{
 const known=catalog.items.filter(item=>versions(item).some(version=>gearVersionRank(item,version,options).attribute!==null));
 assert.ok(known.length>2);
 const unknown={...known[0],id:999999999};
 const mixed=[unknown,...known.slice(0,15)];
 const allowed=item=>item.id===unknown.id?[{tier:8,raid:false}]:versions(item);
 for(const sort of ['attr-desc','attr-asc','gs-desc','gs-asc']){
  const rows=rankEquipment(mixed,allowed,{...options,sort});
  const key=sort.startsWith('attr')?'attribute':'gs';
  const comparable=rows.filter(row=>row[key]!==null);
  assert.ok(comparable.length>0);
  assert.equal(rows.at(-1)[key],null);
  assert.ok(comparable.every((row,i)=>!i||(sort.endsWith('asc')?row[key]>=comparable[i-1][key]:row[key]<=comparable[i-1][key])));
 }
 const filtered=rankEquipment(mixed,allowed,{...options,minGs:0,minAttribute:0});
 assert.ok(filtered.every(row=>row.gs!==null&&row.attribute!==null));
 assert.ok(!filtered.some(row=>row.item.id===unknown.id));
 const ordinary=gearVersionRank(find(1104),{tier:6,raid:true},options);
 assert.equal(ordinary.gs,equipmentBaseGs(find(1104),{tier:6,raid:true},4,undefined,'shield').values.melee);
 assert.equal(gearVersionRank(find(1104),{tier:6,raid:true,difficulty:999},options).gs,null);
 assert.equal(gearThreshold('0',true),0);
 assert.equal(gearThreshold('-1',true),null);
 assert.equal(parseGearAttribute('invented'),'');
});
