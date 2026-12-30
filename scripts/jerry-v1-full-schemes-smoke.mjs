import assert from 'node:assert/strict';
import {withPreview} from './preview-browser.mjs';
await withPreview({},async(browser,base)=>{
 for(const width of [390,1280]){
  const context=await browser.newContext({viewport:{width,height:900}}),page=await context.newPage();
  page.setDefaultTimeout(12000);
  const errors=[];page.on('pageerror',e=>errors.push(e.message));
  try{
   await page.goto(new URL('?page=card-loadout',base).href,{waitUntil:'networkidle'});
   const key='ro-simulator:card-loadout:v1';
   const read=()=>page.evaluate(key=>JSON.parse(localStorage.getItem(key)),key);
   await page.evaluate(key=>{
    const x=JSON.parse(localStorage.getItem(key));
    x.draft.job='guillotine_cross';
    x.draft.selected={'garment:0':'4678:0:6'};
    x.draft.extra={garment:1};
    x.draft.gearLoadout={main:{itemId:1117,version:'normal:1',quality:2,refine:0,stars:0,affixes:[]}};
    x.draft.weaponPlans={active:0,stored:[null,{off:'shield',extra:{},selected:{},locked:{}},null,null]};
    x.owned={'4678:0:6':3};
    x.saves[0]={name:'舊四格存檔保留',draft:structuredClone(x.draft)};
    delete x.inventoryJournal;
    localStorage.setItem(key,JSON.stringify(x));
   },key);
   await page.reload({waitUntil:'networkidle'});
   const section=page.getByRole('region',{name:'完整配裝方案'});await section.waitFor();
   const a=await read();
   assert.equal(a.draft.weaponPlans.scope,'full-v1');
   assert.equal(a.draft.weaponPlans.stored[1].selected['garment:0'],'4678:0:6');
   assert.equal(a.draft.weaponPlans.stored[2].extra.garment,1);
   assert.deepEqual(a.owned,{'4678:0:6':3});
   assert.equal(a.saves[0].name,'舊四格存檔保留');
   assert.equal(await page.getByText('配裝存檔（4 格）',{exact:true}).count(),0);
   assert.ok(await page.locator('.loadout-gear-total').getByText(/卡片總 GS/).isVisible());
   assert.ok(await page.getByRole('region',{name:'配裝存檔碼',exact:true}).evaluate(el=>!!(el.compareDocumentPosition(document.querySelector('#loadout-role-manager')) & Node.DOCUMENT_POSITION_FOLLOWING)));
   const button=name=>page.getByRole('button',{name,exact:true});
   const job=page.getByRole('combobox',{name:'配裝職業',exact:true});
   await button('武器方案 2').click();
   await job.selectOption({value:'mage'});
   await button('素質配點').click();
   await page.getByLabel('遊戲剩餘點數').fill('20');
   await button('STR 加一點').click();
   const b=await read();assert.equal(b.draft.job,'mage');assert.equal(b.draft.statPlan.planned.str,2);
   await button('手動配裝').click();
   await button('武器方案 1').click();
   assert.equal(await job.inputValue(),'guillotine_cross');
   const c=await read();assert.equal(c.draft.statPlan.planned.str,a.draft.statPlan.planned.str);
   assert.equal(c.draft.gearLoadout.main.itemId,1117);
   assert.equal(c.draft.weaponPlans.stored[1].job,'mage');
   assert.equal(c.draft.weaponPlans.stored[1].statPlan.planned.str,2);
   await button('武器方案 2').click();
   assert.equal(await job.inputValue(),'mage');
   await button('重新命名').click();
   const rename=page.getByRole('form',{name:'重新命名目前方案',exact:true});
   const renameInput=rename.getByRole('textbox',{name:'方案名稱',exact:true});
   assert.equal(await renameInput.inputValue(),'方案 2');
   await renameInput.fill('魔法方案');
   await rename.getByRole('button',{name:'儲存名稱',exact:true}).click();
   await rename.waitFor({state:'hidden'});
   const renamed=button('武器方案 2 魔法方案');
   await renamed.waitFor();assert.equal(await renamed.getAttribute('aria-pressed'),'true');
   assert.equal((await read()).draft.weaponPlans.names[1],'魔法方案');
   const confirmCopy=page.waitForEvent('dialog').then(async dialog=>{
    assert.equal(dialog.type(),'confirm');assert.match(dialog.message(),/覆寫 方案 4？實體卡冊不變/);await dialog.accept();
   });
   await Promise.all([confirmCopy,page.getByLabel('複製方案至').selectOption('3')]);
   const copied=await read();assert.equal(copied.draft.weaponPlans.names[1],'魔法方案');
   assert.equal(copied.draft.weaponPlans.stored[3].job,'mage');
   assert.deepEqual(copied.owned,a.owned);
   assert.deepEqual(copied.saves,a.saves,'old backups remain intact despite removing the duplicate save controls');
   await button('方案比較').click();
   await page.getByRole('table',{name:'各完整方案 GS 比較'}).waitFor();
   await page.reload({waitUntil:'networkidle'});await section.waitFor();
   assert.equal(await job.inputValue(),'mage');
   assert.equal(await renamed.getAttribute('aria-pressed'),'true');
   const restored=await read();assert.equal(restored.draft.weaponPlans.names[1],'魔法方案');
   assert.equal(restored.draft.weaponPlans.stored[3].job,'mage');
   // Saved custom names must show in the same role's dummy scheme selector.
   await button('傷害木樁').click();
   const dummyScheme=page.getByRole('region',{name:'木樁角色與配裝方案'});
   const dummyRenamed=dummyScheme.getByRole('button',{name:'武器方案 2 魔法方案',exact:true});
   await dummyRenamed.waitFor();
   assert.equal(await dummyRenamed.innerText(),'魔法方案');
   assert.equal(await dummyRenamed.getAttribute('aria-pressed'),'true');
   await button('手動配裝').click();

   // Right-side editor and tabs; gear page shows all ten slots, no GS input in insert view.
   assert.equal(await page.locator('.loadout-gear-slot').count(),10);
   await page.getByRole('button',{name:/選擇披肩裝備/}).click();
   await page.getByRole('dialog',{name:/披肩｜裝備設定/}).waitFor();const editor=page.locator('dialog.loadout-panel-side[open]');
   await editor.getByRole('button',{name:'卡片配置',exact:true}).click();await editor.getByRole('region',{name:'本部位卡片配置'}).waitFor();assert.equal(await page.locator('dialog[open]').count(),1);
   await editor.getByRole('button',{name:'綜合屬性',exact:true}).click();await editor.getByRole('region',{name:'本部位綜合屬性'}).waitFor();
   await editor.getByRole('button',{name:'關閉',exact:true}).click();
   await button('裝備插卡').click();
   assert.equal(await page.getByLabel('披肩 基礎 GS',{exact:true}).count(),0);
   await page.getByRole('button',{name:/^披肩 第 1 孔/}).click();
   await page.getByRole('dialog',{name:/披肩｜第 1 孔換卡/}).waitFor();
   assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+2));
   assert.deepEqual(errors,[]);
   console.log('PASS complete role schemes '+width+'px: migrated shared equipment, isolated independent job/stat, persisted copy/name/role storage, compact editor and card picker');
  }finally{await context.close();}
 }
});
