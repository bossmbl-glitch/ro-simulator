import {preview} from 'vite';
import {chromium,webkit} from 'playwright-core';
import assert from 'node:assert/strict';
const server=process.env.WIKI_SMOKE_URL?null:await preview({preview:{host:'127.0.0.1',port:5199,strictPort:false}});
const base=process.env.WIKI_SMOKE_URL||'http://127.0.0.1:'+server.httpServer.address().port+'/';
const useWebKit=process.argv.includes('--webkit');
const routes=['?page=balance','?page=skills','?page=talents&tj=warlock','?page=items','?page=sets','?page=cards',
 '?page=fusion','?page=stages','?page=stages&raid=all','?page=experience','?page=events','?page=combat','?page=notes'];

async function checkMobileScroll(page,nav,route){
 await page.goto(base+route,{waitUntil:'domcontentloaded'});
 const footer=page.locator('.site-footer');
 await footer.waitFor();
 await page.getByText('讀取中…',{exact:true}).first().waitFor({state:'hidden'});
 assert.equal(await nav.count(),1,'One visible primary navigation '+route);
 const height=page.viewportSize().height;
 for(const [viewportHeight,progress] of [[height,0],[height,.5],[height,1],[height-160,1],[height,1],[height,0]]){
  if(page.viewportSize().height!==viewportHeight)await page.setViewportSize({...page.viewportSize(),height:viewportHeight});
  const position=await nav.evaluate(async (el,progress)=>{
   const root=document.scrollingElement;
   window.scrollTo(0,(root.scrollHeight-root.clientHeight)*progress);
   await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));
   const rect=el.getBoundingClientRect(),view=window.visualViewport;
   const button=el.querySelector('button').getBoundingClientRect();
   const hit=document.elementFromPoint(button.x+button.width/2,button.y+button.height/2);
   const last=document.querySelector('.site-footer-inner').lastElementChild.getBoundingClientRect();
   return {inHeader:!!el.closest('header'),bottom:rect.bottom,top:rect.top,visibleBottom:view.offsetTop+view.height,
    hit:!!hit&&el.contains(hit),footerBottom:last.bottom,max:root.scrollHeight-root.clientHeight,y:window.scrollY};
  },progress);
  assert.ok(!position.inHeader,'Mobile navigation shares the sticky header on '+route);
  assert.ok(Math.abs(position.bottom-position.visibleBottom)<=2&&position.hit,JSON.stringify({route,progress,viewportHeight,position}));
  assert.ok(Math.abs(position.max*progress-position.y)<=2,JSON.stringify({route,progress,position}));
  if(progress===1)assert.ok(position.footerBottom<=position.top+2,'Footer overlaps navigation '+route);
 }
}
let browser;
try{
 browser=useWebKit?await webkit.launch():await chromium.launch({headless:true,executablePath:process.env.CHROME_PATH||'C:/Program Files/Google/Chrome/Application/chrome.exe'});
 for(const width of [320,360,390,760,761,820,923,1024,1280]){
  const ctx=await browser.newContext({viewport:{width,height:844},isMobile:width<=760,hasTouch:width<=760});
  try{
   const page=await ctx.newPage(),errors=[];
   page.on('pageerror',e=>errors.push(e.message));
   await page.goto(base+'?page=items',{waitUntil:'domcontentloaded'});
   const nav=page.getByRole('navigation',{name:'主要分類'});
   await page.waitForLoadState('networkidle');await page.waitForTimeout(500);
   assert.equal(await nav.getByRole('button').count(),5);
   assert.deepEqual(await nav.getByRole('button').allTextContents(),['裝備','卡片','關卡','職業','遊戲機制']);
   const size=await nav.evaluate(el=>({position:getComputedStyle(el).position,scroll:el.scrollWidth,client:el.clientWidth,buttons:[...el.querySelectorAll('button')].map(b=>{const r=b.getBoundingClientRect(),s=b.querySelector('span').getBoundingClientRect();return {w:r.width,h:r.height,l:r.left,r:r.right,labelL:s.left,labelR:s.right}})}));
   assert.equal(size.position,width<=760?'fixed':'static');
   if(width<=760){const span=await nav.evaluate(el=>{const n=el.getBoundingClientRect(),bs=[...el.querySelectorAll('button')].map(b=>b.getBoundingClientRect());return {left:bs[0].left-n.left,right:n.right-bs[bs.length-1].right,min:Math.min(...bs.map(b=>b.width)),max:Math.max(...bs.map(b=>b.width))}});assert.ok(span.left<=12&&span.right<=12&&span.max-span.min<=2,'bottom nav must fill the width evenly '+JSON.stringify({width,span}))}
   assert.ok(size.scroll<=size.client+1,JSON.stringify({width,size}));
   for(const b of size.buttons){
    assert.ok(b.w>=44-.1&&b.h>=44,JSON.stringify({width,b}));
    assert.ok(b.l>=-.5&&b.r<=width+.5&&b.labelL>=b.l-.5&&b.labelR<=b.r+.5,JSON.stringify({width,b}));
   }
   assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),'page overflow '+width);
   await nav.getByRole('button',{name:'遊戲機制'}).click();
   assert.equal(await nav.getByRole('button',{name:'遊戲機制'}).getAttribute('aria-current'),'page');
   assert.equal(await nav.getByRole('button',{name:'職業'}).getAttribute('aria-current'),null);
   assert.equal(await page.locator('h1').innerText(),'遊戲機制');
   await page.getByRole('button',{name:'尋寶率與掉落',exact:true}).click();
   await page.locator('#discovery').waitFor({state:'visible'});
   await page.goto(base+'?page=combat#discovery');
   await page.locator('#discovery').waitFor({state:'visible'});
   await nav.getByRole('button',{name:'卡片'}).click();
   await page.getByRole('link',{name:'尋寶率與掉落',exact:true}).click();
   await page.locator('#discovery').waitFor({state:'visible'});
   if(width===390){
    for(const route of routes)await checkMobileScroll(page,nav,route);
    console.log('PASS '+routes.length+' mobile routes: viewport bottom, hit targets, and footer while scrolling and resizing');
   }
   assert.deepEqual(errors,[]);
   console.log('PASS '+width+'px: '+size.position+', min button '+Math.min(...size.buttons.map(b=>b.w)).toFixed(1)+'×'+Math.min(...size.buttons.map(b=>b.h)).toFixed(1)+', no clipping, selection and legacy link');
  }finally{await ctx.close();}
 }
}finally{if(browser)await browser.close();if(server)await new Promise(resolve=>server.httpServer.close(resolve));}
