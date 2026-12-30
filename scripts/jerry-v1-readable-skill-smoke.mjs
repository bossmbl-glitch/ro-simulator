import assert from 'node:assert/strict';
import {withPreview} from './preview-browser.mjs';
import {openDummyDetails} from './dummy-acceptance-helpers.mjs';
import {openDummyManagement,returnToDummy} from './dummy-role-navigation.mjs';

await withPreview({},async(browser,base)=>{
 for(const width of [360,390,1280]){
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
   const summary=dummy.getByText('其他職業／技能：模型與進階校正',{exact:true});
   await openDummyDetails(summary);
   const native=observed.getByRole('combobox',{name:'目前試算技能',exact:true});
   await native.waitFor();
   assert.equal(await native.locator('option[value="rolling_cutter"]').count(),0);
   assert.ok(!(await native.locator('option[value="firebolt"]').innerText()).includes('firebolt'));
   const open=observed.getByRole('button',{name:'放大搜尋技能',exact:true});
   await open.click();
   const picker=observed.getByRole('region',{name:'技能搜尋與選擇',exact:true});
   await picker.waitFor();
   assert.ok(await picker.locator('[data-skill-id]').count()>2);
   const all=picker.getByRole('button',{name:'全部技能',exact:true});
   assert.equal(await all.getAttribute('aria-pressed'),'true');
   const search=picker.getByRole('searchbox',{name:'搜尋目前試算技能',exact:true});
   await search.fill('不存在的技能');
   await picker.getByText('沒有符合篩選的技能。',{exact:true}).waitFor();
   await search.fill('火箭術');
   const fire=picker.locator('[data-skill-id="firebolt"]');
   assert.equal(await picker.locator('[data-skill-id]').count(),1);
   assert.match(await fire.innerText(),/火箭術.*自動公式待補/s);
   assert.doesNotMatch(await fire.innerText(),/已學習/); // no unverified learned claim
   await fire.focus();
   await fire.press('Enter');
   await observed.getByText(/圖鑑技能 火箭術/).waitFor();
   assert.equal(await native.inputValue(),'firebolt');
   assert.equal(await picker.count(),0);
   const normal=observed.getByRole('spinbutton',{name:'主目標普通單次直傷',exact:true});
   assert.equal(await normal.isVisible(),false);
   await observed.getByText('進階：手動實測校正（選用）',{exact:true}).click();
   await normal.fill('123');
   assert.equal(await observed.getByRole('button',{name:'計算實測命中模型',exact:true}).isEnabled(),false);
   await open.click();
   await search.fill('coldbolt');
   const cold=picker.locator('[data-skill-id="coldbolt"]');
   assert.equal(await cold.count(),1);
   await cold.click();
   await observed.getByText(/圖鑑技能 冰箭術/).waitFor();
   assert.equal(await native.inputValue(),'coldbolt');
   assert.equal(await normal.isVisible(),false);
   await observed.getByText('自動傷害公式待補',{exact:true}).waitFor();
   await observed.getByText('進階：手動實測校正（選用）',{exact:true}).click();
   assert.equal(await normal.inputValue(),''); // changing skill resets prior measured hit
   // Native details emits toggle after the click; wait for the actual React result state.
   const pending=observed.getByText('尚未試算',{exact:true});
   await pending.waitFor({state:'visible'});
   assert.equal(await pending.count(),1);
   await open.click();await search.press('Escape');
   assert.equal(await picker.count(),0);
   const settings=await observed.locator('.dummy-observed-settings').boundingBox(),results=await observed.locator('.dummy-observed-results').boundingBox();
   assert.ok(settings&&results);
   if(width>1000)assert.ok(results.x>settings.x+settings.width-2&&Math.abs(results.y-settings.y)<4);
   else assert.ok(results.y>settings.y+settings.height-2);
   assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+2));
   assert.deepEqual(errors,[]);
   console.log('PASS readable skill picker',width);
  }finally{await context.close()}
 }
});
