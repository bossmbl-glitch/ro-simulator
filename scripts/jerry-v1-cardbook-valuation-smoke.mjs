import assert from 'node:assert/strict';
import {withPreview} from './preview-browser.mjs';
import {createManualInventory} from '../src/manual-inventory.ts';
import {observedCardPrice} from '../src/card-trade-prices.ts';
const counts={'4678:0:6':2,'4430:0:6':2,'4396:0:6':10,'4678:0:5':5};
const journal=createManualInventory(counts);
const average=observedCardPrice('4430:0:6'),listing=observedCardPrice('4396:0:6');
assert.equal(average?.kind,'average');assert.equal(listing?.kind,'listing');assert.equal(listing.quantity,8);
assert.equal(observedCardPrice('4678:0:5'),undefined);
const expected=(Math.round(average.value*10)*2+Math.round(listing.value*10)*8+100*2)/10;
await withPreview({},async(browser,base)=>{
 for(const width of [390,1280]){
  const context=await browser.newContext({viewport:{width,height:900}}),page=await context.newPage();page.setDefaultTimeout(15000);
  const errors=[];page.on('pageerror',e=>errors.push(e.message));
  try{
   const key='ro-simulator:card-loadout:v1';
   await page.goto(new URL('?page=card-loadout',base).href,{waitUntil:'networkidle'});await page.locator('.simulation-profiles').waitFor();
   await page.evaluate(({key,journal})=>{const data=JSON.parse(localStorage.getItem(key));data.owned=journal.state.bag;data.inventoryJournal=journal;
    data.cardPrices={'4678:0:6':10};data.draft.selected={'garment:0':'4678:0:6'};localStorage.setItem(key,JSON.stringify(data));},{key,journal});
   await page.reload({waitUntil:'networkidle'});
   await page.getByRole('button',{name:'我的庫存',exact:true}).click();
   const before=await page.evaluate(key=>JSON.parse(localStorage.getItem(key)),key);
   const section=page.locator('.cardbook-valuation');
   assert.equal(await section.locator('[data-cardbook-value]').count(),0);
   await section.locator('summary').first().click();
   const region=section.getByRole('region',{name:'卡冊參考估值',exact:true});
   const total=region.getByLabel('卡冊估值總計',{exact:true});
   assert.equal(Number(await total.locator('[data-cardbook-value]').getAttribute('data-cardbook-value')),expected);
   assert.match(await total.innerText(),/12／19 張/);assert.match(await total.innerText(),/7 張/);
   const listingRow=region.locator('[data-valuation-key="4396:0:6"]');
   await listingRow.locator('summary').click();assert.match(await listingRow.innerText(),/涵蓋 8 張，未涵蓋 2 張/);
   const manual=region.locator('[data-valuation-key="4678:0:6"]');
   await manual.locator('summary').click();assert.match(await manual.innerText(),/自填成交均價.*10 點／張/);
   await region.getByRole('checkbox',{name:'只看未涵蓋張數',exact:true}).check();
   assert.equal(await region.locator('[data-valuation-key]').count(),2);
   assert.equal(await region.locator('[data-valuation-key="4678:0:5"]').count(),1);
   assert.equal(Number(await total.locator('[data-cardbook-value]').getAttribute('data-cardbook-value')),expected);
   assert.deepEqual(await page.evaluate(key=>JSON.parse(localStorage.getItem(key)),key),before);
   assert.deepEqual(errors,[]);assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+2));
   console.log('PASS cardbook valuation '+width+'px: exact prices, finite listing, unknown, simulated copies excluded, total unchanged by filter');
  }finally{await context.close();}
 }
});
