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
   assert.equal(await page.evaluate(()=>getComputedStyle(document.body).backgroundColor),'rgb(27, 37, 48)');
   // Default view: no empty collection or starter rows, same-name entries collapsed.
   await page.locator('.equipment-name-group').first().waitFor();
   assert.equal(await page.locator('.equipment-favorites').count(),0,'empty collection never occupies a row');
   assert.equal(await page.getByText('角色初始裝備',{exact:true}).count(),0,'starter-only equipment excluded');
   assert.equal(await page.locator('.equipment-name-group[open]').count(),0,'default same-name groups collapsed');
   assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+2),'default equipment page overflow');
   // Existing same-name records stay separate with their own source and deep link.
   await go('?page=items&q='+encodeURIComponent('圓月刀'));
   const namedGroup=page.locator('.equipment-name-group').filter({has:page.locator('summary').filter({hasText:'圓月刀'})});
   await namedGroup.waitFor();assert.equal(await namedGroup.locator('.result-card').count(),2);
   assert.equal(await namedGroup.locator('summary button').count(),0,'no nested interactive button');
   const summary=namedGroup.locator('summary');await summary.click();assert.equal(await namedGroup.getAttribute('open'),null);
   await summary.click();assert.notEqual(await namedGroup.getAttribute('open'),null);
   const firstVersion=namedGroup.locator('.result-card').filter({hasText:'失事輪'});
   await firstVersion.focus();await firstVersion.click();assert.equal(new URL(page.url()).searchParams.get('detail'),'item:1104');
   const firstDetail=page.getByRole('dialog',{name:'詳細資訊'});await firstDetail.waitFor();assert.match(await firstDetail.innerText(),/章魚洞穴/);
   assert.equal(await firstDetail.getByRole('combobox',{name:'裝備階級',exact:true}).count(),1);
   assert.equal(await firstDetail.getByRole('combobox',{name:'裝備版本',exact:true}).count(),1);
   assert.equal(await firstDetail.getByRole('group',{name:'同名裝備切換'}).getByRole('button').count(),2);
   await firstDetail.getByRole('button',{name:'關閉',exact:true}).click();await firstDetail.waitFor({state:'hidden'});
   assert.ok(await firstVersion.evaluate(el=>document.activeElement===el),'group detail returns keyboard focus');
   const secondVersion=namedGroup.locator('.result-card').filter({hasText:'普隆德拉地下水道'});
   await secondVersion.click();assert.equal(new URL(page.url()).searchParams.get('detail'),'item:1105');
   const secondDetail=page.getByRole('dialog',{name:'詳細資訊'});await secondDetail.waitFor();assert.doesNotMatch(await secondDetail.innerText(),/章魚洞穴/);
   await secondDetail.getByRole('group',{name:'同名裝備切換'}).getByRole('button',{name:'失事輪',exact:true}).click();
   await page.waitForURL(/detail=item%3A1104|detail=item:1104/);
   assert.match(await secondDetail.innerText(),/章魚洞穴/);
   await secondDetail.getByRole('button',{name:'關閉',exact:true}).click();await secondDetail.waitFor({state:'hidden'});
   await go('?page=items&source=raid&rd=0&q='+encodeURIComponent('圓月刀'));
   const raidRows=page.locator('.cards-list .result-card').filter({hasText:'圓月刀'});await raidRows.first().waitFor();assert.equal(await raidRows.count(),1);
   assert.doesNotMatch(await raidRows.first().innerText(),/普隆德拉地下水道/);
   assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+2),'equipment grouping page overflow '+width);
   // A new browser can collect exact versions before creating a simulation draft.
   const favoriteData=()=>page.evaluate(()=>JSON.parse(localStorage.getItem('ro-simulator:card-loadout:v1')||'{}'));
   const addFavorite=async(id,version)=>{
    await go('?page=items&detail=item%3A'+id+'&gv='+encodeURIComponent(version));
    const detail=page.getByRole('dialog',{name:'詳細資訊'});await detail.waitFor();
    await detail.getByRole('button',{name:'收藏此版本',exact:true}).click();
    await detail.getByRole('button',{name:'已收藏（移除）',exact:true}).waitFor();
   };
   await addFavorite(1104,'normal:4');await addFavorite(1105,'normal:4');await addFavorite(1104,'normal:5');
   assert.deepEqual((await favoriteData()).gearFavorites,[{itemId:1104,version:'normal:4'},{itemId:1105,version:'normal:4'},{itemId:1104,version:'normal:5'}]);
   await go('?page=items');
   const favorites=page.locator('.equipment-favorites');await favorites.locator('summary').click();
   assert.equal(await favorites.locator('li').count(),3);
   await favorites.getByRole('button',{name:'移除收藏 1105 normal:4',exact:true}).click();
   assert.equal(await favorites.locator('li').count(),2);
   await favorites.locator('li').first().getByRole('button',{name:'查看版本'}).click();
   assert.equal(new URL(page.url()).searchParams.get('detail'),'item:1104');
   assert.equal(new URL(page.url()).searchParams.get('gv'),'normal:4');
   await page.getByRole('dialog',{name:'詳細資訊'}).getByRole('button',{name:'關閉',exact:true}).click();
   await go('?page=items');
   await nav.getByRole('button',{name:'角色模擬',exact:true}).click();
   await page.locator('.loadout').waitFor();
   assert.equal(new URL(page.url()).searchParams.get('page'),'card-loadout');
   assert.equal(await nav.getByRole('button',{name:'角色模擬',exact:true}).getAttribute('aria-current'),'page');
   // Catalog handoff is an explicit temporary preview; cancel does not change gear or owned cards.
   const storedLoadout=()=>page.evaluate(()=>JSON.parse(localStorage.getItem('ro-simulator:card-loadout:v1')||'{}'));
   await page.waitForFunction(()=>!!JSON.parse(localStorage.getItem('ro-simulator:card-loadout:v1')||'{}').draft);
   const beforeHandoff=await storedLoadout();
   const openHandoff=async()=>{
    await go('?page=items&detail=item%3A1104&gv=normal%3A4');
    const details=page.getByRole('dialog',{name:'詳細資訊'});await details.waitFor();
    const quality=details.getByRole('combobox',{name:'裝備品質',exact:true});await quality.click();
    await page.getByRole('option',{name:'稀有',exact:true}).click();
    await details.locator('[role=combobox][data-value="2"]').waitFor();
    await details.getByRole('button',{name:'帶入角色模擬預覽'}).click();
    const handoff=page.getByRole('dialog',{name:'圖鑑裝備帶入預覽'});await handoff.waitFor();
    assert.match(await handoff.innerText(),/圓月刀/);
    await handoff.getByRole('button',{name:/預覽主手武器/}).click();
    const editor=page.getByRole('dialog',{name:'主手武器｜裝備設定'});await editor.waitFor();
    assert.equal(await editor.getByLabel('裝備版本',{exact:true}).inputValue(),'normal:4');
    assert.equal(await editor.getByLabel('品質',{exact:true}).inputValue(),'2');
    return editor;
   };
   let handoffEditor=await openHandoff();
   await handoffEditor.getByRole('button',{name:'關閉',exact:true}).click();
   await handoffEditor.waitFor({state:'hidden'});
   assert.deepEqual((await storedLoadout()).draft.gearLoadout,beforeHandoff.draft.gearLoadout);
   handoffEditor=await openHandoff();
   await handoffEditor.getByRole('button',{name:'儲存裝備',exact:true}).click();
   await handoffEditor.waitFor({state:'hidden'});
   await page.waitForFunction(()=>JSON.parse(localStorage.getItem('ro-simulator:card-loadout:v1')||'{}').draft?.gearLoadout?.main?.itemId===1104);
   const afterHandoff=await storedLoadout();
   assert.deepEqual(afterHandoff.draft.gearLoadout.main,{itemId:1104,version:'normal:4',quality:2,refine:0,stars:0,affixes:[]});
   assert.deepEqual(afterHandoff.owned,beforeHandoff.owned);
   assert.deepEqual(afterHandoff.gearFavorites,beforeHandoff.gearFavorites);
   await page.getByRole('button',{name:'產生代碼',exact:true}).click();
   const field=page.getByRole('textbox',{name:'存檔碼'});
   const backup=JSON.parse(await field.inputValue());
   assert.deepEqual(backup.data.gearFavorites,beforeHandoff.gearFavorites);
   // Missing legacy favorite field preserves the current collection after explicit confirmation.
   delete backup.data.gearFavorites;await field.fill(JSON.stringify(backup));
   page.once('dialog',dialog=>{assert.match(dialog.message(),/舊碼沒有收藏欄，保留本機收藏/);return dialog.accept()});
   await page.getByRole('button',{name:'帶入代碼',exact:true}).click();
   await page.getByText('已匯入存檔。',{exact:true}).waitFor();
   assert.deepEqual((await storedLoadout()).gearFavorites,beforeHandoff.gearFavorites);
   // New-format empty collection is an explicit replacement, not an implicit legacy reset.
   backup.data.gearFavorites=[];await field.fill(JSON.stringify(backup));
   page.once('dialog',dialog=>dialog.dismiss());
   await page.getByRole('button',{name:'帶入代碼',exact:true}).click();
   assert.deepEqual((await storedLoadout()).gearFavorites,beforeHandoff.gearFavorites);
   page.once('dialog',dialog=>{assert.match(dialog.message(),/收藏 2 → 0/);return dialog.accept()});
   await page.getByRole('button',{name:'帶入代碼',exact:true}).click();
   await page.waitForFunction(()=>JSON.parse(localStorage.getItem('ro-simulator:card-loadout:v1')).gearFavorites.length===0);
   assert.deepEqual((await storedLoadout()).owned,beforeHandoff.owned);


   await nav.getByRole('button',{name:'卡片',exact:true}).click();
   assert.equal(await page.getByRole('group',{name:'卡片分頁'}).getByRole('button',{name:'模擬插卡'}).count(),0);
   await page.getByRole('button',{name:'卡片物價',exact:true}).click();await page.locator('.card-market').waitFor();
   await go('?page=gear-difficulty');await page.getByRole('heading',{name:'A/B 裝備版本比較'}).waitFor();
   assert.equal(await page.locator('.equipment-comparison>section').count(),2);
   const growth=page.locator('.equipment-comparison>section').first();
   await growth.locator('table').waitFor();
   assert.deepEqual(await growth.locator('thead th').allTextContents(),['難度','整件倍率','額外詞綴倍率','STR 詞綴示例']);
   assert.equal(await growth.locator('.difficulty-bars').count(),0);
   await page.getByLabel('階級',{exact:true}).selectOption('1');
   assert.match(await page.getByRole('status').innerText(),/沒有已確認/);
   await page.getByLabel('階級',{exact:true}).selectOption('10');
   await page.getByLabel('倍率表版本',{exact:true}).selectOption('compare');
   assert.match(await page.locator('.equipment-comparison>section').first().innerText(),/先行版.*待核/);
   await page.getByLabel('倍率表版本',{exact:true}).selectOption('jerry:legacy-baseline-d744708');
   const ab=page.locator('.equipment-comparison>section').last();
   assert.match(await ab.innerText(),/整件倍率[\s\S]*額外詞綴倍率/);assert.match(await ab.innerText(),/B 相對 A 增減/);
   await ab.locator('summary').filter({hasText:'進階規則與額外詞綴試算'}).click();
   await ab.getByRole('spinbutton',{name:'自訂基值（選填試算）'}).fill('0');
   assert.match(await ab.getByRole('alert').innerText(),/必須大於 0/);
   await ab.getByRole('spinbutton',{name:'自訂基值（選填試算）'}).fill('');
   await page.getByLabel('B 規則版本',{exact:true}).selectOption('hans:unverified-preview');
   assert.match(await ab.locator('details .comparison-table').first().innerText(),/先行版資料未核實/);
   await page.getByLabel('倍率表版本',{exact:true}).selectOption('hans:unverified-preview');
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
