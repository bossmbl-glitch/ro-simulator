import assert from 'node:assert/strict';
import {withPreview} from './preview-browser.mjs';
import {openV2Fields} from './dummy-acceptance-helpers.mjs';
await withPreview({},async(browser,base)=>{
 for(const width of [360,390,1280]){
  const context=await browser.newContext({viewport:{width,height:900}}),page=await context.newPage();page.setDefaultTimeout(20000);
  const errors=[];page.on('pageerror',e=>errors.push(e.message));
  try{
   await page.goto(new URL('?page=card-loadout&dummy=1',base).href,{waitUntil:'networkidle'});
   const key='ro-simulator:card-loadout:v1';await page.waitForFunction(k=>!!localStorage.getItem(k),key);
   await page.evaluate(k=>{const d=JSON.parse(localStorage.getItem(k));d.draft.job='guillotine_cross';d.draft.selected={'accessory-left:0':'4238:0:6','armor:0':'4363:0:6'};localStorage.setItem(k,JSON.stringify(d));},key);
   await page.reload({waitUntil:'networkidle'});
   const dummy=page.getByRole('region',{name:'傷害木樁',exact:true});await dummy.waitFor();
   const raw=await page.evaluate(k=>localStorage.getItem(k),key);
   const settings=dummy.locator('.dummy-workbench-settings'),result=dummy.locator('.dummy-workbench-results');
   const tabs=dummy.getByRole('tablist',{name:'木樁功能頁籤'});assert.ok((await tabs.boundingBox()).y<(await settings.boundingBox()).y);
   const a=await settings.boundingBox(),b=await result.boundingBox();
   if(width===1280){assert.ok(b.x>a.x+a.width-2,'desktop settings/results must be side by side');}
   else assert.ok(b.y>=a.y+a.height-2,'mobile stacks settings and result');
   const empty=result.locator('[aria-label="尚未試算結果"]');
   const initialPreview=result.getByRole('region',{name:'v2 唯讀試算',exact:true});await initialPreview.waitFor();
   if(await empty.count())assert.doesNotMatch(await empty.innerText(),/\d/);else await initialPreview.getByRole('region',{name:'完整模型戰報',exact:true}).waitFor();
   for(const [label,v] of [['測試時間（秒）','5'],['每波命中間隔（秒）','1'],['目標總數','3'],['每波命中幾隻','1'],['實測單次暴擊（選填）','100']])await settings.getByLabel(label,{exact:true}).fill(v);
   const preview=result.getByRole('region',{name:'v2 唯讀試算',exact:true});await preview.waitFor();
   await openV2Fields(preview);
   for(const [label,v] of [['角色固定血量 %','100'],['主目標固定血量 %','100'],['角色最大 HP','500'],['裝備與卡片原始迴避 %','0'],['受擊間隔（秒）','0'],['每次受到的傷害','0']])await preview.getByLabel(label,{exact:true}).fill(v);
   await preview.getByRole('checkbox',{name:'確認本次試算條件'}).check();await preview.getByRole('button',{name:'重新試算傷害',exact:true}).click();
   const report=result.getByRole('region',{name:'完整模型戰報',exact:true});await report.waitFor();assert.equal(await empty.count(),0);
   assert.match(await report.innerText(),/連鎖閃電/);
   assert.deepEqual(await page.evaluate(k=>localStorage.getItem(k),key),raw);
   assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+2));
   await dummy.getByRole('tab',{name:'卡片特效'}).click();assert.equal(await settings.isVisible(),false);
   await dummy.getByRole('tab',{name:'傷害戰報'}).click();assert.equal(await report.isVisible(),true);
   assert.deepEqual(errors,[]);console.log('PASS approved dummy split workbench',width);
  }finally{await context.close();}
 }
});
