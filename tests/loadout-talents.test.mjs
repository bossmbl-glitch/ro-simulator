import test from 'node:test';
import assert from 'node:assert/strict';
import data from '../public/data/talents.json' with {type:'json'};
import {createCareer,encodeCareer} from '../src/talents.ts';
import {loadoutTalentEffects} from '../src/loadout-talents.ts';

test('equipment panel includes passive talent ranks but excludes special skill and weapon conditions',()=>{
 const job=data.jobs.find(entry=>entry.job==='swordsman');
 const build=createCareer(data,job,{'swordsman.1.brutality':3});
 const encoded=encodeCareer(data,build);
 const effects=loadoutTalentEffects(data,'swordsman',encoded);
 assert.equal(effects.totals.get('damageMult%'),6);
 assert.equal(effects.applied[0].id,'swordsman.1.brutality');

 const thief=data.jobs.find(entry=>entry.job==='thief');
 const poison=encodeCareer(data,createCareer(data,thief,{'thief.0.toxicology':2}));
 const conditional=loadoutTalentEffects(data,'thief',poison);
 assert.equal(conditional.totals.size,0);
 assert.equal(conditional.conditional[0].id,'thief.0.toxicology');
 assert.equal(loadoutTalentEffects(data,'swordsman',poison).totals.size,0);
});
