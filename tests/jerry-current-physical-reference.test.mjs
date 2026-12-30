import {test} from 'node:test';
import assert from 'node:assert/strict';
import catalog from '../public/data/skills.json' with {type:'json'};
import {jerryCurrentHunterReference as get} from '../src/jerry-current-physical-reference.ts';
test('JERRY current isolated component references use only frozen catalog base and exact ancestry',()=>{
 const counts={archer:4,hunter:6,ranger:9};
 for(const [job,count] of Object.entries(counts)){
  const known=catalog.skills.map(s=>get(catalog,job,s.id)).filter(Boolean);
  assert.equal(known.length,count);
  assert.ok(known.every(row=>row.kind==='ranged'&&row.sourceVersion==='0.28.31'&&row.base>0));
 }
 assert.equal(get(catalog,'hunter','arrow_shower').base,22);
 assert.equal(get(catalog,'hunter','beast_strafing').base,75);
 assert.equal(get(catalog,'ranger','arrow_storm').base,23);
 assert.equal(get(catalog,'ranger','aimed_bolt').base,184);
 assert.match(get(catalog,'ranger','aimed_bolt').notes,/未暈眩/);
 assert.equal(get(catalog,'archer','beast_strafing'),null);
 assert.equal(get(catalog,'hunter','aimed_bolt'),null);
 assert.equal(get(catalog,'sniper','arrow_shower'),null);
});
test('No missing base, hybrid, support or different catalog becomes a zero or estimated numeric damage',()=>{
 for(const id of ['double_strafe','blitz_beat','claymore_trap','warg_strike','electric_shocker','concentration','detecting','sandman','fear_breeze','arcane_shot','fire_arrow']){
  assert.equal(get(catalog,'ranger',id),null,id);
 }
 const moved={...catalog,source:{...catalog.source,sha256:'different'}};
 assert.equal(get(moved,'hunter','beast_strafing'),null);
 const version={...catalog,source:{...catalog.source,version:'unknown'}};
 assert.equal(get(version,'hunter','beast_strafing'),null);
 const altered={...catalog,skills:catalog.skills.map(s=>s.id==='beast_strafing'?{...s,baseDamage:999}:s)};
 assert.equal(get(altered,'hunter','beast_strafing'),null);
});
