import assert from 'node:assert/strict';
import {test} from 'node:test';
import catalog from '../public/data/skills.json' with {type:'json'};
import talents from '../public/data/talents.json' with {type:'json'};
import {createCareer,encodeCareer} from '../src/talents.ts';
import {loadoutTalentEffects} from '../src/loadout-talents.ts';
import {currentDummySkills,selectableDummySkills} from '../src/current-dummy-skill.ts';
const row=(job,packed='',levels={},gear=[])=>currentDummySkills(catalog,job,talents,packed,levels,gear,loadoutTalentEffects(talents,job,packed));
test('all forty jobs only have registered current and ancestor skill identities; cutter exclusively uses own current-job model',()=>{
 assert.equal(catalog.jobs.length,40);
 for(const job of catalog.jobs){
  const got=row(job.id);
  assert.ok(got.rows.length);
  assert.ok(got.rows.every(s=>catalog.skills.some(x=>x.id===s.id)));
  assert.ok(selectableDummySkills(got.rows).every(r=>!r.passive));
  assert.ok(got.rows.every(s=>s.model!=='cutter'||job.id==='guillotine_cross'&&s.id==='rolling_cutter'));
 }
 const caster=row('warlock','',{rolling_cutter:30,comet:5});
 assert.ok(!caster.rows.some(x=>x.id==='rolling_cutter'));
 assert.ok(caster.rows.every(x=>x.model!=='cutter'));
 assert.equal(caster.rows.find(x=>x.id==='comet').level,5);
});
test('explicit learned, unlearned, conflict and unknown never substitute other active skills',()=>{
 const job=talents.jobs.find(j=>j.job==='guillotine_cross'),node=job.branches[0].talents.find(n=>n.learn);
 const packed=encodeCareer(talents,createCareer(talents,job,{[node.id]:1,'guillotine_cross.0.p0':4,'guillotine_cross.0.s1a1':1}));
 const x=row(job.job,packed,{rolling_cutter:6},[{id:'rolling_cutter',source:'synthetic gear',bonus:12}]);
 const cutter=x.rows.find(r=>r.id==='rolling_cutter'),cross=x.rows.find(r=>r.id==='cross_ripper_slasher');
 assert.equal(cutter.learning,'selected');assert.equal(cutter.blocked,false);assert.equal(cutter.level,6);assert.equal(cutter.model,'cutter');assert.ok(cutter.bonus.value>=12);
 assert.equal(cutter.paths.length,1);assert.ok(cutter.component.value>0);assert.equal(cross.learning,'not-selected');assert.equal(cross.blocked,true);
 assert.equal(row(job.job,packed,{rolling_cutter:0}).rows.find(r=>r.id==='rolling_cutter').learning,'conflict');
 assert.equal(row(job.job,packed,{cross_ripper_slasher:5}).rows.find(r=>r.id==='cross_ripper_slasher').learning,'conflict');
 assert.equal(row(job.job,'',{rolling_cutter:0}).rows.find(r=>r.id==='rolling_cutter').blocked,true);
 assert.equal(row(job.job,'').rows.find(r=>r.id==='rolling_cutter').learning,'unrecorded');
 assert.equal(row(job.job,'invalid').rows.find(r=>r.id==='rolling_cutter').learning,'unknown');
 assert.ok(row('warlock',packed).problem);
});
