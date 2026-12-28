import assert from 'node:assert/strict';
import {withPreview} from './preview-browser.mjs';
await withPreview({},async(browser,base)=>{
 for(const width of [390,1280]){
  const context=await browser.newContext({viewport:{width,height:900}}),page=await context.newPage();page.setDefaultTimeout(15000);
  const errors=[];page.on('pageerror',e=>errors.push(e.message));
  try{
   await page.goto(new URL('?page=card-loadout&dummy=1',base).href,{waitUntil:'networkidle'});
   const dummy=page.getByRole('region',{name:'傷害木樁',exact:true});await dummy.waitFor();
   const bag=await page.evaluate(()=>JSON.parse(localStorage.getItem('ro-simulator:card-loadout:v1')).owned);
   await dummy.getByLabel('實測單次暴擊（選填）',{exact:true}).fill('100');
   const amounts=()=>dummy.locator('[data-damage]').evaluateAll(nodes=>nodes.map(n=>Number(n.getAttribute('data-damage'))));
   const all=await amounts();assert.ok(all.length>=2&&all.every(n=>Number.isFinite(n)&&n>0));
   await dummy.getByText('查看試算依據',{exact:true}).click();assert.deepEqual(await amounts(),all);
   await dummy.getByRole('combobox',{name:/^排名依據/}).selectOption('primary');
   const primary=await amounts();assert.ok(primary.every((n,i)=>n>0&&n<=all[i]));
   await dummy.getByRole('combobox',{name:/^排名依據/}).selectOption('all');assert.deepEqual(await amounts(),all);
   await dummy.getByLabel('測試時間（秒）',{exact:true}).fill('1');assert.notDeepEqual(await amounts(),all);
   assert.deepEqual(await page.evaluate(()=>JSON.parse(localStorage.getItem('ro-simulator:card-loadout:v1')).owned),bag);
   assert.doesNotMatch(await dummy.innerText(),/HANS|漢斯/);
   assert.deepEqual(errors,[]);assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+2));
   console.log('PASS dummy '+width+'px: measured input, detail/ranking stability, scenario invalidation, unchanged bag');
  }finally{await context.close();}
 }
});
