import assert from 'node:assert/strict';
import {mkdirSync} from 'node:fs';
import {withPreview} from './preview-browser.mjs';
await withPreview({},async(browser,base)=>{
 for(const width of [320,390,1280]){
  const context=await browser.newContext({viewport:{width,height:900},isMobile:width<500,hasTouch:width<500});
  const page=await context.newPage(),errors=[],requests=[];
  page.on('pageerror',e=>errors.push(e.message));page.on('request',r=>requests.push(r.url()));
  const go=route=>page.goto(new URL(route,base).href,{waitUntil:'networkidle'});
  try{
   await go('?page=items');
   const nav=page.getByRole('navigation',{name:'主要分類'});
   assert.deepEqual(await nav.getByRole('button').allTextContents(),['裝備','卡片','關卡','職業','角色模擬','遊戲機制']);
   assert.equal(await page.evaluate(()=>getComputedStyle(document.body).backgroundColor),'rgb(243, 241, 235)');
   await nav.getByRole('button',{name:'角色模擬',exact:true}).click();
   await page.locator('.loadout').waitFor();
   assert.equal(new URL(page.url()).searchParams.get('page'),'card-loadout');
   assert.equal(await nav.getByRole('button',{name:'角色模擬',exact:true}).getAttribute('aria-current'),'page');
   await nav.getByRole('button',{name:'卡片',exact:true}).click();
   assert.equal(await page.getByRole('group',{name:'卡片分頁'}).getByRole('button',{name:'模擬插卡'}).count(),0);
   await page.getByRole('button',{name:'卡片物價',exact:true}).click();await page.locator('.card-market').waitFor();
   await go('?page=gear-difficulty');await page.getByRole('heading',{name:'A/B 裝備版本比較'}).waitFor();
   assert.equal(await page.locator('.equipment-comparison>section').count(),2);
   await page.getByLabel('B 規則版本',{exact:true}).selectOption('hans:unverified-preview');
   assert.match(await page.locator('.comparison-table').last().innerText(),/先行版資料未核實/);
   await page.getByLabel('成長圖版本',{exact:true}).selectOption('hans:unverified-preview');
   assert.match(await page.getByRole('status').innerText(),/未以 0 或 1/);
   await page.goBack();await page.goForward();
   await page.getByRole('heading',{name:'階級與難度',exact:true}).waitFor();
   assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+2),'page overflow '+width);
   if(width===390){mkdirSync('evidence/jerry-v1',{recursive:true});await page.screenshot({path:'evidence/jerry-v1/ui-390.png',fullPage:true});}
   assert.deepEqual(requests.filter(url=>['ro.hans-webgametw.com','hans-ro-fanwiki.github.io'].includes(new URL(url).hostname)),[]);
   assert.deepEqual(errors,[]);console.log('PASS V1 UI '+width+'px: navigation, legacy entry, market, A/B unknowns, theme, overflow');
  }finally{await context.close();}
 }
});
