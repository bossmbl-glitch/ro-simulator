import assert from 'node:assert/strict';
import {withPreview} from './preview-browser.mjs';
await withPreview({args:['--no-sandbox']},async(browser,base)=>{
 for(const width of [390,1280]){
  const context=await browser.newContext({viewport:{width,height:900}}),page=await context.newPage();page.setDefaultTimeout(20000);
  const key='ro-simulator:card-loadout:v1',raw=()=>page.evaluate(k=>localStorage.getItem(k),key);
  const errors=[];page.on('pageerror',e=>errors.push(e.message));
  try{
   await page.goto(new URL('?page=card-loadout',base).href,{waitUntil:'networkidle'});
   const board=page.getByRole('region',{name:'手動配裝',exact:true});await board.waitFor();
   await page.getByRole('combobox',{name:'配裝職業',exact:true}).selectOption('guillotine_cross');
   await page.waitForFunction(k=>!!localStorage.getItem(k),key);
   await page.evaluate(k=>{
    const x=JSON.parse(localStorage.getItem(k));x.draft.job='guillotine_cross';x.draft.selected={'main:0':'999999:0:1','off:weapon:0':'4134:5','armor:1':'4401:0:6','shoes:0':'4672:0:6'};x.draft.extra={};x.draft.equipmentGs={main:{final:1234}};x.owned={'4134:5':1};
    localStorage.setItem(k,JSON.stringify(x));
   },key);
   const initial=await raw();await page.addInitScript(k=>{window.__writes=0;const write=Storage.prototype.setItem;Storage.prototype.setItem=function(key,value){if(key===k)window.__writes++;return write.call(this,key,value)}} ,key);
   await page.reload({waitUntil:'networkidle'});await board.waitFor();assert.equal(await raw(),initial);assert.equal(await page.evaluate(()=>window.__writes),0);
   assert.match(await board.locator('.loadout-gear-total').innerText(),/待確認/);
   const unknown=board.getByRole('button',{name:/主手武器 第 1 孔.*插卡資料待確認/});await unknown.waitFor();assert.equal(await unknown.innerText(),'◆');assert.equal(await raw(),initial);
   await board.getByRole('button',{name:'選擇護甲裝備'}).click();
   const ed=page.locator('dialog.loadout-panel-side[open]');await ed.waitFor();
   await ed.getByRole('button',{name:'卡片配置',exact:true}).click();
   await ed.getByRole('group',{name:'插卡孔位'}).getByRole('button',{name:/第 1 孔/}).click();
   await ed.getByRole('button',{name:'全圖鑑',exact:true}).click();await ed.getByPlaceholder('卡片名稱').fill('波利');
   const buttons=ed.getByRole('button',{name:/異.*波利卡片/});
   await buttons.first().waitFor();await buttons.first().click();await ed.locator('.loadout-version').first().click();
   await ed.getByRole('button',{name:'確認插卡',exact:true}).waitFor();
   assert.equal(await raw(),initial);assert.equal(await page.evaluate(()=>window.__writes),0);
   await ed.getByRole('button',{name:'確認插卡',exact:true}).click();await page.waitForFunction(k=>JSON.parse(localStorage.getItem(k)).draft.selected['armor:0']?.startsWith('4693:'),key);
   const saved=JSON.parse(await raw());assert.equal(saved.draft.selected['main:0'],'999999:0:1');assert.equal(saved.draft.selected['off:weapon:0'],'4134:5');assert.equal(saved.draft.equipmentGs.main.final,1234);assert.deepEqual(saved.owned,{'4134:5':1});
   await ed.getByRole('button',{name:'關閉',exact:true}).click();await page.getByRole('button',{name:'傷害木樁',exact:true}).click();
   const dummy=page.getByRole('region',{name:'傷害木樁',exact:true});await dummy.waitFor();
   await dummy.getByText('實測戰報比對',{exact:true}).click();await dummy.getByLabel('遊戲總傷害',{exact:true}).waitFor();assert.equal(await dummy.getByLabel('木樁規則版本').count(),0);
   await dummy.getByRole('tab',{name:'卡片特效',exact:true}).click();await dummy.getByRole('button',{name:'套裝特效',exact:true}).click();await dummy.getByText('血脈相承',{exact:true}).click();await dummy.getByText(/已湊齊 1 對 · 已達成 1 對/).waitFor();
   assert.deepEqual(errors,[]);assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+2));
   console.log('PASS RC29 role current choice, unknown keys preserved, exact no-write mount and measured comparison '+width);
  }finally{await context.close();}
 }
});
