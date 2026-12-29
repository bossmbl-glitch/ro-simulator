import {dummyCompare,openDummyDetails,chooseDummyTrial,openV2Fields} from './dummy-acceptance-helpers.mjs';
import assert from 'node:assert/strict';
import {withPreview} from './preview-browser.mjs';
await withPreview({},async(browser,base)=>{
 for(const width of [390,1280]){
  const context=await browser.newContext({viewport:{width,height:900}}),page=await context.newPage();
  const errors=[];page.on('pageerror',e=>errors.push(e.message));
  try{
   await page.goto(new URL('?page=card-loadout&dummy=1',base).href,{waitUntil:'networkidle'});
   const dummy=page.getByRole('region',{name:'傷害木樁',exact:true});await dummy.waitFor();
   const key='ro-simulator:card-loadout:v1';
   // Synthetic isolated fixture: two copies of the same exact garment card, not real inventory.
   await page.evaluate(key=>{
    const data=JSON.parse(localStorage.getItem(key));data.draft.job='guillotine_cross';
    data.draft.selected={...data.draft.selected,'garment:0':'4678:0:6','garment:1':'4678:0:6'};
    data.draft.ascensionTargets={defaultGoal:2,byCard:{}};data.cardPrices={...data.cardPrices,'4678:0:6':1000};
    localStorage.setItem(key,JSON.stringify(data));
   },key);
   await page.reload({waitUntil:'networkidle'});await dummy.waitFor();await dummyCompare(dummy);
   const raw=()=>page.evaluate(key=>JSON.parse(localStorage.getItem(key)),key);
   const before=await raw();
   await dummy.getByText('單卡移除效益（同場景模型）',{exact:true}).click();
   const area=dummy.getByRole('region',{name:'單卡移除效益',exact:true});
   const select=area.getByRole('combobox',{name:'選擇移除的孔位',exact:true}),calculate=area.getByRole('button',{name:'計算單卡移除差值',exact:true});
   const table=area.getByRole('table',{name:'單卡移除 DPS 比較',exact:true});
   await select.selectOption('garment:0');
   assert.equal(await table.count(),0);
   await calculate.click();await table.waitFor();
   const deltas=()=>table.locator('[data-card-dps-delta]').evaluateAll(nodes=>nodes.map(n=>Number(n.getAttribute('data-card-dps-delta'))));
   const first=await deltas();assert.equal(first.length,4);assert.ok(first.every(Number.isFinite));
   await select.selectOption('garment:1');assert.equal(await table.count(),0);await calculate.click();
   assert.deepEqual(await deltas(),first);
   await dummy.getByLabel('測試時間（秒）',{exact:true}).fill('1');assert.equal(await table.count(),0);
   await calculate.click();await table.waitFor();
   await dummy.getByLabel('實測單次暴擊（選填）',{exact:true}).fill('100');
   assert.equal(await table.count(),0);assert.equal(await calculate.count(),0);
   await dummy.getByLabel('實測單次暴擊（選填）',{exact:true}).fill('');
   assert.equal(await table.count(),0);
   await chooseDummyTrial(dummy,{index:1});await dummy.getByRole('tab',{name:'傷害戰報',exact:true}).click();
   assert.equal(await calculate.count(),0);assert.equal(await table.count(),0);
   await chooseDummyTrial(dummy,'');
   // Existing ascension plan is shared with this explicit, read-only efficiency comparison.
   await dummy.getByText('升階 GS／DPS／材料成本效益',{exact:true}).click();
   const upgrade=dummy.getByRole('region',{name:'升階效益試算',exact:true});
   const upgradeButton=upgrade.getByRole('button',{name:'試算目前升階目標效益',exact:true});
   const upgradeTable=upgrade.getByRole('table',{name:'升階前後 DPS 比較',exact:true});
   const upgradeResult=upgrade.getByRole('region',{name:'升階效益結果',exact:true});
   assert.equal(await upgradeResult.count(),0);
   await upgradeButton.click();await upgradeTable.waitFor();
   assert.match(await upgradeResult.innerText(),/變更 2 孔/);
   assert.ok(Number(await upgradeResult.locator('[data-ascension-gs]').getAttribute('data-ascension-gs'))>0);
   assert.ok(Number(await upgradeResult.locator('[data-ascension-cost]').getAttribute('data-ascension-cost'))>0);
   const upgradeRows=await upgradeTable.locator('[data-ascension-dps]').evaluateAll(nodes=>nodes.map(n=>Number(n.dataset.ascensionDps)));
   assert.equal(upgradeRows.length,4);assert.ok(upgradeRows.every(Number.isFinite));
   await dummy.getByLabel('測試時間（秒）',{exact:true}).fill('2');
   assert.equal(await upgradeResult.count(),0);await upgradeButton.click();await upgradeTable.waitFor();
   await dummy.getByLabel('實測單次暴擊（選填）',{exact:true}).fill('100');
   assert.equal(await upgradeResult.count(),0);await upgradeButton.click();await upgradeResult.waitFor();
   assert.equal(await upgradeTable.count(),0);assert.match(await upgradeResult.innerText(),/DPS 未知/);
   await dummy.getByLabel('實測單次暴擊（選填）',{exact:true}).fill('');
   assert.equal(await upgradeResult.count(),0);
   await chooseDummyTrial(dummy,{index:1});await dummy.getByRole('tab',{name:'傷害戰報',exact:true}).click();
   assert.equal(await upgradeButton.count(),0);
   await chooseDummyTrial(dummy,'');
   assert.equal(await upgradeResult.count(),0);
   const after=await raw();
   assert.deepEqual(after.draft,before.draft);assert.deepEqual(after.owned,before.owned);
   assert.deepEqual(after.characters,before.characters);assert.deepEqual(after.inventoryJournal,before.inventoryJournal);
   assert.deepEqual(errors,[]);assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+2));
   console.log('PASS single card and ascension counterfactual '+width+'px: identical copy, shared target GS/DPS/cost, invalidation, measured/trial blocked, unchanged records');
  }finally{await context.close();}
 }
});
