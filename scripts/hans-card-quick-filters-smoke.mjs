// Browser regression for quick filters, deduplication and deep links. Optional live URL.
import {withPreview} from './preview-browser.mjs';
import assert from 'node:assert/strict';
import {choose,menuValue} from './select-menu-helper.mjs';
const live=process.argv[2];
await withPreview({live},async (browser,base)=>{
 for(const width of [360,390,1280]){
  const context=await browser.newContext({viewport:{width,height:844},isMobile:width<500,hasTouch:width<500});
  const page=await context.newPage(),errors=[];page.on('pageerror',e=>errors.push(e.message));
  const url=base+'?page=cards&q='+encodeURIComponent('獸人英雄');
  await page.goto(url,{waitUntil:'domcontentloaded'});
  const panel=page.getByRole('region',{name:'卡片快速篩選'}),rows=page.locator('.card-results .card-result');
  // 桌機常用快篩常駐在列表上方；手機（≤1023px）收在「篩選」面板裡。
  const compact=width<1024,sheet=page.locator('#card-advanced-filters');
  const openFilters=async()=>{if(compact&&!(await sheet.isVisible()))await page.locator('#card-filter-trigger').click();await panel.waitFor()};
  const closeFilters=async()=>{if(compact&&await sheet.isVisible()){await page.getByRole('button',{name:'關閉篩選'}).click();await sheet.waitFor({state:'detached'});}};
  const normal=panel.getByRole('checkbox',{name:'一般卡片'}),raidMax=panel.getByRole('combobox',{name:'副本卡',exact:true});
  const hero=panel.getByRole('checkbox',{name:'英雄卡'}),unique=page.getByRole('checkbox',{name:/^(同卡片僅顯示最高 GS 版本|同卡只留最高 GS)$/});
  const text=async()=>(await rows.allTextContents()).join(' ');
  await rows.first().waitFor();
  assert.equal(await page.getByRole('button',{name:'篩選',exact:true}).getAttribute('aria-expanded'),'false');
  assert.equal(await panel.count(),compact?0:1,'quick filters live in the filter sheet on phones');
  await openFilters();
  assert.equal(await normal.isChecked(),true);assert.equal(await menuValue(raidMax),'0');assert.equal(await hero.isChecked(),false,'Hero cards hidden by default');
  assert.equal(await page.getByRole('button',{name:'卡片列表',exact:true}).getAttribute('aria-pressed'),'true');
  assert.equal(await page.getByRole('button',{name:'查卡片',exact:true}).count(),0,'查卡片 merged into the card list');
  assert.doesNotMatch(await text(),/惡夢|地獄/);
  const before=await rows.count();
  await choose(raidMax,'5');
  assert.ok(await rows.count()>before);
  assert.match(await rows.first().innerText(),/地獄Ⅳ/);
  await unique.check();assert.equal(await rows.count(),1);assert.match(await rows.first().innerText(),/地獄Ⅳ/);
  await choose(raidMax,'2');assert.equal(await rows.count(),1);assert.match(await rows.first().innerText(),/地獄/);assert.doesNotMatch(await rows.first().innerText(),/地獄Ⅱ|地獄Ⅲ|地獄Ⅳ/);
  await unique.uncheck();
  assert.match(await text(),/惡夢/);assert.match(await text(),/・副本/);assert.doesNotMatch(await text(),/地獄Ⅱ|地獄Ⅲ|地獄Ⅳ/,'「地獄以下」 lists 普通～地獄 only');
  await unique.check();
  await closeFilters();
  if(compact){
   const chips=page.getByRole('list',{name:'已套用篩選'});
   assert.match(await chips.innerText(),/副本卡：地獄以下/);assert.match(await chips.innerText(),/同卡只留最高 GS/);
  }
  await rows.first().click();
  const dialog=width<1024?page.getByRole('dialog',{name:'詳細資訊'}):page.getByRole('complementary',{name:'卡片詳情'});
  const versions=dialog.getByRole('group',{name:'卡片版本',exact:true});
  await versions.waitFor();
  assert.ok(await versions.getByRole('button').count()>=6);
  const all=await versions.getByRole('button').allTextContents();assert.ok(all.some(s=>s.includes('地獄Ⅳ')));
  await versions.getByRole('button',{name:'地獄Ⅳ團本',exact:true}).click();assert.match(await dialog.innerText(),/地獄Ⅳ/);
  const other=versions.locator('button[aria-pressed="false"]').first();const otherName=(await other.textContent()).trim();
  await other.click();
  await versions.locator('button[aria-pressed="true"]',{hasText:otherName}).waitFor();
  const focused=await page.evaluate(()=>({text:document.activeElement?.textContent?.trim(),pressed:document.activeElement?.getAttribute('aria-pressed'),group:document.activeElement?.closest('[data-focus-group]')?.getAttribute('data-focus-group')}));
  assert.deepEqual(focused,{text:otherName,pressed:'true',group:'versions'},'Focus stays on the chosen version after switching');
  const close=dialog.getByRole('button',{name:'關閉',exact:true});
  await close.click();await close.waitFor({state:'hidden'});
  await openFilters();
  await choose(raidMax,'none');assert.doesNotMatch(await text(),/惡夢|地獄|・副本/);assert.equal(await rows.count(),1);
  await normal.uncheck();assert.equal(await rows.count(),0);assert.match(await page.locator('.card-quick-status').innerText(),/0 筆結果/);
  await normal.check();await choose(raidMax,'5');assert.equal(await rows.count(),1);
  await panel.getByRole('button',{name:'小怪',exact:true}).click();assert.equal(await rows.count(),0);
  await panel.getByRole('button',{name:'MVP',exact:true}).click();assert.equal(await rows.count(),1);
  if(compact){
   await closeFilters();
   await page.getByRole('button',{name:'移除篩選：類型：MVP'}).click();
   assert.ok(await rows.count()>=1);
   await openFilters();
   await panel.getByRole('button',{name:'MVP',exact:true}).click();assert.equal(await rows.count(),1);
  }
  await page.reload({waitUntil:'domcontentloaded'});await openFilters();
  assert.equal(await menuValue(raidMax),'5');assert.equal(await unique.isChecked(),true);
  assert.equal(await panel.getByRole('button',{name:'MVP',exact:true}).getAttribute('aria-pressed'),'true');
  await page.goto(url,{waitUntil:'domcontentloaded'});await openFilters();
  assert.equal(await menuValue(raidMax),'5');assert.equal(await unique.isChecked(),true);
  await page.goto(url+'&cv=normal,raid&cr=all&cu=0',{waitUntil:'domcontentloaded'});await openFilters();
  assert.equal(await menuValue(raidMax),'0');assert.equal(await unique.isChecked(),false);
  await closeFilters();
  await page.getByRole('button',{name:'依關卡看',exact:true}).click();
  await page.getByRole('button',{name:'卡片列表',exact:true}).click();
  await openFilters();
  assert.equal(await menuValue(raidMax),'5','switching views restores the saved choice');assert.equal(await unique.isChecked(),true);
  await closeFilters();
  for(const old of ['mode=list','mode=gs']){
   await page.goto(base+'?page=cards&'+old,{waitUntil:'domcontentloaded'});
   assert.equal(await page.getByRole('button',{name:'卡片列表',exact:true}).getAttribute('aria-pressed'),'true',old+' opens the merged list');
  }
  await page.goto(base+'?page=cards&cv=normal&rm=none&cr=all&cu=0&hc=0&attr=boss',{waitUntil:'domcontentloaded'});
  await rows.first().waitFor();
  const sort=page.getByRole('combobox',{name:'排序',exact:true});
  assert.equal(await menuValue(sort),'attr','picking an attribute sorts by it');
  const boss=async()=>Promise.all((await rows.all()).slice(0,5).map(async r=>Number(((await r.innerText()).match(/對頭目與(?:菁英怪|不死系)傷害 \+([\d.]+)%/)||[])[1])));
  const desc=await boss();assert.ok(desc.every((v,i)=>!i||desc[i-1]>=v),'boss damage high→low: '+desc);
  await choose(sort,'gs-asc');
  const gs=await Promise.all((await rows.all()).slice(0,5).map(async r=>Number((await r.locator('.ranking-score').innerText()).replace(/[^\d-]/g,''))));
  assert.ok(gs.every((v,i)=>!i||gs[i-1]<=v),'GS low→high: '+gs);
  assert.equal(new URL(page.url()).searchParams.get('sort'),'gs-asc');
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+2),true);
  await page.goto(base+'?page=cards&cv=normal&cr=all&cu=0&q='+encodeURIComponent('狂暴蟻后'),{waitUntil:'domcontentloaded'});
  await rows.first().waitFor();
  await choose(page.getByRole('combobox',{name:'週目',exact:true}),'p5');
  await page.locator('.card-plus-note').waitFor();
  assert.match(await rows.first().innerText(),/狂暴蟻后.*\+3/s,'小王卡在「＋5 以下」取最高 ＋3');
  assert.equal(new URL(page.url()).searchParams.get('plus'),'5');
  await rows.first().click();
  await page.waitForURL(u=>new URL(u).searchParams.has('detail'));
  assert.equal(new URL(page.url()).searchParams.get('plus'),'5','opening a capped card keeps the 「＋5 以下」 choice');
  const detail=width<1024?page.getByRole('dialog',{name:'詳細資訊'}):page.getByRole('complementary',{name:'卡片詳情'});
  assert.equal(await detail.getByRole('group',{name:'選擇週目與合成等級'}).getByRole('button',{name:'＋3',exact:true}).getAttribute('aria-pressed'),'true','detail shows the card’s own cap');
  assert.deepEqual(errors,[]);
  console.log('PASS',width,'px: defaults, independent filters, difficulty, dedup, detail, URL, persistence, view switching');
  await context.close();
 }
});
