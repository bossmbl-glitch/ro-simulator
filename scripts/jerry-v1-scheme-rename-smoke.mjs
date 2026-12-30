import assert from 'node:assert/strict';
import {withPreview} from './preview-browser.mjs';
await withPreview({args:['--no-sandbox']},async(browser,base)=>{
 for(const width of [390,1280]){
 const context=await browser.newContext({viewport:{width,height:900}}),page=await context.newPage();
 try{
  await page.goto(new URL('?page=card-loadout',base).href,{waitUntil:'networkidle'});const key='ro-simulator:card-loadout:v1';await page.waitForFunction(k=>!!localStorage.getItem(k),key);
  await page.evaluate(()=>{window.prompt=()=>{throw Error('native browser prompt unavailable');};});
  const bar=page.getByRole('region',{name:'完整配裝方案'});
  await bar.getByRole('button',{name:'武器方案 4',exact:true}).click();
  await bar.getByRole('button',{name:'重新命名',exact:true}).click();const form=bar.getByRole('form',{name:'重新命名目前方案'});await form.getByLabel('方案名稱').fill('副本測試');await form.getByRole('button',{name:'儲存名稱'}).click();
  const named=bar.getByRole('button',{name:'武器方案 4 副本測試',exact:true});await named.waitFor();assert.equal(await named.innerText(),'副本測試');
  await bar.getByRole('button',{name:'武器方案 1',exact:true}).click();await named.click();assert.equal(await named.getAttribute('aria-pressed'),'true');
  await page.reload({waitUntil:'networkidle'});await named.waitFor();assert.equal(await named.innerText(),'副本測試');
  const saved=await page.evaluate(k=>JSON.parse(localStorage.getItem(k)).draft.weaponPlans.names,key);assert.equal(saved[3],'副本測試');assert.equal(saved[0],'方案 1');
  await bar.getByRole('button',{name:'重新命名',exact:true}).click();await form.getByLabel('方案名稱').fill('取消不儲存');await form.getByRole('button',{name:'取消',exact:true}).click();assert.equal(await named.innerText(),'副本測試');
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+2));console.log('PASS scheme rename persisted '+width+'px');
 }finally{await context.close();}
 }
});
