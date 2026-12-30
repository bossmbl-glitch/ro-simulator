import assert from 'node:assert/strict';
import {withPreview} from './preview-browser.mjs';
const key='ro-simulator:card-loadout:v1';
await withPreview({args:['--no-sandbox','--disable-dev-shm-usage']},async(browser,base)=>{
 for(const width of [390,1280]){
  const ctx=await browser.newContext({viewport:{width,height:900}}),page=await ctx.newPage();
  page.setDefaultTimeout(20000);const errors=[];page.on('pageerror',e=>errors.push(e.message));
  try{
   await page.goto(new URL('?page=cards',base).href,{waitUntil:'networkidle'});
   const entry=page.locator('[data-jerry-frozen-entry]');await entry.waitFor();
   // Existing local comparison preference is not overwritten; the approved
   // data checkpoint is now fixed independently of a user's old local choice.
   await page.evaluate(()=>localStorage.setItem('jerry:game-release-reference-boundary:v1','0.28.35'));
   const before=await page.evaluate(k=>localStorage.getItem(k),key);
   await entry.getByRole('button',{name:'開啟 JERRY 最新對照資料',exact:true}).click();
   const view=page.getByRole('region',{name:'遊戲版本資料瀏覽',exact:true}),checkpoint=view.locator('[data-jerry-reference-checkpoint]');
   await checkpoint.waitFor();
   assert.match(await checkpoint.innerText(),/f404f5de/);
   const boundary=view.getByRole('combobox',{name:'Jerry 對照分界',exact:true});
   assert.equal(await boundary.inputValue(),'0.38.0');assert.equal(await boundary.isDisabled(),true);
   await view.getByText('482 筆符合條件 · 卡片',{exact:true}).waitFor();
   const search=view.getByRole('searchbox',{name:'查詢名稱或 ID'});await search.fill('4065');
   await view.locator('.release-list button').first().click();await view.getByRole('region',{name:'版本資料明細'}).getByText(/中毒、燃燒與出血傷害/).first().waitFor();
   await search.fill('');await view.getByRole('button',{name:'HANS 先行參考',exact:true}).click();await view.getByText('482 筆符合條件 · 卡片',{exact:true}).waitFor();
   assert.equal(await view.getByRole('button',{name:'比較 Jerry／先行差異',exact:true}).isDisabled(),true);
   await view.getByRole('button',{name:'歷史節點',exact:true}).click();await view.getByRole('combobox',{name:'歷史維基節點'}).selectOption('0.28.35');
   await view.getByText('392 筆符合條件 · 卡片',{exact:true}).waitFor();
   assert.equal(await page.evaluate(k=>localStorage.getItem(k),key),before);
   assert.equal(await page.evaluate(()=>localStorage.getItem('jerry:game-release-reference-boundary:v1')),'0.28.35');
   assert.deepEqual(errors,[]);assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+2));
   console.log('PASS private frozen checkpoint '+width+'px: exact baseline, history, immutable saved data');
  }finally{await ctx.close();}
 }
});
