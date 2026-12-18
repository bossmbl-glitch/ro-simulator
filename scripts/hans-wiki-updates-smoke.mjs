import {preview} from 'vite';
import {chromium} from 'playwright-core';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';

const updates=JSON.parse(readFileSync(new URL('../src/data/wiki-updates.json',import.meta.url),'utf8'));

const live=process.env.WIKI_SMOKE_URL;
const server=live?null:await preview({preview:{host:'127.0.0.1',port:5199,strictPort:false}});
const base=live||'http://127.0.0.1:'+server.httpServer.address().port+'/';
let browser;
try{
 browser=await chromium.launch({headless:true,executablePath:process.env.CHROME_PATH||'C:/Program Files/Google/Chrome/Application/chrome.exe'});
 for(const width of [320,390,480,1280]){
  const context=await browser.newContext({viewport:{width,height:844},isMobile:width<500,hasTouch:width<500,timezoneId:'America/Los_Angeles'});
  try{
   const page=await context.newPage();
   const errors=[];page.on('pageerror',e=>errors.push(e.message));
   await page.goto(base,{waitUntil:'domcontentloaded'});
   const history=page.locator('.wiki-updates');
   await history.waitFor();
   const summary=history.locator(':scope > summary');
   const timestamp=history.locator('.wiki-updates-time time');
   assert.equal(await history.getAttribute('open'),null);
   const iso=await timestamp.getAttribute('datetime');
   assert.equal(await timestamp.textContent(),new Intl.DateTimeFormat('sv-SE',{timeZone:'Asia/Taipei',year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',hourCycle:'h23'}).format(new Date(iso)).replace(/-/g,'/'));
   assert.equal(await history.locator('.wiki-update-entry').first().isVisible(),false);
   if(width<500)await summary.tap();else await summary.click();
   assert.equal(await history.locator('.wiki-update-entry:visible').count(),3);
   assert.deepEqual(await history.locator('.wiki-update-entry:visible h3').allTextContents(),updates.slice(0,3).map(e=>e.title));
   const older=history.locator('.wiki-updates-older > summary');
   if(width<500)await older.tap();else await older.click();
   assert.ok(await history.locator('.wiki-update-entry:visible').count()>=9);
   assert.equal(await history.locator('a[href="?page=experience"],a[href="?page=combat#gs"],a[href="?page=combat#sets"]').count(),0);
   assert.match(await history.innerText(),/寶箱道具圖鑑與遊戲機制頁整理[\s\S]*新增戰鬥機制與計算機/);
   assert.equal(await history.locator('.wiki-update-entry').last().locator('time').innerText(),'2026/11/19');
   const panelOverflow=await page.evaluate(()=>{
    const body=document.querySelector('.wiki-updates-body');
    const topBar=document.querySelector('.site-top-links-inner');
    const links=[...document.querySelectorAll('.wiki-update-entry a')];
    const bodyRect=body.getBoundingClientRect();
    return {
     docOverflow:document.documentElement.scrollWidth>innerWidth+1,
     topBarOverflow:topBar.scrollWidth>topBar.clientWidth+1,
     bodyOverflow:body.scrollWidth>body.clientWidth+1,
     nowrapLinks:links.filter(a=>getComputedStyle(a).whiteSpace==='nowrap').length,
     clippedLinks:links.filter(a=>a.getBoundingClientRect().right>bodyRect.right+1).length
    };
   });
   assert.deepEqual(panelOverflow,{docOverflow:false,topBarOverflow:false,bodyOverflow:false,nowrapLinks:0,clippedLinks:0},'Updates panel and top utility bar must wrap cleanly without horizontal scroll at '+width+'px');
   const rawExpectSupport=process.env.EXPECT_SUPPORT_URL??'https://portaly.cc/hans-ro-fanwiki';
   const expectSupport=rawExpectSupport?new URL(rawExpectSupport).toString():'';
   const topSupport=page.locator('.site-support-link');
   const footerSupport=page.locator('.site-support-footer-link');
   const footerDisclosure=page.locator('.site-footer-disclosure');
   const disclosureText=await footerDisclosure.textContent();
   assert.doesNotMatch(disclosureText,/非商業|非營利聲明/);
   if(expectSupport){
    assert.equal(await topSupport.count(),1);
    assert.equal(await footerSupport.count(),1);
    assert.equal(await topSupport.getAttribute('href'),expectSupport);
    assert.equal(await topSupport.getAttribute('target'),'_blank');
    assert.equal(await topSupport.getAttribute('rel'),'noopener noreferrer');
    assert.equal(await footerSupport.getAttribute('href'),expectSupport);
    assert.match(disclosureText,/自願贊助管道/);
    assert.ok((await topSupport.boundingBox()).height>=44,'Top support link must keep >=44px touch height at '+width+'px');
   }else{
    assert.equal(await topSupport.count(),0);
    assert.equal(await footerSupport.count(),0);
    assert.doesNotMatch(disclosureText,/自願贊助管道/);
   }
   await page.reload({waitUntil:'domcontentloaded'});
   await timestamp.waitFor({state:'attached'});
   assert.equal(await timestamp.getAttribute('datetime'),iso);
   assert.equal(await history.getAttribute('open'),null);
   assert.deepEqual(errors,[]);
   console.log('PASS '+width+'px, Taipei time '+await timestamp.textContent());
  }finally{await context.close();}
 }
}finally{
 if(browser)await browser.close();
 if(server)await new Promise(resolve=>server.httpServer.close(resolve));
}
