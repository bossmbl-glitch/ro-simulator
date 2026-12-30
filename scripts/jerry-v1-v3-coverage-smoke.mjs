import assert from 'node:assert/strict';
import {withPreview} from './preview-browser.mjs';
import {openDummyDetails} from './dummy-acceptance-helpers.mjs';
import {EVENT_REFERENCE_IDS,DOCUMENTED_ONLY_IDS} from '../src/effect-v3-coverage-registry.ts';
const ids=[...EVENT_REFERENCE_IDS,...DOCUMENTED_ONLY_IDS];
assert.equal(new Set(ids).size,85);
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
   await openDummyDetails(effects.locator('[data-effect-audit]>summary'));
   await effects.getByRole('button',{name:'查看全部',exact:true}).click();
   assert.match(await effects.innerText(),/84.*獨立事件參考核心基底/s);
   assert.equal(await effects.locator('[data-set-id]').count(),27);
   for(const id of ids){
    await effects.getByLabel('卡片特效搜尋').fill(String(id));
    const card=effects.locator('[data-card-id="'+id+'"]');
    await card.waitFor();
    await openDummyDetails(card.locator('summary').first());
    await openDummyDetails(card.locator('[data-card-advanced]>summary'));
    const panel=card.locator('[data-v3-reference="'+id+'"]');
    assert.equal(await panel.count(),1,'missing reference UI at '+id+' / '+width);
    await openDummyDetails(panel.locator('summary').first());
    assert.ok(await panel.innerText(),'empty panel at '+id);
    assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+2),'overflow at '+id+' / '+width);
   }
   assert.deepEqual(errors,[]);
   console.log('PASS 85 exact card entries / 27 sets / '+width+'px');
  }finally{await context.close();}
 }
});
