// 手機卡片頁：精簡首屏、自訂底部選單（開關、鍵盤、返回鍵、選值）與篩選面板快篩。
// 以 390×844 與 iPhone 15、Pixel 7 模擬各跑一次；設定 WIKI_SHOT_DIR 時另存截圖。
import assert from 'node:assert/strict';
import path from 'node:path';
import {devices} from 'playwright-core';
import {withPreview} from './preview-browser.mjs';
import {choose,menuValue} from './select-menu-helper.mjs';

const shots=process.env.WIKI_SHOT_DIR;
const runs=[
 ['390',{viewport:{width:390,height:844},isMobile:true,hasTouch:true,deviceScaleFactor:2}],
 ['iphone15',devices['iPhone 15']],
 ['pixel7',devices['Pixel 7']],
];
await withPreview({live:process.env.WIKI_SMOKE_URL},async (browser,base)=>{
 for(const [name,device] of runs){
  const {defaultBrowserType,...options}=device;
  const context=await browser.newContext({...options,locale:'zh-TW'});
  const page=await context.newPage(),errors=[];
  page.setDefaultTimeout(10000);
  page.on('pageerror',error=>errors.push(error.message));
  const shot=file=>shots?page.screenshot({path:path.join(shots,name+'-'+file+'.png')}):null;
  const params=()=>new URL(page.url()).searchParams;
  try{
   await page.goto(new URL('?page=cards',base).href,{waitUntil:'domcontentloaded'});
   const rows=page.locator('.card-results .card-result');
   await rows.first().waitFor();

   // 首屏：搜尋、三個瀏覽分頁、部位條、一列膠囊；快篩收進篩選面板。
   const pills=page.getByRole('group',{name:'週目、GS 類型與排序'});
   await pills.waitFor();
   const lap=pills.getByRole('combobox',{name:'週目',exact:true});
   const gs=pills.getByRole('combobox',{name:'GS 計算類型',exact:true});
   const sort=pills.getByRole('combobox',{name:'排序',exact:true});
   const filter=page.locator('#card-filter-trigger');
   assert.equal(await page.getByRole('region',{name:'卡片快速篩選'}).count(),0,'quick filters moved into the sheet');
   const boxes=await Promise.all([lap,gs,sort,filter].map(el=>el.boundingBox()));
   assert.ok(boxes.every(box=>box.height>=40),'pill touch targets ≥40px');
   assert.ok(boxes.every(box=>Math.abs(box.y-boxes[0].y)<4),'pills share one row');
   const viewportHeight=page.viewportSize().height;
   const visible=await rows.evaluateAll((els,h)=>els.filter(el=>el.getBoundingClientRect().top<h-40).length,viewportHeight);
   assert.ok(visible>=2,'at least two cards on the first screen, got '+visible);
   assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),'no horizontal overflow');
   await shot('first');

   // 底部選單：開啟有標題、勾選目前值、焦點進入清單；Esc 關閉並回到觸發鈕，網址不變。
   const startUrl=page.url(),startLap=await menuValue(lap);
   await lap.click();
   const sheet=page.locator('.select-menu-sheet'),list=page.getByRole('listbox',{name:'週目'});
   await list.waitFor();
   assert.equal(await lap.getAttribute('aria-expanded'),'true');
   assert.equal(await sheet.getByRole('heading',{name:'週目'}).count(),1);
   assert.equal(await list.locator('[role=option][aria-selected=true]').getAttribute('data-value'),startLap);
   assert.equal(await page.evaluate(()=>document.activeElement?.getAttribute('role')),'listbox');
   await sheet.evaluate(el=>Promise.all(el.getAnimations().map(a=>a.finished)));
   const sheetBox=await sheet.boundingBox();
   assert.ok(sheetBox.y+sheetBox.height<=viewportHeight+1,'sheet sits inside the viewport');
   await shot('menu-open');
   await page.keyboard.press('Escape');
   await list.waitFor({state:'detached'});
   assert.equal(await lap.getAttribute('aria-expanded'),'false');
   await page.waitForFunction(el=>document.activeElement===el,await lap.elementHandle());
   assert.equal(page.url(),startUrl);

   // Tab 關閉底部選單並回到觸發鈕（不跳出頁面）。
   await lap.click();await list.waitFor();
   await page.keyboard.press('Tab');
   await list.waitFor({state:'detached'});
   await page.waitForFunction(el=>document.activeElement===el,await lap.elementHandle());

   // 點背景關閉。
   await lap.click();await list.waitFor();
   await page.mouse.click(10,10);
   await list.waitFor({state:'detached'});
   assert.equal(page.url(),startUrl);

   // 返回鍵只關閉選單，不離開卡片頁。
   await lap.click();await list.waitFor();
   await page.goBack();
   await list.waitFor({state:'detached'});
   assert.equal(params().get('page'),'cards');
   assert.equal(await menuValue(lap),startLap);

   // 鍵盤：↓ 開啟、End 到最後、Enter 選定，網址記錄週目。
   await lap.focus();
   await page.keyboard.press('ArrowDown');await list.waitFor();
   await page.keyboard.press('End');
   const lastValue=await list.locator('[role=option]').last().getAttribute('data-value');
   await page.keyboard.press('Enter');
   await list.waitFor({state:'detached'});
   await page.waitForFunction(([el,v])=>el.getAttribute('data-value')===v,[await lap.elementHandle(),lastValue]);
   assert.notEqual(page.url(),startUrl);

   // 點選項選值（排序），選後返回上一頁回到選值前，不會卡在選單紀錄。
   await choose(sort,'gs-asc');
   assert.equal(params().get('sort'),'gs-asc');
   await page.goBack();
   await page.waitForFunction(()=>new URL(location.href).searchParams.get('sort')!=='gs-asc');

   // 篩選面板：快篩（版本、類型、同卡只留最高 GS）在面板內；內層選單的 Esc 只關選單。
   await filter.click();
   const panel=page.locator('#card-advanced-filters');
   await panel.waitFor();
   const quick=panel.getByRole('region',{name:'卡片快速篩選'});
   await quick.waitFor();
   await quick.getByRole('button',{name:'MVP',exact:true}).click();
   const raid=quick.getByRole('combobox',{name:'副本卡',exact:true});
   await raid.click();
   const raidList=page.getByRole('listbox',{name:'副本卡'});
   await raidList.waitFor();
   await shot('filter-menu');
   await page.keyboard.press('Escape');
   await raidList.waitFor({state:'detached'});
   assert.ok(await panel.isVisible(),'Esc in a nested menu keeps the filter sheet open');
   await choose(raid,'2');
   await shot('filter-sheet');
   await page.getByRole('button',{name:'關閉篩選'}).click();
   await panel.waitFor({state:'detached'});
   const chips=page.getByRole('list',{name:'已套用篩選'});
   assert.match(await chips.innerText(),/類型：MVP/);
   assert.match(await chips.innerText(),/副本卡：地獄以下/);
   await page.getByRole('button',{name:'移除篩選：類型：MVP'}).click();
   await page.waitForFunction(()=>!document.body.innerText.includes('類型：MVP'));
   assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
   assert.deepEqual(errors,[]);
   console.log('PASS '+name+': compact first screen, bottom menu open/close/back/keyboard, filter sheet quick filters and chips');
  }finally{await context.close();}
 }
});
