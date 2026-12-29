import assert from 'node:assert/strict';
import {withPreview} from './preview-browser.mjs';
await withPreview({},async(browser,base)=>{
 const context=await browser.newContext({viewport:{width:390,height:900}}),a=await context.newPage();
 a.setDefaultTimeout(15000);
 const url=new URL('?page=card-loadout',base).href;
 try{
  await a.goto(url,{waitUntil:'networkidle'});await a.locator('.simulation-profiles').waitFor();
  await a.evaluate(()=>{const k='ro-simulator:card-loadout:v1',d=JSON.parse(localStorage.getItem(k));d.owned={'4678:0:6':23};delete d.inventoryJournal;localStorage.setItem(k,JSON.stringify(d));});
  await a.reload({waitUntil:'networkidle'});
  const b=await context.newPage();b.setDefaultTimeout(15000);
  await b.goto(url,{waitUntil:'networkidle'});await b.locator('.simulation-profiles').waitFor();
  const stored=()=>a.evaluate(()=>localStorage.getItem('ro-simulator:card-loadout:v1'));
  // Freeze a real old backup before tab A makes a newer durable change.
  const backup=b.getByRole('region',{name:'配裝存檔碼',exact:true});
  const backupCode=backup.getByLabel('存檔碼',{exact:true});
  await backup.getByRole('button',{name:'產生代碼',exact:true}).click();
  await b.waitForFunction(()=>document.querySelector('textarea[aria-label="存檔碼"]')?.value.length>0);
  const oldBackup=JSON.parse(await backupCode.inputValue());
  assert.equal(oldBackup.data.owned['4678:0:6'],23);
  await a.getByRole('button',{name:'我的庫存',exact:true}).click();
  const income=a.locator('.inventory-income');await income.locator('summary').first().click();
  await income.getByLabel('收入批次編號').fill('tab-a');
  await income.getByLabel('單次收入文字').fill('4678:0:6,19');
  await income.getByRole('button',{name:'預覽收入',exact:true}).click();await income.getByRole('button',{name:'確認收入入帳',exact:true}).click();
  const updated=await stored();assert.equal(JSON.parse(updated).owned['4678:0:6'],42);
  await b.getByText(/其他分頁的配裝或庫存已更新，本頁未保存/).waitFor();
  // Even explicit confirmation of an old backup from the stale tab must fail
  // against the persisted newer snapshot, not overwrite its journal.
  let confirmText='';
  b.once('dialog',async dialog=>{confirmText=dialog.message();await dialog.accept();});
  await backup.getByRole('button',{name:'帶入代碼',exact:true}).click();
  await backup.getByRole('status').filter({hasText:'已取消載入，原資料未變'}).waitFor();
  assert.match(confirmText,/載入將取代配裝/);
  assert.equal(await stored(),updated,'stale confirmed backup import cannot overwrite A');
  const select=b.getByLabel('配裝職業',{exact:true});
  const options=await select.locator('option').evaluateAll(list=>list.map(x=>x.value));
  const former=await select.inputValue();
  const other=options.find(v=>v!==former);assert.ok(other);await select.selectOption(other);
  assert.equal(await stored(),updated,'stale automatic editor save cannot overwrite A');
  const profiles=b.locator('.simulation-profiles'),profileName=profiles.getByLabel('角色名稱',{exact:true});
  await profileName.fill('陳舊分頁角色');
  await profiles.getByRole('button',{name:'新增模擬角色',exact:true}).click();
  await profiles.getByText('無法保存新角色；原角色與草稿未變。',{exact:true}).waitFor();
  assert.equal(await profileName.inputValue(),'陳舊分頁角色');
  assert.equal(await profiles.getByLabel('模擬角色',{exact:true}).inputValue(),'');
  assert.equal(await stored(),updated,'stale explicit profile creation cannot overwrite A');
  await b.getByRole('button',{name:'我的庫存',exact:true}).click();
  const row=b.locator('tr[data-inventory-key="4678:0:6"]');
  await row.getByRole('button',{name:/修改.*卡冊張數/}).click();
  const edit=b.getByRole('dialog',{name:'修改卡片庫存'}),input=edit.getByRole('spinbutton',{name:'卡冊張數'});
  await input.fill('99');await edit.getByRole('button',{name:'儲存張數'}).click();
  assert.equal(await input.inputValue(),'99');assert.match(await edit.getByRole('alert').innerText(),/卡冊未變更/);
  assert.equal(await stored(),updated,'stale explicit cardbook save cannot overwrite A');
  await edit.getByRole('button',{name:'關閉',exact:true}).click();
  await b.reload({waitUntil:'networkidle'});await b.getByRole('button',{name:'我的庫存',exact:true}).click();
  await b.locator('tr[data-inventory-key="4678:0:6"]').getByRole('button',{name:/修改.*卡冊張數/}).click();
  const restored=b.getByRole('dialog',{name:'修改卡片庫存'});const fresh=restored.getByRole('spinbutton',{name:'卡冊張數'});
  assert.equal(await fresh.inputValue(),'42');
  await fresh.fill('43');await restored.getByRole('button',{name:'儲存張數'}).click();
  await restored.waitFor({state:'hidden'});
  assert.equal(JSON.parse(await stored()).owned['4678:0:6'],43);
  console.log('PASS loadout stale tab: automatic save, explicit save and confirmed old backup refused, reload preserves inventory history');
 }finally{await context.close();}
});
