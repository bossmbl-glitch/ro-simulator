import assert from 'node:assert/strict';
import {withPreview} from './preview-browser.mjs';
import {mkdirSync} from 'node:fs';
function luminance(rgb){
 const components=rgb.match(/\d+/g)?.slice(0,3).map(x=>Number(x)/255);
 assert.equal(components?.length,3,'numeric RGB color required: '+rgb);
 const [r,g,b]=components.map(x=>x<=.04045?x/12.92:((x+.055)/1.055)**2.4);
 return r*.2126+g*.7152+b*.0722;
}
function contrast(a,b){const x=luminance(a),y=luminance(b);return (Math.max(x,y)+.05)/(Math.min(x,y)+.05);}
await withPreview({},async(browser,base)=>{
 for(const width of [390,1280]){
  const context=await browser.newContext({viewport:{width,height:900},isMobile:width<500,hasTouch:width<500});
  const page=await context.newPage(),errors=[];page.on('pageerror',e=>errors.push(e.message));
  const go=route=>page.goto(new URL(route,base).href,{waitUntil:'networkidle'});
  const css=(locator,property)=>locator.evaluate((el,prop)=>getComputedStyle(el).getPropertyValue(prop),property);
  const fits=async()=>assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+2),'horizontal overflow at '+width);
  const snapshot=async(suffix)=>{mkdirSync('evidence/jerry-v1-dusk',{recursive:true});await page.screenshot({path:'evidence/jerry-v1-dusk/'+suffix+'-'+width+'.png',fullPage:false})};
  try{
   await go('?page=cards&cv=normal%2Craid&rm=0&cr=mvp&cu=0&hc=0');
   const first=page.locator('.card-result').first();await first.waitFor();
   assert.equal(await css(page.locator('body'),'background-color'),'rgb(27, 37, 48)');
   assert.equal(await css(page.locator('.topbar'),'background-color'),'rgb(45, 61, 75)');
   assert.equal(await css(page.locator('.content-section'),'background-color'),'rgb(36, 50, 63)');
   assert.equal(await css(first.locator('.result-main strong').first(),'color'),'rgb(197, 203, 208)');
   assert.equal(await css(first.locator('.ranking-score'),'color'),'rgb(159, 211, 245)');
   const row=first.locator('..'),button=row.locator('.card-result-compare');
   assert.equal(await button.getAttribute('aria-pressed'),'false');
   if(width>=1024){await button.hover();assert.equal(await css(button,'background-color'),'rgb(48, 68, 81)')}
   await button.click();assert.equal(await button.getAttribute('aria-pressed'),'true');
   assert.equal(await css(button,'background-color'),'rgb(53, 76, 93)');
   await page.locator('.card-result-line').nth(1).locator('.card-result-compare').click();
   const tray=page.getByRole('region',{name:'卡片比較'});
   assert.equal(await tray.locator('.card-comparison-grid>div').count(),2);
   assert.ok(await page.locator('.card-result-line').nth(2).locator('.card-result-compare').isDisabled());
   assert.equal(await page.locator('.card-result button').count(),0);
   await tray.getByRole('button',{name:'清除比較'}).click();
   assert.equal(await tray.count(),0);
   await first.click();
   const detail=width>=1024?page.getByRole('complementary',{name:'卡片詳情'}):page.getByRole('dialog',{name:'詳細資訊'});
   await detail.locator('.card-inspector').waitFor();assert.equal(await detail.locator('.card-class-bars button').count(),3);
   if(width>=1024){const left=await page.locator('.card-workbench-list').boundingBox(),right=await detail.boundingBox();assert.ok(left.x+left.width<=right.x)}
   await fits();await snapshot('cards');
   await go('?page=gear-difficulty');const growth=page.locator('.equipment-comparison>section').first();await growth.locator('table').waitFor();
   assert.equal(await growth.locator('thead th').count(),4);assert.equal(await growth.locator('.difficulty-bars').count(),0);
   const advanced=page.locator('details.comparison-advanced').first();assert.equal(await advanced.getAttribute('open'),null);await advanced.locator('summary').click();assert.ok(await advanced.getByLabel('B 規則版本').isVisible());await advanced.locator('summary').click();
   await fits();await snapshot('difficulty');
   await go('?page=stages');await page.locator('.stage-chapter-heading').first().waitFor();
   assert.deepEqual(await page.locator('.stage-chapter-heading h2').allTextContents(),['第一章','第二章','第三章','第四章','第五章','無際篇章']);
   const chapters=page.getByRole('group',{name:'選擇章節'}),all=chapters.getByRole('button',{name:/全部章節/}),firstChapter=chapters.getByRole('button',{name:/第一章/});
   assert.equal(await all.getAttribute('aria-pressed'),'true');
   await page.mouse.move(0,0);
   const selected=await css(all,'background-color'),unselected=await css(firstChapter,'background-color');
   // RC22 uses a stronger chip selection with readable dark ink.
   assert.notEqual(selected,unselected);assert.equal(selected,'rgb(136, 169, 189)');
   assert.notEqual(await css(all,'border-color'),await css(firstChapter,'border-color'));
   for(const control of [all,firstChapter])assert.ok(contrast(await css(control,'color'),await css(control,'background-color'))>=4.5,'chapter filter text contrast at '+width);
   await firstChapter.click();assert.equal(await firstChapter.getAttribute('aria-pressed'),'true');
   assert.equal(await all.getAttribute('aria-pressed'),'false');
   await page.mouse.move(0,0);
   assert.equal(await css(firstChapter,'background-color'),selected);
   await all.click();
   await fits();await snapshot('stages');
   await page.getByRole('navigation',{name:'網站工具'}).getByRole('link',{name:'私人更新管理',exact:true}).click();
   await page.getByRole('heading',{name:'私人更新管理',exact:true}).waitFor();await fits();await snapshot('management');
   assert.deepEqual(errors,[]);console.log('PASS dusk wiki',width);
  }finally{await context.close()}
 }
});
