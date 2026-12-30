import assert from 'node:assert/strict';
import {withPreview} from './preview-browser.mjs';

const RGB={bg:'rgb(27, 37, 48)',surface:'rgb(36, 50, 63)',heading:'rgb(224, 198, 147)',text:'rgb(197, 203, 208)',value:'rgb(159, 211, 245)',secondary:'rgb(164, 176, 186)',hover:'rgb(48, 68, 81)',selected:'rgb(53, 76, 93)'};
const rootPages=['items','cards','stages','skills','talents','balance','sets','events','notes','combat','card-loadout','card-market','gear-difficulty','private-updates'];
await withPreview({args:['--no-sandbox']},async(browser,base)=>{
 for(const width of [320,390,1280]){
  const context=await browser.newContext({viewport:{width,height:900},hasTouch:width<500}),page=await context.newPage();
  page.setDefaultTimeout(20000);
  try{
   const css=(loc,prop)=>loc.evaluate((el,p)=>getComputedStyle(el).getPropertyValue(p),prop);
   const routes=width===1280?rootPages:['items','cards','stages','card-loadout','skills','talents'];
   for(const name of routes){
    await page.goto(new URL('?page='+name,base).href,{waitUntil:'networkidle'});
    const title=page.locator('.section-heading h1');await title.waitFor();
    assert.equal(await css(page.locator('body'),'background-color'),RGB.bg,name);
    assert.equal(await css(page.locator('body'),'color'),RGB.text,name);
    assert.equal(await css(page.locator('.content-section'),'background-color'),RGB.surface,name);
    assert.equal(await css(title,'color'),RGB.heading,name);
   }
   await page.goto(new URL('?page=cards&cv=normal%2Craid&rm=0&cr=mvp&cu=0&hc=0',base).href,{waitUntil:'networkidle'});
   const row=page.locator('.card-result').first();await row.waitFor();
   assert.equal(await css(row.locator('.result-main strong').first(),'color'),RGB.text);
   assert.equal(await css(row.locator('.ranking-score'),'color'),RGB.value);
   const effects=row.locator('.card-result-effects').first();
   if(await effects.count())assert.equal(await css(effects,'white-space'),'normal');
   const control=page.locator('.card-result-compare').first();
   if(width>=1024){await control.hover();assert.equal(await css(control,'background-color'),RGB.hover)}
   await control.click();assert.equal(await css(control,'background-color'),RGB.selected);
   if(width>=1024){await control.hover();assert.equal(await css(control,'background-color'),RGB.selected)}
   assert.equal(await css(row.locator('.ranking-score'),'font-variant-numeric'),'tabular-nums');
   console.log('PASS semantic dusk site pages, names, numeric values and controls at '+width+'px ('+routes.length+' routes)');
  }finally{await context.close()}
 }
});
