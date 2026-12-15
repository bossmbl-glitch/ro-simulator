// Rebuild the public history from release notes and SHA-reviewed client snapshots.
const {readSkillSnapshot} = require('./import-hans-skills.cjs');
const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const {checkedAt,releases} = require('../docs/HANS_BALANCE_RELEASES.json');
const audit = require('../docs/HANS_SOURCE_AUDIT.json');
const current = require('../public/data/skills.json');
const bossBalance = require('../src/data/hans-boss-skill-multipliers.json');
const layerData = require('../src/data/hans-job-balance-layers.json');
const expeditionChanges = require('../src/data/hans-v0221.json');
const update1210 = require('../src/data/hans-20261210.json');
const latestOnly = process.argv.includes('--latest-only');
const previous = latestOnly ? require('../public/data/balance.json') : null;
const root = path.resolve(__dirname,'..');
const evidenceFlag = process.argv.indexOf('--evidence');
const evidence = evidenceFlag < 0 ? path.join(root,'evidence') : process.argv[evidenceFlag+1];

const versions = [...audit.skillHistory,audit.skillsSoul];
const snapshots = new Map();
function readSnapshot(index) {
  if (snapshots.has(index)) return snapshots.get(index);
  const meta = versions[index-1];
  assert.ok(meta,'Unknown audited snapshot ' + index);
  const {skills} = readSkillSnapshot(meta,index,path.join(evidence,meta.directory,meta.file));
  const result = new Map(skills.map(skill => [skill.id,skill]));
  snapshots.set(index,result);
  return result;
}
function compare(release) {
  if (!release.before || !release.after) return [];
  const before = readSnapshot(release.before), after = readSnapshot(release.after);
  const fields = ['cooldown','baseDamage'];
  return [...after].flatMap(([id,skill]) => {
    const old = before.get(id);
    if (!old) return [];
    const values = Object.fromEntries(fields.flatMap(field => (
      old[field] != null && skill[field] != null && old[field] !== skill[field]
        ? [[field,[old[field],skill[field]]]] : []
    )));
    return Object.keys(values).length ? [{id,name:skill.name,values}] : [];
  });
}
const jobs=new Map(current.jobs.map(job=>[job.id,job]));
const roots=current.jobs.filter(job=>job.rank===1);
function rootJob(job) {
  const visited=new Set();
  while(job.base){
    assert.ok(jobs.has(job.base)&&!visited.has(job.id),'Invalid HANS career path: '+job.id);
    visited.add(job.id);
    job=jobs.get(job.base);
  }
  assert.equal(job.rank,1);
  return job.id;
}
const familyJobs=new Map(roots.map(root=>[root.id,current.jobs.filter(job=>rootJob(job)===root.id)]));

