import assert from 'node:assert/strict';
import {withPreview} from './preview-browser.mjs';
import {openDummyManagement,returnToDummy} from './dummy-role-navigation.mjs';

await withPreview({},async(browser,base)=>{
 for(const width of [320,390,1280]){
  const context=await browser.newContext({viewport:{width,height:900}}),page=await context.newPage();
  page.setDefaultTimeout(15000);
  const errors=[];page.on('pageerror',e=>errors.push(e.message));
  try{
   await page.goto(new URL('?page=card-loadout&dummy=1',base).href,{waitUntil:'networkidle'});
   await openDummyManagement(page);
   await page.getByRole('combobox',{name:'配裝職業',exact:true}).selectOption('mage');
   await returnToDummy(page);
   const dummy=page.getByRole('region',{name:'傷害木樁',exact:true});
   const observed=dummy.getByRole('region',{name:'其他技能實測命中模型',exact:true});
   const native=dummy.getByRole('combobox',{name:'目前角色技能',exact:true});
   await native.waitFor();
   assert.equal(await native.count(),1);
   assert.equal(await native.locator('option[value="rolling_cutter"]').count(),0);
   assert.equal(await native.locator('option[value="firebolt"]').innerText(),'? 火箭術');
   assert.equal(await native.locator('optgroup[label="其他可試算技能"] option[value="firebolt"]').count(),1);
   assert.ok(await native.locator('option').count()>2);
   assert.equal(await dummy.getByRole('button',{name:'放大搜尋技能',exact:true}).count(),0);
   assert.equal(await observed.getByRole('combobox',{name:'目前試算技能',exact:true}).count(),0);
   await native.selectOption('firebolt');
   await observed.getByText('火箭術',{exact:true}).waitFor();
   assert.equal(await native.inputValue(),'firebolt');
   const badge=dummy.locator('.dummy-skill-status[data-skill-status="pending"]');
   assert.equal(await badge.innerText(),'可試算');
   assert.equal(await badge.isVisible(),true);
   await native.focus();assert.equal(await native.evaluate(e=>e===document.activeElement),true);
   const normal=observed.getByRole('spinbutton',{name:'主目標普通單次直傷',exact:true});
   assert.equal(await normal.isVisible(),false);
   await observed.getByText('進階：手動實測校正（選用）',{exact:true}).click();
   await normal.fill('123');
   assert.equal(await observed.getByRole('button',{name:'計算實測命中模型',exact:true}).isEnabled(),false);
   await native.selectOption('coldbolt');
   await observed.getByText('冰箭術',{exact:true}).waitFor();
   assert.equal(await native.inputValue(),'coldbolt');
   assert.equal(await normal.isVisible(),false);
   await observed.getByText('完整 DPS 尚待補齊',{exact:true}).waitFor();
   await observed.getByText('進階：手動實測校正（選用）',{exact:true}).click();
   assert.equal(await normal.inputValue(),''); // changing skill resets prior measured hit
   // Native details emits toggle after the click; wait for the actual React result state.
   const pending=observed.getByText('尚未試算',{exact:true});
   await pending.waitFor({state:'visible'});
   assert.equal(await pending.count(),1);
   const settings=await observed.locator('.dummy-observed-settings').boundingBox(),results=await observed.locator('.dummy-observed-results').boundingBox();
   assert.ok(settings&&results);
   assert.ok(results.y>settings.y+settings.height-2);
   assert.ok(Math.abs(results.width-settings.width)<3);
   assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+2));
   assert.deepEqual(errors,[]);
   console.log('PASS readable skill picker',width);
  }finally{await context.close()}
 }
});
