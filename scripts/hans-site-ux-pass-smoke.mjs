import assert from 'node:assert/strict';
import {withPreview} from './preview-browser.mjs';
import {mkdir} from 'node:fs/promises';
import path from 'node:path';

const web=process.argv.includes('--webkit');
const captures=process.env.WIKI_CAPTURE_DIR;
if(captures)await mkdir(captures,{recursive:true});
await withPreview({live:process.env.WIKI_SMOKE_URL,webKit:web},async (browser,base)=>{
 for(const width of [320,390,1280]){
  const mobile=width<500;
  const p=await browser.newPage({viewport:{width,height:844},isMobile:mobile,hasTouch:mobile,deviceScaleFactor:1,locale:'zh-TW'});
  p.setDefaultTimeout(10000);
  await p.route(url=>url.origin!==new URL(base).origin,r=>r.abort());
  const errors=[];p.on('pageerror',e=>errors.push(e.message));
  const go=route=>p.goto(base+route,{waitUntil:'networkidle'});
  const capture=async label=>{if(captures&&!web&&width===390)await p.screenshot({path:path.join(captures,label+'.png'),animations:'disabled'});};
  for(const route of ['?page=items','?page=cards','?page=stages','?page=stages&raid=all','?page=skills','?page=talents&tj=swordsman','?page=balance','?page=sets','?page=combat','?page=events','?page=notes']){
   await go(route);
   await p.locator('h1').waitFor();
   const nav=p.getByRole('navigation',{name:'主要分類'});
   assert.equal(await nav.getByRole('button').count(),5);
   assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),'layout overflow '+route+' at '+width);
   assert.equal(await p.getByRole('button',{name:'全站搜尋',exact:true}).count(),1);
  }
  await go('?page=combat');
  const nav=p.getByRole('navigation',{name:'遊戲機制目錄'});
  const drawer=nav.locator('.combat-topic-catalog');
  assert.equal(await drawer.getAttribute('open'),null);
  assert.equal(await nav.getByRole('button').count(),3);
  await nav.getByRole('button',{name:'尋寶率與掉落'}).click();
  await p.locator('#discovery').waitFor();
  await capture('wiki-mechanics-mobile');
  await drawer.locator(':scope > summary').click();
  assert.equal(await nav.getByRole('button').count(),16);
  const more=drawer.locator('.combat-more-topics>summary');
  if(mobile)await more.tap();else await more.click();
  assert.equal(await nav.getByRole('button').count(),26);
  await nav.getByRole('button',{name:'交易與拍賣'}).click();
  assert.equal(await drawer.getAttribute('open'),null);
  await p.locator('#trading').waitFor();
  assert.equal(new URL(p.url()).hash,'#trading');
  await p.reload({waitUntil:'networkidle'});
  await p.locator('#trading').waitFor();

  await go('?page=sets');
  const setInput=p.getByRole('searchbox',{name:'搜尋套裝或裝備名稱'});
  await setInput.waitFor();
  const rs=p.locator('.gear-set-list .gear-set').first();
  await rs.waitFor();
  const setY=Math.round((await rs.boundingBox()).y);
  await capture('wiki-sets-mobile');
  await setInput.fill('沒有此套裝 54321');
  await p.getByRole('button',{name:'清除搜尋與篩選'}).click();
  assert.equal(await setInput.inputValue(),'');
  await rs.waitFor();
  assert.equal(await rs.getAttribute('id'),'gear-set-sand_dynasty');
  assert.ok(setY<(width<360?500:400),`first set card y=${setY} at ${width}px`);
  await go('?page=sets&set=sand_dynasty');
  const aligned=async id=>p.waitForFunction(id=>{
   const card=document.getElementById('gear-set-'+id);
   const y=card?.getBoundingClientRect().top;
   return card?.open&&y>=document.querySelector('.topbar').getBoundingClientRect().bottom-1&&y<160;
  },id);
  await aligned('sand_dynasty');
  assert.match(await rs.locator('.gear-total').textContent(),/傷害 \+22%・頭目 \+16%/);
  for(const colorScheme of ['dark','light']){
   await p.emulateMedia({colorScheme});
   assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
   assert.ok(await p.locator('.gear-guide summary,.gear-guide button').evaluateAll(nodes=>nodes.every(n=>n.offsetHeight>=44)));
  }
  await p.emulateMedia({colorScheme:null});
  await p.evaluate(()=>{
   history.pushState({},'','?page=sets&set=valkyrie');
   dispatchEvent(new PopStateEvent('popstate'));
  });
  await aligned('valkyrie');
  await p.goBack();
  await aligned('sand_dynasty');
  await go('?page=sets&set=missing');
  assert.equal(await p.locator('.gear-set-list details').count(),24);
  assert.equal(await p.locator('.gear-guide details[open]').count(),0);

  await go('?page=skills&sk=ruwach');
  const sk=p.locator('#skill-entry-ruwach');
  await sk.waitFor();await sk.locator('.sk-compatibility').waitFor();
  assert.equal(await sk.locator('.sk-compatibility').getAttribute('open'),null);
  await sk.locator('.sk-compatibility>summary').click();
  await sk.getByRole('heading',{name:'哪些詞條會影響這招？'}).waitFor();

  await go('?page=talents&tj=swordsman');
  const talent=p.locator('.tg-node:visible').first();
  await talent.waitFor();
  if(mobile){
   await talent.tap();
   const plus=p.getByRole('button',{name:'加一點',exact:true});
   await plus.click();
   assert.match(await talent.getAttribute('aria-label'),/，1\//);
  }
  await go('?page=notes');
  const older=p.locator('#wiki-main details').filter({has:p.locator('summary').filter({hasText:/^V0\.18\.0 /})}).first();
  await older.locator('summary').click();
  await older.getByRole('link',{name:'看這版的職業平衡'}).click();
  const version=p.getByRole('combobox',{name:'更新版本',exact:true});
  await version.waitFor();
  assert.equal(await version.inputValue(),'0.18.0');

  const trigger=p.getByRole('button',{name:'全站搜尋',exact:true});
  await trigger.click();
  const lookup=p.getByRole('dialog',{name:'全站搜尋'});
  await lookup.getByRole('searchbox').fill('尋寶率');
  const found=lookup.getByRole('link',{name:/尋寶率與掉落/});
  await found.waitFor();
  await capture('wiki-tool-search-mobile');
  await found.click();
  await p.locator('#discovery').waitFor();
  assert.equal(new URL(p.url()).hash,'#discovery');
  assert.deepEqual(errors,[]);
  await p.close();
  console.log('PASS '+(web?'WebKit':'Chromium')+' '+width+'px: 13 routes, tools, sets y='+setY+', skill link, talents and version jump');
 }
});
