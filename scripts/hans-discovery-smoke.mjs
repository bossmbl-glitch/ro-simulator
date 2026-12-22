import {withPreview} from './preview-browser.mjs';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {cardSets} from '../src/card-abilities.ts';

const {cards}=JSON.parse(readFileSync(new URL('../public/data/catalog.json',import.meta.url),'utf8'));
await withPreview({live:process.env.WIKI_SMOKE_URL},async (browser,base)=>{
 for(const width of [320,390,1280]){
  const ctx=await browser.newContext({viewport:{width,height:844},isMobile:width<500,hasTouch:width<500});
  try{
   const page=await ctx.newPage(),errors=[];
   page.setDefaultTimeout(15000);
   page.on('pageerror',e=>errors.push(e.message));
   for(const route of ['items','cards']){
    await page.goto(base+'?page='+route,{waitUntil:'domcontentloaded'});
    await page.getByRole('link',{name:'尋寶率與掉落',exact:true}).click();
    const section=page.locator('#discovery');
    await section.waitFor({state:'visible'});
    assert.match(await section.innerText(),/300%[\s\S]*303%[\s\S]*305%/);
    assert.match(await section.innerText(),/5\.01%/);
    assert.equal(await section.locator('details[open]').count(),0);
    await section.getByRole('button',{name:'全 2000%',exact:true}).click();
    assert.match(await section.locator('.discovery-boss-results').innerText(),/7\.50%/);
    await section.getByLabel('敵人 HP（%）').fill('300');
    await section.getByLabel('刷關等級（Lv）').fill('11');
    await section.getByLabel('刷關等級（Lv）').blur();
    assert.match(await section.locator('.discovery-boss-results').innerText(),/6\.00%/);
    await section.getByLabel('敵人 HP（%）').fill('990');
    await section.getByLabel('敵方速度（%）').fill('670');
    await section.getByLabel('刷關等級（Lv）').fill('10');
    await section.getByLabel('刷關等級（Lv）').blur();
    assert.match(await section.locator('.discovery-boss-results').innerText(),/6\.003%/);
    await section.getByLabel('尋寶率總計（%）').fill('300');
    assert.match(await section.innerText(),/7\.48%/);
    await section.getByLabel('最低品質').selectOption('4');
    assert.match(await section.innerText(),/100\.00%/);
    await section.getByText('卡片與寵物蛋的掉落率',{exact:true}).click();
    assert.match(await section.innerText(),/7\.5%/);
    assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),'overflow '+width);
    await page.getByRole('button',{name:'急速與冷卻',exact:true}).click();
    assert.equal(await section.isVisible(),false);
    assert.equal(await page.locator('#timing').isVisible(),true);
   }
   await page.goto(base+'?page=combat#abilities');
   // 舊連結 #card-sets 轉成卡片套裝分頁，且不保留 hash。
   await page.goto(base+'?page=cards#card-sets',{waitUntil:'domcontentloaded'});
   await page.locator('.card-workbench-list #card-sets').waitFor();
   await page.waitForURL(url=>url.searchParams.get('mode')==='sets'&&!url.hash);
   await page.goto(base+'?page=combat#abilities');
   await page.getByRole('link',{name:'看卡片套裝',exact:true}).click();
   await page.waitForURL(url=>url.searchParams.get('page')==='cards'&&url.searchParams.get('mode')==='sets');
   const sets=page.locator('.card-workbench-list #card-sets');
   await sets.getByRole('heading',{name:/^多卡套裝/}).waitFor();
   await sets.getByRole('heading',{name:/^王卡套裝/}).waitFor();
   assert.equal(await sets.locator('.card-set-entry').count(),27,'27 card sets');
   const combo=cardSets[1];
   const partner=cards.find(card=>card.id===combo.partner);
   const entry=sets.locator('.card-set-entry').filter({has:page.getByRole('heading',{name:combo.name,exact:true})});
   await entry.getByRole('button',{name:new RegExp(partner.name)}).click();
   const detail=width>=1024?page.locator('.card-workbench-detail .card-inspector'):page.getByRole('dialog',{name:'詳細資訊',exact:true}).locator('.card-inspector');
   assert.equal(await detail.getByRole('heading',{name:partner.name,exact:true}).innerText(),partner.name);
   assert.deepEqual(errors,[]);
   console.log('PASS '+width+'px: both links, calculator, FAQ, existing tab and card-set deep link');
  }finally{await ctx.close();}
 }
});
