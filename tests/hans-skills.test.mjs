import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {test} from 'node:test';
import {skillAncestors,careerRoutes,routeForJob,routeForSkill,jobsForSelection,searchSkillName} from '../src/skills.ts';

const data=JSON.parse(readFileSync(new URL('../public/data/skills.json',import.meta.url),'utf8'));
const talents=JSON.parse(readFileSync(new URL('../public/data/talents.json',import.meta.url),'utf8'));
const audit=JSON.parse(readFileSync(new URL('../docs/HANS_SOURCE_AUDIT.json',import.meta.url),'utf8'));

test('HANS skills encyclopedia is source-pinned, complete, and remains HANS only',()=>{
 assert.equal(data.server,'hans');
 assert.equal(data.schemaVersion,1);
 assert.equal(data.source.sha256,audit.skillsSoul.sha256);
 assert.equal(data.jobs.length,40);
 assert.equal(data.skills.length,246);
 assert.equal(new Set(data.skills.map(s=>s.id)).size,246);
 assert.equal(data.jobs.reduce((n,job)=>n+job.skills.length,0),246);
 const registry=new Map(data.skills.map(skill=>[skill.id,skill]));
 for(const job of talents.jobs){
  const matched=data.jobs.find(j=>j.id===job.job);
  assert.ok(matched,'Missing job '+job.job);
  assert.equal(matched.rank,job.rank);
  assert.deepEqual(matched.skills,job.skills.map(s=>s.id));
  for(const ref of job.skills){
   const skill=registry.get(ref.id);
   assert.ok(skill,'Missing skill '+ref.id);
   assert.equal(skill.icon,ref.icon);
   assert.ok(skill.name&&skill.originalName);
   assert.match(skill.icon,/^[a-z0-9_-]+$/i);
   assert.ok(skill.cooldown===null||(Number.isFinite(skill.cooldown)&&skill.cooldown>=0));
  }
 }
 assert.ok(data.skills.every(s=>/\p{Script=Han}/u.test(s.name)&&/\p{Script=Han}/u.test(s.description)&&! /\{\d+\}/.test(s.description)));
 assert.ok(data.skills.filter(s=>s.upgradeDescription).length>=100);
 assert.ok(data.skills.filter(s=>s.cooldown!==null).length>=180);
 assert.equal(registry.get('asura_strike').cooldown,4.9);
 assert.equal(registry.get('asura_strike').baseDamage,347);
 assert.equal(registry.get('call_spirits').baseDamage,54);
 assert.match(registry.get('call_spirits').description,/8 秒/);
 assert.match(registry.get('rolling_cutter').description,/5 層.*12%/);
 assert.equal(registry.get('potion_pitcher').cooldown,10);
 assert.match(registry.get('heal').description,/5%/);
 assert.equal(registry.get('bash').name,'狂擊');
 assert.match(registry.get('firebolt').description,/火球/);
 assert.equal(registry.get('meteor_storm').cooldown,14);
 assert.match(registry.get('comet').description,/彗星/);
 const thirdSkills=[...new Set(data.jobs.filter(j=>j.rank===3).flatMap(j=>j.skills))].map(id=>registry.get(id));
 assert.equal(thirdSkills.length,96);
 assert.ok(thirdSkills.every(s=>/[\u3400-\u9fff]/.test(s.name)),'All 96 third-job skill titles must use native HANS Chinese name mappings');
 assert.equal(registry.get('comet').name,'彗星術');
 assert.equal(registry.get('adoramus').name,'讚頌');
 assert.equal(registry.get('rolling_cutter').name,'迴旋斬');
 assert.equal(registry.get('cart_cannon').name,'推車砲');
 assert.equal(registry.get('aimed_bolt').name,'瞄準射擊');
 assert.equal(registry.get('dragon_breath').name,'龍息');
 assert.equal(registry.get('comet').originalName,'Comet Fall');
 assert.ok(data.skills.every(s=>!('image' in s)&&!('url' in s)),'Do not distribute game icons');
});
test('Ten first jobs form seventeen exact HANS career paths, including Super Novice and direct 1st-to-3rd lines',()=>{
 const routes=careerRoutes(data.jobs);
 assert.equal(data.jobs.filter(j=>j.rank===1).length,10);
 assert.equal(routes.length,17);
 const ids=new Set(routes.map(r=>r.id));
 assert.equal(ids.size,17,'A terminal job may not be in multiple branches');
 for(const route of routes){
  const direct=['ninja','gunslinger'].includes(route.base.id);
  const standalone=route.base.id==='super_novice';
  assert.deepEqual(route.jobs.map(j=>j.rank),standalone?[1]:direct?[1,3]:[1,2,3]);
 }
 const mage=routes.filter(r=>r.base.id==='mage');
 assert.deepEqual(mage.map(r=>r.id),['warlock','sorcerer']);
 assert.deepEqual(mage[0].jobs.map(j=>j.id),['mage','wizard','warlock']);
 assert.deepEqual(mage[1].jobs.map(j=>j.id),['mage','sage','sorcerer']);
 assert.deepEqual(routeForJob(data.jobs,'wizard').jobs.map(j=>j.id),['mage','wizard','warlock']);
 assert.deepEqual(routeForJob(data.jobs,'mage').jobs.map(j=>j.id),['mage','wizard','warlock']);
 assert.deepEqual(routeForSkill(data.jobs,'comet').jobs.map(j=>j.id),['mage','wizard','warlock']);
 assert.deepEqual(routeForJob(data.jobs,'kagerou_rank3').jobs.map(j=>j.id),['ninja','kagerou_rank3']);
 assert.deepEqual(routeForJob(data.jobs,'kagerou').jobs.map(j=>j.id),['ninja','kagerou_rank3']);
 assert.deepEqual(routeForJob(data.jobs,'rebellion_rank3').jobs.map(j=>j.id),['gunslinger','rebellion_rank3']);
 for(const base of data.jobs.filter(j=>j.rank===1)){
  const paths=routes.filter(r=>r.base.id===base.id);
  assert.ok(paths.length>=1&&paths.length<=2,'Expected one or two career choices for '+base.id);
 }
});
test('Job skill selection shows a complete first-to-third-job progression',()=>{
 const chain=jobsForSelection(data.jobs,'warlock').map(j=>j.id);
 assert.deepEqual(chain,['mage','wizard','warlock']);
 const mage=jobsForSelection(data.jobs,'mage').map(j=>j.id);
 for(const id of ['mage','wizard','sage','warlock','sorcerer'])assert.ok(mage.includes(id));
 assert.deepEqual(jobsForSelection(data.jobs,'warlock',3).map(j=>j.id),['warlock']);
 assert.deepEqual(jobsForSelection(data.jobs,'all',1).length,10);
 assert.deepEqual(jobsForSelection(data.jobs,'all',2).length,14);
 assert.deepEqual(jobsForSelection(data.jobs,'all',3).length,16);
 const byId=new Map(data.skills.map(s=>[s.id,s]));
 assert.ok(searchSkillName(byId.get('firebolt'),'火箭'));
 assert.ok(searchSkillName(byId.get('firebolt'),'fire bolt'));
 assert.ok(searchSkillName(byId.get('comet'),'彗星'));
 assert.ok(!searchSkillName(byId.get('comet'),'不存在的技能'));
});

