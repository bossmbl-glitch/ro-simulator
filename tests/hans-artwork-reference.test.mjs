import assert from 'node:assert/strict';
import fs from 'node:fs';
import {test} from 'node:test';
import skills from '../public/data/skills.json' with {type:'json'};
import talents from '../public/data/talents.json' with {type:'json'};
import {createHansArtworkReferenceIndex,resolveHansSkillArtwork,resolveHansTalentArtwork} from '../src/hans-artwork-reference.ts';
const privateOptIn={audience:'private-preview',externalArtworkEnabled:true};
test('all archived skills, branches and nodes have legal mappings; exact skill icon crosscheck',()=>{
 const x=createHansArtworkReferenceIndex(skills,talents);
 assert.ok(x);
 assert.deepEqual(x.counts.skills,{total:246,mapped:246,missing:0,invalid:0,unique:246});
 assert.deepEqual(x.counts.talentSkills,{total:246,mapped:246,missing:0,invalid:0,unique:246});
 assert.deepEqual(x.counts.nodes,{total:3013,mapped:3013,missing:0,invalid:0,unique:1441});
 assert.deepEqual(x.counts.branches,{total:118,mapped:118,missing:0,invalid:0,unique:116});
 assert.equal(x.counts.uniqueIcons,1459);
 const skill=x.resolveSkill('bash',privateOptIn);
 assert.equal(skill.src,'https://ro.hans-webgametw.com/assets/icons/sm_bash.png');
 assert.equal(skill.referrerPolicy,'no-referrer');
 assert.equal(skill.source.currentAvailability,'not-individually-reverified');
 const node=talents.jobs[0].branches[0].talents[0];
 assert.equal(x.resolveTalentNode(node.id,privateOptIn).iconId,node.icon);
 assert.equal(x.resolveTalentBranch('swordsman',0,privateOptIn).iconId,'sm_bash');
});
test('policy defaults off, public cannot use remote assets, illegal/unregistered IDs rejected',()=>{
 const x=createHansArtworkReferenceIndex(skills,talents);
 for(const policy of [undefined,{audience:'public',externalArtworkEnabled:true},{audience:'private-preview',externalArtworkEnabled:false}]){
  assert.equal(x.resolveSkill('bash',policy),null);
  assert.equal(x.resolveIconId('sm_bash',policy),null);
 }
 for(const id of ['../sm_bash','sm_bash.png','https://example.invalid/icon','sm_bash?x','not-an-archived-icon',null,undefined])assert.equal(x.resolveIconId(id,privateOptIn),null);
 assert.equal(x.resolveTalentNode('nope',privateOptIn),null);
 assert.equal(x.resolveTalentBranch('swordsman',999,privateOptIn),null);
 assert.equal(createHansArtworkReferenceIndex({...skills,source:{...skills.source,sha256:'wrong'}},talents),null);
 assert.equal(createHansArtworkReferenceIndex(skills,{...talents,gameThirdJobSourceSha256:'wrong'}),null);
 const altered=structuredClone(skills);altered.skills.find(s=>s.id==='bash').icon='other';
 assert.equal(createHansArtworkReferenceIndex(altered,talents),null);
});
test('component has no retry or local asset copy, falls back on absent reference or image error',()=>{
 const text=fs.readFileSync(new URL('../src/HansOfficialArtwork.tsx',import.meta.url),'utf8');
 assert.match(text,/if\(!reference\|\|policy\?\.audience!=='private-preview'/);
 assert.match(text,/onError=\{\(\)=>setFailed\(true\)\}/);
 assert.match(text,/if\(failed\|\|/);
 assert.match(text,/loading="lazy"/);
 assert.match(text,/referrerPolicy="no-referrer"/);
 assert.doesNotMatch(text,/\bfetch\(|XMLHttpRequest|localStorage|indexedDB/);
});

test('page-local lookups work without fetching the other registry',()=>{
 assert.equal(resolveHansSkillArtwork(skills,'bash',privateOptIn).iconId,'sm_bash');
 const node=talents.jobs[0].branches[0].talents[0];
 assert.equal(resolveHansTalentArtwork(talents,node.icon,privateOptIn).iconId,node.icon);
 assert.equal(resolveHansTalentArtwork(talents,'no-such-icon',privateOptIn),null);
 assert.equal(resolveHansSkillArtwork(skills,'bash'),null);
 assert.equal(resolveHansTalentArtwork(talents,node.icon),null);
});
