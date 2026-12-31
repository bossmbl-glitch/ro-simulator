import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {test} from 'node:test';
import {jobSkillReference,referenceSkillFields,unmatchedSkillIds} from '../src/job-skill-reference.ts';
const catalog=JSON.parse(readFileSync(new URL('../public/data/skills.json',import.meta.url),'utf8'));

test('current job skill references include only registered ancestors, never future or sibling jobs',()=>{
 for(const job of catalog.jobs){
  const groups=jobSkillReference(catalog,job.id);
  assert.equal(groups.at(-1).job.id,job.id);
  assert.ok(groups.flatMap(g=>g.entries).every(e=>e.skill?.id===e.id));
  for(let i=1;i<groups.length;i++)assert.equal(groups[i].job.base,groups[i-1].job.id);
 }
 assert.deepEqual(jobSkillReference(catalog,'mage').map(g=>g.job.id),['mage']);
 assert.deepEqual(jobSkillReference(catalog,'wizard').map(g=>g.job.id),['mage','wizard']);
 assert.deepEqual(jobSkillReference(catalog,'warlock').map(g=>g.job.id),['mage','wizard','warlock']);
 assert.deepEqual(jobSkillReference(catalog,'sorcerer').map(g=>g.job.id),['mage','sage','sorcerer']);
 assert.deepEqual(jobSkillReference(catalog,'kagerou').map(g=>g.job.id),['ninja','kagerou_rank3']);
 assert.deepEqual(jobSkillReference(catalog,'super_novice').map(g=>g.job.id),['super_novice']);
 assert.equal(jobSkillReference(catalog,'not_registered'),null);
 assert.equal(jobSkillReference({...catalog,server:'coffee'},'mage'),null);
});

test('incomplete registry preserves unknown skill ID and refuses broken career ancestry',()=>{
 const copy=structuredClone(catalog);
 const mage=copy.jobs.find(job=>job.id==='mage');
 mage.skills.push('unknown_skill');
 assert.equal(jobSkillReference(copy,'mage')[0].entries.at(-1).skill,null);
 mage.base='mage';
 assert.equal(jobSkillReference(copy,'mage'),null);
 mage.base='missing';
 assert.equal(jobSkillReference(copy,'mage'),null);
});


test('reference fields preserve explicit zero and do not use absent, mismatched or invalid values',()=>{
 const fixture={id:'fixture',baseDamage:0,cooldown:0,upgradeDescription:'test only'};
 assert.deepEqual(referenceSkillFields('fixture',fixture,'v1'),{version:'v1',baseDamage:0,cooldown:0,upgradeDescription:'test only'});
 const absent={version:null,baseDamage:null,cooldown:null,upgradeDescription:null};
 assert.deepEqual(referenceSkillFields('other',fixture,'v1'),absent);
 assert.deepEqual(referenceSkillFields('fixture',fixture,undefined),absent);
 assert.deepEqual(referenceSkillFields('fixture',null,'v1'),absent);
 assert.deepEqual(referenceSkillFields('fixture',{...fixture,baseDamage:Infinity,cooldown:-1,upgradeDescription:' '},'v1'),{...absent,version:'v1'});
 assert.deepEqual(referenceSkillFields('fixture',{...fixture,baseDamage:null,cooldown:null,upgradeDescription:null},'v1'),{...absent,version:'v1'});
 const groups=jobSkillReference(catalog,'mage');
 assert.deepEqual(unmatchedSkillIds(groups,['firebolt','comet','unknown']),['comet','unknown']);
});

