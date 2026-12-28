import assert from 'node:assert/strict';
import {withPreview} from './preview-browser.mjs';
await withPreview({},async(browser,base)=>{
 for(const width of [390,1280]){
  const context=await browser.newContext({viewport:{width,height:900}}),page=await context.newPage();
  const errors=[];page.on('pageerror',e=>errors.push(e.message));
  try{
   await page.goto(new URL('?page=card-loadout&dummy=1',base).href,{waitUntil:'networkidle'});
   const profiles=page.locator('.simulation-profiles');await profiles.waitFor();
   const before=await page.evaluate(()=>JSON.parse(localStorage.getItem('ro-simulator:card-loadout:v1')));
   await profiles.getByLabel('角色名稱',{exact:true}).fill('合成角色 A');
   await profiles.getByRole('button',{name:'新增模擬角色',exact:true}).click();
   await profiles.getByRole('button',{name:'保存角色快照',exact:true}).click();
   await profiles.getByLabel('角色名稱',{exact:true}).fill('合成角色 B');
   await profiles.getByRole('button',{name:'新增模擬角色',exact:true}).click();
   assert.equal(await profiles.getByRole('combobox',{name:'模擬角色',exact:true}).locator('option').count(),3);
   await profiles.getByRole('combobox',{name:'模擬角色',exact:true}).selectOption({label:'合成角色 A'});
   await page.getByRole('button',{name:'產生代碼',exact:true}).click();
   const backup=JSON.parse(await page.getByLabel('存檔碼',{exact:true}).inputValue());
   assert.equal(backup.format,'ro-card-loadout-v1');assert.equal(backup.data.saves.length,4);
   assert.equal(Object.keys(backup.data.characters.profiles).length,2);
   assert.deepEqual(backup.data.owned,before.owned);
   assert.equal(Object.values(backup.data.characters.profiles).reduce((sum,p)=>sum+p.snapshots.length,0),1);
   await page.reload({waitUntil:'networkidle'});
   assert.equal(await profiles.getByRole('combobox',{name:'模擬角色',exact:true}).locator('option').count(),3);
   const legacy={...backup,data:{...backup.data}};delete legacy.data.characters;delete legacy.data.inventoryJournal;
   await page.getByLabel('存檔碼',{exact:true}).fill(JSON.stringify(legacy));
   page.once('dialog',dialog=>dialog.accept());
   await page.getByRole('button',{name:'帶入代碼',exact:true}).click();
   await page.waitForFunction(()=>Object.keys(JSON.parse(localStorage.getItem('ro-simulator:card-loadout:v1')).characters.profiles).length===0);
   assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+2));
   assert.deepEqual(errors,[]);console.log('PASS characters '+width+'px: profiles, snapshots, reload, v1 backup, unchanged bag');
  }finally{await context.close();}
 }
});
