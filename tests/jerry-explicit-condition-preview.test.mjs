import assert from 'node:assert/strict';
import {test} from 'node:test';
import {readFileSync} from 'node:fs';
import ts from 'typescript';
import {createElement} from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import catalog from '../public/data/skills.json' with {type:'json'};
import {estimateJerryCurrentHit} from '../src/jerry-current-hit.ts';
import {jerryCurrentMagicReference} from '../src/jerry-current-magic-reference.ts';

// Compile this one isolated TSX component in memory so the node tests can
// exercise its pure adapter and first render without a browser or site state.
const sourceUrl=new URL('../src/JerryExplicitConditionPreview.tsx',import.meta.url);
const compiled=ts.transpileModule(readFileSync(sourceUrl,'utf8'),{compilerOptions:{module:ts.ModuleKind.ESNext,target:ts.ScriptTarget.ES2022,jsx:ts.JsxEmit.ReactJSX}}).outputText;
const rewritten=compiled.replace(/from ["']([^"']+)["']/g,(_,specifier)=>'from '+JSON.stringify(specifier.startsWith('.')?new URL(specifier,sourceUrl).href:import.meta.resolve(specifier)));
const {JerryExplicitConditionPreview,jerryExplicitConditionFields:fields,resolveJerryExplicitConditionPreview:get}=await import('data:text/javascript;base64,'+Buffer.from(rewritten).toString('base64'));
const panel={meleeAtk:100,rangedAtk:120,matk:150,damageBonus:20,critMult:2};
const g=(job,skill,values,bonus=0)=>get(catalog,job,skill,values,panel,bonus);
test('default unknown: native controls have blank options, no hidden inferred condition or damage',()=>{
 for(const [job,skill,required] of [['soul_reaper','soul_explosion',['souls','target']],['warlock','jack_frost',['frozen']],['arch_bishop','judex',['target','undead']],['guillotine_cross','cross_ripper_slasher',['stacks']],['hunter','beast_strafing',['targetClass']],['ranger','aimed_bolt',['stunned']]]){
  assert.deepEqual(fields(catalog,job,skill).fields,required);
  const r=g(job,skill,{});
  assert.equal(r.status,'unknown');assert.equal(r.normal,null);assert.equal(r.dps,null);
  const html=renderToStaticMarkup(createElement(JerryExplicitConditionPreview,{catalog,job,skill,panel}));
  assert.equal((html.match(/<option value="" selected="">未指定<\/option>/g)||[]).length,required.length,skill);
  assert.doesNotMatch(html,/data-jerry-explicit-hit=/);
 }
 assert.equal(g('hunter','jack_frost',{frozen:'yes'}),null);
 assert.equal(g('warlock','jack_frost',{frozen:'unknown'}).status,'unknown');
 assert.equal(g('soul_reaper','soul_explosion',{souls:'0'}).status,'unknown');
 assert.equal(g('soul_reaper','soul_explosion',{souls:'01',target:'primary'}).status,'unknown');
 assert.equal(g('warlock','jack_frost',{frozen:'yes',undead:'no'}).status,'unknown');
});
test('explicit conditions feed one adjusted base and exact ordinary kernel without reapplication',()=>{
 const ref=jerryCurrentMagicReference(catalog,'warlock','jack_frost');
 const ordinary=estimateJerryCurrentHit(ref,'warlock','jack_frost',3,panel,12);
 assert.equal(g('warlock','jack_frost',{frozen:'no'},12).normal,ordinary.normal);
 const frozen=g('warlock','jack_frost',{frozen:'yes'},12);
 assert.equal(frozen.base,43);assert.equal(frozen.adjustedBase,86);
 assert.equal(frozen.normal,ordinary.normal*2);assert.equal(frozen.dps,null);
 const soul=g('soul_reaper','soul_explosion',{souls:'0',target:'nearby'});
 assert.equal(soul.base,30);assert.equal(soul.adjustedBase,15);
 assert.equal(soul.normal,estimateJerryCurrentHit({kind:'magic',base:15,sourceVersion:'0.28.31',notes:'test'},'soul_reaper','soul_explosion',3,panel).normal);
 const all=g('guillotine_cross','cross_ripper_slasher',{stacks:'5'});
 assert.equal(all.base,71);assert.ok(Math.abs(all.adjustedBase-113.6)<1e-9);
 const undead=g('arch_bishop','judex',{target:'nearby',undead:'yes'});
 assert.equal(undead.adjustedBase,75);assert.equal(undead.factors.length,2);
});
test('hunter boss/elite and missing/hybrid bases remain factor only, not falsely normal-target damage',()=>{
 const normal=g('hunter','beast_strafing',{targetClass:'normal'});
 assert.ok(normal.normal>0);assert.equal(normal.adjustedBase,75);
 for(const targetClass of ['boss','elite']){
  const r=g('hunter','beast_strafing',{targetClass});
  assert.equal(r.status,'factor-only');assert.equal(r.adjustedBase,112.5);assert.equal(r.normal,null);
 }
 const stunned=g('ranger','aimed_bolt',{stunned:'yes'});
 assert.equal(stunned.adjustedBase,368);assert.ok(stunned.normal>0);
 for(const [j,s,v] of [['hunter','blitz_beat',{}],['arch_bishop','heal',{undead:'yes'}],['soul_reaper','curse_explosion',{cursed:'yes'}]]){
  const r=g(j,s,v);assert.equal(r.status,'factor-only');assert.equal(r.base,null);assert.equal(r.normal,null);assert.equal(r.dps,null);
 }
});

