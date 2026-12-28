import assert from 'node:assert/strict';
import {withPreview} from './preview-browser.mjs';

const upstream = url => {
  const {hostname,pathname} = new URL(url);
  return hostname === 'ro.hans-webgametw.com' || hostname === 'hans-ro-fanwiki.github.io' || hostname === 'ro-hans-calculator.pages.dev' ||
    hostname === 'github.com' && pathname.startsWith('/hans-ro-fanwiki/');
};

await withPreview({},async (browser,base)=>{
  for(const width of [320,1280]){
    const context=await browser.newContext({viewport:{width,height:900},locale:'zh-TW'});
    const requests=[],errors=[];
    context.on('request',request=>requests.push(request.url()));
    const page=await context.newPage();
    page.on('pageerror',error=>errors.push(error.message));
    try{
      for(const route of ['', '?page=cards&detail=card:4263', '?page=stages&ch=3',
        '?page=skills&sj=warlock', '?page=talents&tj=mage', '?page=combat#cosmetics',
        '?page=notes', '?page=balance', '?page=card-loadout']){
        await page.goto(new URL(route,base).href,{waitUntil:'networkidle'});
        await page.locator('.site-footer').waitFor();
        assert.equal(await page.title(),'私人維基');
        assert.match(await page.locator('.topbar').innerText(),/私人維基/);
        assert.deepEqual((await page.locator('a[href]').evaluateAll(nodes=>nodes.map(n=>n.href))).filter(upstream),[],route);
        assert.deepEqual((await page.locator('img[src]').evaluateAll(nodes=>nodes.map(n=>n.src))).filter(upstream),[],route);
        assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+2),'Horizontal overflow: '+route);
      }
      await page.locator('.wiki-updates > summary').click();
      await page.locator('.wiki-updates-older > summary').click();
      assert.doesNotMatch(await page.locator('.wiki-updates-body').innerText(),/HANS 粉絲維基/);
      assert.deepEqual(requests.filter(upstream),[],'No requests to the game origin or upstream wiki');
      assert.deepEqual(errors,[],'No uncaught browser errors');
      console.log(`PASS private wiki ${width}px: branding, links, local icons, no upstream requests, no overflow`);
    }finally{await context.close();}
  }
});
