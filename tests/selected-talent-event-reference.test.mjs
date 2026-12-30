import test from 'node:test';import assert from 'node:assert/strict';
import talents from '../public/data/talents.json' with {type:'json'};
import {createCareer,encodeCareer,talentList} from '../src/talents.ts';
import {selectedTalentEventFacts as get,selectedTalentEventReferences as rows} from '../src/selected-talent-event-reference.ts';
test('selected thief talent independent from cards, invalid/empty saves do not imply selected',()=>{
 const job='guillotine_cross',career=createCareer(talents,talents.jobs.find(j=>j.job===job));
 career.builds.thief=Object.fromEntries(Object.entries({improve_dodge:5,stealth:5,hiding_cd:3,breath:2,hiding_dur:3,opportunist:3,caltrop_count:2,tough:3,instinct:3,ambush:1}).map(([k,v])=>['thief.2.'+k,v]));
 const packed=encodeCareer(talents,career);
 const found=get(talents,job,packed,'rolling_cutter');
 assert.ok(found.some(x=>x.nodeId==='thief.2.ambush'&&x.finalDamage===null));
 delete career.builds.thief['thief.2.ambush'];assert.ok(!get(talents,job,encodeCareer(talents,career),'rolling_cutter').some(x=>x.nodeId==='thief.2.ambush'));
 assert.deepEqual(get(talents,job,'','rolling_cutter'),[]);
 const nodes=new Set(talents.jobs.flatMap(j=>talentList(j).map(n=>n.id)));
 assert.equal(new Set(rows.map(r=>r.nodeId)).size,rows.length);assert.ok(rows.every(r=>nodes.has(r.nodeId)));
});
