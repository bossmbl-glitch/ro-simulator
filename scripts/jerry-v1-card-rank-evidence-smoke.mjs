import assert from 'node:assert/strict';
import {withPreview} from './preview-browser.mjs';
await withPreview({},async(browser,base)=>{
 for(const width of [390,1280]){
  const context=await browser.newContext({viewport:{width,height:900},isMobile:width<500,hasTouch:width<500});
  const page=await context.newPage(),errors=[];page.on('pageerror',e=>errors.push(e.message));
  try{
   const detail=width<1024?page.getByRole('dialog',{name:'詳細資訊'}):page.getByRole('complementary',{name:'卡片詳情'});
   for(const [id,floor,cls,score] of [[4687,'無獨立王卡保底','c5_mini',631],[4688,'無獨立王卡保底','c5_mini',588],[27298,'654 GS','bd1_mini',810],[27304,'654 GS','bd1_mini',794]]){
    await page.goto(base+'?page=cards&detail=card:'+id+'&lap=6&plus=5&gsjob=swordsman',{waitUntil:'domcontentloaded'});
    await detail.locator('.card-gs-title strong').waitFor();
    const evidence=detail.locator('.card-rank-evidence');await evidence.locator('summary').waitFor();
    const gsBefore=await detail.locator('.card-gs-title strong').innerText();
    assert.match(gsBefore,new RegExp(String(score)+' GS'));
    assert.equal(await evidence.getAttribute('open'),null);
    await evidence.locator('summary').click();
    const text=await evidence.innerText();
    assert.match(text,/登錄怪物分類\s*一般/);assert.match(text,/圖鑑分類／合成分級\s*小王／小王/);
    assert.ok(text.includes(floor));assert.ok(text.includes(cls));assert.match(text,/240 張改⁵／130,500,000 點/);
    assert.match(text,/歷史費率 ×0\.2（待核） 不套用/);
    assert.equal(await detail.locator('.card-gs-title strong').innerText(),gsBefore);
    assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+2),'horizontal overflow '+width);
   }
   await page.goto(base+'?page=cards&detail=card:4430&lap=6&plus=5',{waitUntil:'domcontentloaded'});
   await detail.locator('.card-gs-title strong').waitFor();assert.equal(await detail.locator('.card-rank-evidence').count(),0);
   assert.deepEqual(errors,[]);console.log('PASS exact rank evidence',width);
  }finally{await context.close()}
 }
});
