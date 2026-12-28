import assert from 'node:assert/strict';
import {withPreview} from './preview-browser.mjs';
await withPreview({},async(browser,base)=>{
 for(const width of [390,1280]){
  const context=await browser.newContext({viewport:{width,height:900}}),page=await context.newPage();
  const errors=[];page.on('pageerror',e=>errors.push(e.message));
  try{
   await page.goto(new URL('?page=card-loadout&dummy=1',base).href,{waitUntil:'networkidle'});
   const dummy=page.getByRole('region',{name:'傷害木樁',exact:true});await dummy.waitFor();
   const key='ro-simulator:card-loadout:v1';
   // Synthetic isolated fixture: two copies of the same exact garment card, not real inventory.
   await page.evaluate(key=>{
    const data=JSON.parse(localStorage.getItem(key));data.draft.job='guillotine_cross';
    data.draft.selected={...data.draft.selected,'garment:0':'4678:0:6','garment:1':'4678:0:6'};
    localStorage.setItem(key,JSON.stringify(data));
   },key);
   await page.reload({waitUntil:'networkidle'});await dummy.waitFor();
   const raw=()=>page.evaluate(key=>JSON.parse(localStorage.getItem(key)),key);
   const before=await raw();
   await dummy.getByText('單卡移除效益（同場景模型）',{exact:true}).click();
   const area=dummy.getByRole('region',{name:'單卡移除效益',exact:true});
   const select=area.getByRole('combobox',{name:'選擇移除的孔位',exact:true}),calculate=area.getByRole('button',{name:'計算單卡移除差值',exact:true});
   const table=area.getByRole('table',{name:'單卡移除 DPS 比較',exact:true});
   await select.selectOption('garment:0');
   assert.equal(await table.count(),0);
   await calculate.click();await table.waitFor();
   const deltas=()=>table.locator('[data-card-dps-delta]').evaluateAll(nodes=>nodes.map(n=>Number(n.getAttribute('data-card-dps-delta'))));
   const first=await deltas();assert.equal(first.length,4);assert.ok(first.every(Number.isFinite));
   await select.selectOption('garment:1');assert.equal(await table.count(),0);await calculate.click();
   assert.deepEqual(await deltas(),first);
   await dummy.getByLabel('測試時間（秒）',{exact:true}).fill('1');assert.equal(await table.count(),0);
   await calculate.click();await table.waitFor();
   await dummy.getByLabel('實測單次暴擊（選填）',{exact:true}).fill('100');
   assert.equal(await table.count(),0);assert.equal(await calculate.count(),0);
   await dummy.getByLabel('實測單次暴擊（選填）',{exact:true}).fill('');
   assert.equal(await table.count(),0);
   await dummy.getByRole('combobox',{name:'試用未裝備卡片',exact:true}).selectOption({index:1});
   assert.equal(await calculate.count(),0);assert.equal(await table.count(),0);
   await dummy.getByRole('combobox',{name:'試用未裝備卡片',exact:true}).selectOption('');
   const after=await raw();
   assert.deepEqual(after.draft,before.draft);assert.deepEqual(after.owned,before.owned);
   assert.deepEqual(after.characters,before.characters);assert.deepEqual(after.inventoryJournal,before.inventoryJournal);
   assert.deepEqual(errors,[]);assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+2));
   console.log('PASS single card counterfactual '+width+'px: identical copy, invalidation, measured/trial blocked, unchanged records');
  }finally{await context.close();}
 }
});
