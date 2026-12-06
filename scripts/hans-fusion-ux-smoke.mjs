import assert from 'node:assert/strict';
import {createServer} from 'vite';
import {chromium,webkit} from 'playwright-core';
import {mkdir} from 'node:fs/promises';
import path from 'node:path';

const server=process.env.WIKI_SMOKE_URL?null:await createServer({server:{host:'127.0.0.1',port:0}});
if(server)await server.listen();
const base=process.env.WIKI_SMOKE_URL||'http://127.0.0.1:'+server.httpServer.address().port+'/';
const capture=process.env.WIKI_CAPTURE_DIR;
if(capture)await mkdir(capture,{recursive:true});
const useWebKit=process.argv.includes('--webkit');
const browser=useWebKit?await webkit.launch():await chromium.launch({headless:true,executablePath:process.env.CHROME_PATH||'C:/Program Files/Google/Chrome/Application/chrome.exe'});
try{
 for(const width of [320,390,1280]){
  const mobile=width<761;
  const page=await browser.newPage({viewport:{width,height:844},deviceScaleFactor:1,isMobile:mobile,hasTouch:mobile,locale:'zh-TW'});
  page.setDefaultTimeout(10000);
  const errors=[];page.on('pageerror',error=>errors.push(error.message));
  await page.goto(base+'?page=fusion',{waitUntil:'domcontentloaded'});
  const search=page.getByRole('searchbox',{name:/搜尋卡片/});
  await search.waitFor();
  const row=page.locator('.fx-card').first();
  await row.waitFor();
  const y=Math.round((await row.boundingBox()).y);
  const more=page.locator('.fx-disclosure').first();
  assert.equal(await more.getAttribute('open'),null);
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),'default horizontal overflow at '+width);

  await search.fill('波利');
  const poring=page.locator('.fx-card').filter({has:page.locator('.fx-title',{hasText:/^波利$/})});
  await poring.getByRole('button').first().click();
  const plan=poring.locator('.fx-plan');
  assert.match(await plan.innerText(),/6 張/);
  assert.match(await plan.innerText(),/80萬/);
  const goal=poring.getByRole('combobox',{name:'目標等級'});
  await goal.selectOption('3');
  assert.match(await plan.innerText(),/216 張/);
  assert.match(await plan.innerText(),/3600萬/);
  const table=poring.getByRole('region',{name:'各級數值與成本表'});
  assert.equal(await table.count(),0);
  await poring.locator('summary').filter({hasText:'各級數值與成本'}).click();
  await table.waitFor();
  const price=poring.getByLabel('單張改⁵價格（卡普拉點數）');
  await price.fill('10000');
  await table.getByRole('columnheader',{name:'總成本'}).waitFor();
  if(capture&&!useWebKit&&width===390){
   await poring.locator('summary').filter({hasText:'各級數值與成本'}).click();
   await page.screenshot({path:path.join(capture,'fusion-plan-390.png'),animations:'disabled'});
  }

  await page.getByRole('button',{name:'副本卡預覽'}).click();
  const raid=page.getByRole('region',{name:'副本卡倍率預覽'});
  await raid.waitFor();
  assert.equal(await search.isVisible(),false);
  await raid.getByRole('combobox',{name:'目標等級'}).selectOption('5');
  assert.match(await raid.innerText(),/33\.432 倍/);
  if(capture&&!useWebKit&&width===390)await page.screenshot({path:path.join(capture,'raid-fusion-390.png'),animations:'disabled'});
  await raid.getByRole('combobox',{name:'卡片類型'}).selectOption('mini');
  assert.equal(await raid.getByRole('combobox',{name:'目標等級'}).inputValue(),'3');
  assert.match(await raid.innerText(),/16\.8 倍/);
  assert.equal(await raid.getByRole('option',{name:'副本 +4'}).count(),0);
  await page.getByRole('button',{name:'改⁵ 合成'}).click();
  assert.equal(await search.inputValue(),'波利');
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),'plan horizontal overflow at '+width);
  await page.goto(base+'?page=fusion#raid-fusion',{waitUntil:'domcontentloaded'});
  await page.getByRole('region',{name:'副本卡倍率預覽'}).waitFor();
  assert.deepEqual(errors,[]);
  await page.close();
  console.log('PASS '+width+'px: first card y='+y+', search across attributes, +3 cost, details, separate raid preview and preserved plan');
 }
}finally{
 await browser.close();
 if(server)await new Promise(resolve=>server.httpServer.close(resolve));
}
