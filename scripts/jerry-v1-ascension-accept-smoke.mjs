import assert from 'node:assert/strict';
import {withPreview} from './preview-browser.mjs';
import {formatPrice} from '../src/format-price.ts';

const regularCards=[1,5,20,60,120,240],regularFees=[0,1500000,8500000,29000000,62500000,130500000];
const hiddenCards=[1,3,9,27,81,243],hiddenFees=[0,1500000,7000000,24500000,78000000,239500000];
await withPreview({},async(browser,base)=>{
 for(const width of [390,1280]){
  const context=await browser.newContext({viewport:{width,height:900},isMobile:width<500,hasTouch:width<500});
  const page=await context.newPage(),errors=[];page.on('pageerror',e=>errors.push(e.message));page.setDefaultTimeout(20000);
  try{
   for(const [id,counts,fees,max] of [[6004534,regularCards,regularFees,5],[6004984,regularCards,regularFees,3],[4318,hiddenCards,hiddenFees,5]]){
    await page.goto(base+'?page=cards&detail=card:'+id+'&rm=0',{waitUntil:'networkidle'});
    const inspector=page.locator('.card-inspector');
    const table=inspector.locator('table.card-upgrade-table');
    await table.waitFor();assert.equal(await table.locator('tbody tr').count(),6);
    for(let level=1;level<=5;level++){
     const row=table.locator('tbody tr').nth(level),cells=await row.locator('td').allTextContents();
     assert.equal(cells[2],String(counts[level]),'exact cumulative materials '+id+' '+level);
     assert.equal(cells[3],formatPrice(fees[level]),'exact cumulative fee '+id+' '+level);
     if(level>max){
      assert.match(cells[0],/僅材料試算/);assert.equal(cells[1],'—');assert.equal(await row.getByRole('button').count(),0);
     }else assert.ok(await row.getByRole('button').count());
    }
    if(id===4318)assert.match(await inspector.locator('.hero-info').innerText(),/隱藏王/);
    else assert.match(await table.locator('thead').innerText(),/普通副本 張數/);
    assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+2));
   }
   await page.goto(base+'?page=cards&detail=card:30004534&rm=6',{waitUntil:'networkidle'});
   const inspector=page.locator('.card-inspector');
   await inspector.waitFor();
   const difficultyTable=inspector.locator('table.card-upgrade-table');
   // Retain the existing HANS higher-difficulty effect preview, but do not
   // add Jerry ordinary-raid recipes/costs or imply an actual GS value.
   assert.deepEqual(await difficultyTable.locator('thead th').allTextContents(),['等級','效果','GS']);
   for(const row of await difficultyTable.locator('tbody tr').all()){
    const index=await row.locator('th').innerText();
    if(index.startsWith('＋'))assert.equal(await row.locator('td').nth(1).innerText(),'—');
   }
   await inspector.getByText('副本難度升階',{exact:true}).click();
   assert.match(await inspector.getByRole('region',{name:'難度卡合成'}).innerText(),/首領卡 3/);
   assert.deepEqual(errors,[]);
   console.log('PASS Jerry ascension acceptance '+width+'px: ordinary raid material-only levels, cumulative fees, explicit intruder and separate difficulty');
  }finally{await context.close();}
 }
});
