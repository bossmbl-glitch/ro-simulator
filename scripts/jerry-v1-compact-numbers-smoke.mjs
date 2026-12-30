import assert from 'node:assert/strict';
import {withPreview} from './preview-browser.mjs';
import {openV2Fields} from './dummy-acceptance-helpers.mjs';
await withPreview({args:['--no-sandbox']},async(browser,base)=>{
 for(const width of [390,1280]){
 const context=await browser.newContext({viewport:{width,height:950}}),page=await context.newPage();
 try{
  await page.goto(new URL('?page=card-loadout&dummy=1',base).href,{waitUntil:'networkidle'});
  const key='ro-simulator:card-loadout:v1';await page.waitForFunction(k=>!!localStorage.getItem(k),key);
  await page.evaluate(k=>{const s=JSON.parse(localStorage.getItem(k));s.draft.job='guillotine_cross';localStorage.setItem(k,JSON.stringify(s));},key);await page.reload({waitUntil:'networkidle'});
  const dummy=page.getByRole('region',{name:'傷害木樁',exact:true});const toggle=dummy.getByRole('checkbox',{name:'是否進階三轉'});await toggle.waitFor();
  const geometry=await toggle.evaluate(el=>{const r=el.getBoundingClientRect(),label=el.closest('label'),t=label.querySelector('span').getBoundingClientRect();return {dx:t.left-r.right,dy:Math.abs((t.top+t.bottom-r.top-r.bottom)/2),nowrap:getComputedStyle(label).display};});
  assert.ok(geometry.dx>=0&&geometry.dx<20&&geometry.dy<5,JSON.stringify(geometry));assert.equal(geometry.nowrap,'flex');
  const preview=dummy.getByRole('region',{name:'v2 唯讀試算',exact:true});await preview.waitFor();
  for(const [label,value] of [['測試時間（秒）','6'],['每波命中間隔（秒）','1'],['目標總數','2'],['每波命中幾隻','2'],['實測單次暴擊（選填）','1306304659.75']])await dummy.getByLabel(label,{exact:true}).fill(value);
  await openV2Fields(preview);for(const [label,value] of [['角色固定血量 %','100'],['主目標固定血量 %','100'],['角色最大 HP','500'],['裝備與卡片原始迴避 %','0'],['受擊間隔（秒）','0'],['每次受到的傷害','0']])await preview.getByLabel(label,{exact:true}).fill(value);
  await preview.getByRole('checkbox',{name:'確認本次試算條件'}).check();await preview.getByRole('button',{name:'重新試算傷害',exact:true}).click();
  const report=preview.getByRole('region',{name:'完整模型戰報',exact:true});await report.waitFor();const values=await report.locator('.jerry-compact-number').evaluateAll(es=>es.map(e=>({text:e.textContent,exact:e.dataset.exactNumber,title:e.title,nowrap:getComputedStyle(e).whiteSpace})));
  assert.ok(values.length>=3);assert.ok(values.some(v=>/萬|億|兆|京/.test(v.text)));for(const v of values){assert.equal(v.title,'完整數值：'+v.exact);assert.equal(v.nowrap,'nowrap');assert.ok(Number.isFinite(Number(v.exact)));}
  const x=await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+2);assert.ok(x,'page no horizontal overflow');console.log('PASS compact display/advanced checkbox '+width+'px');
 }finally{await context.close();}
 }
});
