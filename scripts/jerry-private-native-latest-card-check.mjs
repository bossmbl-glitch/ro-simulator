import assert from 'node:assert/strict';
import {withPreview} from './preview-browser.mjs';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
const index=JSON.parse(readFileSync('public/data/game-releases/index.json'));
const snapshot=index.snapshots.find(s=>s.version==='0.38.0');
const mechanics=JSON.parse(gunzipSync(readFileSync('public/data/game-releases/'+snapshot.packs.mechanics.file)));
const exactText=(id,rank)=>(mechanics['src/data/hans-card-sets.json'].special[id]??mechanics['src/data/hans-mvp-descriptions.json'].descriptions[id])[rank-1];
await withPreview({},async(browser,base)=>{
 for(const width of [390,1280]){
  const context=await browser.newContext({viewport:{width,height:900},isMobile:width<500,hasTouch:width<500});
  const page=await context.newPage(),errors=[];page.on('pageerror',e=>errors.push(e.message));
  try{
   const detail=width<1024?page.getByRole('dialog',{name:'詳細資訊'}):page.getByRole('complementary',{name:'卡片詳情'});
   for(const [id,rank,lap,plus,trigger] of [[4023,1,1,0,'定時'],[4023,11,6,4,'定時'],[4697,6,6,0,'常駐'],[4705,6,6,0,'受擊'],[4147,12,6,5,'暴擊']]){
    await page.goto(base+'?page=cards&detail=card:'+id+'&lap='+lap+'&plus='+plus+'&gsjob=swordsman',{waitUntil:'domcontentloaded'});
    const ability=detail.getByLabel('特殊能力與觸發條件');await ability.waitFor();
    assert.equal(await ability.locator('.card-ability-text').innerText(),exactText(id,rank));assert.ok((await ability.innerText()).includes(trigger));
    assert.equal(await detail.locator('.card-rank-evidence').count(),0);
    assert.ok(!(await detail.locator('.lap-meta').innerText()).includes('卡片 ID'));
    assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+2),'horizontal overflow '+width);
   }
   await page.goto(base+'?page=cards&detail=card:4968&lap=6&gsjob=swordsman&hc=1',{waitUntil:'domcontentloaded'});
   const gs=detail.locator('.card-gs-title strong');await gs.waitFor();assert.match(await gs.innerText(),/644 GS/);
   assert.match(await detail.locator('.bonus-list').innerText(),/閃避 \+108.68%/);
   await page.goto(base+'?page=cards&q=狼群&attr=special',{waitUntil:'domcontentloaded'});
   await page.locator('[data-card-row^="4023:"]').first().waitFor();
   assert.deepEqual(errors,[]);console.log('PASS native latest card UI',width);
  }finally{await context.close()}
 }
});
