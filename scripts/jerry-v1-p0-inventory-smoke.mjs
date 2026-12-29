import assert from 'node:assert/strict';
import {withPreview} from './preview-browser.mjs';
await withPreview({},async(browser,base)=>{
 const context=await browser.newContext({viewport:{width:390,height:900}}),page=await context.newPage();page.setDefaultTimeout(15000);
 try{
  await page.goto(new URL('?page=card-loadout',base).href,{waitUntil:'networkidle'});await page.locator('.simulation-profiles').waitFor();
  await page.evaluate(()=>{const k='ro-simulator:card-loadout:v1',d=JSON.parse(localStorage.getItem(k));d.owned={'4678:0:6':23};delete d.inventoryJournal;localStorage.setItem(k,JSON.stringify(d));});
  await page.reload({waitUntil:'networkidle'});
  await page.getByRole('group',{name:'配裝分頁'}).getByRole('button',{name:'裝備插卡',exact:true}).click();
  await page.getByRole('button',{name:/^披肩 第 1 孔/}).click();
  const picker=page.getByRole('dialog');await picker.getByRole('button',{name:/傘蜥王卡片/}).first().click();await picker.getByRole('button',{name:'確認插卡',exact:true}).click();
  await page.getByRole('dialog').getByRole('button',{name:'關閉',exact:true}).click();
  await page.getByRole('button',{name:'我的庫存',exact:true}).click();
  const row=page.locator('.loadout-inventory tbody tr').filter({hasText:'傘蜥王'});
  assert.equal(await row.getAttribute('data-inventory-holding'),'23');
  assert.equal(await row.getAttribute('data-inventory-demand'),'1');
  assert.equal(await row.getAttribute('data-inventory-shortage'),'0');
  assert.match(await row.getByRole('cell').nth(1).innerText(),/^23/);
  assert.match(await row.getByRole('button',{name:/修改.*卡冊張數/}).innerText(),/卡冊 23/);
  const rawOwned=()=>page.evaluate(()=>JSON.parse(localStorage.getItem('ro-simulator:card-loadout:v1')).owned);
  assert.deepEqual(await rawOwned(),{'4678:0:6':23},'simulation copy cannot add physical material');
  await page.getByRole('group',{name:'常用庫存功能'}).getByRole('button',{name:'升階需求'}).click();
  const asc=page.getByRole('dialog',{name:'升階目標'});await asc.waitFor();
  assert.match(await asc.locator('.loadout-ascension-row').innerText(),/庫存 23 張/,'available material remains 23');
  await asc.getByRole('button',{name:'關閉',exact:true}).click();
  const income=page.locator('.inventory-income');await income.locator('summary').first().click();
  await income.getByLabel('收入批次編號').fill('A');await income.getByLabel('單次收入文字').fill('4678:0:6，１９');
  await income.getByRole('button',{name:'預覽收入',exact:true}).click();await income.getByRole('button',{name:'確認收入入帳',exact:true}).click();
  const count=()=>page.evaluate(()=>JSON.parse(localStorage.getItem('ro-simulator:card-loadout:v1')).owned['4678:0:6']);assert.equal(await count(),42);
  await income.getByLabel('單次收入文字').fill('4678:0:6,19');await income.getByRole('button',{name:'預覽收入',exact:true}).click();assert.equal(await count(),42);assert.match(await income.getByRole('status').innerText(),/已使用/);
  await income.getByRole('button',{name:'開始新收入批次',exact:true}).click();await income.getByRole('button',{name:'預覽收入',exact:true}).click();await income.getByRole('button',{name:'確認收入入帳',exact:true}).click();assert.equal(await count(),61);
  // A blocked primary write must not be represented as a successful editor save.
  const blockPrimaryWrite=()=>page.evaluate(()=>{const original=Storage.prototype.setItem;window.restoreInventoryStorage=()=>Storage.prototype.setItem=original;Storage.prototype.setItem=function(k,v){if(k==='ro-simulator:card-loadout:v1')throw new DOMException('quota','QuotaExceededError');return original.call(this,k,v);};});
  const restoreWrite=()=>page.evaluate(()=>window.restoreInventoryStorage());
  await blockPrimaryWrite();
  await row.getByRole('button',{name:/修改.*卡冊張數/}).click();
  const edit=page.getByRole('dialog',{name:'修改卡片庫存'}),amount=edit.getByRole('spinbutton',{name:'卡冊張數'});
  await amount.fill('42');await edit.getByRole('button',{name:'儲存張數'}).click();
  assert.equal(await count(),61);assert.equal(await amount.inputValue(),'42');
  assert.match(await edit.getByRole('alert').innerText(),/卡冊未變更/);
  await restoreWrite();await edit.getByRole('button',{name:'儲存張數'}).click();await edit.waitFor({state:'hidden'});assert.equal(await count(),42);
  // Income should retain the existing preview, input and ID on quota failure.
  await income.getByRole('button',{name:'開始新收入批次',exact:true}).click();
  const batchInput=income.getByLabel('收入批次編號'),textInput=income.getByLabel('單次收入文字');
  const retryId=await batchInput.inputValue();await textInput.fill('4678:0:6,19');
  await income.getByRole('button',{name:'預覽收入',exact:true}).click();await blockPrimaryWrite();
  await income.getByRole('button',{name:'確認收入入帳',exact:true}).click();
  assert.equal(await count(),42);assert.equal(await textInput.inputValue(),'4678:0:6,19');assert.equal(await batchInput.inputValue(),retryId);
  assert.match(await income.getByRole('status').innerText(),/卡冊未變更/);
  await restoreWrite();await income.getByRole('button',{name:'確認收入入帳',exact:true}).click();assert.equal(await count(),61);
  await textInput.fill('4678:0:6,19');await income.getByRole('button',{name:'預覽收入',exact:true}).click();assert.equal(await count(),61);assert.match(await income.getByRole('status').innerText(),/已使用/);
  await page.reload({waitUntil:'networkidle'});assert.equal(await count(),61);console.log('PASS P0 inventory: physical materials, normalized unique income, rejected storage and exact-ID retry');
 }finally{await context.close();}
});
