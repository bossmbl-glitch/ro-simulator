import {withPreview} from './preview-browser.mjs';
import assert from 'node:assert/strict';
const live=process.argv[2];
await withPreview({live},async (browser,base)=>{
 for(const width of [390,1280]){
  const context=await browser.newContext({viewport:{width,height:844},isMobile:width<500,hasTouch:width<500});
  try{
   const page=await context.newPage(),errors=[];page.on('pageerror',e=>errors.push(e.message));
   await page.goto(base+'?page=cards&mode=gs&cv=all&cr=all&cu=0&attr=trigger:start',{waitUntil:'domcontentloaded'});
   const rows=page.locator('.cards-list .result-card');await rows.first().waitFor();
   // 開場觸發：波利卡片（開場技能）與闇●神射手的庇護卡片（開場無敵）。
   const startNames=(await rows.allInnerTexts()).join('\n');
   assert.match(startNames,/波利卡片/);assert.match(startNames,/闇●神射手的庇護卡片/);
   await rows.filter({hasText:'波利卡片'}).first().click();
   const dialog=width<1024?page.getByRole('dialog',{name:'詳細資訊'}):page.getByRole('complementary',{name:'卡片詳情'});
   await dialog.waitFor();
   await dialog.getByText('固定能力說明',{exact:true}).click();
   assert.match(await dialog.innerText(),/波利的好奇心/);assert.match(await dialog.innerText(),/多張波利卡不疊加/);
   assert.match(await dialog.innerText(),/最多 2 次/);assert.match(await dialog.innerText(),/不提供王卡尋寶率/);
   assert.doesNotMatch(await dialog.innerText(),/尋寶率 \+\d/);
   await page.goto(base+'?page=cards&attr='+encodeURIComponent('開場技能選擇'),{waitUntil:'domcontentloaded'});
   await rows.first().waitFor();assert.equal(await rows.count(),1);assert.match(await rows.first().innerText(),/波利卡片/);
   await page.goto(base+'?page=combat#abilities',{waitUntil:'domcontentloaded'});
   const abilities=page.locator('#abilities');await abilities.waitFor();assert.match(await abilities.innerText(),/10 轉以上＋波利卡[\s\S]*\+2 次/);
   await page.goto(base+'?page=combat#trading',{waitUntil:'domcontentloaded'});
   const trading=page.locator('#trading');await trading.waitFor();// 這兩段在收合的說明裡，innerText 看不到，改用 textContent 檢查內容仍在。
   assert.match(await trading.textContent(),/接受並移動/);assert.match(await trading.textContent(),/所有人／好友／不接受/);
   await page.goto(base+'?page=events',{waitUntil:'domcontentloaded'});
   const event=page.locator('#chapter-4');await event.waitFor();assert.match(await event.locator('..').innerText(),/難度 ×1/);assert.match(await event.locator('..').innerText(),/未公開調降後的確切機率/);
   await page.goto(base+'?page=stages&ch=4',{waitUntil:'domcontentloaded'});const chapter=page.locator('.stage-chapter-section').filter({hasText:'第四章'}).first();await chapter.waitFor();
   assert.match(await chapter.innerText(),/四至六週目 T10/);assert.doesNotMatch(await chapter.innerText(),/六週目基礎 T9/);
   await page.goto(base+'?page=notes',{waitUntil:'domcontentloaded'});
   for(const [version,content] of [['0.22.1',/150 件/],['0.22.0',/波利卡/]]){
    const note=page.locator('.gear-set-list details').filter({has:page.locator('summary',{hasText:'V'+version+' '})});
    await note.locator('summary').click();
    assert.match(await note.innerText(),content);
   }
   assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+2));assert.deepEqual(errors,[]);
   console.log('PASS',width,'px: Poring GS/search/detail, opening skill, trading, events, stages, announcements');
  }finally{await context.close()}
 }
});
