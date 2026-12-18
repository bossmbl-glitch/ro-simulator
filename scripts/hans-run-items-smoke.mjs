import {preview} from 'vite';
import {chromium} from 'playwright-core';
import assert from 'node:assert/strict';

const shotDir=process.env.SHOT_DIR||'';
const server=await preview({preview:{host:'127.0.0.1',port:5198,strictPort:false}});
const base=server.resolvedUrls.local[0];
const browser=await chromium.launch({headless:true,executablePath:process.env.CHROME_PATH||'C:/Program Files/Google/Chrome/Application/chrome.exe'});
const errors=[];
try{
 for(const width of [390,1280]){
  const page=await browser.newPage({viewport:{width,height:900}});
  page.on('pageerror',e=>errors.push(`${width}: ${e.message}`));
  await page.goto(`${base}?page=combat#run-items`,{waitUntil:'networkidle'});
  const section=page.locator('#run-items');
  await section.getByRole('heading',{name:'寶箱道具圖鑑'}).waitFor();
  assert.equal(await section.locator('tbody').count(),50,`${width}: 50 項道具`);
  await section.getByRole('button',{name:/^神格 13$/}).click();
  assert.equal(await section.locator('tbody').count(),13,`${width}: 神格 13`);
  await section.getByRole('button',{name:/^全部/}).click();
  await section.getByRole('searchbox').fill('冷卻');
  const names=await section.locator('tbody th').allTextContents();
  assert.deepEqual(names.sort(),['冷卻祝福','冷卻藥水'].sort(),`${width}: 冷卻搜尋 ${names}`);
  await section.getByRole('searchbox').fill('');
  await section.getByRole('button',{name:'傳說'}).click();
  assert.match(await section.locator('tbody',{hasText:'傷害藥水'}).innerText(),/\+40%/);
  const overflow=await page.evaluate(()=>document.documentElement.scrollWidth-document.documentElement.clientWidth);
  assert.ok(overflow<=0,`${width}: 水平溢出 ${overflow}px`);
  if(shotDir)await page.screenshot({path:`${shotDir}/run-items-${width}.png`,fullPage:false});
  await page.close();
 }
 assert.deepEqual(errors,[]);
 console.log('run-items smoke ok');
}finally{await browser.close();server.httpServer.close();}
