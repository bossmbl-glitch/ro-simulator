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
   page.once('dialog',dialog=>dialog.accept('魔法方案'));
   await button('重新命名').click();
   page.once('dialog',dialog=>dialog.accept());
   await page.getByLabel('複製方案至').selectOption('3');
   const copied=await read();assert.equal(copied.draft.weaponPlans.names[1],'魔法方案');
   assert.equal(copied.draft.weaponPlans.stored[3].job,'mage');
   assert.deepEqual(copied.owned,a.owned);
   await button('方案比較').click();
   await page.getByRole('table',{name:'各完整方案 GS 比較'}).waitFor();
   await page.reload({waitUntil:'networkidle'});await section.waitFor();
   assert.equal(await job.inputValue(),'mage');
   assert.equal(await button('武器方案 2').getAttribute('aria-pressed'),'true');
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
