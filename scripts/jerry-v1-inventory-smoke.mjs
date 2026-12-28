import assert from 'node:assert/strict';
import {withPreview} from './preview-browser.mjs';
await withPreview({},async(browser,base)=>{
 for(const width of [390,1280]){
  const context=await browser.newContext({viewport:{width,height:900}}),page=await context.newPage();
  page.setDefaultTimeout(15000);
  const errors=[];page.on('pageerror',e=>errors.push(e.message));
  try{
   await page.goto(new URL('?page=card-loadout',base).href,{waitUntil:'networkidle'});await page.locator('.simulation-profiles').waitFor();
   await page.evaluate(()=>{const key='ro-simulator:card-loadout:v1',data=JSON.parse(localStorage.getItem(key));data.owned={'4678:0:6':23};delete data.inventoryJournal;localStorage.setItem(key,JSON.stringify(data));});
   await page.reload({waitUntil:'networkidle'});
   const count=()=>page.evaluate(()=>JSON.parse(localStorage.getItem('ro-simulator:card-loadout:v1')).owned['4678:0:6']);
   await page.getByRole('button',{name:'我的庫存',exact:true}).click();
   const income=page.locator('.inventory-income');await income.locator('summary').first().click();
   await income.getByLabel('收入批次編號').fill('synthetic-batch');await income.getByLabel('單次收入文字').fill('4678:0:6,19');
   await income.getByRole('button',{name:'預覽收入',exact:true}).click();assert.equal(await count(),23);
   await income.getByRole('button',{name:'取消收入預覽'}).click();assert.equal(await count(),23);
   await income.getByRole('button',{name:'預覽收入',exact:true}).click();await income.getByRole('button',{name:'確認收入入帳'}).click();
   assert.equal(await count(),42);
   await income.getByLabel('單次收入文字').fill('4678:0:6,19');await income.getByRole('button',{name:'預覽收入',exact:true}).click();
   assert.match(await income.getByRole('status').innerText(),/已使用/);assert.equal(await count(),42);
   await income.getByText('庫存異動歷史（1）',{exact:true}).click();await income.getByRole('button',{name:'撤銷此筆',exact:true}).click();assert.equal(await count(),23);
   await income.locator('li').filter({hasText:'撤銷紀錄'}).first().waitFor();
   assert.equal(await income.getByRole('button',{name:'撤銷此筆',exact:true}).count(),0);
   await page.reload({waitUntil:'networkidle'});
   assert.equal(await count(),23);assert.ok(await page.evaluate(()=>!!localStorage.getItem('ro-simulator:card-loadout:v1:before-v1-core')));
   const back=page.getByRole('button',{name:'返回模擬插卡',exact:true});if(await back.count())await back.click();
   await page.getByRole('group',{name:'配裝分頁'}).getByRole('button',{name:'裝備插卡',exact:true}).click();
   await page.getByRole('button',{name:/^披肩 第 1 孔/}).click();
   await page.getByRole('group',{name:'插卡孔位'}).getByRole('button').first().click();
   const picker=page.getByRole('dialog');
   await picker.getByRole('group',{name:'換卡來源'}).getByRole('button',{name:'我的庫存',exact:true}).click();
   await picker.getByRole('button',{name:/傘蜥王卡片/}).first().click();
   await picker.getByRole('button',{name:'確認插卡',exact:true}).click();
   assert.equal(await count(),23,'simulation equip never consumes the actual cardbook');
   await page.getByRole('group',{name:'插卡孔位'}).getByRole('button').first().click();
   await page.getByRole('dialog').getByRole('button',{name:'拔除卡片',exact:true}).click();
   assert.equal(await count(),23,'simulation unequip never creates an actual copy');
   assert.deepEqual(errors,[]);assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+2));
   console.log('PASS inventory '+width+'px: preview/cancel/commit/retry/undo/reload and migration backup');
  }finally{await context.close();}
 }
});
