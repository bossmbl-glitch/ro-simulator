import {preview} from 'vite';
import {chromium} from 'playwright-core';
import assert from 'node:assert/strict';

const live=process.argv[2];
const server=live?null:await preview({preview:{host:'127.0.0.1',port:5197,strictPort:false}});
const base=live||'http://127.0.0.1:'+server.httpServer.address().port+'/';
let browser;
try {
  browser=await chromium.launch({headless:true,executablePath:process.env.CHROME_PATH||'C:/Program Files/Google/Chrome/Application/chrome.exe'});
  for (const width of [320,390,1280]) {
    const context=await browser.newContext({viewport:{width,height:844},isMobile:width<500,hasTouch:width<500});
    try {
      const page=await context.newPage();
      const errors=[];
      page.on('pageerror',error=>errors.push(error.message));
      async function visit(route) {
        const response=await page.goto(base+route,{waitUntil:'domcontentloaded'});
        if (response) assert.equal(response.status(),200,route);
      }
      async function fits() {
        assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+2),'Horizontal overflow at '+width);
      }
      await visit('?page=balance');
      const select=page.getByLabel('更新版本');
      await select.waitFor();
      assert.equal(await select.inputValue(),'0.24.0');
      await select.selectOption('0.22.1');
      assert.equal(await page.locator('.balance-pending').count(),0);
      const families=page.getByRole('group',{name:'選擇職業系'}).getByRole('button');
      let rows=0;
      for (const family of await families.all()) {
        await family.click();
        rows+=await page.locator('.balance-expedition-table tbody tr').count();
        await fits();
      }
      assert.equal(rows,25);
      await families.filter({hasText:'商人系'}).click();
      const merchant=page.getByRole('row',{name:/商人 一轉/});
      assert.match(await merchant.innerText(),/×1\.74 → ×2\.15[\s\S]*\+23\.6%[\s\S]*×1\.74/);
      await select.selectOption('0.18.0');
      await page.locator('.balance-layer').first().waitFor();
      await visit('?page=combat#formula');
      const sourceNote=page.getByText('V0.22.1 資料來源與實測範圍',{exact:true});
      await sourceNote.waitFor();
      const details=sourceNote.locator('..');
      assert.equal(await details.evaluate(element=>element.open),false);
      await sourceNote.click();
      assert.match(await details.innerText(),/伺服器結算與遊戲內操作仍待實測/);
      await visit('?page=combat#party');
      const party=page.locator('#party');
      await party.waitFor();
      assert.match(await party.innerText(),/150 × 隊伍人數[\s\S]*100 × 隊伍人數/);
      await fits();
      await visit('?page=combat#abilities');
      const abilities=page.locator('#abilities');
      await abilities.waitFor();
      assert.match(await abilities.innerText(),/團本、世界王、無限之塔適用[\s\S]*續關/);
      await visit('?page=stages&raid=all');
      const raid=page.getByText('團隊副本規則');
      await raid.waitFor();
      const raidRules=raid.locator('xpath=ancestor::details[1]');
      assert.equal(await raidRules.evaluate(element=>element.open),false);
      await raid.click();
      assert.match(await raidRules.innerText(),/100 件 × 隊伍人數[\s\S]*負百分比/);
      await fits();
      await visit('?page=notes');
      const announcement=page.locator('.gear-set-list details').filter({has:page.locator('summary',{hasText:'V0.22.1'})}).first();
      await announcement.waitFor();
      await announcement.locator('summary').click();
      assert.equal(await announcement.locator('.pending-note').count(),0);
      assert.match(await announcement.innerText(),/V0\.22\.1[\s\S]*主戰場誤判[\s\S]*連線/);
      await fits();
      assert.deepEqual(errors,[]);
      console.log('PASS',width,'px: 25 jobs, historical balance, pickup caps, opening skills, raid hints and announcements');
    } finally {await context.close();}
  }
} finally {
  await browser?.close();
  if(server)await new Promise(resolve=>server.httpServer.close(resolve));
}
