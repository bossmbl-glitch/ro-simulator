import assert from 'node:assert/strict';
import {withPreview} from './preview-browser.mjs';

await withPreview({},async(browser,base)=>{
 for(const width of [390,1280]){
  const context=await browser.newContext({viewport:{width,height:900},isMobile:width<500,hasTouch:width<500});
  const page=await context.newPage();page.setDefaultTimeout(15000);
  try{
   await page.goto(base+'?page=cards&detail=card:4318&lap=6',{waitUntil:'networkidle'});
   const inspector=page.locator('.card-inspector');await inspector.waitFor();
   const ranks=inspector.locator('.card-rank-choices button');
   assert.deepEqual(await ranks.allTextContents(),['原卡','改¹','改²','改³','改⁴','改⁵']);
   assert.equal(await ranks.last().getAttribute('aria-pressed'),'true');
   assert.equal(await inspector.locator('.card-plus-choices button').count(),5);
   const gs=inspector.locator('.card-class-bars button');
   assert.deepEqual(await gs.locator(':scope > span:first-child').allTextContents(),['近戰 GS','遠程 GS','魔法 GS']);
   const bounds=await gs.evaluateAll(rows=>rows.map(el=>{const r=el.getBoundingClientRect();return {x:r.x,y:r.y,width:r.width,height:r.height}}));
   assert.ok(bounds.every(b=>Math.abs(b.y-bounds[0].y)<=1&&b.width>=60&&b.height>=36));
   assert.ok(bounds[0].x<bounds[1].x&&bounds[1].x<bounds[2].x);
   await gs.nth(1).click();assert.equal(await gs.nth(1).getAttribute('aria-pressed'),'true');
   await ranks.nth(1).click();assert.equal(await ranks.nth(1).getAttribute('aria-pressed'),'true');
   assert.equal(new URL(page.url()).searchParams.get('lap'),'2');
   await inspector.locator('.card-plus-choices button').first().click();assert.equal(new URL(page.url()).searchParams.get('plus'),'1');
   assert.ok(await inspector.locator('.card-special-ability').isVisible());
   assert.ok(await inspector.locator('table.card-upgrade-table').isVisible());
   const price=inspector.locator('details').filter({has:page.locator('summary',{hasText:/^卡片價格$/})}).first();
   assert.equal(await price.getAttribute('open'),null);
   await price.locator('summary').click();assert.equal(await price.locator('.card-trade-price').isVisible(),true);
   assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+2));
   console.log('PASS HANS-like card detail '+width+'px');
  }finally{await context.close()}
 }
});
