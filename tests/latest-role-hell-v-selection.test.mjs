import {test} from 'node:test';import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';import {gunzipSync} from 'node:zlib';import {createHash} from 'node:crypto';
import index from '../public/data/game-releases/index.json' with {type:'json'};
import {frozenJerryReference,frozenJerryCatalogBundle} from '../src/jerry-reference-checkpoint.ts';
import {loadoutGearVersions,evaluateLoadoutGear,loadoutGearScores} from '../src/loadout-equipment.ts';
import {gearVersionKey} from '../src/equipment-difficulty.ts';
import {gearHandoffDraft} from '../src/gear-handoff.ts';
const snapshot=frozenJerryReference(index),read=k=>{const raw=gunzipSync(readFileSync('public/data/game-releases/'+snapshot.packs[k].file));assert.equal(createHash('sha256').update(raw).digest('hex'),snapshot.packs[k].sha256);return JSON.parse(raw);};
const c=read('catalog'),m=read('mechanics'),bundle=frozenJerryCatalogBundle(snapshot,c,m),catalog=c['public/data/catalog.json'],stages=new Map(catalog.stages.map(s=>[s.id,s]));
test('new Hell V equipment select current exact version, unknown GS not invented',()=>{
 const items=catalog.items.filter(i=>i.sources.some(s=>s.hell5));
 assert.equal(items.length,18);
 for(const item of items){
  assert.ok(loadoutGearVersions(item,stages,bundle).some(v=>gearVersionKey(v)==='raid:10:6'));
  assert.ok(!loadoutGearVersions(item,stages).some(v=>gearVersionKey(v)==='raid:10:6'));
  const gear=gearHandoffDraft({itemId:item.id,version:'raid:10:6',quality:4},item,stages,bundle);assert.ok(gear);
  const output=evaluateLoadoutGear(item,gear,stages,'melee','bare',undefined,bundle);
  assert.equal(output.version.hell5,true);assert.equal(output.partial,true);assert.equal(output.gearGs,undefined);
  assert.ok(output.effects.length>0);assert.equal(loadoutGearScores(output,undefined,0).final,undefined);
  const enhanced=evaluateLoadoutGear(item,{...gear,refine:2,panelVit:25},stages,'melee','bare',undefined,bundle);
  assert.deepEqual(enhanced.effects,['VIT +25']);
 }
});
