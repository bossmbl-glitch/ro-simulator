import assert from 'node:assert/strict';
import {withPreview} from './preview-browser.mjs';
import {openDummyDetails,openV2Fields,chooseDummyTrial} from './dummy-acceptance-helpers.mjs';
await withPreview({},async(browser,base)=>{
 for(const width of [390,1280]){
  const context=await browser.newContext({viewport:{width,height:900}}),page=await context.newPage();page.setDefaultTimeout(20000);
  const errors=[];page.on('pageerror',e=>errors.push(e.message));
  try{
   await page.goto(new URL('?page=card-loadout&dummy=1',base).href,{waitUntil:'networkidle'});
   const storageKey='ro-simulator:card-loadout:v1';
   await page.waitForFunction(k=>!!localStorage.getItem(k),storageKey);
   await page.evaluate(k=>{
    const data=JSON.parse(localStorage.getItem(k));data.draft.job='guillotine_cross';
    data.draft.selected={'accessory-left:0':'4238:0:6','armor:0':'4363:0:6'};
    localStorage.setItem(k,JSON.stringify(data));
   },storageKey);
   await page.reload({waitUntil:'networkidle'});
   const dummy=page.getByRole('region',{name:'傷害木樁',exact:true});await dummy.waitFor();
   const initial=await page.evaluate(k=>localStorage.getItem(k),storageKey);
   assert.equal(await dummy.getByRole('combobox',{name:'木樁規則版本'}).inputValue(),'jerry');
   assert.deepEqual(await dummy.getByRole('tab').allTextContents(),['傷害戰報','卡片特效','試用卡片']);
   assert.equal(await dummy.getByRole('tab',{name:'傷害戰報'}).getAttribute('aria-selected'),'true');
   const preview=dummy.getByRole('region',{name:'v2 唯讀試算',exact:true});await preview.waitFor();
   for(const [label,value] of [['測試時間（秒）','5'],['每波命中間隔（秒）','1'],['目標總數','3'],['每波命中幾隻','1'],['實測單次暴擊（選填）','100']])await dummy.getByLabel(label,{exact:true}).fill(value);
   assert.equal(await preview.getByText('進階：戰鬥情境與資料來源',{exact:true}).evaluate(e=>e.parentElement.open),false);
   await openV2Fields(preview);
   for(const [label,value] of [['角色固定血量 %','100'],['主目標固定血量 %','100'],['角色最大 HP','500'],['裝備與卡片原始迴避 %','0'],['受擊間隔（秒）','0'],['每次受到的傷害','0']])await preview.getByLabel(label,{exact:true}).fill(value);
   await preview.getByRole('checkbox',{name:'確認本次試算條件'}).check();
   await preview.getByRole('button',{name:'重新試算傷害',exact:true}).click();
   const report=preview.getByRole('region',{name:'完整模型戰報',exact:true}),table=report.getByRole('table',{name:'傷害來源排名',exact:true});
   await table.waitFor();
   assert.equal(await report.locator('.dummy-dps-banner>div').count(),1);
   assert.match(await table.locator('thead').innerText(),/Jerry 現行模型/);
   assert.doesNotMatch(await table.locator('thead').innerText(),/HANS/);
   assert.match(await table.innerText(),/連鎖閃電/);
   assert.doesNotMatch(await table.innerText(),/瑪嘉雷特/);
   assert.match(await report.getByRole('region',{name:'未建模特效'}).innerText(),/瑪嘉雷特/);
   const totalRows=await table.locator('tbody tr').count();assert.ok(totalRows>=2);
   const group=report.getByLabel('排名分組');await group.selectOption('skill');assert.equal(await table.locator('tbody tr').count(),1);
   await group.selectOption('effect');assert.equal(await table.locator('tbody tr').count(),totalRows);
   await report.getByLabel('排名依據').selectOption('primary');
   assert.ok(await table.locator('[data-damage]').count()>=1);
   await dummy.getByRole('tab',{name:'卡片特效',exact:true}).click();
   const effects=dummy.getByRole('region',{name:'完整卡片及套裝特效圖鑑',exact:true});await effects.waitFor();
   await openDummyDetails(effects.locator('[data-effect-audit]>summary'));
   await effects.getByLabel('模型涵蓋篩選').selectOption('all');
   assert.match(await effects.innerText(),/141.*圖鑑特效卡 ID/s);
   assert.match(await effects.innerText(),/124.*基底卡種/s);
   await effects.getByRole('button',{name:'套裝特效',exact:true}).click();assert.equal(await effects.locator('[data-set-id]').count(),27);await effects.getByRole('button',{name:'單卡特效',exact:true}).click();
   await effects.getByLabel('卡片特效搜尋').fill('4238');
   const card=effects.locator('[data-card-id="4238"]');assert.equal(await card.count(),1);
   await openDummyDetails(card.locator('summary').first());
   assert.match(await card.innerText(),/命中/);
   assert.match(await card.innerText(),/有記錄傷害/);
   const actualDamage=await card.locator('.dummy-effect-metrics > div').filter({hasText:'傷害總計'}).locator('b').innerText();assert.ok(Number(await card.locator('.dummy-effect-metrics > div').filter({hasText:'傷害總計'}).locator('b').getAttribute('title'))>0);
   await openDummyDetails(card.locator('[data-card-advanced]>summary'));await card.getByRole('button',{name:'追蹤本次特效公式',exact:true}).click();
   await card.getByText(/實際事件公式代入/).click();
   assert.match(await card.innerText(),/公式代入.*命中.*特效倍率/s);
   await effects.getByLabel('卡片特效搜尋').fill('4145');
   const missing=effects.locator('[data-card-id="4145"]');await openDummyDetails(missing.locator('summary').first());
   assert.equal(await missing.getAttribute('data-coverage'),'missing');
   await openDummyDetails(missing.locator('[data-card-advanced]>summary'));assert.match(await missing.innerText(),/冷卻.*固定命中/);
   assert.equal(await page.evaluate(k=>localStorage.getItem(k),storageKey),initial);
   assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+2));
   // Switching version invalidates the prior result, and trial controls are in their own panel.
   await dummy.getByRole('combobox',{name:'木樁規則版本'}).selectOption('reference');
   await dummy.getByRole('tab',{name:'傷害戰報'}).click();
   assert.doesNotMatch(await table.innerText().catch(()=>''),/Jerry 現行模型/);
   await dummy.getByRole('tab',{name:'試用卡片'}).click();
   assert.equal(await dummy.getByRole('tabpanel',{name:'傷害戰報'}).isVisible(),false);
   await chooseDummyTrial(dummy,'4238');
   await dummy.getByRole('tabpanel',{name:'試用卡片'}).getByRole('button',{name:'開始試算',exact:true}).waitFor();
   assert.equal(await page.evaluate(k=>localStorage.getItem(k),storageKey),initial);
   assert.deepEqual(errors,[]);
   console.log('PASS dummy acceptance '+width+'px: tabs, single model, rankings, 141 cards/27 sets, v2 event formula, unsupported separation, no writes');
  }finally{await context.close();}
 }
});
