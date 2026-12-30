import assert from 'node:assert/strict';
import {test} from 'node:test';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {createHash} from 'node:crypto';
import ts from 'typescript';
import {createElement} from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import index from '../public/data/game-releases/index.json' with {type:'json'};
import current from '../public/data/catalog.json' with {type:'json'};
import {makeHansPreviewCatalogPanelModel as create,previewPanelRows} from '../src/hans-preview-catalog-panel-model.ts';
const latest=index.snapshots.find(s=>s.version==='0.38.0'),baseline=index.snapshots.find(s=>s.version==='0.33.2');
function pack(snapshot,kind){const p=snapshot.packs[kind],bytes=gunzipSync(readFileSync(new URL('../public/data/game-releases/'+p.file,import.meta.url)));assert.equal(bytes.length,p.bytes);assert.equal(createHash('sha256').update(bytes).digest('hex'),p.sha256);return JSON.parse(bytes);}
const catalog=pack(latest,'catalog'),mechanics=pack(latest,'mechanics'),old=pack(baseline,'catalog');
const sourceUrl=new URL('../src/HansPreviewCatalogPanel.tsx',import.meta.url);
const compiled=ts.transpileModule(readFileSync(sourceUrl,'utf8'),{compilerOptions:{module:ts.ModuleKind.ESNext,target:ts.ScriptTarget.ES2022,jsx:ts.JsxEmit.ReactJSX}}).outputText;
const rewritten=compiled.replace(/from ["']([^"']+)["']/g,(_,specifier)=>'from '+JSON.stringify(specifier.startsWith('.')?new URL(specifier,sourceUrl).href:import.meta.resolve(specifier)));
const {HansPreviewCatalogPanel,HansPreviewCatalogView}=await import('data:text/javascript;base64,'+Buffer.from(rewritten).toString('base64'));
test('exact verified packs produce 18 gear, 15 separate aberrant cards and 12 actual numeric changes without touching current catalog',()=>{
 const orig=[JSON.stringify(catalog),JSON.stringify(mechanics),JSON.stringify(old),JSON.stringify(current)];
 const model=create(latest,catalog,mechanics,baseline,old);assert.ok(model);
 assert.equal(model.newGear.length,18);assert.equal(model.newCards.length,15);assert.equal(model.changes.length,12);assert.equal(model.terminologyChanges.length,12);
 assert.ok(model.newGear.every(x=>model.overlay.equipment(x.id).sourceVersions.every(s=>s.sourceTier===10&&s.hell5===true)));
 assert.ok(model.newCards.every(x=>x.name.startsWith('異●')&&model.overlay.card(x.id).registeredRankCount===22));
 assert.equal(model.newCards.some(x=>x.id===4698),false);
 assert.deepEqual(model.changes.find(x=>x.id===4985).beforeBonuses,['暴擊率 +4%','暴擊傷害 +8%','傷害 +2%']);
 assert.deepEqual(model.changes.find(x=>x.id===4985).afterBonuses,['暴擊率 +5.3%','暴擊傷害 +13.4%','傷害 +8%']);
 assert.deepEqual(model.changes.find(x=>x.id===4984).beforeBonuses,[]);
 assert.ok(model.overlay.card(4705).card.bonuses.includes('中毒、燃燒與出血傷害 +6%'));
 assert.deepEqual([JSON.stringify(catalog),JSON.stringify(mechanics),JSON.stringify(old),JSON.stringify(current)],orig);
});
test('invalid latest or historical source fails closed, not replaced by Jerry or nearest snapshot',()=>{
 assert.equal(create({...latest,version:'0.39.0'},catalog,mechanics,baseline,old),null);
 assert.equal(create(latest,catalog,{},baseline,old),null);
 assert.equal(create(latest,catalog,mechanics,{...baseline,commit:'wrong'},old),null);
 assert.equal(create(latest,catalog,mechanics,baseline,{}),null);
 const wrong=structuredClone(old);wrong['public/data/catalog.json'].cards.find(x=>x.id===4985).effects=[];
 // The loader validates the digest before invoking the model, so a bundle's
 // contents cannot be used from a different archive. Here check identity.
 assert.equal(create(latest,catalog,mechanics,{...baseline,packs:{...baseline.packs,catalog:{...baseline.packs.catalog,sha256:'wrong'}}},wrong),null);
});
test('filter by true slot, set name, ID and effect, never synthesizing an equipment or card selection',()=>{
 const model=create(latest,catalog,mechanics,baseline,old);assert.ok(model);
 assert.equal(previewPanelRows(model,'items','黑龍冥騎').length,6);
 assert.equal(previewPanelRows(model,'items','','head_top').length,3);
 assert.deepEqual(previewPanelRows(model,'cards','4705').map(r=>r.name),['異●卡浩卡片']);
 assert.deepEqual(previewPanelRows(model,'changed','13.4%').map(r=>r.id).sort((a,b)=>a-b),[4601,4985]);
 assert.equal(previewPanelRows(model,'cards','4698').length,0);
});
test('first render does not claim counts or verified status; ready view offers only explicit read-only data and source links',()=>{
 const blank=renderToStaticMarkup(createElement(HansPreviewCatalogPanel,{}));assert.match(blank,/HANS 0\.38\.0 歷史圖鑑/);assert.doesNotMatch(blank,/data-hans-preview-verified|昇天黑龍|異●卡浩卡片/);
 const model=create(latest,catalog,mechanics,baseline,old);assert.ok(model);
 const gear=renderToStaticMarkup(createElement(HansPreviewCatalogView,{model,initialKind:'items'}));assert.match(gear,/data-hans-preview-verified/);assert.match(gear,/T10 地獄Ⅴ/);assert.match(gear,/昇天黑龍/);assert.match(gear,/非 JERRY 版本認定/);assert.match(gear,new RegExp(latest.commit+'/public/data/catalog.json'));
 const card=renderToStaticMarkup(createElement(HansPreviewCatalogView,{model,initialKind:'cards'}));assert.match(card,/異●波利卡片/);assert.match(card,/未改造（1）/);assert.match(card,/地獄Ⅳ／Ⅴ（17）/);assert.match(card,/不等同可實際插卡/);assert.doesNotMatch(card,/變異晶片卡片/);
 const changed=renderToStaticMarkup(createElement(HansPreviewCatalogView,{model,initialKind:'changed'}));assert.match(changed,/封存 0.33.2/);assert.match(changed,new RegExp(baseline.commit+'/public/data/catalog.json'));assert.doesNotMatch(changed,/扣除庫存|儲存裝備|套用配裝/);
});
