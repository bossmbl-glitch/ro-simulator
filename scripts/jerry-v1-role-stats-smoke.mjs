import assert from 'node:assert/strict';
import {withPreview} from './preview-browser.mjs';
await withPreview({args:['--no-sandbox']},async(browser,base)=>{
 for(const width of [320,390,1280]){
  const context=await browser.newContext({viewport:{width,height:950}}),page=await context.newPage();
  page.setDefaultTimeout(15000);
  const errors=[];page.on('pageerror',e=>errors.push(e.message));
  try{
   await page.goto(new URL('?page=card-loadout',base).href,{waitUntil:'networkidle'});
   const key='ro-simulator:card-loadout:v1';
   await page.waitForFunction(k=>!!localStorage.getItem(k),key);
   const read=()=>page.evaluate(k=>JSON.parse(localStorage.getItem(k)).draft.statPlan,key);
   const tabs=page.getByRole('group',{name:'配裝分頁'});
   await tabs.getByRole('button',{name:'素質配點',exact:true}).click();
   const points=page.locator('.loadout-points-layout');
   const comparison=points.getByRole('table',{name:'配點前後比較'});
   assert.equal(await comparison.locator('tbody tr').count(),15);
   await points.getByLabel('遊戲剩餘點數',{exact:true}).fill('80');
   await page.waitForFunction(k=>JSON.parse(localStorage.getItem(k)).draft.statPlan.budget===80,key);
   const input=points.getByLabel('STR 自行配點',{exact:true});
   const balance=points.getByLabel('配點剩餘點數',{exact:true});
   await input.fill('28');
   assert.equal((await read()).planned.str,1,'draft text must not persist before editing completes');
   await input.press('Enter');
   await page.waitForFunction(k=>JSON.parse(localStorage.getItem(k)).draft.statPlan.planned.str===28,key);
   assert.equal(await balance.innerText(),'2');
   assert.equal(await comparison.getByRole('row',{name:/近戰 ATK/}).locator('[data-change=up]').count(),1);
   const original=await read();
   for(const bad of ['29','301','1e2','1.5','0','']){
    await input.fill(bad);await input.press('Enter');
    assert.deepEqual(await read(),original);
    assert.equal(await input.inputValue(),'28');
    assert.equal(await input.getAttribute('aria-invalid'),'true');
   }
   await input.fill('10');await input.press('Escape');
   assert.equal(await input.inputValue(),'28');assert.deepEqual(await read(),original);
   await input.fill('1');await input.press('Tab');
   await page.waitForFunction(k=>JSON.parse(localStorage.getItem(k)).draft.statPlan.planned.str===1,key);
   assert.equal(await balance.innerText(),'80');
   // Reset comparable current/new mode based on the actual point start, not the recorded baseline.
   const baseline=points.locator('.loadout-stat-baseline').first();
   await baseline.locator('summary').click();
   await baseline.getByLabel('STR 目前自行配點',{exact:true}).fill('10');
   await page.waitForFunction(k=>JSON.parse(localStorage.getItem(k)).draft.statPlan.base.str===10,key);
   await points.getByRole('combobox',{name:/^配點起點/}).selectOption('new');
   assert.equal(await input.inputValue(),'1');
   assert.equal(await comparison.locator('td[data-change]').count(),0);
   assert.equal(await balance.innerText(),'48');
   await input.fill('20');await input.press('Enter');
   await page.waitForFunction(k=>JSON.parse(localStorage.getItem(k)).draft.statPlan.planned.str===20,key);
   assert.equal(await balance.innerText(),'1');
   await points.getByRole('button',{name:'還原試算配點',exact:true}).click();
   assert.equal(await input.inputValue(),'1');assert.equal(await balance.innerText(),'48');
   assert.equal(await comparison.locator('td[data-change]').count(),0);
   for(const selector of ['.loadout-allocation-table','.loadout-point-comparison','.loadout-live-summary']){
    const fit=await points.locator(selector).evaluate(e=>({width:e.clientWidth,scroll:e.scrollWidth}));
    assert.ok(fit.scroll<=fit.width+2,selector+' overflow at '+width+': '+JSON.stringify(fit));
   }
   const mobile=await points.locator('.loadout-live-summary').evaluate(e=>getComputedStyle(e).position);
   assert.equal(mobile,'static');
   await tabs.getByRole('button',{name:'角色狀態',exact:true}).click();
   const status=page.locator('.loadout-status-column');
   assert.equal(await status.getByRole('table',{name:'配點前後比較'}).count(),0);
   const tools=status.locator('.loadout-status-toolbar');
   const summary=tools.locator('button[data-status-tool]');
   assert.deepEqual(await summary.allTextContents(),['生效的裝備套裝','已記錄的遊戲面板','進階設定']);
   const boxes=await summary.evaluateAll(items=>items.map(e=>{const r=e.getBoundingClientRect();return {x:r.x,y:r.y,width:r.width,height:r.height};}));
   assert.ok(boxes[0].x<boxes[1].x&&boxes[1].x<boxes[2].x,'tool order '+JSON.stringify(boxes));
   assert.equal(boxes[0].y,boxes[1].y);assert.equal(boxes[1].y,boxes[2].y);
   for(let i=0;i<3;i++){
    await summary.nth(i).click();
    const content=tools.locator('.loadout-status-tool-content:not([hidden])');
    await content.waitFor();
    const barBox=await tools.boundingBox(),contentBox=await content.boundingBox();
    assert.ok(Math.abs(contentBox.width-barBox.width)<4,'open tool full-width at '+width+' '+i+': '+JSON.stringify({barBox,contentBox}));
    await summary.nth(i).click();
   }
   const label=status.locator('.loadout-status-value>span>span').first(),value=status.locator('.loadout-status-value strong').first();
   assert.notEqual(await label.evaluate(x=>getComputedStyle(x).color),await value.evaluate(x=>getComputedStyle(x).color));
   assert.deepEqual(errors,[]);
   console.log('PASS RC19 role allocation/formula/toolbar '+width+'px');
  }finally{await context.close();}
 }
});
