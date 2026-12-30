import assert from 'node:assert/strict';
import {withPreview} from './preview-browser.mjs';
import {openDummyDetails,openV2Fields} from './dummy-acceptance-helpers.mjs';

const RGB={paper:'rgb(36, 50, 63)',raised:'rgb(45, 61, 75)',field:'rgb(29, 45, 57)',hover:'rgb(48, 68, 81)',value:'rgb(159, 211, 245)',selected:'rgb(53, 76, 93)',text:'rgb(197, 203, 208)',gold:'rgb(224, 198, 147)',green:'rgb(166, 201, 172)',red:'rgb(237, 171, 166)'};
function luminance(rgb){
 const values=rgb.match(/\d+/g)?.slice(0,3).map(x=>Number(x)/255);
 assert.equal(values?.length,3,'numeric RGB color required: '+rgb);
 const linear=values.map(x=>x<=.04045?x/12.92:((x+.055)/1.055)**2.4);
 return linear[0]*.2126+linear[1]*.7152+linear[2]*.0722;
}
function contrast(a,b){const x=luminance(a),y=luminance(b);return (Math.max(x,y)+.05)/(Math.min(x,y)+.05);}
await withPreview({args:['--no-sandbox']},async(browser,base)=>{
 for(const width of [390,1280]){
  const context=await browser.newContext({viewport:{width,height:900},hasTouch:width<500}),page=await context.newPage();page.setDefaultTimeout(20000);
  const errors=[];page.on('pageerror',e=>errors.push(e.message));
  const go=route=>page.goto(new URL(route,base).href,{waitUntil:'networkidle'});
  const css=(loc,prop)=>loc.evaluate((el,prop)=>getComputedStyle(el).getPropertyValue(prop),prop);
  async function readable(loc){
   const {fg,bg}=await loc.evaluate(el=>{
    const fg=getComputedStyle(el).color;let x=el,bg='';
    while(x){bg=getComputedStyle(x).backgroundColor;if(bg!=='rgba(0, 0, 0, 0)'&&bg!=='transparent')break;x=x.parentElement;}
    return {fg,bg};
   });
   assert.ok(contrast(fg,bg)>=4.5,`contrast below 4.5: ${fg}/${bg} at ${width}`);
  }
  try{
   await go('?page=stages&ch=60');
   const pill=page.locator('.boundless-note-pill[data-stage="bd1_lava_b"]');await pill.waitFor();
   assert.equal(await css(pill,'color'),RGB.gold);await readable(pill);
   await pill.click();const stage=page.locator('.boundless-stage-ele[data-stage="bd1_lava_b"]');await stage.waitFor();
   for(const [selector,fg,bg] of [['.ele-pill[data-kind="best"]',RGB.green,'rgb(50, 69, 61)'],['.ele-pill[data-kind="avoid"]',RGB.red,'rgb(73, 55, 58)'],['.ele-note-details',RGB.gold,'rgb(70, 62, 47)']]){
    const item=stage.locator(selector).first();await item.waitFor();assert.equal(await css(item,'color'),fg);assert.equal(await css(item,'background-color'),bg);await readable(item);
   }
   const top=page.getByRole('navigation',{name:'網站工具'}).getByRole('link',{name:'私人更新管理',exact:true});
   const footer=page.getByRole('navigation',{name:'相關資訊'}).getByRole('link',{name:'私人更新管理',exact:true});
   assert.equal(await top.getAttribute('href'),'?page=private-updates');assert.equal(await footer.getAttribute('href'),'?page=private-updates');
   await footer.click();await page.getByRole('heading',{name:'私人更新管理',exact:true}).waitFor();
   await go('?page=card-loadout');
   const key='ro-simulator:card-loadout:v1';await page.waitForFunction(k=>!!localStorage.getItem(k),key);
   const plan=page.getByRole('region',{name:'完整配裝方案'});
   const active=plan.locator('button[aria-pressed=true]');await active.waitFor();assert.equal(await active.innerText(),'方案 1');
   assert.deepEqual(await plan.getByRole('group',{name:'配裝方案'}).getByRole('button').allTextContents(),['方案 1','方案 2','方案 3','方案 4']);
   assert.equal(await plan.locator('.loadout-scheme-active').count(),0);
   assert.notEqual(await css(active,'background-color'),await css(plan.getByRole('button',{name:'武器方案 2',exact:true}),'background-color'));
   await plan.getByRole('button',{name:'武器方案 2',exact:true}).click();assert.equal(await active.innerText(),'方案 2');assert.equal(await active.getAttribute('aria-label'),'武器方案 2');
   await plan.getByRole('button',{name:'武器方案 1',exact:true}).click();assert.equal(await active.getAttribute('aria-label'),'武器方案 1');
   await page.getByRole('button',{name:'天賦樹',exact:true}).click();
   const tree=page.getByRole('region',{name:'配裝天賦樹',exact:true});
   const toggle=tree.getByRole('button',{name:/職業選擇/});await toggle.waitFor();assert.equal(await toggle.getAttribute('aria-expanded'),'false');
   assert.equal(await tree.locator('.tg-jobs-grid').count(),0);await toggle.click();assert.equal(await tree.locator('.tg-jobs-grid').count(),1);await toggle.click();
   assert.equal(await tree.getByRole('navigation',{name:'三階轉職配點'}).locator('.tg-career-stage').count(),3);
   await page.getByRole('button',{name:'裝備插卡',exact:true}).click();
   const cardPage=page.getByRole('region',{name:'裝備插卡',exact:true});
   for(const part of ['main','off']){
    const row=cardPage.locator('.loadout-part[data-part="'+part+'"]');
    assert.equal((await row.locator('.loadout-holes').evaluate(el=>getComputedStyle(el).gridTemplateColumns.split(' ').length)),4);
    assert.ok(await row.locator('.loadout-hole').count()<=8);
    assert.equal(await row.locator(':scope > small').count(),0);
   }

   await cardPage.getByRole('button',{name:'披肩',exact:true}).click();
   const overview=page.getByRole('dialog',{name:'披肩｜插卡總覽',exact:true});await overview.waitFor();
   const stat=overview.getByRole('region',{name:'本部位卡片總合'});
   assert.doesNotMatch(await stat.innerText(),/GS/);
   await overview.getByRole('button',{name:'關閉',exact:true}).click();
   await page.getByRole('button',{name:'手動配裝',exact:true}).click();
   assert.match(await page.locator('.loadout-gear-total').innerText(),/預估總 GS/);
   await go('?page=talents');const independent=page.getByRole('button',{name:/職業選擇/});await independent.waitFor();
   assert.equal(await independent.getAttribute('aria-expanded'),width>750?'true':'false','independent profession page unchanged');
   await go('?page=card-loadout&dummy=1');await page.waitForFunction(k=>!!localStorage.getItem(k),key);
   await page.evaluate(k=>{const d=JSON.parse(localStorage.getItem(k));d.draft.job='guillotine_cross';d.draft.selected={'accessory-left:0':'4238:0:6','armor:0':'4363:0:6'};localStorage.setItem(k,JSON.stringify(d));},key);
   await page.reload({waitUntil:'networkidle'});const dummy=page.getByRole('region',{name:'傷害木樁',exact:true});await dummy.waitFor();
   const head=dummy.locator('.dummy-header');assert.equal(await css(head,'background-color'),RGB.raised);
   for(const scene of await dummy.locator('.dummy-scene-card').all())assert.equal(await css(scene,'background-color'),RGB.paper);
   const selectedTab=dummy.getByRole('tab',{name:'傷害戰報'}),inactive=dummy.getByRole('tab',{name:'卡片特效'});
   assert.equal(await css(selectedTab,'background-color'),RGB.selected);await readable(selectedTab);
   if(width>=1024){await inactive.hover();assert.equal(await css(inactive,'background-color'),RGB.hover);await readable(inactive);await selectedTab.hover();assert.equal(await css(selectedTab,'background-color'),RGB.selected);}
   await page.keyboard.press('Tab');await inactive.focus();assert.equal(await css(inactive,'outline-color'),RGB.gold);assert.equal(await css(inactive,'outline-style'),'solid');
   assert.deepEqual(await dummy.getByRole('tab').allTextContents(),['傷害戰報','卡片特效','試用卡片']);
   for(const [label,value] of [['測試時間（秒）','5'],['每波命中間隔（秒）','1'],['目標總數','3'],['每波命中幾隻','1'],['實測單次暴擊（選填）','100']])await dummy.getByLabel(label,{exact:true}).fill(value);
   const preview=dummy.getByRole('region',{name:'v2 唯讀試算',exact:true});await preview.waitFor();await openV2Fields(preview);
   for(const [label,value] of [['角色固定血量 %','100'],['主目標固定血量 %','100'],['角色最大 HP','500'],['裝備與卡片原始迴避 %','0'],['受擊間隔（秒）','0'],['每次受到的傷害','0']])await preview.getByRole('spinbutton',{name:label,exact:true}).fill(value);
   await preview.getByRole('checkbox',{name:'確認本次試算條件'}).check();
   const raw=await page.evaluate(k=>localStorage.getItem(k),key);
   await preview.getByRole('button',{name:'重新試算傷害',exact:true}).click();
   const report=preview.getByRole('region',{name:'完整模型戰報',exact:true});
   const banner=report.locator('.dummy-dps-banner.dummy-dps-compact>div').first();await banner.waitFor();
   // RC22 intentionally removes the large metric cards. The compact inline
   // values have a transparent parent; readable() verifies their effective
   // opaque ancestor rather than insisting on a removed card background.
   assert.equal(await css(banner,'background-color'),'rgba(0, 0, 0, 0)');assert.equal(await css(banner.locator('b').first(),'color'),RGB.value);await readable(banner.locator('b').first());
   const th=report.locator('thead th').first();assert.equal(await css(th,'background-color'),RGB.raised);await readable(th);
   const omitted=report.getByRole('region',{name:'未建模特效'});await omitted.waitFor();assert.equal(await css(omitted,'background-color'),'rgb(59, 57, 48)');await readable(omitted.locator('h4'));
   const damage=await report.locator('.dummy-dps-banner').innerText();
   await inactive.click();const effects=dummy.getByRole('region',{name:'完整卡片及套裝特效圖鑑'});
   await effects.getByLabel('卡片特效搜尋').fill('4238');const entry=effects.locator('[data-card-id="4238"]');await entry.waitFor();
   assert.equal(await css(entry,'background-color'),RGB.paper);assert.equal(await css(entry.locator('summary').first(),'background-color'),RGB.raised);await readable(entry.locator('summary').first());
   await selectedTab.click();assert.equal(await report.locator('.dummy-dps-banner').innerText(),damage);
   assert.equal(await page.evaluate(k=>localStorage.getItem(k),key),raw);
   assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+2));
   assert.deepEqual(errors,[]);console.log('PASS dusk workspace fixes G04/05/08/12/14/15 '+width+'px');
  }finally{await context.close();}
 }
});
