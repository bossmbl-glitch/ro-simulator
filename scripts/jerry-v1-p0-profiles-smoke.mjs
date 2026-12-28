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
   // Synthetic observed records: exact legacy hash survives job mismatch correction,
   // and the raw comparison is kept separate from the current simulation and other roles.
   const openObserved=async(hash)=>page.goto(new URL('?page=card-loadout'+hash,base).href,{waitUntil:'networkidle'});
   const getPlan=()=>page.evaluate(k=>JSON.parse(localStorage.getItem(k)).draft.statPlan,key);
   const mageHash='#game-panel=mage,0,1,1,1,1,1,1;totalStr=20,damageBonus=100,baseHp=9999,petDamage=99';
   await openObserved(mageHash);
   const preview=page.getByRole('region',{name:'遊戲面板匯入預覽'});
   await preview.waitFor();
   const apply=preview.getByRole('button',{name:'匯入遊戲面板資料',exact:true});
   await job.selectOption('swordsman');assert.equal(await apply.isEnabled(),false);
   assert.equal(new URL(page.url()).hash,mageHash);
   await job.selectOption('mage');assert.equal(await apply.isEnabled(),true);
   assert.equal(new URL(page.url()).hash,mageHash);
   await apply.click();
   await page.waitForFunction(k=>JSON.parse(localStorage.getItem(k)).draft.statPlan.observedJob==='mage',key);
   assert.equal(new URL(page.url()).hash,'');
   const magePlan=await getPlan();assert.equal(magePlan.panel.baseHp,9999);
   const rawDetails=page.locator('details.loadout-stat-baseline').filter({has:page.getByText('已記錄的遊戲面板（比較用）',{exact:true})});
   await rawDetails.locator('summary').click();assert.match(await rawDetails.innerText(),/基準待確認.*天賦/);
   await profiles.getByLabel('角色名稱',{exact:true}).fill('觀測 A');
   await profiles.getByRole('button',{name:'新增模擬角色',exact:true}).click();
   await profiles.getByLabel('角色名稱',{exact:true}).fill('觀測 B');
   await profiles.getByRole('button',{name:'新增模擬角色',exact:true}).click();
   await job.selectOption('swordsman');
   await page.waitForFunction(k=>JSON.parse(localStorage.getItem(k)).draft.job==='swordsman',key);
   assert.equal((await getPlan()).observedJob,'mage');
   assert.match(await rawDetails.innerText(),/職業與目前角色不同/);
   const hp=page.getByRole('region',{name:'防禦',exact:true}).locator('li').filter({has:page.getByText('最大 HP',{exact:true})}).locator('.loadout-status-value strong');
   assert.match(await hp.innerText(),/^\d+(?:\.\d+)?$/);assert.ok(Number(await hp.innerText())<1000,'old mage baseHP was not used');
   const swordHash='#game-panel=swordsman,0,1,1,1,1,1,1;totalStr=33,baseHp=1234,petDamage=5';
   await openObserved(swordHash);
   await preview.waitFor();await apply.click();
   await page.waitForFunction(k=>JSON.parse(localStorage.getItem(k)).draft.statPlan.observedJob==='swordsman',key);
   assert.equal((await getPlan()).panel.totalStr,33);
   await select.selectOption({label:'觀測 A'});
   await page.waitForFunction(k=>JSON.parse(localStorage.getItem(k)).draft.statPlan.observedJob==='mage',key);
   assert.equal((await getPlan()).panel.totalStr,20);assert.equal(await job.inputValue(),'mage');
   await select.selectOption({label:'觀測 B'});
   await page.waitForFunction(k=>JSON.parse(localStorage.getItem(k)).draft.statPlan.observedJob==='swordsman',key);
   assert.equal((await getPlan()).panel.totalStr,33);assert.equal(await job.inputValue(),'swordsman');
   const corrupt=await page.evaluate(k=>{const d=JSON.parse(localStorage.getItem(k));d.characters={schemaVersion:99,privateDraft:'synthetic recovery sentinel'};const raw=JSON.stringify(d);localStorage.setItem(k,raw);return raw;},key);
   await page.reload({waitUntil:'networkidle'});assert.match(await page.getByRole('alert').first().innerText(),/停止自動儲存/);
   await job.selectOption('mage');assert.equal(await page.evaluate(k=>localStorage.getItem(k),key),corrupt);
   assert.deepEqual(errors,[]);console.log('PASS P0 profiles '+width+': distinct drafts, unnamed editor, explicit history, cancel/quota recovery, corrupt preservation');
  }finally{await context.close();}
 }
});
