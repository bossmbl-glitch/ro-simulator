import test from 'node:test';
import assert from 'node:assert/strict';
import {cardAbilityDetails,HERO_BASE_CARD,cardSets,chapterSets} from '../src/card-abilities.ts';
import {EVENT_REFERENCE_IDS,DOCUMENTED_ONLY_IDS,effectRegistryStatus,effectRegistryCatalog} from '../src/effect-v3-coverage-registry.ts';
import {isV2EffectCard} from '../src/dummy-v2-scene.ts';

test('all current wiki card prototypes accounted for without combining or double-counting model classes',()=>{
 const rows=effectRegistryCatalog();
 assert.equal(Object.keys(cardAbilityDetails).length,141);
 assert.equal(rows.length,124);
 assert.equal(new Set(EVENT_REFERENCE_IDS).size,EVENT_REFERENCE_IDS.length);
 assert.equal(EVENT_REFERENCE_IDS.length,84);
 assert.equal(rows.filter(r=>r.status==='shared-dps-partial').length,39);
 assert.equal(rows.filter(r=>r.status==='event-reference').length,84);
 assert.deepEqual(rows.filter(r=>r.status==='documented-only').map(r=>r.id),[300009]);
 assert.equal(rows.filter(r=>r.status==='missing').length,0);
 assert.ok(rows.every(r=>r.liveGameVerified===false));
 assert.ok(EVENT_REFERENCE_IDS.every(id=>!isV2EffectCard(id)));
 assert.deepEqual([...DOCUMENTED_ONLY_IDS],[300009]);
 for(const [hero,id] of Object.entries(HERO_BASE_CARD))assert.equal(effectRegistryStatus(Number(hero)),effectRegistryStatus(id));
 assert.equal(chapterSets.length+cardSets.length,27);
});
