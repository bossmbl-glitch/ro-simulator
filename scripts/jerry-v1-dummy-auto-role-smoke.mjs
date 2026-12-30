import assert from 'node:assert/strict';
import {withPreview} from './preview-browser.mjs';
await withPreview({},async(browser,base)=>{
 for(const width of [390,1280]){
  const context=await browser.newContext({viewport:{width,height:900}}),page=await context.newPage();
  page.setDefaultTimeout(15000);
  const errors=[];page.on('pageerror',e=>errors.push(e.message));
  const key='ro-simulator:card-loadout:v1';
  try{
   await page.goto(new URL('?page=card-loadout&dummy=1',base).href,{waitUntil:'networkidle'});
   await page.waitForFunction(k=>!!localStorage.getItem(k),key);
   await page.evaluate(k=>{
    const d=JSON.parse(localStorage.getItem(k));
    d.draft.job='guillotine_cross';
    d.draft.recordedSkillLevels={guillotine_cross:{rolling_cutter:0}};
    d.draft.selected={'accessory-left:0':'4238:0:6'};
    d.draft.gearLoadout={main:{itemId:1104,version:'normal:1',quality:2,refine:0,stars:0,affixes:[]}};
    localStorage.setItem(k,JSON.stringify(d));
   },key);
   await page.reload({waitUntil:'networkidle'});
   const dummy=page.getByRole('region',{name:'傷害木樁',exact:true});await dummy.waitFor();
   const before=await page.evaluate(k=>localStorage.getItem(k),key);
   const picker=dummy.getByRole('combobox',{name:'目前角色技能',exact:true});await picker.waitFor();
   assert.equal(await picker.inputValue(),'rolling_cutter');
   assert.match(await dummy.locator('[data-level-source]').innerText(),/Lv\.1/);
   assert.equal(await dummy.getByLabel('技能等級',{exact:true}).count(),0);
   assert.equal(await dummy.getByLabel('舊版試算技能等級',{exact:true}).count(),0);
   assert.equal(await dummy.getByRole('combobox',{name:'目前試算技能',exact:true}).count(),0);
   const preview=dummy.getByRole('region',{name:'v2 唯讀試算',exact:true});await preview.waitFor();
   const report=preview.getByRole('region',{name:'完整模型戰報',exact:true});await report.waitFor();
   assert.ok(await report.locator('.dummy-dps-banner').isVisible());
   assert.match(await report.innerText(),/迴旋斬/);
   assert.match(await preview.innerText(),/滿血、木樁不反擊/);
   assert.equal(await preview.getByText('進階：戰鬥情境與資料來源',{exact:true}).evaluate(e=>e.parentElement.open),false);
   assert.equal(await page.evaluate(k=>localStorage.getItem(k),key),before);
   await dummy.getByRole('tab',{name:'卡片特效'}).click();
   await dummy.getByRole('region',{name:'完整卡片及套裝特效圖鑑'}).waitFor();
   assert.equal(await page.evaluate(k=>localStorage.getItem(k),key),before);
   assert.deepEqual(errors,[]);
   console.log('PASS auto role damage without manual historical level or scene input',width);
  }finally{await context.close()}
 }
});
