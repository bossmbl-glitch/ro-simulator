import test from 'node:test';
import assert from 'node:assert/strict';
import catalog from '../public/data/catalog.json' with {type:'json'};
import {catalogCardVariants} from '../src/card-ranking.ts';
import {cardOptions} from '../src/card-loadout.ts';
import {isDamageTrialCard} from '../src/dummy-trial-eligibility.ts';
const step=catalog.lapRules.cardStep;
const options=cardOptions(catalogCardVariants(catalog.cards,catalog.lapRules),catalog.lapRules,'guillotine_cross');
test('damage trial stays limited to explicit offensive effects and excludes stat-only, support, survival, cooldown',()=>{
 for(const id of [4001,4143,4145]){const rows=options.filter(x=>x.card.id%step===id);assert.ok(rows.length);assert.equal(rows.some(x=>isDamageTrialCard(x,step)),false)}
 for(const id of [4238,4430,4534,4144,4592,27209,27310,300199]){const rows=options.filter(x=>x.card.id%step===id);assert.ok(rows.length);assert.equal(rows.every(x=>isDamageTrialCard(x,step)),true)}
 assert.equal(options.filter(x=>!x.special.length).some(x=>isDamageTrialCard(x,step)),false);
});