import {talentSkillNodeLinks,talentSkillPathLinks,roleTalentSkillLinks} from '../src/job-skill-reference.ts';
import {createCareer,encodeCareer} from '../src/talents.ts';
import {localizeTalentCatalog} from '../src/talent-zh.ts';
const talentCatalog=JSON.parse(readFileSync(new URL('../public/data/talents.json',import.meta.url),'utf8'));
test('all published talent learning nodes have a unique registered skill identity; mismatched and duplicate registration stay unknown',()=>{
 const all=talentCatalog.jobs.flatMap(job=>talentSkillNodeLinks(catalog,job));
 assert.equal(all.length,182);assert.ok(all.every(link=>link.skillId!==null));
 const paths=talentCatalog.jobs.flatMap(job=>talentSkillPathLinks(catalog,job));
 assert.equal(paths.length,960);assert.ok(paths.every(path=>path.skillId!==null));
 assert.equal(paths.find(path=>path.nodeId==='guillotine_cross.0.s1a1').skillId,'rolling_cutter');
 assert.deepEqual(localizeTalentCatalog(talentCatalog,catalog).jobs.flatMap(job=>talentSkillNodeLinks(catalog,job)).map(x=>x.skillId),all.map(x=>x.skillId));
 const job=structuredClone(talentCatalog.jobs.find(j=>j.job==='guillotine_cross'));
 const node=job.branches[0].talents.find(n=>n.learn);
 node.icon='not-an-audited-icon';
 assert.equal(talentSkillNodeLinks(catalog,job).find(x=>x.nodeId===node.id).skillId,null);
 node.icon='gc_rollingcutter';job.skills.push(job.skills[0]);
 assert.equal(talentSkillNodeLinks(catalog,job).find(x=>x.nodeId===node.id).skillId,null);
});
test('saved talent nodes distinguish chosen rank, unchosen, absent and corrupt; no claim of learned game skill',()=>{
 const job=talentCatalog.jobs.find(j=>j.job==='guillotine_cross');
 const node=job.branches[0].talents.find(n=>n.learn);
 const career=createCareer(talentCatalog,job,{[node.id]:1,'guillotine_cross.0.p0':4,'guillotine_cross.0.s1a1':1});
 const packed=encodeCareer(talentCatalog,career);
 const get=(p,j='guillotine_cross')=>roleTalentSkillLinks(catalog,talentCatalog,j,p);
 const selected=get(packed),row=selected.rows.find(r=>r.nodeId===node.id);
 assert.equal(selected.problem,null);assert.equal(row.skillId,'rolling_cutter');assert.equal(row.state,'selected');assert.equal(row.rank,1);
 assert.deepEqual(row.selectedPaths.map(p=>[p.nodeId,p.rank]),[['guillotine_cross.0.s1a1',1]]);
 assert.equal(selected.rows.find(r=>r.skillId==='cross_ripper_slasher').selectedPaths.length,0);
 assert.equal(selected.rows.find(r=>r.skillId==='cross_ripper_slasher').state,'not-selected');
 assert.equal(get('').rows.find(r=>r.skillId==='rolling_cutter').state,'unrecorded');
 assert.equal(get('invalid').rows.find(r=>r.skillId==='rolling_cutter').state,'unknown');
 assert.ok(get(packed,'warlock').problem);assert.ok(get(packed,'warlock').rows.every(r=>r.state==='unknown'));
 assert.equal(get('').rows.some(r=>r.jobId==='warlock'),false);
});

test('promoted basic registration is separate model availability, not a confirmed learned game skill',async()=>{
 const {promotedBasicSkillCandidates}=await import('../src/job-skill-reference.ts');
 const job=talentCatalog.jobs.find(j=>j.job==='guillotine_cross');
 const node=job.branches[0].talents.find(n=>n.learn);
 const packed=encodeCareer(talentCatalog,createCareer(talentCatalog,job,{[node.id]:1}));
 const ids=promotedBasicSkillCandidates(catalog,talentCatalog,job.job,packed);
 assert.equal(ids.length,8);assert.ok(ids.includes('fan_of_knives'));
 assert.deepEqual(promotedBasicSkillCandidates(catalog,talentCatalog,job.job,''),[]);
 assert.deepEqual(promotedBasicSkillCandidates(catalog,talentCatalog,job.job,'invalid'),[]);
 assert.deepEqual(promotedBasicSkillCandidates(catalog,talentCatalog,'thief',packed),[]);
 assert.equal(roleTalentSkillLinks(catalog,talentCatalog,job.job,packed).rows.some(r=>r.jobId==='thief'),false,'model availability is not learned-path proof');
});
