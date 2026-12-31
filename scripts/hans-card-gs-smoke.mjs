// Browser regression for the 11/25 card GS correction. Pass a deployed base URL to verify live.
import {withPreview} from './preview-browser.mjs';
import assert from 'node:assert/strict';
const live=process.argv[2];
await withPreview({live},async (browser,base)=>{
 for(const width of [390,1280]){
  const context=await browser.newContext({viewport:{width,height:width===1280?900:844},isMobile:width<500,hasTouch:width<500});
  const page=await context.newPage(),errors=[];page.on('pageerror',e=>errors.push(e.message));
  const dialog=width<1024?page.getByRole('dialog',{name:'詳細資訊'}):page.getByRole('complementary',{name:'卡片詳情'});
  await page.goto(base+'?page=cards',{waitUntil:'domcontentloaded'});
  const firstRows=page.locator('.card-results .card-result');
  await firstRows.first().waitFor();
  const first=firstRows.first();
  const bounds=await first.boundingBox();
  const viewportBottom=width<1024?await page.locator('.bottom-nav-mobile').evaluate(el=>el.getBoundingClientRect().top):page.viewportSize().height;
  const header=await page.locator('.topbar').boundingBox();
  assert.ok(bounds.y>=header.y+header.height&&bounds.y+bounds.height<=viewportBottom,'First card fits between header and navigation');
  assert.ok(await first.evaluate(el=>{
   const rect=el.getBoundingClientRect();
   return el.contains(document.elementFromPoint(rect.x+rect.width/2,rect.y+rect.height/2));
  }),'First card can be tapped without scrolling');
  assert.match(await first.locator('.ranking-score').innerText(),/GS/);
  await page.goto(base+'?page=cards&q='+encodeURIComponent('獸人英雄')+'&mode=gs',{waitUntil:'domcontentloaded'});
  const rows=page.locator('.result-card').filter({hasText:'獸人英雄'});
  await rows.first().waitFor();
  assert.match(await rows.first().innerText(),/252/);
  if(width>=1024){
   await dialog.waitFor();
   const list=await page.locator('.card-workbench-list').boundingBox();
   const inspector=await dialog.boundingBox();
   assert.ok(list.x+list.width<=inspector.x&&inspector.y<page.viewportSize().height,'Card details appear beside results');
   assert.equal(new URL(page.url()).searchParams.has('detail'),false,'Desktop search previews the first match without adding detail');
   assert.equal(await page.evaluate(()=>document.body.style.overflow),'','Inline preview does not lock the page');
  }
  await rows.first().click();
  await dialog.waitFor();
  assert.match(await dialog.locator('.card-gs-title strong').innerText(),/252 GS/);
  assert.match(await dialog.innerText(),/護甲 \+12\.6/);
  for(const name of ['遠程 GS','魔法 GS']){
   await dialog.getByRole('button',{name:new RegExp('^'+name+' ')}).click();
   assert.match(await dialog.locator('.card-gs-title strong').innerText(),/252 GS/);
  }
  await page.goto(base+'?page=cards&detail=card:4144&lap=5',{waitUntil:'domcontentloaded'});
  await dialog.locator('.card-gs-title strong').waitFor();
  assert.match(await dialog.locator('.card-gs-title strong').innerText(),/132 GS/);
  assert.match(await dialog.innerText(),/每局復活次數 \+5/);
  assert.doesNotMatch(await dialog.innerText(),/GS 待確認/);
  await dialog.getByRole('group',{name:'選擇週目與合成等級'}).getByRole('button',{name:'改⁵',exact:true}).click();
  assert.match(await dialog.locator('.card-gs-title strong').innerText(),/150 GS/);
  assert.match(await dialog.innerText(),/每局復活次數 \+6/);
  await page.goto(base+'?page=cards&detail=card:4374&lap=1',{waitUntil:'domcontentloaded'});
  await dialog.locator('.card-gs-title strong').waitFor();
  assert.match(await dialog.locator('.card-gs-title strong').innerText(),/160 GS/);
  assert.match(await dialog.innerText(),/對頭目與菁英怪傷害 \+58\.5%/);
  await dialog.getByRole('group',{name:'選擇週目與合成等級'}).getByRole('button',{name:'改⁵',exact:true}).click();
  assert.match(await dialog.locator('.card-gs-title strong').innerText(),/299 GS/);
  await page.goto(base+'?page=cards&mode=gs&allLaps=1&q='+encodeURIComponent('俄塞里斯'),{waitUntil:'domcontentloaded'});
  const row=page.locator('[data-card-row="4144:5:0"]');
  await row.waitFor();
  // 置中後再點，避免 Playwright 為了避開底部導覽列在點擊時自行捲動，讓 before 與 App 記錄的位置不同。
  await row.evaluate(el=>el.scrollIntoView({block:'center'}));
  const before=await page.evaluate(()=>({y:scrollY,list:document.querySelector('.card-workbench-list').scrollTop}));
  await row.click();
  assert.equal(new URL(page.url()).searchParams.get('lap'),'5');
  assert.match(await dialog.locator('.card-gs-title strong').innerText(),/132 GS/);
  await dialog.getByRole('group',{name:'選擇週目與合成等級'}).getByRole('button',{name:'改⁵',exact:true}).click();
  await page.goBack();
  await page.waitForFunction(()=>!new URLSearchParams(location.search).has('detail')&&document.activeElement?.id==='card-row-4144:5:0');
  assert.deepEqual(await page.evaluate(()=>({y:scrollY,list:document.querySelector('.card-workbench-list').scrollTop})),before);
  assert.deepEqual(errors,[]);
  console.log('PASS',width,'px: raid ranking, detail, class switching, Osiris lap effects and GS');
  await context.close();
 }
});
