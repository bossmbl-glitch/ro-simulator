import assert from 'node:assert/strict';
import {withPreview} from './preview-browser.mjs';
import {openDummyDetails} from './dummy-acceptance-helpers.mjs';
await withPreview({},async(browser,base)=>{
 for(const width of [390,1280]){
  const context=await browser.newContext({viewport:{width,height:900}}),page=await context.newPage();
  const errors=[];page.on('pageerror',e=>errors.push(e.message));page.setDefaultTimeout(20000);
  const storage='ro-simulator:card-loadout:v1';
  try{
   await page.goto(new URL('?page=card-loadout&dummy=1',base).href,{waitUntil:'networkidle'});
   await page.waitForFunction(k=>!!localStorage.getItem(k),storage);
   await page.evaluate(k=>{const data=JSON.parse(localStorage.getItem(k));data.draft.job='guillotine_cross';data.draft.selected={'main:0':'4487:0:6','accessory-left:0':'4430:0:6'};localStorage.setItem(k,JSON.stringify(data));},storage);
   await page.reload({waitUntil:'networkidle'});
   const dummy=page.getByRole('region',{name:'傷害木樁',exact:true});
   await dummy.getByRole('tab',{name:'傷害戰報',exact:true}).click();
   await dummy.getByRole('combobox',{name:'玩法'}).selectOption('raid');
   await dummy.getByRole('tab',{name:'卡片特效',exact:true}).click();
   const effects=dummy.getByRole('region',{name:'完整卡片及套裝特效圖鑑',exact:true});
   await effects.getByRole('button',{name:'套裝特效',exact:true}).click();
   const slots=effects.locator('[data-set-id]');assert.equal(await slots.count(),27);
   const initial=await page.evaluate(k=>localStorage.getItem(k),storage);
   const pair=effects.locator('[data-set-id="K4487"]');
   await pair.locator('summary').first().click();
   await openDummyDetails(pair.locator('[data-set-advanced]>summary'));
   const auto=pair.getByRole('region',{name:'自動套裝條件核對',exact:true});
   await auto.waitFor();assert.match(await auto.innerText(),/副本/);assert.match(await auto.innerText(),/指定卡片參數覆蓋/);
   const filter=effects.getByRole('combobox',{name:'套裝門檻篩選',exact:true});
   await filter.selectOption('met');assert.ok(await pair.isVisible());assert.ok(await slots.count()<27);
   await filter.selectOption('not-met');assert.equal(await pair.count(),0);
   await filter.selectOption('all');assert.equal(await slots.count(),27);
   const ids=await slots.evaluateAll(x=>x.map(y=>y.dataset.setId));
   for(const id of ids){
    const set=effects.locator('[data-set-id="'+id+'"]');const head=set.locator('summary').first();if(!await head.evaluate(e=>e.parentElement.open))await head.click();
    await openDummyDetails(set.locator('[data-set-advanced]>summary'));
    await set.getByText('套裝條件與參考計算',{exact:true}).click();
    const era=set.locator('[data-set-source-era]');
    if(/^S[0-9]+$/.test(id)){await era.waitFor();const early=Number(id.slice(1))<=8;assert.equal(await era.getAttribute('data-set-source-era'),early?'early':'later');assert.match(await era.innerText(),early?/0\.28\.30.*0\.28\.35.*未核/:/0\.33\.2.*不代表 JERRY.*已生效/);}
    else assert.equal(await era.count(),0);
    const mode=set.getByRole('combobox',{name:'參考模式',exact:true});assert.equal(await mode.inputValue(),'follow');
    await mode.selectOption('pvp');await mode.selectOption('follow');
    assert.match(await mode.locator('option[value="follow"]').innerText(),/副本/);
   }
   assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+2));
   // Shared scene settings are on the report tab; returning to effects reopens its catalog.
   await dummy.getByRole('tab',{name:'傷害戰報',exact:true}).click();
   await dummy.getByRole('combobox',{name:'玩法'}).selectOption('expedition');
   await dummy.getByRole('tab',{name:'卡片特效',exact:true}).click();
   await effects.getByRole('button',{name:'套裝特效',exact:true}).click();
   await openDummyDetails(pair.locator('summary').first());
   await openDummyDetails(pair.locator('[data-set-advanced]>summary'));
   assert.match(await pair.getByRole('region',{name:'自動套裝條件核對',exact:true}).innerText(),/遠征/);
   // Manual scenario switching is transient; no simulated data is saved.
   assert.equal(await page.evaluate(k=>localStorage.getItem(k),storage),initial);
   // Invalid configured active socket must not masquerade as absent.
   await page.evaluate(k=>{const data=JSON.parse(localStorage.getItem(k));data.draft.selected['accessory-left:0']='unknown:9';localStorage.setItem(k,JSON.stringify(data));},storage);
   await page.reload({waitUntil:'networkidle'});await dummy.getByRole('tab',{name:'卡片特效',exact:true}).click();
   await effects.getByRole('button',{name:'套裝特效',exact:true}).click();
   assert.match(await effects.getByRole('alert').innerText(),/所有套裝門檻與效果未知/);
   await effects.getByRole('combobox',{name:'套裝門檻篩選'}).selectOption('unknown');
   assert.equal(await effects.locator('[data-set-id]').count(),27);
   assert.deepEqual(errors,[]);
   console.log('PASS set auto',width,'px, all 27, mode follow and filter, exact pair, unresolved active slot');
  }finally{await context.close()}
 }
});
