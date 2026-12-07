// Browser regression for quick filters, deduplication and deep links. Optional live URL.
import {createServer} from 'vite';
import {chromium} from 'playwright-core';
import assert from 'node:assert/strict';
const live=process.argv[2],server=live?null:await createServer({server:{host:'127.0.0.1',port:5192,strictPort:false}});
let browser;
try{
 await server?.listen();
 const base=live||'http://127.0.0.1:'+server.httpServer.address().port+'/';
 browser=await chromium.launch({headless:true,executablePath:process.env.CHROME_PATH||'C:/Program Files/Google/Chrome/Application/chrome.exe'});
 for(const width of [360,390,1280]){
  const context=await browser.newContext({viewport:{width,height:844},isMobile:width<500,hasTouch:width<500});
  const page=await context.newPage(),errors=[];page.on('pageerror',e=>errors.push(e.message));
  const url=base+'?page=cards&mode=gs&q='+encodeURIComponent('獸人英雄');
  await page.goto(url,{waitUntil:'domcontentloaded'});
  const panel=page.getByRole('region',{name:'卡片快速篩選'}),rows=page.locator('.cards-list .result-card');
  const hard=panel.getByRole('checkbox',{name:'惡夢以上'}),normal=panel.getByRole('checkbox',{name:'一般卡片'}),raid=panel.getByRole('checkbox',{name:'普通團本'});
  const unique=panel.getByRole('checkbox',{name:'同卡片僅顯示最高 GS 版本'}),difficulty=panel.getByLabel('團本卡難度',{exact:true});
  await rows.first().waitFor();
  assert.equal(await normal.isChecked(),true);assert.equal(await raid.isChecked(),true);assert.equal(await hard.isChecked(),false);
  assert.equal(await difficulty.count(),0);assert.doesNotMatch(await rows.allTextContents().then(x=>x.join(' ')),/惡夢|地獄/);
  const before=await rows.count();
  await hard.check();await difficulty.waitFor();
  assert.ok(await rows.count()>before);
  assert.match(await rows.first().innerText(),/地獄Ⅳ/);
  await unique.check();assert.equal(await rows.count(),1);assert.match(await rows.first().innerText(),/地獄Ⅳ/);
  await difficulty.selectOption('2');assert.equal(await rows.count(),1);assert.match(await rows.first().innerText(),/地獄/);assert.doesNotMatch(await rows.first().innerText(),/地獄Ⅱ|地獄Ⅲ|地獄Ⅳ/);
  await rows.first().click();
  const dialog=page.getByRole('dialog');await dialog.waitFor();
  const versions=dialog.getByLabel('卡片版本',{exact:true});
  assert.ok(await versions.locator('option').count()>=6);
  const all=await versions.locator('option').allTextContents();assert.ok(all.some(s=>s.includes('地獄Ⅳ')));
  await versions.selectOption({label:'地獄Ⅳ團本'});assert.match(await dialog.innerText(),/地獄Ⅳ/);
  await dialog.getByRole('button',{name:'關閉',exact:true}).click();await dialog.waitFor({state:'hidden'});
  await hard.uncheck();assert.doesNotMatch(await rows.allTextContents().then(x=>x.join(' ')),/惡夢|地獄/);assert.equal(await rows.count(),1);
  await normal.uncheck();await raid.uncheck();assert.equal(await rows.count(),0);assert.match(await panel.innerText(),/0 筆結果/);
  await page.getByRole('button',{name:'版本全選',exact:true}).click();assert.equal(await rows.count(),1);
  await panel.getByRole('button',{name:'小怪',exact:true}).click();assert.equal(await rows.count(),0);
  await panel.getByRole('button',{name:'MVP',exact:true}).click();assert.equal(await rows.count(),1);
  await page.reload({waitUntil:'domcontentloaded'});await panel.waitFor();
  assert.equal(await hard.isChecked(),true);assert.equal(await unique.isChecked(),true);
  assert.equal(await panel.getByRole('button',{name:'MVP',exact:true}).getAttribute('aria-pressed'),'true');
  await page.goto(url,{waitUntil:'domcontentloaded'});await panel.waitFor();
  assert.equal(await hard.isChecked(),true);assert.equal(await unique.isChecked(),true);
  await page.goto(url+'&cv=normal,raid&cr=all&cu=0',{waitUntil:'domcontentloaded'});await panel.waitFor();
  assert.equal(await hard.isChecked(),false);assert.equal(await unique.isChecked(),false);
  await page.getByRole('button',{name:'依卡片看',exact:true}).click();
  const disclosure=panel.locator('details');
  assert.equal(await disclosure.getAttribute('open'),null);
  await disclosure.locator('summary').click();
  assert.equal(await hard.isChecked(),true);assert.equal(await unique.count(),0);
  await page.getByRole('button',{name:'GS 高→低',exact:true}).click();
  assert.equal(await hard.isChecked(),true);assert.equal(await unique.isChecked(),true);
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+2),true);
  assert.deepEqual(errors,[]);
  console.log('PASS',width,'px: defaults, independent filters, difficulty, dedup, detail, URL, persistence, view switching');
  await context.close();
 }
}finally{await browser?.close();await server?.close();}
