import {createServer} from 'vite';
import {chromium} from 'playwright-core';
import assert from 'node:assert/strict';
const live=process.argv[2],server=live?null:await createServer({server:{host:'127.0.0.1',port:5193,strictPort:false}});
let browser;
try{
 await server?.listen();
 const base=live||'http://127.0.0.1:'+server.httpServer.address().port+'/';
 browser=await chromium.launch({headless:true,executablePath:process.env.CHROME_PATH||'C:/Program Files/Google/Chrome/Application/chrome.exe'});
 for(const width of [320,390,1280]){
  const context=await browser.newContext({viewport:{width,height:844},isMobile:width<500,hasTouch:width<500});
  const page=await context.newPage(),errors=[];page.on('pageerror',e=>errors.push(e.message));
  const opts=locator=>locator.locator('option').evaluateAll(xs=>xs.map(x=>x.value));

  const pickJob=async(scope,label,family,branch)=>{
   const trigger=scope.locator('.job-picker-trigger').filter({hasText:label}).first();
   await trigger.waitFor();
   if((await trigger.getAttribute('aria-expanded'))!=='true')await trigger.click();
   const familyGroup=scope.getByRole('group',{name:label+'系'});
   await familyGroup.getByRole('button',{name:new RegExp('^'+family)}).click();
   if(branch){
    await scope.locator('.job-branch-box').getByRole('button',{name:new RegExp(branch)}).click();
   }
  };

  const check=async(scope,slot,jobLabel)=>{
   await slot.waitFor();
   const trigger=scope.locator('.job-picker-trigger').filter({hasText:jobLabel}).first();
   await trigger.waitFor();
   assert.ok((await trigger.boundingBox()).height>=44);
   await pickJob(scope,jobLabel,'劍士');
   assert.ok((await opts(slot)).includes('weapon:twohand-sword'));
   assert.ok(!(await opts(slot)).includes('weapon:staff'));
   await slot.selectOption('weapon:twohand-sword');
   await pickJob(scope,jobLabel,'法師','巫師／咒術');
   assert.equal(await slot.inputValue(),'weapon');
   assert.ok((await opts(slot)).includes('weapon:staff'));
   assert.ok(!(await opts(slot)).includes('weapon:twohand-sword'));
   assert.ok((await opts(slot)).includes('shoes'));
   await pickJob(scope,jobLabel,'服事','武道家／修羅');
   assert.ok((await opts(slot)).includes('weapon:knuckle'));
   await slot.selectOption('weapon:knuckle');
   const box=await slot.boundingBox();assert.ok(box.height>=44);
   assert.equal(await slot.locator('optgroup').count(),2);
   assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+2),true);
  };

  // 1. Equipment page: 9-family picker + weapon normalization + favorite persistence
  await page.goto(base+'?page=items',{waitUntil:'domcontentloaded'});
  await check(page,page.getByLabel('裝備部位',{exact:true}),'職業');
  assert.equal(new URL(page.url()).searchParams.get('slot'),'weapon:knuckle');
  await page.reload({waitUntil:'domcontentloaded'});
  await page.getByLabel('裝備部位',{exact:true}).waitFor();
  assert.equal(await page.getByLabel('裝備部位',{exact:true}).inputValue(),'weapon:knuckle');
  const result=page.locator('.result-card').filter({hasText:'拳套'}).first();await result.waitFor();
  await result.click();assert.match(await page.getByRole('dialog').innerText(),/拳套/);
  await page.getByRole('dialog').getByRole('button',{name:'關閉',exact:true}).click();

  // Clear job filter -> favorite shortcut chip appears and restores in 1 tap
  await page.getByRole('button',{name:'清除職業篩選',exact:true}).click();
  const favBtn=page.getByRole('button',{name:/套用常用職業：武道家／修羅/});
  await favBtn.waitFor();
  await favBtn.click();
  assert.match(await page.locator('.job-picker-trigger').first().innerText(),/武道家／修羅/);

  // Clean reload on ?page=items auto-restores favorite job & syncs URL
  await page.goto(base+'?page=items',{waitUntil:'domcontentloaded'});
  await page.locator('.job-picker-trigger').first().waitFor();
  assert.match(await page.locator('.job-picker-trigger').first().innerText(),/武道家／修羅/);
  assert.equal(new URL(page.url()).searchParams.get('job'),'monk');

  // Legacy deep link ?job=sura maps cleanly; invalid ?job=foo normalizes to all
  await page.goto(base+'?page=items&job=sura',{waitUntil:'domcontentloaded'});
  await page.locator('.job-picker-trigger').first().waitFor();
  assert.match(await page.locator('.job-picker-trigger').first().innerText(),/武道家／修羅/);
  await page.goto(base+'?page=items&job=invalid_xyz',{waitUntil:'domcontentloaded'});
  await page.locator('.job-picker-trigger').first().waitFor();
  assert.match(await page.locator('.job-picker-trigger').first().innerText(),/全部職業/);
  assert.equal(await page.getByRole('button',{name:'清除職業篩選',exact:true}).count(),0);

  // Browser Back (popstate) from a picked job returns to 全部職業 without re-applying auto job
  await page.evaluate(()=>localStorage.clear());
  await page.goto(base+'?page=items',{waitUntil:'domcontentloaded'});
  await pickJob(page,'職業','劍士');
  assert.equal(new URL(page.url()).searchParams.get('job'),'swordsman');
  await page.goBack({waitUntil:'domcontentloaded'});
  await page.locator('.job-picker-trigger').first().waitFor();
  assert.match(await page.locator('.job-picker-trigger').first().innerText(),/全部職業/);

  // Reset favorite so stage/raid checks start fresh
  await page.evaluate(()=>localStorage.clear());

  // 2. Normal stage drops: 9-family picker + slot pills + compact equipment rows
  await page.goto(base+'?page=stages&stage=c2_clock',{waitUntil:'domcontentloaded'});
  const section=page.locator('#stage-c2_clock');await section.waitFor();
  await section.getByRole('button',{name:'裝備',exact:true}).click();
  await section.getByRole('group',{name:'關卡部位快篩'}).waitFor();
  await check(section,section.getByLabel('關卡部位',{exact:true}),'關卡職業');
  await section.getByRole('button',{name:'卡片',exact:true}).click();
  assert.equal(await section.getByLabel('關卡卡片部位',{exact:true}).inputValue(),'all');
  await section.getByRole('button',{name:'裝備',exact:true}).click();
  assert.equal(await section.getByLabel('關卡部位',{exact:true}).inputValue(),'weapon:knuckle');

  // 3. Raid browser (item mode)
  await page.evaluate(()=>localStorage.clear());
  await page.goto(base+'?page=items&mode=stages&raid=all',{waitUntil:'domcontentloaded'});
  await check(page,page.getByLabel('副本裝備部位',{exact:true}),'副本職業');

  // 4. Raid browser (stages all-drops mode): difficulty switch keeps gear collapsed, local picker + slot pills + compact cards without duplicate difficulty text
  await page.evaluate(()=>localStorage.clear());
  await page.goto(base+'?page=stages&raid=all',{waitUntil:'domcontentloaded'});
  await page.getByRole('group',{name:'副本難度'}).getByRole('button',{name:'地獄Ⅳ',exact:true}).click();
  const gearSummary=page.locator('.raid-gear-summary');
  await gearSummary.waitFor();
  assert.equal(await gearSummary.getAttribute('aria-expanded'),'false','Difficulty switch keeps raid gear collapsed');
  await gearSummary.click();
  assert.equal(await gearSummary.getAttribute('aria-expanded'),'true');
  const gearSection=page.locator('.raid-gear-disclosure');
  await gearSection.getByRole('group',{name:'副本裝備部位快篩'}).waitFor();
  const firstGearCard=gearSection.locator('.raid-gear-pool .loot-result-compact').first();
  await firstGearCard.waitFor();
  assert.doesNotMatch(await firstGearCard.innerText(),/地獄Ⅳ|地獄IV/,'Compact raid gear card omits duplicate difficulty text');
  await pickJob(gearSection,'副本職業','神槍手');
  await gearSection.getByRole('group',{name:'副本裝備部位快篩'}).getByRole('button',{name:/^武器/}).click();
  const filteredCard=gearSection.locator('.raid-gear-pool .loot-result-compact').first();
  await filteredCard.waitFor();
  await filteredCard.click();
  assert.match(await page.getByRole('dialog').innerText(),/地獄Ⅳ/,'Opening compact raid gear preserves selected difficulty preview');
  await page.getByRole('dialog').getByRole('button',{name:'關閉',exact:true}).click();
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+2),true);

  assert.deepEqual(errors,[]);
  console.log('PASS',width,'px: 9-family job picker, favorite persistence, stage & raid slot pills, compact raid gear');
  await context.close();
 }
}finally{await browser?.close();await server?.close();}
