import assert from 'node:assert/strict';
import {withPreview} from './preview-browser.mjs';
import {openDummyManagement,returnToDummy,compactRoleSelector,managementRoleSelector} from './dummy-role-navigation.mjs';

await withPreview({},async(browser,base)=>{
 for(const width of [320,390,1280]){
  const context=await browser.newContext({viewport:{width,height:900}}),page=await context.newPage();
  page.setDefaultTimeout(15000);
  const errors=[];page.on('pageerror',error=>errors.push(error.message));
  const key='ro-simulator:card-loadout:v1';
  const raw=()=>page.evaluate(k=>localStorage.getItem(k),key);
  const read=async()=>JSON.parse(await raw());
  try{
   await page.goto(new URL('?page=card-loadout&dummy=1',base).href,{waitUntil:'networkidle'});
   const compact=page.getByRole('region',{name:'木樁角色與配裝方案',exact:true});
   const role=compactRoleSelector(page),profiles=page.locator('.simulation-profiles');
   const scheme=number=>compact.getByRole('button',{name:'武器方案 '+number,exact:true});
   await compact.waitFor();await page.waitForFunction(k=>!!localStorage.getItem(k),key);
   await page.evaluate(k=>{
    const state=JSON.parse(localStorage.getItem(k));
    state.owned={'4678:0:6':7};delete state.inventoryJournal;
    state.draft.job='guillotine_cross';
    localStorage.setItem(k,JSON.stringify(state));
   },key);
   await page.reload({waitUntil:'networkidle'});await compact.waitFor();
   const initial=await read();
   assert.equal(await role.inputValue(),'');assert.equal(await compact.getByRole('combobox').count(),0,'dummy must not duplicate saved role selection');
   assert.equal(await compact.getByRole('button',{name:/武器方案/}).count(),4);
   assert.equal(await scheme(1).getAttribute('aria-pressed'),'true');
   assert.equal(await compact.getByRole('button',{name:'角色與歷史管理'}).count(),1);
   // Only the management link is visible on the dummy; all full controls remain available via it.
   for(const locator of [profiles,page.locator('[aria-label="新增角色匯入"]'),page.getByText('配裝存檔（4 格）',{exact:true}),
    page.getByText('Google Drive 雲端存檔',{exact:true}),page.locator('[aria-label="配裝存檔碼"]')]){
    assert.equal(await locator.isVisible(),false);
   }
   assert.equal(await page.getByRole('region',{name:'完整配裝方案',exact:true}).count(),0);
   assert.equal(await page.getByRole('button',{name:'我的庫存',exact:true}).count(),0);
   assert.equal(await page.getByRole('combobox',{name:'配裝職業',exact:true}).count(),0);
   assert.ok(await compact.evaluate(el=>el.scrollWidth<=el.clientWidth+2),'compact header overflow '+width);
   const beforeNav=await raw();
   await openDummyManagement(page);
   assert.equal(await page.getByRole('group',{name:'配裝分頁'}).getByRole('button',{name:'手動配裝',exact:true}).getAttribute('aria-pressed'),'true');
   assert.equal(await page.getByText('配裝存檔（4 格）',{exact:true}).count(),0);
   assert.equal(await page.locator('[aria-label="新增角色匯入"]').isVisible(),true);
   assert.equal(await page.getByText('Google Drive 雲端存檔',{exact:true}).isVisible(),true);
   assert.equal(await page.locator('[aria-label="配裝存檔碼"]').isVisible(),true);
   assert.equal(await raw(),beforeNav,'management navigation must not change saved data');
   const job=page.getByRole('combobox',{name:'配裝職業',exact:true});
   const roleName=profiles.getByLabel('角色名稱',{exact:true});
   const add=profiles.getByRole('button',{name:'新增模擬角色',exact:true});
   await roleName.fill('木樁 A');await add.click();
   const a=(await read()).characters.activeId;
   await profiles.getByRole('button',{name:'保存角色快照',exact:true}).click();
   await roleName.fill('木樁 B');await add.click();
   const b=(await read()).characters.activeId;
   assert.notEqual(a,b);
   await job.selectOption('mage');
   await page.waitForFunction(k=>JSON.parse(localStorage.getItem(k)).draft.job==='mage',key);
   await returnToDummy(page);
   assert.equal(await role.inputValue(),b);
   await scheme(3).click();
   assert.equal(await scheme(3).getAttribute('aria-pressed'),'true');
   assert.equal((await read()).draft.weaponPlans.active,2);
   const roleB=(await read()).draft;
   await role.selectOption(a);
   assert.equal(await role.inputValue(),a);assert.equal(await scheme(1).getAttribute('aria-pressed'),'true');
   assert.equal((await read()).draft.job,'guillotine_cross');
   await role.selectOption(b);
   assert.equal(await scheme(3).getAttribute('aria-pressed'),'true');
   assert.deepEqual((await read()).draft,roleB);
   // Exact durable guard, not just optimistic UI: synthetic local quota failure
   // retains current role, selected scheme and actual inventory.
   const beforeFailure=await raw();
   await page.evaluate(k=>{const original=Storage.prototype.setItem;window.restoreHeaderStorage=()=>Storage.prototype.setItem=original;
    Storage.prototype.setItem=function(name,value){if(name===k)throw new DOMException('quota','QuotaExceededError');return original.call(this,name,value);};},key);
   await openDummyManagement(page);await managementRoleSelector(page).selectOption(a);
   await page.getByText('無法保存角色切換；原角色與草稿未變。',{exact:true}).waitFor();await returnToDummy(page);
   assert.equal(await role.inputValue(),b);assert.equal(await raw(),beforeFailure);
   await scheme(2).click();
   assert.equal(await scheme(3).getAttribute('aria-pressed'),'true');assert.equal(await raw(),beforeFailure);
   await page.evaluate(()=>window.restoreHeaderStorage());
   await role.selectOption(a);
   assert.equal(await role.inputValue(),a);
   await page.reload({waitUntil:'networkidle'});await compact.waitFor();
   assert.equal(await role.inputValue(),a);assert.equal(await scheme(1).getAttribute('aria-pressed'),'true');
   const final=await read();
   assert.deepEqual(final.owned,initial.owned);
   assert.deepEqual(final.inventoryJournal,initial.inventoryJournal);
   assert.deepEqual(final.saves,initial.saves);
   assert.equal(final.characters.profiles[a].snapshots.length,1);
   assert.equal(final.characters.profiles[b].draft.weaponPlans.active,2);
   assert.ok(await compact.evaluate(el=>el.scrollWidth<=el.clientWidth+2));
   assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+2));
   assert.deepEqual(errors,[]);
   console.log('PASS compact dummy role header '+width+'px: management navigation, role/complete schemes, quota guard, preserved actual inventory/history and backups');
  }finally{await context.close();}
 }
});
