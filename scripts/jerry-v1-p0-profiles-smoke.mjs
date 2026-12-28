import assert from 'node:assert/strict';
import {withPreview} from './preview-browser.mjs';
await withPreview({},async(browser,base)=>{
 for(const width of [390,1280]){
  const context=await browser.newContext({viewport:{width,height:900}}),page=await context.newPage();page.setDefaultTimeout(15000);
  const errors=[];page.on('pageerror',e=>errors.push(e.message));
  try{
   await page.goto(new URL('?page=card-loadout',base).href,{waitUntil:'networkidle'});
   const profiles=page.locator('.simulation-profiles');await profiles.waitFor();
   const job=page.getByLabel('配裝職業',{exact:true}),key='ro-simulator:card-loadout:v1';
   await job.selectOption('swordsman');await profiles.getByLabel('角色名稱',{exact:true}).fill('A');await profiles.getByRole('button',{name:'新增模擬角色',exact:true}).click();
   await profiles.getByRole('button',{name:'保存角色快照',exact:true}).click();
   await job.selectOption('mage');await profiles.getByLabel('角色名稱',{exact:true}).fill('B');await profiles.getByRole('button',{name:'新增模擬角色',exact:true}).click();
   await job.selectOption('archer');
   const select=profiles.getByLabel('模擬角色',{exact:true});await select.selectOption({label:'A'});assert.equal(await job.inputValue(),'mage');
   await select.selectOption('');assert.equal(await job.inputValue(),'swordsman');
   await select.selectOption({label:'B'});assert.equal(await job.inputValue(),'archer');
   await select.selectOption({label:'A'});await profiles.getByText('歷史快照（1）',{exact:true}).click();
   page.once('dialog',d=>d.accept());await profiles.getByRole('button',{name:/^還原 /}).first().click();assert.equal(await job.inputValue(),'swordsman');
   await select.selectOption({label:'B'});await select.selectOption({label:'A'});assert.equal(await job.inputValue(),'swordsman');
   await profiles.getByLabel('角色名稱',{exact:true}).fill('   ');assert.equal(await profiles.getByRole('button',{name:'新增模擬角色',exact:true}).isEnabled(),false);
   await page.getByRole('button',{name:'產生代碼',exact:true}).click();const legacy=JSON.parse(await page.getByLabel('存檔碼',{exact:true}).inputValue());delete legacy.data.characters;
   const before=await page.evaluate(k=>localStorage.getItem(k),key);
   await page.getByLabel('存檔碼',{exact:true}).fill(JSON.stringify(legacy));page.once('dialog',d=>{assert.match(d.message(),/角色及歷史快照/);return d.dismiss();});
   await page.getByRole('button',{name:'帶入代碼',exact:true}).click();assert.equal(await page.evaluate(k=>localStorage.getItem(k),key),before);
   await page.evaluate(()=>{const original=Storage.prototype.setItem;window.restoreStorage=()=>Storage.prototype.setItem=original;Storage.prototype.setItem=function(k,v){if(k.includes(':recovery:'))throw new DOMException('quota','QuotaExceededError');return original.call(this,k,v);};});
   page.once('dialog',d=>d.accept());await page.getByRole('button',{name:'帶入代碼',exact:true}).click();assert.equal(await page.evaluate(k=>localStorage.getItem(k),key),before);
   await page.evaluate(()=>window.restoreStorage());page.once('dialog',d=>d.accept());await page.getByRole('button',{name:'帶入代碼',exact:true}).click();
   const recoveries=await page.evaluate(k=>Object.keys(localStorage).filter(x=>x.startsWith(k+':recovery:')).map(x=>localStorage.getItem(x)),key);assert.ok(recoveries.includes(before));
   const corrupt=await page.evaluate(k=>{const d=JSON.parse(localStorage.getItem(k));d.characters={schemaVersion:99,privateDraft:'synthetic recovery sentinel'};const raw=JSON.stringify(d);localStorage.setItem(k,raw);return raw;},key);
   await page.reload({waitUntil:'networkidle'});assert.match(await page.getByRole('alert').first().innerText(),/停止自動儲存/);
   await job.selectOption('mage');assert.equal(await page.evaluate(k=>localStorage.getItem(k),key),corrupt);
   assert.deepEqual(errors,[]);console.log('PASS P0 profiles '+width+': distinct drafts, unnamed editor, explicit history, cancel/quota recovery, corrupt preservation');
  }finally{await context.close();}
 }
});
