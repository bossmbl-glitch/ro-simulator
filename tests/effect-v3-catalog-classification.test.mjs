import test from 'node:test';
import assert from 'node:assert/strict';
import {classifyAllAutomaticEffects,classifyAutomaticEffect,EFFECT_V3_AUTO_IDS} from '../src/effect-v3-automatic-reference.ts';
import {automaticCatalogCounts,automaticCatalogStatusFilter,automaticCatalogLabels,automaticCatalogStatusOrder,automaticOperandTopics} from '../src/effect-v3-catalog-classification.ts';

test('catalog filters derive from canonical classifications, not duplicated per-card tables',()=>{
 assert.deepEqual(automaticCatalogCounts(),{'automatic-partial':24,'already-v2':39,'manual-required':60,unsupported:1});
 const canonical=classifyAllAutomaticEffects().filter(c=>c.catalogId===c.canonicalId);
 for(const status of automaticCatalogStatusOrder){
  assert.equal(automaticCatalogStatusFilter('auto:'+status),status);
  assert.equal(canonical.filter(c=>c.status===status).length,automaticCatalogCounts()[status]);
  assert.ok(automaticCatalogLabels[status]);
 }
 for(const invalid of ['all','equipped','event-reference','auto:unknown','automatic-partial'])assert.equal(automaticCatalogStatusFilter(invalid),null);
 assert.equal(EFFECT_V3_AUTO_IDS.length,5);
 assert.equal(classifyAutomaticEffect(4688,1e6,'fixed-observed').status,'manual-required');
});
test('operand topics derive from precise contracts and preserve uncertainty categories',()=>{
 for(const row of classifyAllAutomaticEffects())assert.ok(automaticOperandTopics(row.required).length);
 const topic=id=>automaticOperandTopics(classifyAutomaticEffect(id).required);
 assert.ok(topic(4354).includes('閃避'));
 assert.ok(topic(4354).includes('計數／層數／狀態'));
 assert.ok(topic(4690).includes('受擊／防護'));
 assert.ok(topic(4688).includes('血量／回復'));
 assert.ok(topic(300009).includes('施放／技能'));
 assert.deepEqual(automaticOperandTopics(['undecidable']),['精確條件／操作數']);
 assert.deepEqual(automaticOperandTopics(['reset']),['冷卻／相位／時序']);
});
