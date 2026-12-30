import assert from 'node:assert/strict';
import {test} from 'node:test';
import {readFileSync} from 'node:fs';
import ts from 'typescript';
import {createElement} from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import catalog from '../public/data/skills.json' with {type:'json'};
import {hansPublicExplicitOverflow as project} from '../src/hans-public-explicit-overflow.ts';
const url=new URL('../src/HansOverflowPreview.tsx',import.meta.url);
const compiled=ts.transpileModule(readFileSync(url,'utf8'),{compilerOptions:{module:ts.ModuleKind.ESNext,target:ts.ScriptTarget.ES2022,jsx:ts.JsxEmit.ReactJSX}}).outputText;
const rewritten=compiled.replace(/from ["']([^"']+)["']/g,(_,s)=>'from '+JSON.stringify(s.startsWith('.')?new URL(s,url).href:import.meta.resolve(s)));
const {HansOverflowPreview,explicitTotalPierce}=await import('data:text/javascript;base64,'+Buffer.from(rewritten).toString('base64'));
const props={catalog,version:'hans-preview',job:'hunter',skill:'beast_strafing',mode:'expedition',boss:false,panel:{crit:128,critMult:999,doubleCast:110,stats:{dex:100},castHaste:30,rawPierce:105}};
const html=p=>renderToStaticMarkup(createElement(HansOverflowPreview,{...props,...p}));
test('panel chance fields produce separate reference additions, never old crit multiplier or rawPierce',()=>{
 const markup=html({});
 assert.match(markup,/技能溢出加成（HANS 先行）/);
 assert.match(markup,/暴擊溢出　<b>\+1\.4/);
 assert.match(markup,/雙重施放溢出　<b>\+0\.5/);
 assert.match(markup,/穿透溢出　<b>待輸入/);
 assert.match(markup,/aria-label="HANS 穿透總機率"[^>]*value=""/);
 assert.doesNotMatch(markup,/999|105%|\+1\.5/);
});
test('addition-only mode does not produce critical multiplier; invalid explicit input is not 0',()=>{
 const v=project(catalog,{...props,target:'normal',critical:{chancePct:128,multiplierBasis:'addition-only'}});
 assert.equal(v.critical.overflowAddition,1.4);assert.equal(v.critical.criticalMultiplier,null);
 assert.equal(explicitTotalPierce(''),undefined);assert.equal(explicitTotalPierce(' -1 '),undefined);
 assert.equal(explicitTotalPierce('0'),0);assert.equal(explicitTotalPierce('105.5'),105.5);
});
test('single versus area cast, missing input and out-of-scope preview are safe',()=>{
 assert.match(html({job:'gunslinger',skill:'tracking'}),/詠唱速度溢出　<b>\+0\.6/);
 assert.match(html({job:'warlock',skill:'comet'}),/詠唱速度溢出　<b>\+0/);
 assert.match(html({panel:{crit:NaN,doubleCast:undefined,stats:{dex:100},castHaste:30}}),/暴擊溢出　<b>待輸入/);
 assert.equal(html({version:'jerry-current'}),'');
 assert.equal(html({mode:'raid'}),'');
 assert.equal(html({boss:true}),'');
 assert.equal(html({job:'assassin'}),'');
 assert.equal(html({skill:'sandman'}),'');
});
