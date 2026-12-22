import assert from 'node:assert/strict';
import {withPreview} from './preview-browser.mjs';

// 卡片套裝分頁、卡片列表套裝標籤、裝備主屬性快篩與固定詞綴膠囊（桌機與手機）。
await withPreview({live:process.env.WIKI_SMOKE_URL},async (browser,base)=>{
 for(const width of [390,1280]){
  const mobile=width<500;
  const context=await browser.newContext({viewport:{width,height:844},isMobile:mobile,hasTouch:mobile,locale:'zh-TW'});
  const page=await context.newPage(),errors=[];
  page.setDefaultTimeout(10000);
  page.on('pageerror',error=>errors.push(error.message));
  const go=path=>page.goto(new URL(path,base).href,{waitUntil:'domcontentloaded'});
  const fits=()=>page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1);
  try{
   // 卡片套裝分頁：三格瀏覽方式、兩區、18 組、搜尋與切回列表不殘留套裝模式。
   await go('?page=cards&mode=sets');
   const tabs=page.getByRole('group',{name:'瀏覽方式'});
   await tabs.getByRole('button',{name:'卡片套裝'}).waitFor();
   assert.deepEqual(await tabs.getByRole('button').allInnerTexts(),['卡片列表','依關卡看','卡片套裝']);
   assert.equal(await tabs.getByRole('button',{name:'卡片套裝'}).getAttribute('aria-pressed'),'true');
   const view=page.locator('#card-sets');
   await view.getByRole('heading',{name:/^多卡套裝/}).waitFor();
   assert.equal(await view.locator('.card-set-entry').count(),27);
   const s3=view.locator('.card-set-entry').filter({hasText:'沙之王朝的詛咒'});
   assert.match(await s3.innerText(),/3 件／5 件[\s\S]*主戰場、世界王、PVP/);
   const s5=view.locator('.card-set-entry').filter({hasText:'蟻之帝國'});
   const s5Lines=await s5.locator('.card-set-effects li').allInnerTexts();
   assert.equal(s5Lines.length,2,'S5 tiers split');
   assert.match(s5Lines[0],/^4 件：/);assert.match(s5Lines[1],/^7 件（要有蟻后卡）：/);
   for(const entry of await view.locator('.card-set-entry').all())assert.ok(await entry.locator('.card-set-effects li').count()>=1);
   await page.getByRole('textbox',{name:'搜尋卡片套裝'}).fill('焰王');
   await page.waitForFunction(()=>document.querySelectorAll('.card-set-entry').length===1);
   assert.ok(await fits(),'sets at '+width);
   await tabs.getByRole('button',{name:'卡片列表'}).click();
   await page.waitForURL(url=>url.searchParams.get('mode')!=='sets');

   await go('?page=cards&attr=int');
   await tabs.getByRole('button',{name:'卡片套裝'}).click();
   await page.waitForURL(url=>url.searchParams.get('mode')==='sets'&&!url.searchParams.has('attr'));
   await tabs.getByRole('button',{name:'卡片列表'}).click();
   await page.waitForURL(url=>url.searchParams.get('attr')==='int');

   // 卡片列表套裝小標籤。
   await go('?page=cards&q=%E7%94%9F%E9%AB%94%E5%AF%A6%E9%A9%97%E9%AB%94');
   const tagged=page.locator('.card-result .card-set-tag',{hasText:'套裝・生體實驗體'}).first();
   await tagged.waitFor();

   // 主屬性快篩與「更多篩選」同步；披肩＋INT。
   await go('?page=items&job=all&slot=garment');
   const quick=page.getByRole('group',{name:'主屬性快篩'});
   await quick.getByRole('button',{name:'INT',exact:true}).click();
   await page.waitForURL(url=>url.searchParams.get('attr')==='int');
   assert.equal(await quick.getByRole('button',{name:'INT',exact:true}).getAttribute('aria-pressed'),'true');
   await page.getByRole('button',{name:'移除篩選：INT'}).waitFor();
   await page.getByRole('button',{name:/^更多篩選/}).click();
   const sheet=page.getByRole('dialog');
   assert.equal(await sheet.getByRole('button',{name:'INT',exact:true}).getAttribute('aria-pressed'),'true');
   await sheet.getByRole('button',{name:'STR',exact:true}).click();
   await page.getByRole('button',{name:'關閉篩選'}).click();
   assert.equal(await quick.getByRole('button',{name:'STR',exact:true}).getAttribute('aria-pressed'),'true');
   assert.equal(await quick.getByRole('button',{name:'INT',exact:true}).getAttribute('aria-pressed'),'false');
   await quick.getByRole('button',{name:'INT',exact:true}).click();
   const cape=page.locator('.loot-result').filter({hasText:'惡魔羽翼斗篷'}).first();
   await cape.waitFor();
   assert.match(await cape.locator('.fixed-affix').innerText(),/★ INT \+10/);
   const beach=page.locator('.loot-result').filter({hasText:'海灘斗篷'}).first();
   assert.deepEqual(await beach.locator('.fixed-affix').allInnerTexts(),['★ STR +6～8','★ INT +6～8']);
   assert.doesNotMatch(await cape.locator('.result-sub').innerText(),/INT/);
   await quick.getByRole('button',{name:'INT',exact:true}).click();
   await page.waitForURL(url=>!url.searchParams.has('attr'));
   assert.ok(await fits(),'items at '+width);

   // 第五章沙暴關卡掉落卡。
   await go('?page=stages&stage=c5_sograt&ch=5');
   const drop=page.locator('.loot-result-compact').filter({hasText:'惡魔羽翼斗篷'}).first();
   await drop.waitFor();
   assert.match(await drop.locator('.fixed-affix').innerText(),/★ INT \+10/);
   assert.deepEqual(errors,[]);
   console.log('PASS '+width+'px: card sets, set tags, primary attribute filter and fixed affixes');
  }finally{await context.close();}
 }
});
