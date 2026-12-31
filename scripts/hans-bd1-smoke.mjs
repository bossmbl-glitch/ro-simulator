import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {choose} from './select-menu-helper.mjs';
import {withPreview} from './preview-browser.mjs';

const readJson=rel=>JSON.parse(readFileSync(new URL('../'+rel,import.meta.url),'utf8'));
const bd1=readJson('src/data/hans-bd1.json');
const cardSets=readJson('src/data/hans-card-sets.json');
const catalog=readJson('public/data/catalog.json');
const fixedWeapon=bd1.eleForge.fixedWeapons[0];
const starterWeapon=catalog.items.find(item=>item.slot==='weapon'&&item.sources.some(source=>source.sourceType==='starter'));
const fixedIds=new Set(bd1.eleForge.fixedWeapons.map(weapon=>weapon.id));
const forgeableWeapon=catalog.items.find(item=>item.slot==='weapon'&&!fixedIds.has(item.id)&&
 item.sources.some(source=>source.sourceType==='monsterDrop'&&source.verificationState==='official'&&source.stageRefs.some(ref=>ref.verified&&bd1.stageIds.includes(ref.stageId))));
const boundlessCardSets=cardSets.sets.filter(set=>Number(set.id.slice(1))>=9);
assert.ok(starterWeapon&&forgeableWeapon,'missing starter or forgeable weapon fixture');
const boundlessGearSets=readJson('src/data/hans-gear-sets.json').sets.filter(set=>set.boundless);
assert.equal(boundlessGearSets.length,5);
assert.equal(bd1.itemIds.length,54);
const iconItem=catalog.items.find(item=>item.id===15378);
assert.ok(iconItem?.icon,'missing 15378 icon fixture');