// V0.18.0 global multiplier layers: old = M, raid = ER, solo = ES (each falls back to M, then 1); K/B multiply per damage source.
function jobLayers() {
  const sourceName = id => layerData.basicAttackLabels[id] || current.skills.find(skill => skill.id === id)?.name;
  const wikiId = id => layerData.idMap[id] || id;
  const ids = new Set([...Object.keys(layerData.ER),...Object.keys(layerData.ES),...Object.keys(layerData.K),...Object.keys(layerData.B)]);
  const result = {};
  for (const sourceId of ids) {
    const id = wikiId(sourceId);
    assert.ok(jobs.has(id),'Unknown HANS balance job: '+sourceId);
    const before = layerData.M[sourceId] ?? 1;
    const raid = layerData.ER[sourceId] ?? before, solo = layerData.ES[sourceId] ?? before;
    const sources = Object.entries(layerData.K[sourceId] || {}).flatMap(([skillId,[inRaid,inSolo]]) => {
      assert.ok(sourceName(skillId),'Unknown HANS balance source: '+skillId);
      return inRaid !== 1 || inSolo !== 1 ? [{id:skillId,name:sourceName(skillId),raid:inRaid,solo:inSolo,basic:skillId.startsWith('atk_')}] : [];
    });
    const basic = layerData.B[sourceId]?.atk_gun;
    if (raid === before && solo === before && !sources.length && !basic) continue;
    result[id] = {raid:[before,raid],solo:[before,solo],sources,...basic&&{gunBasic:basic},...layerData.pending[sourceId]&&{pending:layerData.pending[sourceId]}};
  }
  return result;
}
function groupByFamily(changes,jobDamage={},bossSkills={},layers={},expeditionBalance={},advThirdJob=false) {
  for(const id of Object.keys(expeditionBalance))
    assert.ok(jobs.has(layerData.idMap[id] || id),'Unknown HANS expedition job: '+id);
  const expeditions = new Map(Object.entries(expeditionBalance).map(([id,values]) => [layerData.idMap[id] || id,values]));
  const advMap = advThirdJob ? new Map(update1210.advancedThirdJob.entries.map(entry => [entry.jobId, entry])) : new Map();
  const changed=new Set(changes.map(skill=>skill.id));
  for(const [id,multiplier] of Object.entries(jobDamage))
    assert.ok(jobs.has(id)&&Number.isFinite(multiplier)&&multiplier>1,'Invalid HANS job damage: '+id);
  return roots.flatMap(root=>{
    const jobs=familyJobs.get(root.id).flatMap(({id,name,rank,skills})=>{
      const skillIds=skills.filter(skillId=>changed.has(skillId));
      const damage=jobDamage[id];
      const boss=bossSkills[id];
      const layer=layers[id];
      const expedition=expeditions.get(id);
      const adv=advMap.get(id);
      const sn=advThirdJob && id==='super_novice' ? update1210.superNovice : null;
      if (!skillIds.length && !damage && !boss && !layer && !expedition && !adv && !sn) return [];
      return [{
        id,name,rank,skillIds,
        ...expedition&&{expeditionBalance:expedition},
        ...adv&&{advancedSignature:{transcendentName:adv.transcendentName,rebirthRequired:update1210.advancedThirdJob.rebirthRequired,skills:adv.skills}},
        ...sn&&{superNoviceGrowth:sn},
        ...layer&&{layers:layer},
        ...damage&&{damage:[1,damage]},
        ...boss&&{bossSkills:Object.entries(boss).map(([skillId,multiplier])=>({
          id:skillId,name:current.skills.find(skill=>skill.id===skillId).name,multiplier
        }))}
      }];
    });
    return jobs.length ? [{id:root.id,name:root.id==='super_novice'?root.name:root.name+'系',jobs}] : [];
  });
}
assert.equal(current.source.sha256,audit.skillsSoul.sha256);
assert.equal(checkedAt,current.reviewedAt);
const output = {
  checkedAt,
  releases:releases.map(({before,after,jobDamage,bossSkills,jobLayers:withLayers,extraChanges,expeditionBalance,advancedThirdJob,...release},index) => {
    if(latestOnly&&!expeditionBalance&&!advancedThirdJob&&previous?.releases.some(r=>r.version===release.version||(release.version==='0.15.2'&&r.version==='0.15.1'&&r.date===release.date))){
      // Reuse already reviewed historical projections when old local source files are unavailable.
      const cached=previous.releases.find(r=>r.version===release.version||(release.version==='0.15.2'&&r.version==='0.15.1'&&r.date===release.date));
      assert.ok(cached&&cached.date===release.date,'Missing historical projection '+release.version);
      return {...cached,...release};
    }
    if(bossSkills)assert.equal(release.version,bossBalance.version);
    const changes = [...compare({...release,before,after}),...(extraChanges||[]).map(({id,values}) => {
      const skill = current.skills.find(row => row.id === id);
      assert.ok(skill,'Unknown HANS balance skill: '+id);
      return {id,name:skill.name,values,reviewed:true};
    })];
    return {
      ...release,
      ...(before && after ? {snapshots:[before,after].map(i=>versions[i-1].version ? 'V'+versions[i-1].version : versions[i-1].date)} : {}),
      changes, families:groupByFamily(changes,jobDamage,bossSkills?bossBalance.jobs:{},withLayers?jobLayers():{},expeditionBalance?expeditionChanges.jobMultipliers:{},Boolean(advancedThirdJob))
    };
  })
};
fs.writeFileSync(path.join(root,'public/data/balance.json'),JSON.stringify(output,null,2)+'\n');
