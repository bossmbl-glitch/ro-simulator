import assert from 'node:assert/strict';
import {withPreview} from './preview-browser.mjs';

await withPreview({args:['--no-proxy-server','--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1']},async (browser,base)=>{
 for(const width of [390,1280]){
  const mobile=width===390;
  const context=await browser.newContext({viewport:{width,height:844},isMobile:mobile,hasTouch:mobile,locale:'zh-TW'});
  try{
   await context.route('**/*',route=>new URL(route.request().url()).origin===new URL(base).origin?route.continue():route.abort());
   const page=await context.newPage(),errors=[];
   page.on('pageerror',error=>errors.push(error.message));
   const go=path=>page.goto(base+path,{waitUntil:'domcontentloaded'});
   const trigger=page.getByRole('button',{name:'全站搜尋',exact:true});
   const lookup=page.getByRole('dialog',{name:'全站搜尋'});
   const input=lookup.getByRole('searchbox');
   const kind=lookup.getByRole('combobox',{name:'搜尋類型'});
   const close=lookup.getByRole('button',{name:'關閉搜尋'});
   const shortcut=lookup.getByRole('link',{name:'卡片 GS'});
   const detail=page.getByRole('dialog',{name:'詳細資訊'});
   const cardDetail=mobile?detail:page.getByRole('complementary',{name:'卡片詳情'});
   const press=locator=>mobile?locator.tap():locator.click();
   const open=async()=>{await press(trigger);await lookup.waitFor();assert.ok(await input.evaluate(el=>el===document.activeElement))};

   await go('?page=combat');
   await trigger.waitFor();
   assert.equal(await trigger.count(),1);
   assert.equal(await page.getByRole('navigation',{name:'主要分類'}).getByRole('button').count(),6);
   await page.evaluate(()=>window.scrollTo(0,500));
   const originalY=await page.evaluate(()=>scrollY);
   assert.ok(originalY>0);
   if(mobile)await open();
   else {await page.keyboard.press('Control+k');await lookup.waitFor();assert.ok(await input.evaluate(el=>el===document.activeElement))}
   await lookup.getByRole('link',{name:'最新公告'}).waitFor();
   assert.equal(await lookup.getByRole('link',{name:'最新公告'}).getAttribute('href'),'?page=notes');
   assert.equal(await lookup.getByRole('link',{name:'團隊副本'}).getAttribute('href'),'?page=stages&raid=all');
   await close.focus();
   await page.keyboard.press('Shift+Tab');
   assert.ok(await lookup.locator('.lookup-directory>summary').evaluate(el=>el===document.activeElement));
   await page.keyboard.press('Tab');
   assert.ok(await close.evaluate(el=>el===document.activeElement));

   const status=await lookup.getByRole('status').elementHandle();
   await input.fill('卡片');
   const more=lookup.getByRole('button',{name:'顯示更多結果'});
   await more.waitFor();
   assert.ok(await lookup.getByRole('status').evaluate((el,initial)=>el===initial,status));
   const area=lookup.locator('.lookup-results');
   await area.evaluate(el=>el.scrollTop=el.scrollHeight);
   assert.ok(await area.evaluate(el=>el.scrollTop>0));
   await press(more);
   await lookup.getByRole('link').nth(24).waitFor();
   assert.ok(await lookup.getByRole('link').count()>24);
   assert.equal(await page.evaluate(()=>scrollY),originalY);
   assert.ok(await lookup.evaluate(el=>el.getBoundingClientRect().width<=innerWidth));
   await page.keyboard.press('Escape');
   await lookup.waitFor({state:'hidden'});
   assert.ok(await trigger.evaluate(el=>el===document.activeElement));
   assert.equal(await page.evaluate(()=>scrollY),originalY);

   await open();
   await input.fill('波利');
   assert.match(await lookup.getByRole('link').first().innerText(),/波利\s+怪物/);
   await kind.selectOption('card');
   const card=lookup.getByRole('link',{name:/^波利卡片.*卡片/});
   await card.waitFor();
   assert.equal(new URL(await card.getAttribute('href'),base).searchParams.get('detail'),'card:4001');
   await input.fill('Ｐｏｒｉｎｇ　Ｃａｒｄ');
   await card.waitFor();
   await input.press('Enter');
   await cardDetail.getByRole('heading',{name:'波利卡片'}).waitFor();
   await page.reload({waitUntil:'domcontentloaded'});
   await cardDetail.getByRole('heading',{name:'波利卡片'}).waitFor();
   await page.keyboard.press('Escape');
   await cardDetail.waitFor({state:'hidden'});

   await open();
   await kind.selectOption('item');
   await input.fill('#110');
   assert.equal(await lookup.getByRole('status').innerText(),'沒有符合的結果');
   await input.fill('#1107');
   await lookup.getByRole('link',{name:/厚刃劍.*取得方式未確認/}).waitFor();
   await input.fill('#1101');
   assert.equal(await lookup.getByRole('status').innerText(),'沒有符合的結果');
   await input.fill('#1104');
   const item=lookup.getByRole('link',{name:/圓月刀.*裝備.*1104/});
   await press(item);
   await detail.getByRole('heading',{name:/圓月刀/}).waitFor();
   assert.equal(new URL(page.url()).searchParams.get('detail'),'item:1104');
   await page.keyboard.press('Escape');
   await detail.waitFor({state:'hidden'});
   assert.ok(await trigger.evaluate(el=>el===document.activeElement));

   await open();
   await input.fill('poring');
   await kind.selectOption('monster');
   await press(lookup.getByRole('link',{name:/^波利.*怪物/}));
   await detail.getByRole('heading',{name:'波利',exact:true}).waitFor();
   assert.equal(new URL(page.url()).searchParams.get('detail'),'monster:poring');
   await page.goBack();
   await detail.waitFor({state:'hidden'});

   await open();
   await input.fill('普隆德拉原');
   await press(lookup.getByRole('link',{name:/普隆德拉原野.*關卡/}));
   const stage=page.locator('#stage-heading-prontera[aria-expanded="true"]');
   await stage.waitFor();
   assert.equal(new URL(page.url()).searchParams.get('stage'),'prontera');
   await page.waitForFunction(()=>document.activeElement?.id==='stage-heading-prontera');
   assert.ok(await stage.evaluate(el=>el===document.activeElement&&el.getBoundingClientRect().top>=document.querySelector('header').getBoundingClientRect().bottom));
   await page.reload({waitUntil:'domcontentloaded'});
   await stage.waitFor();

   await open();
   await page.goBack();
   await lookup.waitFor({state:'hidden'});
   assert.equal(new URL(page.url()).searchParams.has('stage'),false);

   await open();
   await input.fill('章魚洞');
   const raid=lookup.getByRole('link',{name:/章魚洞穴.*團隊副本/});
   assert.equal(await raid.getAttribute('href'),'?page=stages&raid=r2');
   if(!mobile){
    const [tab]=await Promise.all([context.waitForEvent('page'),raid.click({modifiers:['Control']})]);
    await tab.getByRole('heading',{name:/章魚洞穴/}).waitFor();
    assert.equal(new URL(tab.url()).searchParams.get('raid'),'r2');
    assert.equal(await lookup.isVisible(),true);
    await tab.close();
   }
   await press(raid);
   await page.getByRole('heading',{name:/章魚洞穴/}).waitFor();
   assert.equal(new URL(page.url()).searchParams.get('raid'),'r2');

   if(mobile){
    for(const [path,selector] of [['','.cards-list :is(.equipment-name-group>summary, .result-card):visible'],['?page=cards','.cards-list .result-card'],['?page=stages','.stage-heading']]){
     await go(path);
     const first=page.locator(selector).first();
     await first.waitFor();
     const bounds=await first.boundingBox();
     console.log(path||'equipment','first result y =',Math.round(bounds.y));
     const navTop=await page.locator('.bottom-nav-mobile').evaluate(el=>el.getBoundingClientRect().top);
     assert.ok(bounds.y>=0&&bounds.y<navTop,path+' first result begins above the bottom navigation');
    }
    const secondary=page.locator('.stage-secondary');
    const notes=page.getByRole('region',{name:'第四章關卡'}).locator('.stage-chapter-note');
    assert.equal(await secondary.getAttribute('open'),null);
    assert.equal(await notes.getAttribute('open'),null);
    await page.getByRole('group',{name:'選擇章節'}).waitFor();
    await press(secondary.locator('summary'));
    await page.getByRole('group',{name:'選擇週目'}).waitFor();
    await press(notes.locator('summary'));
    assert.match(await notes.innerText(),/GS 8,000/);
    await go('?page=cards&cv=normal&cr=mvp');
    const panel=page.getByRole('region',{name:'卡片快速篩選'});
    const filters=page.getByRole('button',{name:'篩選',exact:true});
    await filters.waitFor();
    assert.equal(await filters.getAttribute('aria-expanded'),'false');
    await page.locator('.card-quick-status').waitFor();
    // 手機首屏只留已套用的篩選膠囊，快篩在「篩選」面板裡。
    assert.equal(await panel.count(),0);
    await page.getByRole('button',{name:'移除篩選：類型：MVP'}).waitFor();
    await press(filters);
    assert.equal(await panel.getByRole('button',{name:'MVP',exact:true}).getAttribute('aria-pressed'),'true');
    assert.ok(await panel.getByRole('checkbox',{name:'一般卡片'}).isChecked());
    await page.getByRole('button',{name:'關閉篩選'}).click();
   }

   await go('?page=cards&mode=gs&q='+encodeURIComponent('獸人英雄'));
   const gs=page.getByRole('button',{name:'篩選',exact:true});
   await gs.waitFor();
   assert.equal(await page.getByLabel('最低 GS').isVisible(),false);
   await press(gs);
   await page.getByLabel('最低 GS').waitFor();
   await press(page.getByRole('button',{name:'關閉篩選'}));
   assert.equal(await gs.getAttribute('aria-expanded'),'false');
   assert.equal(await page.getByLabel('最低 GS').isVisible(),false);
   await page.locator('.cards-list .result-card').first().waitFor();
   await open();
   await input.fill('無此搜尋結果測試');
   assert.equal(await lookup.getByRole('status').innerText(),'沒有符合的結果');
   await page.keyboard.press('Escape');
   await lookup.waitFor({state:'hidden'});
   await open();
   await press(lookup.getByRole('link',{name:'最新公告'}));
   await page.getByRole('heading',{name:'遊戲公告',exact:true}).waitFor();
   await page.locator('#wiki-main summary').filter({hasText:/^V0\.22\.1 /}).first().waitFor();
   await trigger.waitFor();
   assert.deepEqual(errors,[]);
   console.log('PASS '+width+'px: sticky entry, keyboard, scroll, disclosures and canonical search links');
  }finally{await context.close()}
 }
});
