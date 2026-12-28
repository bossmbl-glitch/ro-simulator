import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {gearFitsSlot,gearHandoffDraft} from '../src/gear-handoff.ts';
import {isTwoHandedGear} from '../src/equipment-stats.ts';
const catalog=JSON.parse(readFileSync(new URL('../public/data/catalog.json',import.meta.url),'utf8'));
const stages=new Map(catalog.stages.map(s=>[s.id,s]));
const item=catalog.items.find(i=>i.id===1104);
test('handoff preserves exact item ID, version and quality and rejects unknown or same-name alternate IDs',()=>{
 const candidate={itemId:1104,version:'normal:4',quality:2};
 assert.deepEqual(gearHandoffDraft(candidate,item,stages),{...candidate,refine:0,stars:0,affixes:[]});
 assert.equal(gearHandoffDraft(candidate,catalog.items.find(i=>i.id===1105),stages),undefined);
 assert.equal(gearHandoffDraft({...candidate,version:'normal:999'},item,stages),undefined);
 assert.equal(gearHandoffDraft({...candidate,quality:-1},item,stages),undefined);
 assert.equal(gearHandoffDraft({...candidate,quality:1.5},item,stages),undefined);
});
test('handoff and existing editor reject incompatible slot/job and dual hand configurations',()=>{
 assert.equal(gearFitsSlot(item,'main','swordsman',false,false),true);
 assert.equal(gearFitsSlot(item,'main','mage',false,false),false);
 assert.equal(gearFitsSlot(item,'off:shield','swordsman',false,false),false);
 assert.equal(gearFitsSlot(item,'off:weapon','swordsman',true,false),false);
 const twoHand=catalog.items.find(i=>i.slot==='weapon'&&isTwoHandedGear(i)&&gearFitsSlot(i,'main','swordsman',false,false));
 assert.ok(twoHand);
 assert.equal(gearFitsSlot(twoHand,'off:weapon','swordsman',false,false),false);
 assert.equal(gearFitsSlot(twoHand,'main','swordsman',false,true),false);
});
