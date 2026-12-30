import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {createHash} from 'node:crypto';
import index from '../public/data/game-releases/index.json' with {type:'json'};
import {frozenJerryReference} from '../src/jerry-reference-checkpoint.ts';
import {createLatestRoleGearProjection} from '../src/latest-role-gear-projection.ts';
const snapshot=frozenJerryReference(index);
const read=k=>{const raw=gunzipSync(readFileSync('public/data/game-releases/'+snapshot.packs[k].file));assert.equal(createHash('sha256').update(raw).digest('hex'),snapshot.packs[k].sha256);return JSON.parse(raw);};
const catalog=read('catalog'),mechanics=read('mechanics'),table=createLatestRoleGearProjection(snapshot,catalog,mechanics);
assert.ok(table);
const items=new Map(catalog['public/data/catalog.json'].items.map(x=>[x.id,x]));
const slots={head_top:'head-top',head_mid:'head-mid',head_low:'head-low',armor:'armor',garment:'garment',shoes:'shoes',acc:'accessory-left',weapon:'main',shield:'off:shield'};
const input=(id,version)=>({checkpointId:'jerry-reference-20261230',itemId:id,version,physicalSlot:slots[items.get(id).slot],quality:4,originConfirmed:true,enhancement:'unrefined-unstarred'});
test('18 Hell V and 276 boundless exact reference projections; no invented GS, damage or random affixes',()=>{
 assert.equal(table.hellIds.length,18);assert.equal(table.boundlessIds.length,276);
 for(const [ids,version] of [[table.hellIds,'raid:10:6'],[table.boundlessIds,'bd1:10:6']]){
 for(const id of ids){let result=table.project(input(id,version));assert.equal(result.status,'known',String(id)+': '+JSON.stringify(result));assert.equal(result.actualGs,null);assert.equal(result.actualDamage,null);assert.equal(result.dps,null);assert.equal(result.observedAffixes,null);assert.equal(result.randomRollsKnown,false);assert.equal(result.referenceOnly,true);}
 }
});
test('Hell V armor and observed final affix are separate with no repeated multiplier',()=>{
 const i=input(15014,'raid:10:6');const r=table.project(i);assert.equal(r.base.def,66);assert.equal(r.fixed[0].value,16.5);assert.equal(r.fixed[0].unit,'percent');
 const line={lineId:'one',source:'difficulty',basis:'individual-final-display',confirmed:true,stat:'critChance',unit:'percent',value:31};
 assert.equal(table.project({...i,observedAffixes:[line]}).observedAffixes[0].value,31);
 for(const bad of [{quality:5},{physicalSlot:'garment'},{originConfirmed:false},{version:'raid:10:5'},{enhancement:'refined'},{observedAffixesComplete:true},{observedAffixes:[{...line,unit:'point'}]},{observedAffixes:[line,line]}])assert.equal(table.project({...i,...bad}).status,'unknown');
});
test('changed boundless source or rule table rejects the projection, future version never used',()=>{
 const bad=structuredClone(mechanics);const id=table.boundlessIds[0];bad['src/data/hans-equipment-rules.json'].records[String(id)].fixed.push('str');assert.equal(createLatestRoleGearProjection(snapshot,catalog,bad),null);
 const bad2=structuredClone(mechanics);bad2['src/data/hans-equipment-rules.json'].fixedValues.dr+=1;assert.equal(createLatestRoleGearProjection(snapshot,catalog,bad2),null);
 assert.equal(createLatestRoleGearProjection({...snapshot,version:'0.39.0'},catalog,mechanics),null);
});
