import {test} from 'node:test';import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';import {gunzipSync} from 'node:zlib';import {createHash} from 'node:crypto';
import {frozenJerryReference,frozenJerryCatalogBundle} from '../src/jerry-reference-checkpoint.ts';
import {equipmentVersionOptions,equipmentEnhancedPreviews} from '../src/tier.ts';
import {gearVersionKey} from '../src/equipment-difficulty.ts';
import {latestHellGearDisplay} from '../src/latest-hell-gear-display.ts';
const read=p=>readFileSync(new URL('../'+p,import.meta.url));
const idx=JSON.parse(read('public/data/game-releases/index.json'));const ref=frozenJerryReference(idx);assert.ok(ref);
const load=kind=>{const raw=gunzipSync(read('public/data/game-releases/'+ref.packs[kind].file));assert.equal(createHash('sha256').update(raw).digest('hex'),ref.packs[kind].sha256);return JSON.parse(raw)};
test('all current native cards, equipment, stages and jobs use verified reference, not legacy save data',()=>{
 const b=frozenJerryCatalogBundle(ref,load('catalog'),load('mechanics'));assert.ok(b);
 const c=b['public/data/catalog.json'];assert.equal(c.items.length,878);assert.equal(c.cards.length,482);assert.equal(c.stages.length,46);assert.equal(c.monsters.length,487);
 const old=JSON.parse(read('public/data/catalog.json'));assert.equal(old.items.length,860);assert.equal(old.cards.length,467);
 const prof=load('profession');for(const path of ['public/data/skills.json','public/data/talents.json'])assert.deepEqual(prof[path],JSON.parse(read(path)));
 const stages=new Map(c.stages.map(x=>[x.id,x]));const hell=c.items.filter(i=>i.sources.every(s=>s.hell5===true)&&i.sources.length);
 assert.equal(hell.length,18);for(const item of hell){assert.deepEqual(equipmentVersionOptions(item,stages).map(gearVersionKey),['raid:10:6']);for(const diff of ['0','1','2','3','4','5'])assert.equal(equipmentVersionOptions(item,stages,undefined,undefined,diff).length,0);assert.equal(equipmentVersionOptions(item,stages,undefined,undefined,'6').length,1);assert.ok(latestHellGearDisplay(item,b));}
 const helm=hell.find(i=>i.id===18691);assert.deepEqual(latestHellGearDisplay(helm,b).base,['DEF +33']);assert.deepEqual(latestHellGearDisplay(helm,b).fixed,['減傷 +16.5%','HP +82.5']);
 const pieces=c.items.filter(i=>i.sources.some(s=>s.stageRefs.some(r=>r.stageId.startsWith('bd1_'))));assert.equal(pieces.length,276);for(const item of pieces){assert.ok(equipmentEnhancedPreviews(item).some(x=>gearVersionKey(x)==='bd1:10:6'));}
 assert.equal(b['src/data/hans-gear-sets.json'].sets.length,27);assert.equal(b['src/data/hans-card-sets.json'].sets.length,17);
 assert.ok(!old.items.some(i=>i.id===18691));
});
