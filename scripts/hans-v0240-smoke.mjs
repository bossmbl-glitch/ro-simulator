import {withPreview} from './preview-browser.mjs';
import assert from 'node:assert/strict';
import {choose} from './select-menu-helper.mjs';
import path from 'node:path';
import {mkdirSync} from 'node:fs';
import {latestAnnouncement,latestBalance} from './balance-versions.mjs';

const args=process.argv.slice(2);
let live=null;
let shotsDir=null;
for(let i=0;i<args.length;i++){
  if(args[i]==='--shots'&&args[i+1]){shotsDir=args[++i];}
  else if(!args[i].startsWith('--')){live=args[i];}
}
if(shotsDir)mkdirSync(shotsDir,{recursive:true});

await withPreview({live},async (browser,base)=>{
  for(const width of [320,390,1280]){
    const context=await browser.newContext({viewport:{width,height:844},isMobile:width<500,hasTouch:width<500});
    try{
      const page=await context.newPage();
      const errors=[];
      page.on('pageerror',e=>errors.push('pageerror: '+e.message));
      page.on('response',r=>{if(r.status()>=400&&!r.url().endsWith('/favicon.ico'))errors.push(`http ${r.status()}: ${r.url()}`);});
      const visit=async(route)=>{
        const res=await page.goto(base+route,{waitUntil:'domcontentloaded'});
        if(res)assert.equal(res.status(),200,route);
      };
      const fits=async(label)=>{
        const m=await page.evaluate(()=>({scroll:document.documentElement.scrollWidth,inner:window.innerWidth}));
        assert.ok(m.scroll<=m.inner+2,`${label} overflow at ${width}px: ${m.scroll}>${m.inner}`);
      };

      // 1. Items: 10 families incl. Super Novice + item #1187 Glorious Claymore
      await visit('?page=items&detail=item:1187');
      await page.getByRole('dialog').waitFor();
      assert.match(await page.getByRole('dialog').innerText(),/勇士十字巨劍[\s\S]*對頭目與不死系傷害 \+27%[\s\S]*賽依連/);
      await choose(page.getByRole('dialog').getByRole('combobox',{name:'裝備版本',exact:true}),{label:'T10'});
      assert.match(await page.getByRole('dialog').innerText(),/對頭目與不死系傷害 \+30%/);
      await page.getByRole('dialog').getByText('查看可出現的隨機詞綴').click();
      await page.getByRole('dialog').getByRole('group',{name:'預覽洗鍊角色職業'}).getByRole('button',{name:'盧恩騎士'}).click();
      assert.match(await page.getByRole('dialog').innerText(),/龍息[\s\S]*點火爆破[\s\S]*雙手武器/);
      await page.getByRole('dialog').getByRole('button',{name:'關閉',exact:true}).click();
      await page.locator('.job-picker-trigger').first().click();
      const snBtn=page.getByRole('group',{name:'職業系'}).getByRole('button',{name:/超初/});
      await snBtn.waitFor();
      await snBtn.click();
      assert.match(await page.locator('.job-picker-trigger').first().innerText(),/超級初心者/);
      await fits('items-sn');

      // 2. Stages Ch.4: 6 stages incl. Winter Solstice & New Year
      await visit('?page=stages&ch=4');
      await page.locator('#stage-heading-c4f_dongzhi').waitFor();
      await page.locator('#stage-heading-c4f_newyear').waitFor();
      await page.locator('#stage-heading-c4f_dongzhi').click();
      await page.locator('#stage-c4f_dongzhi').waitFor();
      await page.locator('#stage-c4f_dongzhi > .stage-notes > summary').click();
      assert.match(await page.locator('#stage-c4f_dongzhi').innerText(),/12750[\s\S]*節慶關卡掉落 T9[\s\S]*戰力門檻由伺服器判定[\s\S]*冬至・卡崙卡片[\s\S]*冬至・冰暴騎士卡片/);
      await fits('stages-c4');

      // 3. Cards: Hatii #4324 supports +1..+5 and Ch.4 festival card #4993 shows set 冬至長夜 & +5
      await visit('?page=cards&detail=card:4993');
      if(width<1024){
        await page.getByRole('dialog').waitFor();
        assert.match(await page.getByRole('dialog').innerText(),/冬至・冰暴騎士卡片[\s\S]*冬至・晝長[\s\S]*尋寶率 \+5 個百分點[\s\S]*冬至長夜/);
        await page.getByRole('dialog').getByRole('button',{name:'關閉',exact:true}).click();
      }else{
        await page.getByRole('heading',{name:'冬至・冰暴騎士卡片'}).waitFor();
        assert.match(await page.locator('main').innerText(),/冬至・冰暴騎士卡片[\s\S]*冬至・晝長[\s\S]*尋寶率 \+5 個百分點[\s\S]*冬至長夜/);
        if(shotsDir)await page.screenshot({path:path.join(shotsDir,'v0240-c4f-card-1280.png'),fullPage:false});
      }
      await visit('?page=cards&detail=card:4324');
      if(width<960){
        await page.getByRole('dialog').waitFor();
        assert.match(await page.getByRole('dialog').innerText(),/卡崙卡片[\s\S]*\+5/);
        await page.getByRole('dialog').getByRole('button',{name:'關閉',exact:true}).click();
      }else{
        await page.getByRole('heading',{name:'卡崙卡片'}).waitFor();
        assert.match(await page.locator('main').innerText(),/卡崙卡片[\s\S]*\+5/);
      }

      // 3b. Jerry Hatii #4324 cumulative material counts for +4 and +5
      await visit('?page=cards&detail=card:4324');
      const costTable=page.getByRole('region',{name:'各級效果與費用'});
      await costTable.waitFor();
      assert.deepEqual(await costTable.locator('tbody tr').evaluateAll(rows=>rows.slice(-2).map(row=>row.cells[3].textContent)),['120','240']);
      await fits('fusion-hatii');

      // 4. Skills & Talents: Super Novice
      await visit('?page=skills&sj=super_novice');
      await page.getByText('破格一擊').first().waitFor();
      assert.match(await page.locator('main').innerText(),/突破極限[\s\S]*破格一擊/);
      await fits('skills-sn');

      await visit('?page=talents&tj=super_novice');
      await page.locator('.tg-tree-panel').getByText('無限可能').waitFor();
      assert.equal(await page.locator('.tg-node').count(),31);
      await fits('talents-sn');

      // 5. Balance & Announcements: V0.24.0 + V0.23.1 + 15 Adv 3rd jobs + Super Novice
      await visit('?page=balance');
      await page.getByLabel('更新版本').waitFor();
      assert.equal(await page.getByLabel('更新版本').inputValue(),latestBalance);
      await page.getByLabel('更新版本').selectOption('0.24.0');
      assert.match(await page.locator('main').innerText(),/進階三轉[\s\S]*盧恩騎士[\s\S]*怪物互擊[\s\S]*×1\.6[\s\S]*×1\.4/);
      await fits('balance-adv3rd');
      if(shotsDir&&width===1280)await page.screenshot({path:path.join(shotsDir,'v0240-balance-1280.png'),fullPage:false});
      // Verify Sorcerer multi-skill rowgroup accessibility
      await page.getByRole('group',{name:'選擇職業系'}).getByRole('button',{name:'魔法師系'}).click();
      assert.equal(await page.locator('th[scope="rowgroup"][rowspan="3"]').count(),1);
      await fits('balance-mage-adv3rd');
      await page.getByRole('group',{name:'選擇職業系'}).getByRole('button',{name:'超級初心者'}).click();
      assert.match(await page.locator('main').innerText(),/0\.7[\s\S]*1\.72[\s\S]*3\.14/);
      await fits('balance-v0240');

      await visit('?page=notes');
      const firstNote=page.locator('.gear-set-list details').first();
      await firstNote.waitFor();
      assert.ok((await firstNote.locator('summary').innerText()).startsWith('V'+latestAnnouncement+' '));
      assert.match(await page.locator('.gear-set-list').innerText(),/V0\.25\.1[\s\S]*V0\.24\.0[\s\S]*V0\.23\.1/);
      await fits('notes-v0250');

      // 6. Combat: 56 Pets + 4 Ch.4 pets + 4 Ch.5 pets + empty search state + 3-profile GS
      await visit('?page=combat#pets');
      await page.locator('#pets-title').waitFor();
      assert.match(await page.locator('#pets-title').innerText(),/56 隻/);
      assert.match(await page.locator('#pets').innerText(),/第四章（4）[\s\S]*第五章（4）/);
      await page.locator('#pets').getByRole('button',{name:/第五章（4）/}).click();
      assert.match(await page.locator('#pets').innerText(),/泥人|黑蟻|帕莎納|半龍人/);
      await page.locator('#pets').getByRole('button',{name:/12\/10 稀有/}).click();
      assert.match(await page.locator('#pets').innerText(),/近戰系 GS[\s\S]*遠程系 GS[\s\S]*魔法系 GS/);
      await fits('combat-pets');
      if(shotsDir&&width===390)await page.screenshot({path:path.join(shotsDir,'v0240-pets-390.png'),fullPage:false});
      const petSearch=page.getByLabel('搜尋寵物／關卡');
      await petSearch.fill('__no_such_pet__');
      assert.match(await page.locator('#pets [role="status"]').innerText(),/找不到符合條件的寵物/);
      await petSearch.fill('');

      // 7. Combat: Cosmetics (35 boss + 11 tower) + icon load & light-mode check
      await visit('?page=combat#cosmetics');
      await page.locator('#cosmetics-title').waitFor();
      assert.match(await page.locator('#cosmetics').innerText(),/35 件[\s\S]*11 件[\s\S]*燦爛太陽/);
      const firstIcon=page.locator('#cosmetics img.cosmetic-icon').first();
      await firstIcon.waitFor();
      await firstIcon.scrollIntoViewIfNeeded();
      await page.waitForFunction(el=>el instanceof HTMLImageElement&&el.complete&&el.naturalWidth>0,await firstIcon.elementHandle(),{timeout:15000});
      await fits('combat-cosmetics');
      if(shotsDir&&width===1280)await page.screenshot({path:path.join(shotsDir,'v0240-cosmetics-1280.png'),fullPage:false});
      // Verify light color-scheme compatibility without overflow
      await page.emulateMedia({colorScheme:'light'});
      await fits('combat-cosmetics-light');
      await page.emulateMedia({colorScheme:'dark'});

      // 8. Combat: Reforge 3rd-job affix guide (responsive 16-job card overview) + Overflow damage calculator + Library tables + Merge Ch.4 120/80
      await visit('?page=combat#reforge');
      await page.locator('#reforge-title').waitFor();
      await page.locator('#reforge').getByRole('group',{name:'選擇三轉職業'}).getByRole('button',{name:'咒術士'}).click();
      assert.match(await page.locator('#reforge').innerText(),/四重漩渦[\s\S]*彗星術[\s\S]*16 個三轉職業/);
      await fits('combat-reforge');
      // Expand 16-job overview card list, verify mobile readability & reverse search
      const overviewDetails=page.locator('#reforge details',{hasText:'全部 16 個三轉職業'});
      await overviewDetails.locator('summary').click();
      await overviewDetails.locator('.reforge-overview-list').waitFor();
      assert.equal(await overviewDetails.locator('.reforge-overview-card').count(),16);
      await fits('combat-reforge-overview');
      if(shotsDir&&(width===1280||width===390)){
        await overviewDetails.locator('summary').scrollIntoViewIfNeeded();
        await page.screenshot({path:path.join(shotsDir,`v0240-reforge-overview-${width}.png`),fullPage:false});
      }
      const overviewSearch=overviewDetails.getByLabel('搜尋三轉職業或技能名稱');
      await overviewSearch.fill('龍息');
      assert.equal(await overviewDetails.locator('.reforge-overview-card').count(),1);
      assert.match(await overviewDetails.locator('.reforge-overview-card').innerText(),/盧恩騎士/);
      await overviewSearch.fill('');

      // 8b. Combat: Overflow damage guide & calculator (PvE default + PvP half + light/dark mode)
      await visit('?page=combat#overflow');
      await page.locator('#overflow-title').waitFor();
      assert.match(await page.locator('#overflow .overflow-result').innerText(),/\+2\.50 倍率[\s\S]*×3\.50/);
      await fits('combat-overflow');
      if(shotsDir&&(width===1280||width===390))await page.screenshot({path:path.join(shotsDir,`v0240-overflow-${width}.png`),fullPage:false});
      await page.locator('#overflow').getByRole('button',{name:/PVP／公會戰/}).click();
      assert.match(await page.locator('#overflow .overflow-result').innerText(),/\+1\.25 倍率[\s\S]*×2\.25/);
      await page.emulateMedia({colorScheme:'light'});
      await fits('combat-overflow-light');
      await page.emulateMedia({colorScheme:'dark'});

      await visit('?page=combat#library');
      await page.locator('#library-title').waitFor();
      assert.match(await page.locator('#library').innerText(),/怪物潮[\s\S]*試煉洞窟/);
      await fits('combat-library');
      await visit('?page=combat#worldboss');
      assert.match(await page.locator('#worldboss').innerText(),/世界王[\s\S]*排名獎勵[\s\S]*世界王禮包開啟內容/);
      await fits('combat-worldboss');
      await visit('?page=combat#refine');
      assert.match(await page.locator('#refine').innerText(),/裝備強化[\s\S]*精煉[\s\S]*升星[\s\S]*傳說洗鍊與裝備商人/);
      await fits('combat-refine');

      await visit('?page=combat#merge');
      assert.match(await page.locator('#merge').innerText(),/120 隻[\s\S]*80 隻/);
      await fits('combat-merge');

      // 9. Chapter 5: 4 stages, duo/intruder mechanics, Sand Dynasty set, #5166 T10・第五章 preview, #4991 Demon Body card
      await visit('?page=stages&ch=5');
      await page.locator('#stage-heading-c5_sograt').waitFor();
      await page.locator('#stage-heading-c5_rift').waitFor();
      await page.locator('#stage-heading-c5_rift').click();
      await page.locator('#stage-c5_rift').waitFor();
      await page.locator('#stage-c5_rift > .stage-notes > summary').click();
      assert.match(await page.locator('#stage-c5_rift').innerText(),/13450[\s\S]*掉落 T10[\s\S]*雙頭目[\s\S]*魔王莫洛克/);
      await fits('stages-c5');
      if(shotsDir&&(width===1280||width===390))await page.screenshot({path:path.join(shotsDir,`v0250-stages-c5-${width}.png`),fullPage:false});

      await visit('?page=sets');
      const sandSet=page.locator('.gear-set-list details',{hasText:'沙之王朝套裝'});
      await sandSet.waitFor();
      assert.match(await sandSet.innerText(),/限 T10・第五章/);
      await fits('sets-c5');

      await visit('?page=items&detail=item:5166');
      await page.getByRole('dialog').waitFor();
      assert.match(await page.getByRole('dialog').innerText(),/人面獅身帽[\s\S]*沙之王朝套裝[\s\S]*限 T10・第五章/);
      await choose(page.getByRole('dialog').getByRole('combobox',{name:'裝備版本',exact:true}),{label:'T10・第五章（精良品）'});
      assert.match(await page.getByRole('dialog').innerText(),/人面獅身帽・T10・第五章/);
      await page.getByRole('dialog').locator('details.gear-set summary').click();
      assert.match(await page.getByRole('dialog').innerText(),/此版本符合套裝計件條件/);
      assert.equal(await page.getByRole('dialog').getByRole('link',{name:'看完整成員與取得方式'}).getAttribute('href'),'?page=sets&set=sand_dynasty');
      if(shotsDir&&width===1280)await page.screenshot({path:path.join(shotsDir,'v0250-item-5166-1280.png'),fullPage:false});
      await page.getByRole('dialog').getByRole('button',{name:'關閉',exact:true}).click();
      await fits('item-5166');

      await visit('?page=cards&detail=card:4991');
      if(width<1024){
        await page.getByRole('dialog').waitFor();
        assert.match(await page.getByRole('dialog').innerText(),/魔王莫洛克卡片[\s\S]*魔王降臨[\s\S]*尋寶率 \+5 個百分點[\s\S]*魔王之軀/);
        await page.getByRole('dialog').getByRole('button',{name:'關閉',exact:true}).click();
      }else{
        await page.getByRole('heading',{name:'魔王莫洛克卡片'}).waitFor();
        assert.match(await page.locator('main').innerText(),/魔王莫洛克卡片[\s\S]*魔王降臨[\s\S]*尋寶率 \+5 個百分點[\s\S]*魔王之軀/);
        if(shotsDir)await page.screenshot({path:path.join(shotsDir,'v0250-card-4991-1280.png'),fullPage:false});
      }
      await fits('card-4991');

      assert.deepEqual(errors,[],'Errors at '+width+'px: '+errors.join('; '));
      console.log('PASS V0.25.0 smoke',width,'px');
    }finally{await context.close();}
  }
});
