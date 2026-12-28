import assert from 'node:assert/strict';
import {withPreview} from './preview-browser.mjs';
await withPreview({},async(browser,base)=>{
 const context=await browser.newContext({viewport:{width:390,height:900}}),page=await context.newPage();page.setDefaultTimeout(15000);
 try{
  await page.goto(new URL('?page=card-loadout',base).href,{waitUntil:'networkidle'});await page.locator('.simulation-profiles').waitFor();
  await page.evaluate(()=>{const k='ro-simulator:card-loadout:v1',d=JSON.parse(localStorage.getItem(k));d.owned={'4678:0:6':23};delete d.inventoryJournal;localStorage.setItem(k,JSON.stringify(d));});
  await page.reload({waitUntil:'networkidle'});
  await page.getByRole('group',{name:'配裝分頁'}).getByRole('button',{name:'裝備插卡',exact:true}).click();
  await page.getByRole('button',{name:/^披肩 第 1 孔/}).click();await page.getByRole('group',{name:'插卡孔位'}).getByRole('button').first().click();
  const picker=page.getByRole('dialog');await picker.getByRole('button',{name:/傘蜥王卡片/}).first().click();await picker.getByRole('button',{name:'確認插卡',exact:true}).click();
  await page.getByRole('dialog').getByRole('button',{name:'關閉',exact:true}).click();
  await page.getByRole('button',{name:'我的庫存',exact:true}).click();
  const row=page.locator('.loadout-inventory tbody tr').filter({hasText:'傘蜥王'});
  const cells=row.getByRole('cell');assert.match(await cells.nth(2).innerText(),/^23/);assert.equal(await cells.nth(3).innerText(),'1');assert.equal(await cells.nth(4).innerText(),'23','simulation copy cannot add physical material');
  const income=page.locator('.inventory-income');await income.locator('summary').first().click();
  await income.getByLabel('收入批次編號').fill('A');await income.getByLabel('單次收入文字').fill('4678:0:6，１９');
  await income.getByRole('button',{name:'預覽收入',exact:true}).click();await income.getByRole('button',{name:'確認收入入帳',exact:true}).click();
  const count=()=>page.evaluate(()=>JSON.parse(localStorage.getItem('ro-simulator:card-loadout:v1')).owned['4678:0:6']);assert.equal(await count(),42);
  await income.getByLabel('單次收入文字').fill('4678:0:6,19');await income.getByRole('button',{name:'預覽收入',exact:true}).click();assert.equal(await count(),42);assert.match(await income.getByRole('status').innerText(),/已使用/);
  await income.getByRole('button',{name:'開始新收入批次',exact:true}).click();await income.getByRole('button',{name:'預覽收入',exact:true}).click();await income.getByRole('button',{name:'確認收入入帳',exact:true}).click();assert.equal(await count(),61);
  await page.reload({waitUntil:'networkidle'});assert.equal(await count(),61);console.log('PASS P0 inventory: simulated copy does not inflate materials; normalized income, retry and distinct batch 23→42→61');
 }finally{await context.close();}
});
