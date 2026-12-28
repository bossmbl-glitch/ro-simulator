import assert from 'node:assert/strict';
import {withPreview} from './preview-browser.mjs';
await withPreview({},async(browser,base)=>{
 for(const width of [390,1280]){
  const context=await browser.newContext({viewport:{width,height:900}}),page=await context.newPage();
  page.setDefaultTimeout(15000);
  const errors=[];page.on('pageerror',e=>errors.push(e.message));
  try{
   await page.goto(new URL('?page=card-loadout',base).href,{waitUntil:'networkidle'});await page.locator('.simulation-profiles').waitFor();
   await page.evaluate(()=>{const key='ro-simulator:card-loadout:v1',data=JSON.parse(localStorage.getItem(key));data.owned={'4678:0:6':23,'4678:0:5':2};delete data.inventoryJournal;localStorage.setItem(key,JSON.stringify(data));});
   await page.reload({waitUntil:'networkidle'});
   const count=()=>page.evaluate(()=>JSON.parse(localStorage.getItem('ro-simulator:card-loadout:v1')).owned['4678:0:6']);
   await page.getByRole('button',{name:'我的庫存',exact:true}).click();
   const inventoryTable=page.locator('table.loadout-inventory');
   const sameName=page.getByLabel('同名分組',{exact:true});
   await sameName.check();
   const group=inventoryTable.getByRole('button',{name:'傘蜥王卡片 · 2 個版本',exact:true});
   await group.waitFor();
   assert.equal(await inventoryTable.locator('tr[data-inventory-key="4678:0:6"]').count(),1);
   assert.equal(await inventoryTable.locator('tr[data-inventory-key="4678:0:5"]').count(),1);
   await group.click();assert.equal(await inventoryTable.locator('tr[data-inventory-key]').count(),0);
   await group.click();assert.equal(await inventoryTable.locator('tr[data-inventory-key]').count(),2);
   assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+2));
   await page.getByRole('searchbox',{name:'搜尋庫存'}).fill('4678:0:5');
   assert.equal(await inventoryTable.locator('tr[data-inventory-key]').count(),1);
   await page.getByRole('searchbox',{name:'搜尋庫存'}).fill('');
   await sameName.uncheck();assert.equal(await count(),23);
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
   // Multiple owned tiers expand the group; explicitly select the six-lap version.
   const sixth=picker.locator('button.loadout-version').filter({hasText:'六周目'});
   assert.equal(await sixth.count(),1);await sixth.click();
   await picker.getByRole('button',{name:'確認插卡',exact:true}).click();
   assert.equal(await count(),23,'simulation equip never consumes the actual cardbook');
   await page.waitForFunction(()=>Object.values(JSON.parse(localStorage.getItem('ro-simulator:card-loadout:v1')).draft.selected).some(Boolean));
   const simulated=await page.evaluate(()=>JSON.parse(localStorage.getItem('ro-simulator:card-loadout:v1')).draft.selected);
   assert.ok(Object.values(simulated).includes('4678:0:6'));
   await page.getByRole('group',{name:'插卡孔位'}).getByRole('button').first().click();
   await page.getByRole('dialog').getByRole('button',{name:'拔除卡片',exact:true}).click();
   assert.equal(await count(),23,'simulation unequip never creates an actual copy');
   // Synthetic zero-stock simulated slot, not a physical card. Exact requirement rows
   // must be visible even with no owned cards and must not write any inventory.
   await page.evaluate(selected=>{const key='ro-simulator:card-loadout:v1',data=JSON.parse(localStorage.getItem(key));data.draft.selected=selected;data.owned={};delete data.inventoryJournal;localStorage.setItem(key,JSON.stringify(data));},simulated);
   await page.reload({waitUntil:'networkidle'});
   await page.getByRole('button',{name:'我的庫存',exact:true}).click();
   const actual=()=>page.evaluate(()=>JSON.parse(localStorage.getItem('ro-simulator:card-loadout:v1')).owned);
   assert.deepEqual(await actual(),{});
   const totals=page.getByLabel('庫存統計');
   assert.match(await totals.innerText(),/模擬已插\s*1 張/);
   assert.match(await totals.innerText(),/卡冊\s*0 張/);
   await page.getByLabel('目前模擬方案升階試算缺口',{exact:true}).check();
   const missing=page.locator('table.loadout-inventory tr[data-inventory-key]').filter({hasText:'試算缺'});
   assert.ok(await missing.count()>0);
   assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+2));
   assert.deepEqual(await actual(),{});
   await page.getByLabel('目前模擬方案升階試算缺口',{exact:true}).uncheck();
   assert.deepEqual(await actual(),{});
   // A separate named simulation plus an alternative weapon selection are records,
   // never an additional actual character or cardbook count.
   const lookupKey=Object.values(simulated).find(Boolean);
   await page.evaluate(key=>{
    const k='ro-simulator:card-loadout:v1',data=JSON.parse(localStorage.getItem(k));
    const draft=structuredClone(data.draft);
    draft.weaponPlans={active:0,stored:[null,{off:'shield',extra:{},selected:{'main:0':key},locked:{}},null,null]};
    data.characters={schemaVersion:1,activeId:null,profiles:{synthetic:{id:'synthetic',name:'反查合成角色',rulesVersionId:'jerry:legacy-baseline-d744708',draft,snapshots:[]}}};
    localStorage.setItem(k,JSON.stringify(data));
   },lookupKey);
   await page.reload({waitUntil:'networkidle'});
   await page.getByRole('button',{name:'我的庫存',exact:true}).click();
   await page.getByRole('button',{name:'反查模擬使用 '+lookupKey,exact:true}).click();
   const lookup=page.getByRole('dialog',{name:'模擬卡片使用反查'});
   await lookup.getByRole('heading',{name:'已保存模擬角色：反查合成角色',exact:true}).waitFor();
   assert.match(await lookup.innerText(),/武器方案 2/);
   assert.match(await lookup.innerText(),/共享裝備記錄/);
   await lookup.getByRole('button',{name:'關閉',exact:true}).click();
   assert.deepEqual(await actual(),{});
   assert.deepEqual(errors,[]);assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+2));
   console.log('PASS inventory '+width+'px: preview/cancel/commit/retry/undo/reload and migration backup');
  }finally{await context.close();}
 }
});
