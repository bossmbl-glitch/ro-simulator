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

test('assassin movement and projectile passives use the documented ranks',()=>{
 const assassin=data.jobs.find(entry=>entry.job==='assassin');
 const build=encodeCareer(data,createCareer(data,assassin,{
  'assassin.2.p0':5,'assassin.2.p1':5,'assassin.2.p2':5,'assassin.2.p3':5,'assassin.2.p4':5,
  'assassin.2.s1':1,'assassin.2.s2':1,'assassin.2.s1a1':3,
 }));
 const {totals}=loadoutTalentEffects(data,'assassin',build);
 assert.equal(totals.get('speedMult%'),7.5);
 assert.equal(totals.get('projSpeedMult%'),20);
});
