import assert from 'node:assert/strict';
import {withPreview} from './preview-browser.mjs';
import {openDummyDetails} from './dummy-acceptance-helpers.mjs';
import {setCoverage} from '../src/dummy-card-coverage.ts';
const sets=setCoverage([],1_000_000);
await withPreview({args:['--no-sandbox']},async(browser,base)=>{
 for(const width of [390,1280]){
  const context=await browser.newContext({viewport:{width,height:900}}),page=await context.newPage();page.setDefaultTimeout(20000);
  const errors=[];page.on('pageerror',e=>errors.push(e.message));
  const key='ro-simulator:card-loadout:v1';
  try{
   await page.goto(new URL('?page=card-loadout&dummy=1',base).href,{waitUntil:'networkidle'});
   await page.waitForFunction(k=>!!localStorage.getItem(k),key);
   const saved=await page.evaluate(k=>localStorage.getItem(k),key);
   const dummy=page.getByRole('region',{name:'傷害木樁',exact:true});await dummy.waitFor();
   await dummy.getByRole('tab',{name:'卡片特效',exact:true}).click();
   const effects=dummy.getByRole('region',{name:'完整卡片及套裝特效圖鑑',exact:true});await effects.waitFor();
   const search=effects.getByLabel('卡片特效搜尋'),filter=effects.getByLabel('模型涵蓋篩選');
   assert.equal(await effects.locator('[data-stat-only-set-member]').count(),0,'default special-only list unchanged');
   await openDummyDetails(effects.locator('[data-effect-audit]>summary'));
   assert.match(await effects.locator('[data-auto-catalog-summary]').innerText(),/部分自動參考 24.*既有共用 V2 39.*須明示事件 60.*數值待證 1/);
   const setFilter=effects.getByRole('combobox',{name:'套裝門檻篩選',exact:true});
   const representativeIds=new Set([sets[0].id,sets.find(set=>set.kind==='pair').id]);
   for(const set of sets){
    const id=set.members[0],representative=representativeIds.has(set.id);
    await effects.getByRole('button',{name:'查看全部',exact:true}).click();await search.fill(String(id));
    const card=effects.locator('[data-card-id="'+id+'"]');await card.waitFor();
    if(!await card.evaluate(e=>e.open))await openDummyDetails(card.locator('summary').first());
    const links=card.locator('[data-card-set-links]');await links.waitFor();
    if(['S9','S10','S12','S13','S14','S15'].includes(set.id))assert.equal(await card.getAttribute('data-stat-only-set-member'),'true');
    if(representative){
     // Exercise the filtered-out destination restoration for both the group and
     // pair forms. All 27 links below still require the real card→set→card path.
     await effects.getByRole('button',{name:'套裝特效',exact:true}).click();
     await setFilter.selectOption('met');
     await effects.getByRole('button',{name:'單卡特效',exact:true}).click();
    }
    await links.locator('[data-open-set="'+set.id+'"]').click();
    const target=effects.locator('[data-set-id="'+set.id+'"]');await target.waitFor();
    await page.waitForFunction(id=>document.activeElement?.parentElement?.dataset.setId===id&&document.activeElement.parentElement.open,set.id);
    assert.equal(await setFilter.inputValue(),'all');
    assert.equal(await target.locator('[data-open-member]').count(),set.members.length);
    assert.match(await target.innerText(),/圖鑑門檻/);
    const reference=target.getByText('套裝條件與參考計算',{exact:true});
    if(representative){
     await openDummyDetails(target.locator('[data-set-advanced]>summary'));
     if(!await reference.evaluate(e=>e.parentElement.open))await openDummyDetails(reference);
     assert.match(await reference.locator('..').innerText(),/未證實 Jerry 實戰一致/);
    }else{
     // Source text must exist for every set. The dedicated set-auto smoke
     // independently opens and exercises the full disclosure for all 27 sets.
     assert.match(await reference.locator('..').textContent(),/未證實 Jerry 實戰一致/);
    }
    // Member button goes back to exact card identity and focus.
    await target.locator('[data-open-member="'+id+'"]').click();
    await page.waitForFunction(id=>document.activeElement?.parentElement?.dataset.cardId===String(id)&&document.activeElement.parentElement.open,id);
    assert.equal(await search.inputValue(),String(id));
    assert.equal(await filter.inputValue(),'set-member');
    assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+2),'overflow '+set.id);
    // The set tab is now hidden; close its details as fixture cleanup only.
    // Do not click through two extra tabs merely to close a hidden panel.
    await target.evaluate(e=>{e.open=false;});
   }
   // A direct set-name search finds stat-only membership without classifying it as a special effect.
   await filter.selectOption('all');await search.fill('龜甲陣');
   assert.equal(await effects.locator('[data-choice-stat-only=true]').count(),4);
   await filter.selectOption('auto:automatic-partial');assert.equal(await effects.locator('[data-stat-only-set-member]').count(),0);
   assert.equal(await page.evaluate(k=>localStorage.getItem(k),key),saved);
   assert.deepEqual(errors,[]);
   console.log('PASS 27 exact set round-trip links and stat-only members '+width+'px');
  }finally{await context.close();}
 }
});
