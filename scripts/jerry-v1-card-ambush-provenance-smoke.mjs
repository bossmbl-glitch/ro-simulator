import assert from 'node:assert/strict';
import {withPreview} from './preview-browser.mjs';
import {openV2Fields} from './dummy-acceptance-helpers.mjs';
await withPreview({args:['--no-sandbox']},async(browser,base)=>{
 for(const width of [390,1280]){
  const context=await browser.newContext({viewport:{width,height:900}}),page=await context.newPage();
  page.setDefaultTimeout(20000);
  const errors=[];page.on('pageerror',e=>errors.push(e.message));
  const key='ro-simulator:card-loadout:v1',raw=()=>page.evaluate(k=>localStorage.getItem(k),key);
  try{
   await page.goto(new URL('?page=card-loadout&dummy=1',base).href,{waitUntil:'networkidle'});
   await page.waitForFunction(k=>!!localStorage.getItem(k),key);
   await page.evaluate(k=>{
    const state=JSON.parse(localStorage.getItem(k));
    state.draft={...state.draft,job:'guillotine_cross',selected:{'garment:0':'4678:0:6','main:0':'4147:0:6'},statPlan:{...state.draft.statPlan,other:{...state.draft.statPlan.other,luk:400}}};
    localStorage.setItem(k,JSON.stringify(state));
   },key);
   await page.reload({waitUntil:'networkidle'});
   const dummy=page.getByRole('region',{name:'傷害木樁',exact:true}),preview=dummy.getByRole('region',{name:'v2 唯讀試算',exact:true});await preview.waitFor();
   const before=await raw();
   for(const [label,value] of [['測試時間（秒）','1'],['每波命中間隔（秒）','2'],['目標總數','3'],['每波命中幾隻','1'],['小怪離主目標（公尺）','1'],['實測單次暴擊（選填）','100']])await dummy.getByLabel(label,{exact:true}).fill(value);
   await openV2Fields(preview);
   for(const [label,value] of [['角色固定血量 %','100'],['主目標固定血量 %','100'],['角色最大 HP','500'],['裝備與卡片原始迴避 %','0'],['受擊間隔（秒）','0'],['每次受到的傷害','0']])await preview.getByLabel(label,{exact:true}).fill(value);
   await preview.getByRole('checkbox',{name:'確認本次試算條件'}).check();await preview.getByRole('button',{name:'重新試算傷害',exact:true}).click();
   const report=preview.getByRole('region',{name:'完整模型戰報',exact:true}),table=report.getByRole('table',{name:'傷害來源排名',exact:true});await table.waitFor();
   const ambush=table.getByRole('button',{name:/傘蜥王卡片・伏擊/}),scythe=table.getByRole('button',{name:/巴風特卡片・惡魔之鐮/});
   assert.equal(await ambush.count(),1);assert.equal(await scythe.count(),1);
   assert.doesNotMatch(await table.innerText(),/4678|4147|迴旋斬・伏擊/);
   const amounts=()=>table.locator('[data-damage]').evaluateAll(es=>es.map(x=>x.getAttribute('data-damage')));
   const initialRank=await amounts(),initialDps=await report.locator('.dummy-dps-banner').innerText();
   await ambush.click();const details=table.locator('[data-report-source="ambush"]');await details.waitFor();
   assert.match(await details.innerText(),/傘蜥王卡片.*來源類型為卡片特效.*4678/);
   assert.match(await details.innerText(),/不是盜賊同名天賦.*仍待驗證/);
   assert.match(await details.innerText(),/濺射不再觸發第二次濺射.*同半徑木樁不能視為遊戲內三點距離驗證/);
   assert.match(await details.innerText(),/公式代入/);
   assert.deepEqual(await amounts(),initialRank);assert.equal(await report.locator('.dummy-dps-banner').innerText(),initialDps);
   await scythe.click();const second=table.locator('[data-report-source="scythe"]');await second.waitFor();await details.waitFor({state:'detached'});
   assert.match(await second.innerText(),/巴風特卡片.*來源類型為卡片特效.*4147/);
   assert.doesNotMatch(await second.innerText(),/dummy-v2-engine|Recorded positive/);
   assert.deepEqual(await amounts(),initialRank);assert.equal(await report.locator('.dummy-dps-banner').innerText(),initialDps);
   await scythe.click();await second.waitFor({state:'detached'});assert.doesNotMatch(await table.innerText(),/4678|4147/);
   assert.equal(await raw(),before,'report preview and provenance drill are read-only');
   assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+2));assert.deepEqual(errors,[]);
   console.log('PASS card ambush provenance '+width+'px: explicit card label, IDs in details, unverified talent, unchanged report/save');
  }finally{await context.close();}
 }
});
