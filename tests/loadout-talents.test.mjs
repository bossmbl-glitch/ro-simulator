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

import skills from '../public/data/skills.json' with {type:'json'};
import {localizeTalentCatalog} from '../src/talent-zh.ts';
import {projectedPanel,defaultStatPlan} from '../src/loadout-attributes.ts';

test('real localized third-job career applies fixed ranks, separates the mixed skill modifier and unknown conditions',()=>{
 const localized=localizeTalentCatalog(data,skills);
 const job=localized.jobs.find(entry=>entry.job==='guillotine_cross');
 const branch=job.branches[0];
 const build=Object.fromEntries(branch.talents.filter(node=>!node.path||['s1a','s2a'].includes(node.path)).map(node=>[node.id,node.maxRank]));
 delete build['guillotine_cross.0.s1af'];
 const career=createCareer(localized,job,build);
 career.builds.thief={'thief.1.double_attack':5,'thief.1.dagger':5};
 const packed=encodeCareer(localized,career);
 const effects=loadoutTalentEffects(localized,job.job,packed);
 assert.equal(effects.error,null);
 assert.equal(effects.totals.get('areaMult%'),20);
 assert.equal(effects.totals.get('haste'),10);
 assert.equal(effects.totals.get('flee%'),5);
 assert.equal(effects.totals.get('doubleChance%'),17.5);
 assert.equal(effects.totals.get('critChance%'),5);
 assert.equal(effects.totals.get('critMult%'),30);
 assert.equal(effects.totals.get('speedMult%'),7.5);
 assert.equal(effects.totals.get('maxHpPct%'),10);
 assert.equal(effects.totals.get('skillDamage:cross_ripper_slasher'),30);
 assert.equal(effects.totals.has('damageMult%'),false);
 assert.ok(effects.conditional.some(node=>node.id==='guillotine_cross.0.s2af'&&node.summary.includes('彈射')));
 assert.ok(effects.conditional.some(node=>node.id==='thief.1.dagger'));
 assert.ok(effects.conditional.some(node=>node.id==='guillotine_cross.0.s2a3'));
 assert.equal(projectedPanel(defaultStatPlan,new Map(),undefined,effects.totals).rawFlee,5.3);
 assert.equal(projectedPanel(defaultStatPlan,new Map(),undefined,effects.totals).doubleCast,17.65);
 assert.deepEqual(job.branches.map(b=>[b.id,b.name]),[[0,'迴旋刃舞'],[1,'十字處刑'],[2,'毒影']]);
 assert.equal(data.jobs.find(j=>j.job===job.job).branches[0].name,'旋刃風暴');
});

test('localized Flee and simplified double-throw aliases are fixed only when text semantics prove it',()=>{
 const localized=localizeTalentCatalog(data,skills);
 const job=localized.jobs.find(entry=>entry.job==='thief');
 const branch=job.branches[1];
 const node=branch.talents.find(n=>n.id==='thief.1.double_attack');
 node.summary='+2% 双倍投掷.';node.maxEffect='滿級時: +10% 双倍投掷.';
 const build={'thief.1.double_attack':5,'thief.1.dagger':5,'thief.1.quick_hands':5,'thief.1.fan_dmg':3,'thief.1.stone_dmg':5,'thief.1.reflexes':3};
 const effects=loadoutTalentEffects(localized,job.job,encodeCareer(localized,createCareer(localized,job,build)));
 assert.equal(effects.error,null);
 assert.equal(effects.totals.get('doubleChance%'),10);
 assert.equal(effects.totals.get('flee%'),3);
 assert.equal(effects.totals.has('damageMult%'),false);
});

test('explicit flat HP per second is applied once, not conditional movement recovery or damage mitigation',()=>{
 const localized=localizeTalentCatalog(data,skills),job=localized.jobs.find(j=>j.job==='thief');
 const build={'thief.2.improve_dodge':5,'thief.2.stealth':5,'thief.2.breath':2,'thief.2.backslide':2};
 const effects=loadoutTalentEffects(localized,job.job,encodeCareer(localized,createCareer(localized,job,build)));
 assert.equal(effects.error,null);
 assert.equal(effects.totals.get('regen HP/s'),.8);
 assert.ok(effects.conditional.some(n=>n.id==='thief.2.backslide'));
 const base=projectedPanel(defaultStatPlan,new Map(),undefined,new Map());
 const modified=projectedPanel(defaultStatPlan,new Map(),undefined,effects.totals);
 assert.ok(Math.abs(modified.recovery-base.recovery-.8)<1e-9);
 assert.equal(effects.totals.has('damageReduction%'),false);
});
