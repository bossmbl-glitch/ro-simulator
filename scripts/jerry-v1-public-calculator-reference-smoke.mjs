import assert from 'node:assert/strict';
import {withPreview} from './preview-browser.mjs';
import {openDummyManagement,returnToDummy} from './dummy-role-navigation.mjs';
await withPreview({},async(browser,base)=>{
 for(const width of [390,1280]){
  const context=await browser.newContext({viewport:{width,height:900}}),page=await context.newPage();
  const errors=[];page.on('pageerror',e=>errors.push(e.message));
  page.setDefaultTimeout(15000);
  try{
   await page.goto(new URL('?page=card-loadout&dummy=1',base).href,{waitUntil:'networkidle'});
   await openDummyManagement(page);
   await page.getByRole('combobox',{name:'配裝職業',exact:true}).selectOption('ranger');
   await returnToDummy(page);
   const dummy=page.getByRole('region',{name:'傷害木樁',exact:true});
   const skill=dummy.getByRole('combobox',{name:'目前角色技能',exact:true});
   await skill.waitFor();await skill.selectOption('arrow_storm');
   const reference=dummy.getByRole('region',{name:'HANS 先行版單次傷害參考',exact:true});
   assert.equal(await reference.count(),0);
   const jerry=dummy.getByRole('region',{name:'Jerry 現行版單次傷害估算',exact:true});
   await jerry.waitFor();assert.match(await jerry.innerText(),/普通命中/);
   assert.ok(Number(await jerry.locator('[data-exact-number]').first().getAttribute('data-exact-number').then(x=>x.replaceAll(',','')))>0);
   await dummy.getByRole('combobox',{name:'木樁規則版本',exact:true}).selectOption('reference');
   await reference.waitFor();assert.equal(await jerry.count(),0);
   assert.match(await reference.innerText(),/普通命中/);
   assert.match(await reference.innerText(),/整招全中（3 次）/);
   assert.ok(Number(await reference.locator('[data-exact-number]').first().getAttribute('data-exact-number').then(x=>x.replaceAll(',','')))>0);
   await dummy.getByRole('checkbox',{name:'是否進階三轉'}).check();
   const signature=dummy.getByLabel('進階三轉參考係數');
   await signature.waitFor();
   assert.match(await signature.innerText(),/一般遠征 ×1.5/);
   assert.match(await signature.innerText(),/團本 ×1.3/);
   await dummy.getByRole('combobox',{name:'木樁規則版本',exact:true}).selectOption('compare');
   await jerry.waitFor();await reference.waitFor();
   await skill.selectOption('aimed_bolt');await reference.waitFor();
   const readHit=async()=>Number((await reference.locator('[data-exact-number]').first().getAttribute('data-exact-number')).replaceAll(',',''));
   const before=await readHit();const jerryBefore=await jerry.locator('[data-exact-number]').first().getAttribute('data-exact-number');
   await dummy.getByRole('checkbox',{name:'在本次 HANS 先行單擊試算中選擇此招牌'}).check();
   await reference.getByText('一般遠征 · 小怪 · Lv.1 · 已選招牌（先行試算）',{exact:true}).waitFor();
   assert.ok(Math.abs((await readHit())/before-1.2)<.0001);
   assert.equal(await jerry.locator('[data-exact-number]').first().getAttribute('data-exact-number'),jerryBefore);
   await dummy.getByText('技能與天賦計算來源',{exact:true}).click();
   await dummy.getByRole('region',{name:'HANS 技能相容性與觸發條件'}).waitFor();
   assert.equal(await dummy.locator('.dummy-skill-compatibility [data-compatibility="yes"]').count(),3);

   await skill.selectOption('arcane_shot');
   await reference.waitFor({state:'detached'}); // hybrid power not inferred
   await dummy.getByRole('combobox',{name:'木樁規則版本',exact:true}).selectOption('jerry');
   assert.equal(await reference.count(),0);
   await openDummyManagement(page);
   await page.getByRole('combobox',{name:'配裝職業',exact:true}).selectOption('star_gladiator');
   await returnToDummy(page);
   await skill.selectOption('new_moon_kick');
   await dummy.getByRole('combobox',{name:'木樁規則版本',exact:true}).selectOption('reference');
   await reference.waitFor();
   const primary=Number((await reference.locator('[data-exact-number]').first().getAttribute('data-exact-number')).replaceAll(',',''));
   const secondary=Number((await reference.getByText(/周圍單次命中/).locator('[data-exact-number]').getAttribute('data-exact-number')).replaceAll(',',''));
   assert.ok(Math.abs(secondary/primary-.5)<.0001);
   assert.deepEqual(errors,[]);
   assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+2));
   console.log('PASS HANS public reference isolation',width);
  }finally{await context.close()}
 }
});
