import assert from 'node:assert/strict';
import {withPreview} from './preview-browser.mjs';
await withPreview({},async(browser,base)=>{
 for(const width of [390,1280]){
  const context=await browser.newContext({viewport:{width,height:900}}),page=await context.newPage();page.setDefaultTimeout(15000);
  const errors=[];page.on('pageerror',e=>errors.push(e.message));
  try{
   await page.goto(new URL('?page=card-loadout',base).href,{waitUntil:'networkidle'});await page.locator('.simulation-profiles').waitFor();
   const original=await page.evaluate(()=>localStorage.getItem('ro-simulator:card-loadout:v1'));
   await page.getByRole('link',{name:'私人更新管理',exact:true}).click();await page.getByRole('heading',{name:'私人更新管理',exact:true}).waitFor();
   assert.equal(await page.getByRole('navigation',{name:'主要分類',exact:true}).getByRole('button').count(),6);
   const candidate={id:'synthetic:local-smoke',channel:'history',baseVersionId:'jerry:legacy-baseline-d744708',evidence:{reference:'synthetic smoke only',sourceVersion:'fixture',confidence:'unverified',scope:'not game data'},entries:{'synthetic-only':{status:'unknown',reason:'no game evidence',evidence:{reference:'synthetic smoke only',sourceVersion:'fixture',confidence:'unverified',scope:'not game data'}}}};
   await page.getByLabel('候選規則JSON').fill(JSON.stringify(candidate));await page.getByRole('button',{name:'預覽候選',exact:true}).click();
   assert.match(await page.locator('.private-updates').innerText(),/no game evidence/);
   assert.match(await page.locator('.private-updates').innerText(),/裝備比較／難度顯示：已追蹤的相依未變/,'unrelated rule must not invalidate gear');
   assert.equal(await page.evaluate(()=>localStorage.getItem('ro-simulator:private-updates:v1')),null);
   await page.getByRole('button',{name:'取消候選',exact:true}).click();
   await page.getByRole('button',{name:'預覽候選',exact:true}).click();await page.getByRole('button',{name:'確認保存候選快照',exact:true}).click();
   assert.equal(await page.evaluate(()=>localStorage.getItem('ro-simulator:card-loadout:v1')),original);
   await page.reload({waitUntil:'networkidle'});assert.ok(await page.getByLabel('管理B版本').locator('option').filter({hasText:candidate.id}).count());
   await page.getByLabel('候選規則JSON').fill(JSON.stringify(candidate));await page.getByRole('button',{name:'預覽候選',exact:true}).click();
   assert.match(await page.locator('.private-updates').innerText(),/版本ID已存在/);
   assert.equal(await page.evaluate(()=>JSON.parse(localStorage.getItem('ro-simulator:private-updates:v1')).snapshots.length),1);
   assert.deepEqual(errors,[]);assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+2));console.log('PASS management '+width+'px: local candidate, cancellation, immutable history, unchanged loadout');
  }finally{await context.close();}
 }
});
