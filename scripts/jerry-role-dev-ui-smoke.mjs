import assert from 'node:assert/strict';
import {chromium} from 'playwright-core';
import {createServer} from 'vite';
// Local development only; fixture is deliberately hypothetical and no owner save is read.
process.env.VITE_JERRY_PRIVATE_SITE='1';
const server=await createServer({configFile:false,server:{host:'127.0.0.1',port:0,strictPort:false},plugins:[{name:'rc42-synthetic-test-page',configureServer(dev){
 dev.middlewares.use('/__rc42-dev-fixture',async(_req,res)=>{
  const html=await dev.transformIndexHtml('/__rc42-dev-fixture','<!doctype html><html><head><meta name="viewport" content="width=device-width,initial-scale=1"></head><body><div id="root"></div><script type="module" src="/scripts/fixtures/rc42-role-dev-ui.tsx"></script></body></html>');
  res.setHeader('Content-Type','text/html');res.end(html);
 });
}}]});
await server.listen();
const base=server.resolvedUrls.local[0];
const browser=await chromium.launch({headless:true,executablePath:process.env.CHROME_PATH||'/usr/bin/chromium',args:['--no-sandbox']});
try{
 for(const width of [390,1280]){
  const context=await browser.newContext({viewport:{width,height:900},isMobile:width<500,hasTouch:width<500});
  const page=await context.newPage();page.setDefaultTimeout(30000);const errors=[];page.on('pageerror',e=>{errors.push(e.message)});
  try{
   await page.goto(base+'__rc42-dev-fixture',{waitUntil:'domcontentloaded'});
   const report=page.locator('.full-role-report');await report.waitFor();
   const view=page.getByRole('group',{name:'戰報範圍'}),scope=report.getByRole('group',{name:'傷害範圍'});
   assert.equal(await view.getByRole('button',{name:'全角色'}).getAttribute('aria-pressed'),'true');
   assert.equal(await page.locator('.dummy-workbench').count(),0,'single-skill model not mounted');
   assert.match(await report.innerText(),/不是完整角色傷害/);
   assert.ok(await report.locator('.full-role-row').count()>0);
   assert.ok(await report.locator('.full-role-percent').allTextContents().then(xs=>xs.every(x=>x.startsWith('—'))),'partial percentages not fabricated');
   await report.locator('.full-role-row').first().click();
   await report.getByRole('button',{name:'查看逐次觸發及公式'}).click();
   await report.locator('.full-role-expanded ol li').first().waitFor();
   await scope.getByRole('button',{name:'主目標'}).click();
   assert.equal(await scope.getByRole('button',{name:'主目標'}).getAttribute('aria-pressed'),'true');
   assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+2),'report overflow '+width);
   await view.getByRole('button',{name:'單一技能'}).click();await page.locator('.dummy-workbench').waitFor();assert.equal(await report.count(),0);
   await view.getByRole('button',{name:'全角色'}).click();await report.waitFor();
   await page.getByRole('tab',{name:'卡片特效'}).click();await page.locator('#dummy-panel-effects').waitFor();assert.equal(await report.count(),0);
   await page.getByRole('tab',{name:'試用卡片'}).click();await page.locator('#dummy-panel-trial').waitFor();
   await page.getByRole('tab',{name:'傷害戰報'}).click();await report.waitFor();
   await page.getByRole('button',{name:'切換測試卡片'}).click();await report.waitFor();
   assert.ok(await report.locator('.full-role-source-name').allTextContents().then(xs=>xs.every(x=>!x.includes('×'))),'removed cards no longer shown');
   await page.getByRole('button',{name:'切換測試資料完整性'}).click();
   await page.getByText('目前角色能力、卡片或技能來源未能核對，暫不計算。',{exact:true}).waitFor();
   assert.equal(await report.count(),0);
   await page.getByRole('button',{name:'切換測試資料完整性'}).click();await report.waitFor();
   await page.getByRole('button',{name:'切換測試學習狀態'}).click();
   await page.getByText(/目前沒有可核對的技能命中事件/).waitFor();assert.equal(await report.count(),0);
   assert.deepEqual(errors,[]);
   console.log('PASS RC42 dev-only role workbench '+width+'px');
  }finally{await context.close()}
 }
}finally{await browser.close();await server.close();}
