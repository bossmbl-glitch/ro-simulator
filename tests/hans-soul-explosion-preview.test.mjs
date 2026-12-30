import assert from 'node:assert/strict';
import {test} from 'node:test';
import {readFileSync} from 'node:fs';
import ts from 'typescript';
import {createElement} from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import catalog from '../public/data/skills.json' with {type:'json'};
const sourceUrl=new URL('../src/HansSoulExplosionPreview.tsx',import.meta.url);
const compiled=ts.transpileModule(readFileSync(sourceUrl,'utf8'),{compilerOptions:{module:ts.ModuleKind.ESNext,target:ts.ScriptTarget.ES2022,jsx:ts.JsxEmit.ReactJSX}}).outputText;
const rewritten=compiled.replace(/from ["']([^"']+)["']/g,(_,s)=>'from '+JSON.stringify(s.startsWith('.')?new URL(s,sourceUrl).href:import.meta.resolve(s)));
const {HansSoulExplosionPreview,resolveHansSoulExplosionPreview:get}=await import('data:text/javascript;base64,'+Buffer.from(rewritten).toString('base64'));
const resolve=(souls,target)=>get(catalog,'soul_reaper','soul_explosion',{souls,target});
test('native controls initially blank; no damage, no implied zero souls',()=>{
 const markup=renderToStaticMarkup(createElement(HansSoulExplosionPreview,{catalog,job:'soul_reaper',skill:'soul_explosion'}));
 assert.equal((markup.match(/<option value="" selected="">未指定<\/option>/g)||[]).length,2);
 assert.doesNotMatch(markup,/data-hans-soul-base=/);
 assert.match(markup,/不是最終傷害或 DPS/);
 const incorrect=renderToStaticMarkup(createElement(HansSoulExplosionPreview,{catalog,job:'warlock',skill:'soul_explosion'}));
 assert.equal(incorrect,'');
 for(const [souls,target] of [['','primary'],['0',''],['01','primary'],['11','nearby'],['1.5','primary'],['-1','primary'],['1','boss']])assert.equal(resolve(souls,target),null);
});
test('all exact observed primary and nearby values, no second scaling or final estimate',()=>{
 const main=[133,164,194,225,256,287,318,349,380,411,442];
 for(let n=0;n<=10;n++){
  const primary=resolve(String(n),'primary'),nearby=resolve(String(n),'nearby');
  assert.equal(primary.base,main[n]);assert.equal(nearby.base,main[n]/2);
  assert.equal(primary.fullDamage,null);assert.equal(nearby.dps,null);assert.equal(primary.level,1);
 }
 assert.equal(get(catalog,'warlock','soul_explosion',{souls:'0',target:'primary'}),null);
 assert.equal(get(catalog,'soul_reaper','espa',{souls:'0',target:'primary'}),null);
 assert.equal(get({...catalog,source:{...catalog.source,version:'other'}},'soul_reaper','soul_explosion',{souls:'0',target:'primary'}),null);
});
