import assert from 'node:assert/strict';
import {withPreview} from './preview-browser.mjs';
import {openDummyDetails} from './dummy-acceptance-helpers.mjs';
import {V2_COVERAGE_LIMITATIONS} from '../src/effect-v2-coverage-limitations.ts';
const ids=Object.values(V2_COVERAGE_LIMITATIONS).map(x=>x.id);
assert.equal(new Set(ids).size,39);
await withPreview({},async(browser,base)=>{
 for(const width of [390,1280]){
  const context=await browser.newContext({viewport:{width,height:900}}),page=await context.newPage();page.setDefaultTimeout(15000);
  const errors=[];page.on('pageerror',e=>errors.push(e.message));
  try{
   await page.goto(new URL('?page=card-loadout&dummy=1',base).href,{waitUntil:'networkidle'});
   const dummy=page.getByRole('region',{name:'傷害木樁',exact:true});await dummy.waitFor();
   await dummy.getByRole('tab',{name:'卡片特效',exact:true}).click();
   const effects=dummy.getByRole('region',{name:'完整卡片及套裝特效圖鑑',exact:true});
   await effects.waitFor();
   await effects.getByRole('button',{name:'查看全部',exact:true}).click();
   for(const id of ids){
    await effects.getByLabel('卡片特效搜尋').fill(String(id));
    const card=effects.locator('[data-card-id="'+id+'"]');
    await card.waitFor();
    await openDummyDetails(card.locator('summary').first());
    await openDummyDetails(card.locator('[data-card-advanced]>summary'));
    const panel=card.locator('[data-v2-coverage-evidence="'+id+'"]');
    assert.equal(await panel.count(),1,'missing V2 evidence '+id+' / '+width);
    await openDummyDetails(panel.locator('summary').first());
    assert.match(await panel.innerText(),/目前：.*尚待核對：.*需要的遊戲輸入：.*特效依現有圖鑑試算，待遊戲實測確認。/s);
    assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+2),'overflow at '+id+' / '+width);
   }
   assert.deepEqual(errors,[]);
   console.log('PASS 39 V2 model evidence entries / '+width+'px');
  }finally{await context.close();}
 }
});