test('archived counterattack is explicit, primary-only and uses current role melee panel once',()=>{
 for(const [job,rank] of [['knight',2],['rune_knight',3]]){
  assert.deepEqual(fields(catalog,job,'auto_counter').fields,['receivedHit','counterTarget']);
  const html=renderToStaticMarkup(createElement(JerryExplicitConditionPreview,{catalog,job,skill:'auto_counter',panel}));
  assert.match(html,/已受到敵人命中/);assert.match(html,/反擊目標/);
  assert.equal((html.match(/<option value="" selected="">未指定<\/option>/g)||[]).length,2);
  assert.doesNotMatch(html,/data-jerry-explicit-hit=/);
  assert.equal(g(job,'auto_counter',{}).status,'unknown');
  assert.equal(g(job,'auto_counter',{receivedHit:'yes'}).status,'unknown');
  const no=g(job,'auto_counter',{receivedHit:'no'});assert.equal(no.status,'not-triggered');assert.equal(no.normal,null);
  assert.match(no.notes,/未成立/);
  const splash=g(job,'auto_counter',{receivedHit:'yes',counterTarget:'splash'});
  assert.equal(splash.status,'factor-only');assert.equal(splash.adjustedBase,null);assert.equal(splash.normal,null);
  const yes={receivedHit:'yes',counterTarget:'primary'};
  const main=g(job,'auto_counter',yes,12);
  const expected=estimateJerryCurrentHit({kind:'melee',base:63,sourceVersion:'0.28.31',notes:'test'},job,'auto_counter',rank,panel,12);
  assert.equal(main.adjustedBase,63);assert.equal(main.normal,expected.normal);assert.equal(main.dps,null);
  assert.match(main.notes,/反擊天賦/);
  assert.equal(get(catalog,job,'auto_counter',yes,{...panel,rangedAtk:900,matk:900},12).normal,main.normal);
  assert.notEqual(get(catalog,job,'auto_counter',yes,{...panel,meleeAtk:150},12).normal,main.normal);
  assert.equal(get(catalog,job,'auto_counter',yes,{...panel,meleeAtk:NaN},12).normal,null);
 }
 assert.equal(g('crusader','auto_counter',{receivedHit:'yes',counterTarget:'primary'}),null);
});
test('archived genesis permits neutral or single non-unity factor only, no five-hit total',()=>{
 const job='royal_guard',skill='genesis_ray';
 const html=renderToStaticMarkup(createElement(JerryExplicitConditionPreview,{catalog,job,skill,panel}));
 assert.match(html,/身邊敵人數量/);assert.match(html,/10 隻以上（增傷上限）/);
 assert.equal((html.match(/<option value="" selected="">未指定<\/option>/g)||[]).length,2);
 assert.doesNotMatch(html,/data-jerry-explicit-hit=/);
 assert.equal(g(job,skill,{nearbyEnemies:'0'}).status,'unknown');
 assert.equal(g(job,skill,{nearbyEnemies:'',undead:'no'}).status,'unknown');
 for(const [n,undead,expected] of [['0','no',21],['0','yes',42],['2','no',21*1.03],['10','no',21*1.15]]){
  const r=g(job,skill,{nearbyEnemies:n,undead},12);
  assert.equal(r.adjustedBase,expected);
  assert.equal(r.normal,estimateJerryCurrentHit({kind:'melee',base:expected,sourceVersion:'0.28.31',notes:'test'},job,skill,3,panel,12).normal);
  assert.equal(r.dps,null);
 }
 const both=g(job,skill,{nearbyEnemies:'2',undead:'yes'});
 assert.deepEqual(both.factors,[{label:'身邊敵人數量',multiplier:1.03},{label:'目標為不死系',multiplier:2}]);
 assert.equal(both.status,'factor-only');assert.equal(both.normal,null);assert.equal(both.adjustedBase,null);
 assert.match(both.notes,/疊算順序未核/);
 assert.equal(g(job,skill,{nearbyEnemies:'11',undead:'no'}).status,'unknown');
 assert.equal(g(job,skill,{nearbyEnemies:'01',undead:'no'}).status,'unknown');
 assert.equal(g('rune_knight',skill,{nearbyEnemies:'0',undead:'no'}),null);
 for(const c of [{...catalog,source:{...catalog.source,version:'0.28.42'}},{...catalog,skills:catalog.skills.map(s=>s.id===skill?{...s,baseDamage:999}:s)}])assert.equal(get(c,job,skill,{nearbyEnemies:'0',undead:'no'},panel),null);
 for(const [j,s] of [['sura','tiger_cannon'],['rebellion_rank3','dragon_tail'],['sura','rampage_blaster']])assert.equal(fields(catalog,j,s),null);
});