const history=JSON.parse(readFileSync(new URL('../public/data/balance.json',import.meta.url),'utf8'));
test('HANS balance releases distinguish announcements from verified snapshot deltas',()=>{
 const newest=history.releases.find(r=>r.version==='0.14.3');
 const earlier=history.releases.find(r=>r.version==='0.14.1');
 const changes=(entry,id)=>entry.changes.find(change=>change.id===id).values;
 assert.equal(history.checkedAt,data.reviewedAt);
 assert.deepEqual(changes(earlier,'asura_strike').cooldown,[22,10]);
 assert.deepEqual(changes(newest,'asura_strike').cooldown,[10,4.9]);
 assert.deepEqual(changes(newest,'call_spirits').baseDamage,[16,54]);
 assert.equal(newest.changes.length,93);
 const hotfix=history.releases.find(r=>r.version==='0.15.2');
 const from0282=history.releases.slice(history.releases.findIndex(r=>r.version==='0.28.2'));
 assert.deepEqual(from0282.slice(0,8).map(r=>r.version),['0.28.2','0.28.1','0.28.0','0.27.1','0.27.0','0.26.0','0.25.1','0.25.0']);
 assert.equal(from0282[8].version,'0.24.0');
 assert.equal(from0282[9].version,'0.23.1');
 assert.equal(from0282[10].version,'0.22.1');
 assert.ok(history.releases.some(release=>release.version==='0.16.0'));
 assert.equal(hotfix.version,'0.15.2');
 assert.equal(hotfix.date,'2026-11-25');
 assert.deepEqual(hotfix.snapshots,['V0.14.5','V0.15.1']);
 assert.equal(hotfix.changes.length,0);
 const current=history.releases.find(r=>r.version==='0.14.5');
 assert.deepEqual(current.snapshots,['V0.14.4','V0.14.5']);
 assert.equal(current.changes.length,6);
 assert.equal(current.families.length,9);
 assert.equal(current.families.flatMap(family=>family.jobs).filter(job=>job.damage).length,29);
 assert.deepEqual(changes(current,'triple_action').baseDamage,[16,20]);
 assert.deepEqual(changes(current,'dragon_tail'),{cooldown:[10,8],baseDamage:[280,493]});
 assert.deepEqual(changes(current,'hammer_of_god'),{cooldown:[15,10],baseDamage:[300,1200]});
 assert.ok(newest.families.find(family=>family.id==='acolyte').jobs.find(job=>job.id==='monk').skillIds.includes('call_spirits'));
 const roots=new Set(data.jobs.filter(job=>job.rank===1).map(job=>job.id));
 for(const release of history.releases){
  const changeIds=new Set(release.changes.map(change=>change.id));
  const referenced=new Set();
  for(const family of release.families){
   assert.ok(roots.has(family.id));
   for(const job of family.jobs){
    const registry=data.jobs.find(entry=>entry.id===job.id);
    assert.ok(skillAncestors(job.id,data.jobs).has(family.id));
    assert.deepEqual(job.skillIds,registry.skills.filter(skillId=>changeIds.has(skillId)));
    for(const skillId of job.skillIds)referenced.add(skillId);
   }
  }
  assert.deepEqual(referenced,changeIds);
 }
 assert.ok(history.releases.some(entry=>entry.version==='0.8.0'&&!entry.snapshots&&entry.changes.length===0));
});

