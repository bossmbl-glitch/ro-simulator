import {preview} from 'vite';
import {chromium} from 'playwright-core';
import assert from 'node:assert/strict';
const live=process.argv[2],server=live?null:await preview({preview:{host:'127.0.0.1',port:5196,strictPort:false}});
const base=live||'http://127.0.0.1:'+server.httpServer.address().port+'/';
let browser;
try{
 browser=await chromium.launch({headless:true,executablePath:process.env.CHROME_PATH||'C:/Program Files/Google/Chrome/Application/chrome.exe'});
 for(const width of [390,1280]){
  const context=await browser.newContext({viewport:{width,height:844},isMobile:width<500,hasTouch:width<500});
  try{
   const page=await context.newPage(),errors=[];page.on('pageerror',e=>errors.push(e.message));
   await page.goto(base+'?page=cards&mode=gs&cv=all&cr=all&cu=0&attr=trigger:start',{waitUntil:'domcontentloaded'});
   const rows=page.locator('.cards-list .result-card');await rows.first().waitFor();assert.equal(await rows.count(),1);
   assert.match(await rows.first().innerText(),/波利卡片/);
   await rows.first().click();const dialog=page.getByRole('dialog');await dialog.waitFor();
   assert.match(await dialog.innerText(),/波利的好奇心/);assert.match(await dialog.innerText(),/多張波利卡不疊加/);
   assert.match(await dialog.innerText(),/最多 2 次/);assert.match(await dialog.innerText(),/不提供王卡尋寶率/);
   assert.doesNotMatch(await dialog.innerText(),/尋寶率 \+\d/);
   await page.goto(base+'?page=cards&attr='+encodeURIComponent('開場技能選擇'),{waitUntil:'domcontentloaded'});
   await rows.first().waitFor();assert.equal(await rows.count(),1);assert.match(await rows.first().innerText(),/波利卡片/);
   await page.goto(base+'?page=combat#abilities',{waitUntil:'domcontentloaded'});
   const abilities=page.locator('#abilities');await abilities.waitFor();assert.match(await abilities.innerText(),/10 轉以上＋波利卡[\s\S]*\+2 次/);
   await page.goto(base+'?page=combat#trading',{waitUntil:'domcontentloaded'});
   const trading=page.locator('#trading');await trading.waitFor();assert.match(await trading.innerText(),/接受並移動/);assert.match(await trading.innerText(),/所有人／好友／不接受/);
   await page.goto(base+'?page=events',{waitUntil:'domcontentloaded'});
   const event=page.locator('#chapter-4');await event.waitFor();assert.match(await event.locator('..').innerText(),/難度 ×1/);assert.match(await event.locator('..').innerText(),/未公開調降後的確切機率/);
   await page.goto(base+'?page=stages&ch=4',{waitUntil:'domcontentloaded'});const chapter=page.locator('.stage-chapter-section').filter({hasText:'第四章'}).first();await chapter.waitFor();
   assert.match(await chapter.innerText(),/四至六週目 T10/);assert.doesNotMatch(await chapter.innerText(),/六週目基礎 T9/);
   await page.goto(base+'?page=notes',{waitUntil:'domcontentloaded'});const newest=page.locator('.gear-set-list details').first();await newest.waitFor();
   assert.match(await newest.innerText(),/V0\.22\.1/);assert.match(await newest.innerText(),/150 件/);
    assert.match(await page.locator('.gear-set-list details').nth(1).textContent(),/波利卡/);
   assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+2));assert.deepEqual(errors,[]);
   console.log('PASS',width,'px: Poring GS/search/detail, opening skill, trading, events, stages, announcements');
  }finally{await context.close()}
 }
}finally{await browser?.close();if(server)await new Promise(resolve=>server.httpServer.close(resolve))}
