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