test('level-1 skill descriptions keep the sentences the client appends after registration',async()=>{
 const {readFileSync}=await import('node:fs');
 const list=JSON.parse(readFileSync(new URL('../public/data/skills.json',import.meta.url),'utf8')).skills;
 const text=id=>list.find(s=>s.id===id).description;
 assert.ok(text('auto_counter').endsWith('會套用反擊天賦的命中效果。'));
 assert.ok(text('asura_strike').endsWith('近戰距離的強化對它沒有作用。'));
 for(const id of ['sandman','lullaby'])assert.ok(text(id).includes('這裡的「睡眠」就是暈眩'));
 assert.equal(text('kunai_splash'),'向八個方向射出 16 把苦無（每個方向 2 把），每把都會貫穿一個敵人。');
});

test('mage deity entries follow the V0.17.3 per-skill effects',async()=>{
 const {readFileSync}=await import('node:fs');
 const data=JSON.parse(readFileSync(new URL('../src/combat-compatibility.json',import.meta.url),'utf8'));
 assert.equal(data.deityVersion,'0.17.3');
 const names={firebolt:'火球術',coldbolt:'冰霜累積',lightning:'連鎖電擊',soul_strike:'吸魂術',napalm:'念力連擊',fire_wall:'火柱攻擊',frost_diver:'冰霜爆裂',sight:'火之獵殺',thunderstorm:'怒雷強擊'};
 for(const [id,name] of Object.entries(names)){
  assert.ok(data.deities[id].triggers[0].startsWith(name),id);
  assert.ok(!data.deities[id].bonuses.some(b=>/出血|冰凍機率|暈眩機率|標記|濺射/.test(b)),id);
 }
 assert.ok(!data.skills.frost_diver.some(r=>r.statId==='splash'||r.condition==='要先有神祇的額外濺射'));
});
