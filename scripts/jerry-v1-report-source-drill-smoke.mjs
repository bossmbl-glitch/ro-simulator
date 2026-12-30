import assert from 'node:assert/strict';
import {withPreview} from './preview-browser.mjs';
import {openV2Fields} from './dummy-acceptance-helpers.mjs';
await withPreview({args:['--no-sandbox']},async(browser,base)=>{
 for(const width of [390,1280]){
  const context=await browser.newContext({viewport:{width,height:900}}),page=await context.newPage();
  page.setDefaultTimeout(20000);
  const errors=[];page.on('pageerror',e=>errors.push(e.message));
  const key='ro-simulator:card-loadout:v1';
  try{
   await page.goto(new URL('?page=card-loadout&dummy=1',base).href,{waitUntil:'networkidle'});
   await page.waitForFunction(k=>!!localStorage.getItem(k),key);
   await page.evaluate(k=>{
    const state=JSON.parse(localStorage.getItem(k));
    state.draft={...state.draft,job:'guillotine_cross',selected:{'accessory-left:0':'4430:0:6','accessory-right:0':'4430:0:6','armor:0':'4363:0:6'},statPlan:{...state.draft.statPlan,other:{...state.draft.statPlan.other,luk:400}}};
    localStorage.setItem(k,JSON.stringify(state));
   },key);
   await page.reload({waitUntil:'networkidle'});
   const dummy=page.getByRole('region',{name:'傷害木樁',exact:true});
   const preview=dummy.getByRole('region',{name:'v2 唯讀試算',exact:true});await preview.waitFor();
   const initial=await page.evaluate(k=>localStorage.getItem(k),key);
   assert.deepEqual(await dummy.getByRole('tab').allTextContents(),['傷害戰報','卡片特效','試用卡片']);
   for(const [label,value] of [['測試時間（秒）','6'],['每波命中間隔（秒）','1'],['目標總數','2'],['每波命中幾隻','2'],['實測單次暴擊（選填）','100']])await dummy.getByLabel(label,{exact:true}).fill(value);
   await openV2Fields(preview);
   for(const [label,value] of [['角色固定血量 %','100'],['主目標固定血量 %','100'],['角色最大 HP','500'],['裝備與卡片原始迴避 %','0'],['受擊間隔（秒）','0'],['每次受到的傷害','0']])await preview.getByLabel(label,{exact:true}).fill(value);
   await preview.getByRole('checkbox',{name:'確認本次試算條件'}).check();
   await preview.getByRole('button',{name:'重新試算傷害',exact:true}).click();
   const report=preview.getByRole('region',{name:'完整模型戰報',exact:true});
   const table=report.getByRole('table',{name:'傷害來源排名',exact:true});
   await table.waitFor();
   const reportBox=await table.boundingBox();
   const modelNotes=await preview.getByText('本次模型條件、卡片與來源說明',{exact:true}).boundingBox();
   assert.ok(reportBox.y<modelNotes.y,'damage ranking appears above detailed conditions');
   assert.equal(await report.locator('.dummy-dps-compact').count(),1,'DPS is compact, not a large separate card');

   const initialTotals=await report.locator('.dummy-dps-banner').innerText();
   const initialRank=await table.locator('[data-damage]').evaluateAll(es=>es.map(x=>x.getAttribute('data-damage')));
   const sourceButton=table.getByRole('button',{name:/^迴旋斬\s*(?:查看公式／事件|收合來源證據)$/});
   await sourceButton.focus();await sourceButton.press('Enter');
   const drill=table.locator('[data-report-source="direct"]');
   assert.equal(await sourceButton.getAttribute('aria-expanded'),'true');
   assert.match(await drill.innerText(),/公式代入/);assert.match(await drill.innerText(),/不能把來源總傷害歸給任何一張卡/);
   await drill.getByText('傷害計算細節',{exact:true}).first().click();
   assert.match(await drill.innerText(),/模型推估/);
   assert.deepEqual(await table.locator('[data-damage]').evaluateAll(es=>es.map(x=>x.getAttribute('data-damage'))),initialRank);
   const ifrit=table.getByRole('row').filter({has:page.getByRole('button',{name:/伊夫利特|伊芙莉特|伊夫立特/})});
   await ifrit.locator('td[data-damage]').first().click();
   assert.equal(await drill.count(),0);
   const burn=table.locator('[data-report-source="ifrit"]');
   assert.match(await burn.innerText(),/已計入燃燒傷害/);assert.doesNotMatch(await burn.innerText(),/target:|dummy-v2-engine|Recorded positive|父事件|必要操作數/);
   assert.match(await burn.innerText(),/不能把來源總傷害歸給任何一張卡/);
   await report.getByLabel('排名依據').selectOption('primary');
   assert.match(await burn.innerText(),/主要目標/);
   assert.doesNotMatch(await burn.innerText(),/target:1/);
   await report.getByLabel('排名分組').selectOption('skill');
   assert.equal(await burn.count(),0);
   await table.getByRole('button',{name:/^迴旋斬\s*(?:查看公式／事件|收合來源證據)$/}).click();
   assert.match(await table.locator('[data-report-source="skill"]').innerText(),/公式代入/);
   assert.equal(await report.locator('.dummy-dps-banner').innerText(),initialTotals);
   assert.match(await report.getByRole('region',{name:'未建模特效'}).innerText(),/瑪嘉雷特/);
   assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+2));
   const hp=preview.getByLabel('主目標固定血量 %',{exact:true});
   await hp.fill('99');
   assert.equal(await table.count(),0,'editing current scene clears expanded report');
   assert.equal(await page.evaluate(k=>localStorage.getItem(k),key),initial);
   assert.deepEqual(errors,[]);
   console.log('PASS report source drill '+width+'px');
  }finally{await context.close();}
 }
});