test('merchant historical mark is explicit, once on normal target; boss factor only',()=>{
 for(const job of ['merchant','blacksmith','mechanic','alchemist','genetic']){
  assert.deepEqual(fields(catalog,job,'mammonite').fields,['merchantTarget','merchantMark']);
  const html=renderToStaticMarkup(createElement(JerryExplicitConditionPreview,{catalog,job,skill:'mammonite',panel}));
  assert.match(html,/撒錢術標記已生效/);assert.match(html,/舊版維基審閱文字/);assert.doesNotMatch(html,/data-jerry-explicit-hit=/);
  const r=g(job,'mammonite',{});assert.equal(r.status,'unknown');assert.equal(r.normal,null);
  const yes=g(job,'mammonite',{merchantTarget:'normal',merchantMark:'yes'}),no=g(job,'mammonite',{merchantTarget:'normal',merchantMark:'no'});
  assert.equal(yes.adjustedBase,279);assert.equal(no.adjustedBase,186);assert.ok(Math.abs(yes.normal/no.normal-1.5)<1e-12);assert.equal(yes.dps,null);
  const boss=g(job,'mammonite',{merchantTarget:'boss',merchantMark:'yes'});assert.equal(boss.status,'factor-only');assert.equal(boss.normal,null);assert.equal(boss.adjustedBase,null);assert.equal(boss.factors[0].multiplier,1.3);
 }
 assert.equal(g('hunter','mammonite',{}),null);
 assert.equal(g('merchant','mammonite',{merchantTarget:'elite',merchantMark:'yes'}).status,'unknown');
});
