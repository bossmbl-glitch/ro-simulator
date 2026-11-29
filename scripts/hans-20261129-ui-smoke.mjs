// Check newly added HANS mechanics and calculators at phone and desktop widths.
import {createServer} from 'vite';
import {chromium} from 'playwright-core';
import assert from 'node:assert/strict';
const server=await createServer({server:{host:'127.0.0.1',port:5198,strictPort:false}});
let browser;
try{
 await server.listen();
 const origin='http://127.0.0.1:'+server.httpServer.address().port+'/';
 browser=await chromium.launch({headless:true,executablePath:process.env.CHROME_PATH||'C:/Program Files/Google/Chrome/Application/chrome.exe'});
 for(const width of [320,390,1280]){
  const context=await browser.newContext({viewport:{width,height:860},isMobile:width<500,hasTouch:width<500,locale:'zh-TW'});
  const page=await context.newPage();page.setDefaultTimeout(15000);const errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  await page.goto(origin+'?page=combat#merge',{waitUntil:'domcontentloaded'});
  const nav=page.getByRole('navigation',{name:'遊戲機制目錄'});
  await page.getByRole('heading',{name:'怪物合體'}).waitFor();
  assert.match(await page.locator('#merge').innerText(),/300 隻|300隻/);
  const button=id=>nav.getByRole('button',{name:id,exact:true});
  if(width<500)await button('卡片回收員').tap();else await button('卡片回收員').click();
  assert.equal(await page.locator('#recycler').isVisible(),true);
  const recycler=page.locator('#recycler');
  assert.match(await recycler.innerText(),/每日 20 抽/);
  await recycler.getByLabel('卡片週目').selectOption('6');
  assert.match(await recycler.locator('.combat-tool-result').first().innerText(),/10 抽/);
  await recycler.getByLabel('目標卡單抽機率（%）').fill('10');
  await recycler.getByLabel('預計抽取次數').fill('10');
  assert.match(await recycler.locator('.combat-tool-result').nth(1).innerText(),/65\.13%/);
  await recycler.getByLabel('保底抽數（選填）').fill('10');
  assert.match(await recycler.locator('.combat-tool-result').nth(1).innerText(),/100%/);
  if(width<500)await button('交易與拍賣').tap();else await button('交易與拍賣').click();
  assert.equal(await page.locator('#trading').isVisible(),true);
  const trading=page.locator('#trading');
  assert.match(await trading.innerText(),/斐揚/);
  await trading.getByLabel('遊戲顯示費率（%）').fill('5');
  assert.match(await trading.locator('.combat-tool-result').first().innerText(),/50,000 Z/);
  assert.match(await trading.locator('.combat-tool-result').nth(1).innerText(),/950,000 Z/);
  if(width<500)await button('組隊與掉落').tap();else await button('組隊與掉落').click();
  assert.match(await page.locator('#party').innerText(),/100 × 隊伍人數/);
  const dimensions=await page.evaluate(()=>({width:innerWidth,scroll:document.documentElement.scrollWidth}));
  assert.ok(dimensions.scroll<=dimensions.width+2,JSON.stringify(dimensions));
  assert.deepEqual(errors,[]);
  await context.close();
  console.log('PASS',width,'px, merge/recycler/trade/party interactions and overflow');
 }
}finally{await browser?.close();await server.close();}