await withPreview({live:process.env.WIKI_SMOKE_URL},async (browser,base)=>{
 for(const width of [320,390,1280]){
  const mobile=width<500;
  const context=await browser.newContext({viewport:{width,height:844},isMobile:mobile,hasTouch:mobile,locale:'zh-TW'});
  const page=await context.newPage(),errors=[];
  page.setDefaultTimeout(8500);
  page.on('pageerror',error=>errors.push(error.message));
  const go=path=>page.goto(new URL(path,base).href,{waitUntil:'domcontentloaded'});
  const press=locator=>mobile?locator.tap():locator.click();
  const fits=async label=>{
   const m=await page.evaluate(()=>{
    const sum=document.querySelector('#boundless-summary');
    const sumRight=sum?sum.getBoundingClientRect().right:0;
    return {scroll:document.documentElement.scrollWidth,inner:innerWidth,sumRight};
   });
   assert.ok(m.inner<=width+1,label+' innerWidth expanded at '+width+'px: '+m.inner+'>'+width);
   assert.ok(m.scroll<=width+1,label+' overflow at '+width+'px: '+m.scroll+'>'+width);
   assert.ok(m.sumRight<=width+1,label+' boundless-summary right overflow at '+width+'px: '+m.sumRight+'>'+width);
  };
  try{
   // 1. Chapter chip switch and collapsed summary.
   await go('?page=stages');
   const chip=page.getByRole('group',{name:'選擇章節'}).getByRole('button',{name:/無際篇章/});
   await chip.waitFor();
   await press(chip);
   await page.waitForURL(/ch=60/);
   const region=page.getByRole('region',{name:'無際篇章關卡'});
   await region.waitFor();
   assert.equal(await region.locator('.stage-heading').count(),bd1.stageIds.length);
   const summary=page.locator('#boundless-summary');
   await summary.waitFor();
   assert.equal(await summary.getAttribute('open'),null,'summary must start collapsed');
   assert.equal(await summary.locator('.boundless-table').isVisible(),false);
   await press(summary.locator(':scope > summary'));
   await summary.locator('.boundless-table').waitFor({state:'visible'});
   const text=await summary.innerText();
   for(const r of bd1.regions)assert.ok(text.includes(r.name),'missing region '+r.name);
   assert.match(text,/8:00/);
   assert.match(text,/10%/);
   assert.match(text,/60 次/);
   assert.match(text,/屬性鍛造/);
   assert.match(text,/\+10/);
   assert.match(text,/\+105%/);
   assert.match(text,/第一～五章/);
   assert.match(text,/僅在無際篇章生效/);
   assert.ok(await page.locator('#element-forge').isVisible());
   assert.match(text,/鐵匠（忽克連）/);
   assert.match(text,/屬性轉換器/);
   assert.match(text,/念屬性/);
   assert.match(text,/0～25%/);
   await fits('stages');

   // 1b. Removed global element chart; verify collapsed quick-note pills and per-stage element notes.
   assert.equal(await page.locator('#element-chart').count(),0,'element chart must be removed');
   assert.equal(await region.locator('.boundless-note-pill').count(),bd1.stageIds.length,'each collapsed stage must show a quick note pill');
   const quickPill=region.locator('.boundless-note-pill[data-stage="bd1_lava_b"]');
   await quickPill.scrollIntoViewIfNeeded();
   const pillBox=await quickPill.boundingBox();
   assert.ok(pillBox&&pillBox.height>=44,'quick note pill height must be >=44px at '+width+'px, got '+pillBox?.height);
   await press(quickPill);
   assert.equal(await page.locator('#stage-heading-bd1_lava_b').getAttribute('aria-expanded'),'false','quick note pill must not expand stage drops');
   assert.equal(await page.locator('#stage-heading-bd1_lava_b').getAttribute('aria-controls'),null,'collapsed stage heading must not set aria-controls');
   const quickPanel=page.locator('.boundless-stage-ele[data-stage="bd1_lava_b"]');
   await quickPanel.waitFor({state:'visible'});
   const quickText=await quickPanel.innerText();
   for(const pat of [/水 100–200%/,/波伊塔塔/,/10%/])assert.match(quickText,pat,'quick note lava_b '+pat);
   // Quick panel lists mechanics directly: no nested toggle and a single collapse control.
   assert.equal(await quickPanel.locator('.ele-note-toggle').count(),0,'quick panel must not contain a nested note toggle');
   const quickList=quickPanel.locator('.ele-note-details');
   await quickList.waitFor({state:'visible'});
   const quickListText=await quickList.innerText();
   for(const pat of [/潮汐護符/,/地脈/,/失落之龍/])assert.match(quickListText,pat,'quick detail lava_b '+pat);
   const quickWrap=quickPill.locator('xpath=..');
   assert.equal((await quickWrap.innerText()).match(/收合/g)?.length??0,1,'quick note must show exactly one collapse label');
   assert.equal(await quickWrap.locator('button button').count(),0,'no nested buttons');
   await fits('quick note lava_b open');
   // Collapsing the quick pill closes the entire quick panel.
   await press(quickPill);
   assert.equal(await page.locator('.boundless-stage-ele[data-stage="bd1_lava_b"]').count(),0,'quick note panel must collapse on second click');

   const bannedDetail=/客戶端|用戶端|伺服器|預設|參數|圖書館記載|參考血量|S12|S13|S14|S15|卡套|熔岩獸皮|雷吉亞狩獵|時間超越套裝|卡片）|×1\.05|×0\.8|1\.05×0\.8/;
   const checkStageEle=async(stageId,patterns,absent=[],detailPatterns=[])=>{
    const btn=page.locator('#stage-heading-'+stageId);
    await btn.scrollIntoViewIfNeeded();
    if(await btn.getAttribute('aria-expanded')!=='true')await press(btn);
    const note=page.locator('.boundless-stage-ele[data-stage="'+stageId+'"]');
    await note.waitFor({state:'visible'});
    const noteText=await note.innerText();
    for(const pat of patterns)assert.match(noteText,pat,stageId+' '+pat);
    for(const pat of absent)assert.doesNotMatch(noteText,pat,stageId+' unexpected '+pat);
    await fits('stage ele '+stageId);
    assert.equal(await page.locator('.boundless-stage-ele[data-stage="'+stageId+'"]').count(),1,stageId+' must render a single element note');
    assert.equal(await page.locator('.boundless-note-pill[data-stage="'+stageId+'"]').count(),0,stageId+' quick pill must hide while stage is open');
    const toggle=note.locator('.ele-note-toggle');
    const toggleBox=await toggle.boundingBox();
    assert.ok(toggleBox&&toggleBox.height>=44,stageId+' ele-note-toggle height must be >=44px at '+width+'px, got '+toggleBox?.height);
    assert.equal(await note.locator('.ele-note-details').count(),0,stageId+' detail list must start collapsed in stage body');
    assert.equal(await toggle.getAttribute('aria-controls'),null,stageId+' collapsed toggle must not set aria-controls');
    if(detailPatterns.length){
     await press(toggle);
     assert.equal(await toggle.getAttribute('aria-expanded'),'true',stageId+' detail toggle must expand');
     const list=note.locator('.ele-note-details');
     await list.waitFor({state:'visible'});
     const listText=await list.innerText();
     for(const pat of detailPatterns)assert.match(listText,pat,stageId+' detail '+pat);
     assert.doesNotMatch(listText,bannedDetail,stageId+' detail contains banned wording');
     await fits('expanded detail '+stageId);
     assert.equal((await note.innerText()).match(/收合/g)?.length??0,1,stageId+' must show exactly one collapse label');
     await press(toggle);
     assert.equal(await toggle.getAttribute('aria-expanded'),'false',stageId+' detail toggle must collapse on second click');
     assert.equal(await toggle.getAttribute('aria-controls'),null,stageId+' re-collapsed toggle must not set aria-controls');
     assert.equal(await note.locator('.ele-note-details').count(),0,stageId+' detail list must be removed after collapse');
    }
   };
   await checkStageEle('bd1_lava_b',[/水 100–200%/,/別用 0%/,/地/,/火/,/風/,/半血前用水打/]);
   await checkStageEle('bd1_relic_b',[/無 100%/,/別用 0%/,/暗（對不死屬）·小怪/,/不死·小怪/,/審判/],[/84%/,/伺服器/],[/墮落女武神/,/真實傷害/,/暗 200%/,/不死 175%/,/皮影魔/]);
   await checkStageEle('bd1_ma_lake',[/剋制/,/風 打水屬怪/,/聖 打暗屬怪/,/地 75–200%/,/別用 0%/,/讓特 暗 Lv2：聖 150%/],[/全屬性 100%/],[/巴科納瓦/,/讓特/]);
   await checkStageEle('bd1_phant_b',[/別用 0%/,/無/,/念（對無屬）/,/虛無斬/],[/時間超越套裝/],[/虛無斬/,/幻影分身/,/25%/,/聖遺物碎片/,/折磨救贖者/]);

   // 2. Deep link opens the summary at the forge anchor.
   await go('?page=stages&ch=60#element-forge');
   await page.locator('#element-forge').waitFor({state:'visible'});
   assert.notEqual(await page.locator('#boundless-summary').getAttribute('open'),null);

   // 3. Weapon details show forge status.
   const forgeNote=async(id,pattern)=>{
    await go('?page=items&detail=item:'+id);
    const note=page.locator('.weapon-forge-note');
    await note.waitFor();
    assert.match(await note.innerText(),pattern,'weapon '+id);
    return note;
   };
   const fixedNote=await forgeNote(fixedWeapon.id,new RegExp('固定屬性（'+fixedWeapon.elementName+'），不可鍛造'));
   assert.equal(await fixedNote.locator('details').getAttribute('open'),null,'stone list must start collapsed');
   await press(fixedNote.locator('details > summary'));
   assert.equal(await fixedNote.locator('details li').count(),bd1.eleForge.stones.length);
   assert.equal(await fixedNote.locator('details a[href="?page=stages&ch=60#boundless-summary"]').count(),bd1.eleForge.stones.length);
   await press(fixedNote.locator('details a[href="?page=stages&ch=60#boundless-summary"]').first());
   await page.waitForURL(/ch=60#boundless-summary/);
   await page.locator('#boundless-summary[open]').waitFor();
   await page.locator('#boundless-summary .boundless-table').waitFor({state:'visible'});
   await go('?page=items&detail=item:'+fixedWeapon.id);
   await page.locator('.weapon-forge-note').waitFor();
   await fits('fixed weapon');
   await forgeNote(starterWeapon.id,/初始武器，不可鍛造/);
   await forgeNote(forgeableWeapon.id,/可鍛造（無際篇章與第一～五章有效）/);
   const version=page.getByRole('dialog').getByRole('combobox',{name:'裝備版本',exact:true});
   await choose(page.getByRole('dialog').getByRole('combobox',{name:'裝備階級',exact:true}),'10');
   await choose(version,'bd1:10:6');
   assert.match(await page.getByRole('dialog').innerText(),/・T10・無際/);
   await fits('forgeable weapon');

   // 4. Non-weapon details do not show the forge line.
   const armor=catalog.items.find(item=>item.slot==='armor'&&item.sources.some(source=>source.stageRefs.some(ref=>bd1.stageIds.includes(ref.stageId))));
   assert.ok(armor,'missing BD1 armor fixture');
   await go('?page=items&detail=item:'+armor.id);
   await page.getByRole('dialog').waitFor();
   assert.equal(await page.locator('.weapon-forge-note').count(),0);

   // 5. Boundless card sets and gear sets.
   await go('?page=cards&mode=sets');
   for(const set of boundlessCardSets){
    const entry=page.locator('#card-set-'+set.id);
    await entry.waitFor();
    assert.match(await entry.innerText(),new RegExp(set.name.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')));
   }
   await fits('card sets');
   await go('?page=sets');
   const southSea=page.locator('#gear-set-south_sea');
   await southSea.waitFor();
   assert.match(await southSea.locator('summary').innerText(),/限 T10・無際/);
   assert.match(await southSea.locator('summary').innerText(),/頭目 \+33%/);
   const phantom=page.locator('#gear-set-b1_phantom');
   await press(phantom.locator('summary'));
   const phantomText=await phantom.innerText();
   assert.match(phantomText,/3 件/);
   assert.match(phantomText,/技能冷卻 −5%/);
   assert.match(phantomText,/時間超越/);
   await fits('gear sets');
   const tierGroup=page.getByRole('group',{name:'套裝 Tier'});
   await press(tierGroup.getByRole('button',{name:'無際',exact:true}));
   await page.locator('.gear-set-count',{hasText:'共 '+boundlessGearSets.length+' 套'}).waitFor();
   assert.deepEqual(await page.locator('.gear-set-list > details.gear-set').evaluateAll(xs=>xs.map(x=>x.id.replace('gear-set-',''))).then(ids=>ids.sort()),
    boundlessGearSets.map(set=>set.id).sort());
   await fits('boundless gear sets');

   // 5b. Boundless-exclusive items in the drop source menu.
   await go('?page=items');
   const drop=page.getByRole('combobox',{name:'掉落來源',exact:true});
   await drop.waitFor();
   await choose(drop,'bd1new');
   assert.equal(new URL(page.url()).searchParams.get('source'),'bd1new');
   await page.locator('.heading-count',{hasText:new RegExp('^\\s*'+bd1.itemIds.length+'\\s*$')}).waitFor();
   assert.equal(await page.locator('.applied-row').count(),0);
   await go('?page=items&source=bd1new&q='+encodeURIComponent(iconItem.name));
   const iconRow=page.locator('.result-card').filter({hasText:iconItem.name}).first();
   await iconRow.waitFor();
   await iconRow.locator('.art svg').waitFor();
   assert.equal(await iconRow.locator('img').count(),0,'Boundless equipment uses bundled icon');
   await fits('boundless items');

   // 6. World boss note.
   await go('?page=events#world-boss-lost-dragon');
   const dragon=page.locator('#world-boss-lost-dragon');
   await dragon.waitFor();
   assert.match(await dragon.innerText(),new RegExp(bd1.worldBossLostDragon.headgear.name));
   await fits('events');

   assert.deepEqual(errors,[]);
   console.log('PASS '+width+'px: boundless chip, collapsed summary, forge status, card/gear sets, world boss');
  }finally{await context.close();}
 }
});
