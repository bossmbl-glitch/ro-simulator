// Local or deployed browser regression for equipment previews and tier filters.
import {createServer} from 'vite';
import {chromium} from 'playwright-core';
import assert from 'node:assert/strict';
const live=process.argv[2],server=live?null:await createServer({server:{host:'127.0.0.1',port:5192,strictPort:false}});
let browser;
try{
 await server?.listen();
 const base=live||'http://127.0.0.1:'+server.httpServer.address().port+'/';
 browser=await chromium.launch({headless:true,executablePath:process.env.CHROME_PATH||'C:/Program Files/Google/Chrome/Application/chrome.exe'});
 for(const width of [390,1280]){
  const context=await browser.newContext({viewport:{width,height:844},isMobile:width<500,hasTouch:width<500});
  const page=await context.newPage(),errors=[];page.on('pageerror',e=>errors.push(e.message));
  await page.goto(base+'?q='+encodeURIComponent('陰暗步行長靴'),{waitUntil:'domcontentloaded'});
  const row=page.locator('.result-card').filter({hasText:'陰暗步行長靴'}).first();
  await row.waitFor();
  const filter=page.getByLabel('裝備等級',{exact:true});
  await filter.selectOption('5');await row.waitFor({state:'detached'});
  await filter.selectOption('8');await row.waitFor();
  assert.equal(new URL(page.url()).searchParams.get('tier'),'8');
  await page.reload({waitUntil:'domcontentloaded'});await row.waitFor();
  await row.click();
  const dialog=page.getByRole('dialog');await dialog.waitFor();
  assert.match(await dialog.innerText(),/DEF \+16/);
  assert.match(await dialog.innerText(),/傷害減免 \+8%/);
  await dialog.getByLabel('裝備版本',{exact:true}).selectOption('normal:6');
  assert.match(await dialog.innerText(),/DEF \+12/);
  assert.match(await dialog.innerText(),/傷害減免 \+6%/);
  await dialog.getByLabel('裝備品質',{exact:true}).selectOption('4');
  assert.match(await dialog.innerText(),/INT \+6/);
  assert.match(await dialog.innerText(),/急速 \+6%/);
  assert.match(await dialog.innerText(),/傳說可洗鍊指定詞綴/);
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+2),true);
  await page.goto(base+'?page=items&source=raid&rd=5&tier=8&q='+encodeURIComponent('陰暗步行長靴'),{waitUntil:'domcontentloaded'});
  await row.waitFor();
  assert.match(await row.innerText(),/地獄Ⅳ/);
  await row.click();await dialog.waitFor();
  const version=dialog.getByLabel('裝備版本',{exact:true});
  assert.equal(await version.inputValue(),'raid:8:5');
  assert.match(await dialog.innerText(),/DEF \+20.3/);
  assert.match(await dialog.innerText(),/傷害減免 \+10.17%/);
  const gs=dialog.locator('.equipment-gs-list dd').first();
  const initial=Number(await gs.innerText());
  await dialog.getByLabel('難度詞綴試算').selectOption('str');
  assert.ok(Number(await gs.innerText())>initial);
  for(let d=1;d<=5;d++){
   await version.selectOption('raid:8:'+d);
   assert.equal(new URL(page.url()).searchParams.get('gv'),'raid:8:'+d);
  }
  await page.reload({waitUntil:'domcontentloaded'});await dialog.waitFor();
  assert.equal(await version.inputValue(),'raid:8:5');
  await page.goto(base+'?page=items&ch=4&tier=10&q='+encodeURIComponent('擊刺長劍'),{waitUntil:'domcontentloaded'});
  const c4=page.locator('.result-card').filter({hasText:'擊刺長劍'}).first();
  await c4.waitFor();assert.match(await c4.innerText(),/四章T10/);
  await c4.click();await dialog.waitFor();
  assert.equal(await version.inputValue(),'normal:10');
  assert.match(await dialog.innerText(),/二、三週目 T9 裝備分別有 1%、3% 升為 T10/);
   await version.selectOption('c4:10:6');assert.match(await dialog.innerText(),/當前客戶端開關關閉/);
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+2),true);
  assert.deepEqual(errors,[]);
  console.log('PASS',width,'px: ordinary and high-difficulty previews, filters, deep links, extra-affix GS, C4 T10');
  await context.close();
 }
}finally{await browser?.close();await server?.close();}
