import assert from 'node:assert/strict';
import {withPreview} from './preview-browser.mjs';
import {openDummyDetails} from './dummy-acceptance-helpers.mjs';

await withPreview({args:['--no-sandbox']},async(browser,base)=>{
 for(const width of [360,390,1280]){
  const context=await browser.newContext({viewport:{width,height:900}}),page=await context.newPage();
  const errors=[];page.on('pageerror',error=>errors.push(error.message));page.setDefaultTimeout(20000);
  const key='ro-simulator:card-loadout:v1';
  try{
   await page.goto(new URL('?page=card-loadout&dummy=1',base).href,{waitUntil:'networkidle'});
   const dummy=page.getByRole('region',{name:'傷害木樁',exact:true});await dummy.waitFor();
   await page.waitForFunction(k=>!!localStorage.getItem(k),key);
   await dummy.getByRole('tab',{name:'卡片特效',exact:true}).click();
   const catalog=dummy.getByRole('region',{name:'完整卡片及套裝特效圖鑑',exact:true});
   await catalog.waitFor();
   assert.equal(await catalog.getByLabel('模型涵蓋篩選').inputValue(),'equipped');
   assert.equal(await catalog.locator('[data-card-choice]').count(),0);
   assert.match(await catalog.getByRole('status').first().innerText(),/查看全部/);
   assert.equal(await catalog.locator('[data-effect-audit]').getAttribute('open'),null);
   assert.equal(await catalog.locator('[data-effect-sets]').getAttribute('open'),null);
   await catalog.getByRole('button',{name:'查看全部',exact:true}).click();
   assert.ok(await catalog.locator('[data-card-choice]').count()>0);
   await page.evaluate(k=>{const data=JSON.parse(localStorage.getItem(k));data.draft.job='guillotine_cross';data.draft.selected={'main:0':'4487:0:6','accessory-left:0':'4430:0:5','accessory-right:0':'4430:0:6'};localStorage.setItem(k,JSON.stringify(data));},key);
   await page.reload({waitUntil:'networkidle'});
   const saved=await page.evaluate(k=>localStorage.getItem(k),key);
   await dummy.getByRole('tab',{name:'卡片特效',exact:true}).click();
   assert.equal(await catalog.getByLabel('模型涵蓋篩選').inputValue(),'equipped');
   assert.deepEqual((await catalog.locator('[data-card-choice]').evaluateAll(els=>els.map(e=>Number(e.dataset.cardChoice)))).sort((a,b)=>a-b),[4430,4487]);
   const fire=catalog.locator('[data-card-choice="4430"]');await fire.click();
   const detail=catalog.locator('[data-card-id="4430"]');await detail.waitFor();
   assert.equal(await detail.getByLabel('效果版本').inputValue(),'4430:0:5');
   await detail.getByLabel('效果版本').selectOption('4430:0:6');
   assert.equal(await detail.getByLabel('效果版本').inputValue(),'4430:0:6');
   assert.equal(await catalog.locator('[data-card-id]').count(),1);
   const boxes=await page.locator('.dummy-effect-sidebar,.dummy-effect-selection').evaluateAll(els=>els.map(e=>({left:e.getBoundingClientRect().left,right:e.getBoundingClientRect().right,top:e.getBoundingClientRect().top,bottom:e.getBoundingClientRect().bottom})));
   assert.ok(width===1280?boxes[0].right<=boxes[1].left:boxes[0].bottom<=boxes[1].top,'responsive columns');
   await catalog.getByLabel('卡片特效搜尋').fill('4145');
   assert.equal(await catalog.locator('[data-card-choice]').count(),0,'equipped search stays in equipped filter');
   await catalog.getByRole('button',{name:'查看全部',exact:true}).click();
   const other=catalog.locator('[data-card-id="4145"]');await other.waitFor();
   assert.match(await other.innerText(),/冷卻.*固定命中/);
   await openDummyDetails(catalog.locator('[data-effect-audit]>summary'));
   assert.match(await catalog.locator('[data-effect-audit]').innerText(),/141.*圖鑑特效卡 ID/s);
   await openDummyDetails(catalog.locator('[data-effect-sets]>summary'));
   assert.equal(await catalog.locator('[data-set-id]').count(),27);
   assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+2),'overflow '+width);
   assert.equal(await page.evaluate(k=>localStorage.getItem(k),key),saved);
   assert.deepEqual(errors,[]);
   console.log('PASS card effect workbench '+width+'px, default empty/equipped, responsive selector, exact version, all/audit/set controls, no writes');
  }finally{await context.close();}
 }
});
