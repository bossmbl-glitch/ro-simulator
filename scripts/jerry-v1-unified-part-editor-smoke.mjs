import assert from 'node:assert/strict';
import {withPreview} from './preview-browser.mjs';
await withPreview({args:['--no-sandbox']},async(browser,base)=>{
 for(const width of [390,1280]){
  const context=await browser.newContext({viewport:{width,height:900}}),page=await context.newPage();page.setDefaultTimeout(20000);
  const errors=[];page.on('pageerror',e=>errors.push(e.message));
  const key='ro-simulator:card-loadout:v1',raw=()=>page.evaluate(k=>localStorage.getItem(k),key),read=async()=>JSON.parse(await raw());
  try{
   await page.goto(new URL('?page=card-loadout',base).href,{waitUntil:'networkidle'});await page.waitForFunction(k=>!!localStorage.getItem(k),key);
   await page.evaluate(k=>{
    const x=JSON.parse(localStorage.getItem(k));x.draft.job='guillotine_cross';x.draft.off='shield';
    x.draft.selected={'garment:0':'4678:0:6','garment:2':'4678:0:5','off:shield:0':'27298:0:6'};
    x.draft.extra={garment:1};x.draft.gearLoadout={main:{itemId:1104,version:'normal:4',quality:2,refine:0,stars:0,affixes:[]}};
    x.owned={'4678:0:6':3,'4678:0:5':2,'27298:0:6':1};delete x.inventoryJournal;
    localStorage.setItem(k,JSON.stringify(x));
   },key);
   await page.reload({waitUntil:'networkidle'});
   const editor=page.locator('dialog.loadout-panel-side[open]');
   const button=name=>page.getByRole('button',{name,exact:true});
   const tab=name=>editor.getByRole('group',{name:'裝備編輯分頁'}).getByRole('button',{name,exact:true});
   async function onePanel(title){
    await page.getByRole('dialog',{name:title,exact:true}).waitFor();
    assert.equal(await page.locator('dialog[open]').count(),1);assert.equal(await editor.count(),1);
    assert.deepEqual(await editor.getByRole('group',{name:'裝備編輯分頁'}).getByRole('button').allTextContents(),['裝備屬性','卡片配置','綜合屬性']);
    const box=await editor.boundingBox();assert.ok(box);
    assert.ok(Math.abs(box.x+box.width-width)<3&&Math.abs(box.y)<3,'side panel must dock right');
    if(width<500)assert.ok(Math.abs(box.width-width)<3&&Math.abs(box.height-900)<3,'mobile panel fills viewport');
   }
   const close=async()=>{await editor.getByRole('button',{name:'關閉',exact:true}).click();await editor.waitFor({state:'detached'});};
   const marker=async()=>editor.evaluate(el=>{el.dataset.testIdentity='same-panel'});
   const same=async()=>assert.equal(await editor.getAttribute('data-test-identity'),'same-panel');
   const initial=await read(),initialRaw=await raw(),total=await page.locator('.loadout-gear-total strong').innerText();
   // Equipment draft changes are local. Changing tabs cannot commit geometry,
   // card choices, or mix an edited item with the saved socket total.
   await button('選擇主手武器裝備').click();await onePanel('主手武器｜裝備設定');await marker();
   await editor.getByLabel('品質',{exact:true}).selectOption('3');
   await tab('卡片配置').click();await onePanel('主手武器｜裝備設定');await same();
   assert.match(await editor.innerText(),/尚未儲存的裝備變更，卡片配置暫停/);
   assert.equal(await editor.getByRole('group',{name:'插卡孔位'}).count(),0);
   await tab('綜合屬性').click();await same();assert.match(await editor.innerText(),/裝備尚未儲存/);
   assert.ok(await editor.getByRole('heading',{name:'裝備與卡片預估 GS'}).isVisible(),'same-layout draft preview preserved');
   await close();assert.equal(await raw(),initialRaw);assert.equal(await page.locator('.loadout-gear-total strong').innerText(),total);
   await button('選擇主手武器裝備').click();await editor.getByLabel('品質',{exact:true}).selectOption('3');
   await editor.getByRole('button',{name:'儲存裝備',exact:true}).click();await editor.waitFor({state:'detached'});
   let state=await read();assert.equal(state.draft.gearLoadout.main.quality,3);assert.deepEqual(state.draft.selected,initial.draft.selected);assert.deepEqual(state.owned,initial.owned);
   // Gear open -> card configuration -> exact hole -> return/cancel in same dialog.
   await button('選擇披肩裝備').click();await onePanel('披肩｜裝備設定');await marker();
   await tab('卡片配置').click();await onePanel('披肩｜插卡總覽');await same();
   assert.doesNotMatch(await editor.getByRole('region',{name:'本部位卡片總合'}).innerText(),/GS/);
   const holes=editor.getByRole('group',{name:'插卡孔位'});assert.equal(await holes.getByRole('button').count(),3);
   const beforePick=await raw();await holes.getByRole('button',{name:/第 1 孔/}).click();await onePanel('披肩｜第 1 孔換卡');await same();
   const cardLevel=editor.getByLabel('目前插卡合成等級',{exact:true});
   const current=editor.getByRole('region',{name:'目前插卡',exact:true});
   assert.match(await current.locator('.loadout-picker-gs').innerText(),/^\d+ GS$/);
   assert.equal(await current.locator('strong').evaluate(el=>getComputedStyle(el).color),'rgb(224, 198, 147)');
   assert.equal(await current.locator('.loadout-picker-gs').evaluate(el=>getComputedStyle(el).color),'rgb(141, 181, 208)');
   const positive=editor.locator('.loadout-picker-effects .loadout-effect-positive').first();await positive.waitFor();
   assert.equal(await positive.evaluate(el=>getComputedStyle(el).color),'rgb(166, 201, 172)');
   const effects=editor.locator('.loadout-picker-effects');
   assert.equal(await effects.evaluate(el=>getComputedStyle(el).flexWrap),'wrap');
   assert.ok(await effects.locator('.loadout-effect-item').count()>0);
   assert.equal(await positive.evaluate(el=>getComputedStyle(el).whiteSpace),'nowrap');


   async function pickFifth(){await editor.getByRole('button',{name:/傘蜥王卡片/}).first().click();await editor.locator('.loadout-version').filter({hasText:'五周目'}).click();}
   await pickFifth();assert.equal(await raw(),beforePick);
   await editor.getByRole('button',{name:'返回插卡總覽',exact:true}).click();await onePanel('披肩｜插卡總覽');await same();assert.equal(await raw(),beforePick);
   await holes.getByRole('button',{name:/第 1 孔/}).click();assert.equal(await cardLevel.inputValue(),'4678:0:6');
   await pickFifth();await editor.getByRole('button',{name:'確認插卡',exact:true}).click();
   await onePanel('披肩｜插卡總覽');await same();
   state=await read();assert.equal(state.draft.selected['garment:0'],'4678:0:5');assert.deepEqual(state.owned,initial.owned);
   await tab('綜合屬性').click();await same();assert.ok(await editor.getByRole('heading',{name:'裝備與卡片預估 GS'}).isVisible());
   await tab('卡片配置').click();await same();
   // Cancel and accept hole reduction; the suspended card is retained.
   const extra=editor.getByLabel('額外打孔',{exact:true}),beforeExtra=await raw();
   page.once('dialog',d=>d.dismiss());await extra.selectOption('0');assert.equal(await raw(),beforeExtra);
   assert.equal(await holes.getByRole('button').count(),3);
   page.once('dialog',d=>d.accept());await extra.selectOption('0');assert.equal(await holes.getByRole('button').count(),2);
   state=await read();assert.equal(state.draft.extra.garment,0);assert.equal(state.draft.selected['garment:2'],'4678:0:5');assert.deepEqual(state.owned,initial.owned);
   await extra.selectOption('1');assert.equal(await holes.getByRole('button').count(),3);assert.match(await holes.innerText(),/傘蜥王/);
   await close();
   // Direct paper-doll socket, one panel including all tabs.
   const board=page.getByRole('region',{name:'手動配裝',exact:true});
   const diamond=board.getByRole('button',{name:/^披肩 第 1 孔/});assert.equal(await diamond.innerText(),'◆');
   const beforePreview=await raw();await diamond.click();
   const preview=page.getByRole('dialog',{name:'披肩｜第 1 孔卡片資料',exact:true});await preview.waitFor();
   assert.match(await preview.innerText(),/傘蜥王/);assert.match(await preview.innerText(),/版本：五周目/);
   assert.equal(await page.locator('dialog[open]').count(),1);assert.equal(await raw(),beforePreview);
   await preview.getByRole('button',{name:'變更插卡',exact:true}).click();await onePanel('披肩｜第 1 孔換卡');
   await marker();assert.equal(await tab('卡片配置').getAttribute('aria-pressed'),'true');
   await editor.getByRole('button',{name:'拔除卡片',exact:true}).click();await onePanel('披肩｜插卡總覽');await same();
   state=await read();assert.equal(state.draft.selected['garment:0'],undefined);assert.deepEqual(state.owned,initial.owned);
   await close();
   // Explicit saved-layout offhand change preserves the hidden shield card.
   await button('裝備插卡').click();
   const cardPage=page.getByRole('region',{name:'裝備插卡',exact:true});await cardPage.getByRole('button',{name:'副手・盾牌',exact:true}).click();
   await onePanel('副手・盾牌｜插卡總覽');await marker();const off=editor.getByLabel('副手類型',{exact:true});
   const priorOff=await raw();page.once('dialog',d=>d.dismiss());await off.selectOption('weapon');assert.equal(await raw(),priorOff);
   page.once('dialog',d=>d.accept());await off.selectOption('weapon');await same();
   state=await read();assert.equal(state.draft.off,'weapon');assert.equal(state.draft.selected['off:shield:0'],'27298:0:6');
   await off.selectOption('shield');await same();
   state=await read();assert.equal(state.draft.off,'shield');assert.equal(state.draft.selected['off:shield:0'],'27298:0:6');assert.deepEqual(state.owned,initial.owned);
   await close();
   // A direct slot-stage switch that is not saved must not leak to another tab.
   await button('手動配裝').click();
   await button('選擇副手・盾牌裝備').click();await editor.getByLabel('副手類型',{exact:true}).selectOption('weapon');
   await tab('卡片配置').click();assert.match(await editor.innerText(),/卡片配置暫停/);await tab('綜合屬性').click();assert.match(await editor.innerText(),/孔位類型將變更/);assert.equal(await editor.getByRole('heading',{name:'裝備與卡片預估 GS'}).count(),0);await close();
   assert.equal((await read()).draft.off,'shield');assert.deepEqual((await read()).owned,initial.owned);
   assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+2));
   assert.deepEqual(errors,[]);console.log('PASS one unified side editor, explicit save/cancel/hole/card/offhand, no owned mutation '+width+'px');
  }finally{await context.close();}
 }
});
