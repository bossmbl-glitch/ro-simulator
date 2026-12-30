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
   await skill.selectOption('arcane_shot');
   await reference.waitFor({state:'detached'}); // hybrid power not inferred
   await dummy.getByRole('combobox',{name:'木樁規則版本',exact:true}).selectOption('jerry');
   assert.equal(await reference.count(),0);
   assert.deepEqual(errors,[]);
   assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+2));
   console.log('PASS HANS public reference isolation',width);
  }finally{await context.close()}
 }
});
