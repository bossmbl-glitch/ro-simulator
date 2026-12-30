import assert from 'node:assert/strict';
import {withPreview} from './preview-browser.mjs';
await withPreview({args:['--no-sandbox','--disable-dev-shm-usage']},async(browser,base)=>{
 for(const width of [390,1280]){
  const ctx=await browser.newContext({viewport:{width,height:900}}),page=await ctx.newPage();page.setDefaultTimeout(30000);
  const errors=[];page.on('pageerror',e=>errors.push(e.message));const goto=path=>page.goto(new URL(path,base).href,{waitUntil:'networkidle'});
  const key='ro-simulator:card-loadout:v1';
  async function noEngineering(){
   assert.equal(await page.locator('[data-jerry-frozen-entry]').count(),0);
   assert.equal(await page.getByRole('button',{name:'查看遊戲版本資料',exact:true}).count(),0);
   assert.equal(await page.getByRole('region',{name:'遊戲版本資料瀏覽'}).count(),0);
   assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+2),'page overflow');
  }
  try{
   await goto('?page=items&job=all&detail=item:18691');
   const dialog=page.getByRole('dialog',{name:'詳細資訊'});await dialog.getByText('昇天黑龍',{exact:false}).first().waitFor();
   await dialog.getByText('DEF +33',{exact:true}).waitFor();await dialog.getByText('HP +82.5',{exact:true}).waitFor();assert.equal(await dialog.getByRole('button',{name:'帶入角色模擬預覽'}).count(),0);
   const opts=dialog.getByLabel('裝備版本');assert.match(await opts.innerText(),/地獄Ⅴ/);await opts.click();const optionList=page.getByRole('option');await optionList.first().waitFor();assert.equal(await optionList.count(),1);assert.match(await optionList.first().innerText(),/地獄Ⅴ/);await optionList.first().click();
   await noEngineering();
   await goto('?page=sets&set=hell_dragon');await page.getByText('共 27 套',{exact:true}).waitFor();await page.getByText('黑龍冥騎套裝',{exact:false}).first().waitFor();await noEngineering();
   await goto('?page=stages&ch=60');await page.getByRole('heading',{name:'關卡',exact:true}).waitFor();await page.getByText(/無際篇章/).first().waitFor();await noEngineering();
   await goto('?page=skills&sj=archer');await page.locator('.sk-catalog').count();await noEngineering();
   await goto('?page=card-loadout&dummy=1');const dummy=page.getByRole('region',{name:'傷害木樁',exact:true});await dummy.waitFor();
   assert.equal(await page.getByRole('combobox',{name:'木樁規則版本'}).count(),0);
   assert.equal(await page.getByText('舊版相容戰報／保存與比較工具',{exact:true}).count(),0);
   await dummy.getByText('實測戰報比對',{exact:true}).click();await dummy.getByLabel('遊戲總傷害',{exact:true}).waitFor();
   await noEngineering();
   const prior=await page.evaluate(k=>localStorage.getItem(k),key);
   await goto('?page=cards&detail=card:4693');await page.getByText(/異●波利/).first().waitFor();
   assert.equal(await page.evaluate(k=>localStorage.getItem(k),key),prior,'catalog never rewrites role saves');
   await goto('?page=cards');const preview=page.getByText('0.39 新增卡片與套裝（先行）',{exact:true});await preview.waitFor();await preview.click();
   const reference=page.getByRole('region',{name:'0.39 已核對新增資料'});await reference.waitFor();
   assert.match(await reference.innerText(),/王域（7 張，未開放）/);assert.match(await reference.innerText(),/遠征精英.*暫停生效/);
   assert.equal(await page.evaluate(k=>localStorage.getItem(k),key),prior,'HANS 0.39 readonly preview never rewrites role saves');
   await noEngineering();assert.deepEqual(errors,[]);
   console.log('PASS main latest display, exclusive Hell V, sets, dummy and save isolation '+width+'px');
  }finally{await ctx.close()}
 }
});
