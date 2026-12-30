import assert from 'node:assert/strict';
import {withPreview} from './preview-browser.mjs';
import {openDummyDetails} from './dummy-acceptance-helpers.mjs';

await withPreview({args:['--no-sandbox']},async(browser,base)=>{
 for(const width of [390,1280]){
  const context=await browser.newContext({viewport:{width,height:900}}),page=await context.newPage();
  page.setDefaultTimeout(20000);
  const errors=[];page.on('pageerror',e=>errors.push(e.message));
  const key='ro-simulator:card-loadout:v1';
  try{
   await page.goto(new URL('?page=card-loadout&dummy=1',base).href,{waitUntil:'networkidle'});
   const dummy=page.getByRole('region',{name:'傷害木樁',exact:true});await dummy.waitFor();
   await page.waitForFunction(k=>!!localStorage.getItem(k),key);
   const saved=await page.evaluate(k=>localStorage.getItem(k),key);
   await dummy.getByRole('tab',{name:'卡片特效',exact:true}).click();
   const effects=dummy.getByRole('region',{name:'完整卡片及套裝特效圖鑑',exact:true});await effects.waitFor();
   assert.equal(await effects.locator('[data-set-id]').count(),27);
   await openDummyDetails(effects.locator('[data-effect-audit]>summary'));
   const summary=await effects.locator('[data-auto-catalog-summary]').innerText();
   for(const value of ['部分自動參考 24','既有共用 V2 39','須明示事件 60','數值待證 1'])assert.ok(summary.includes(value));
   const filter=effects.getByLabel('模型涵蓋篩選'),search=effects.getByLabel('卡片特效搜尋');
   for(const [status,count] of [['automatic-partial',24],['already-v2',39],['manual-required',60],['unsupported',1]]){
    await filter.selectOption('auto:'+status);
    const pageCount=effects.locator('[data-choice-auto-category]');
    await pageCount.first().waitFor();
    assert.ok(await pageCount.count()<=35,'initial page cap');
    while(await effects.getByRole('button',{name:/顯示更多特效/}).count())await effects.getByRole('button',{name:/顯示更多特效/}).click();
    const rows=await pageCount.evaluateAll(els=>els.map(e=>[e.dataset.choiceAutoCategory,e.dataset.choiceAutoBase,e.getAttribute('aria-pressed')==='true']));
    assert.ok(rows.every(([s])=>s===status),'every choice classified accurately');
    assert.equal(rows.filter(([, ,selected])=>selected).length,1,'one selected detail');
    assert.equal(await effects.locator('[data-card-id]').count(),1,'one rendered detail');
    assert.equal(new Set(rows.map(([,id])=>id)).size,count,'canonical count '+status);
    assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+2),'overflow '+status);
   }
   await filter.selectOption('auto:manual-required');await search.fill('4354');
   const twin=effects.locator('[data-card-id="4354"]');await twin.waitFor();await openDummyDetails(twin.locator('summary').first());await openDummyDetails(twin.locator('[data-card-advanced]>summary'));
   const detail=twin.locator('[data-auto-classification]');await openDummyDetails(detail.locator('summary').first());
   assert.match(await detail.innerText(),/須明示事件/);
   assert.match(await detail.innerText(),/圖鑑觸發類型：閃避/);
   assert.match(await detail.innerText(),/冷卻／相位／時序/);
   assert.match(await detail.innerText(),/須另外明示事件與操作數，不自動推算/);
   assert.equal(await detail.getByText('精確技術條件（登錄欄位）',{exact:true}).count(),0,'internal registration details must not appear in player UI');
   assert.doesNotMatch(await detail.innerText(),/successful dodge or actual qualifying hit/,'do not leak engineering English');
   assert.equal(await twin.locator('[data-v3-reference="4354"]').count(),1,'existing entry preserved');
   await search.fill('閃避');await effects.locator('[data-card-choice="4354"]').waitFor();
   assert.ok(await effects.locator('[data-choice-auto-category="manual-required"]').count()>1);
   await filter.selectOption('auto:unsupported');await search.fill('300009');
   const unsupported=effects.locator('[data-card-id="300009"]');await unsupported.waitFor();await openDummyDetails(unsupported.locator('summary').first());await openDummyDetails(unsupported.locator('[data-card-advanced]>summary'));
   const unknown=unsupported.locator('[data-auto-classification]');await openDummyDetails(unknown.locator('summary').first());assert.match(await unknown.innerText(),/不以其他版本推算/);
   await filter.selectOption('event-reference');await search.fill('4145');await effects.locator('[data-card-id="4145"]').waitFor();
   assert.equal(await page.evaluate(k=>localStorage.getItem(k),key),saved);
   assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+2));
   assert.deepEqual(errors,[]);
   console.log('PASS automatic/manual catalog coverage '+width+'px');
  }finally{await context.close();}
 }
});
