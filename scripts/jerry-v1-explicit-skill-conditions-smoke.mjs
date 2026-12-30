import assert from 'node:assert/strict';
import {withPreview} from './preview-browser.mjs';
import {openDummyManagement,returnToDummy} from './dummy-role-navigation.mjs';
await withPreview({},async(browser,base)=>{
 for(const width of [390,1280]){
  const context=await browser.newContext({viewport:{width,height:900}}),page=await context.newPage();
  const errors=[];page.on('pageerror',e=>errors.push(e.message));page.setDefaultTimeout(15000);
  try{
   await page.goto(new URL('?page=card-loadout&dummy=1',base).href,{waitUntil:'networkidle'});
   await openDummyManagement(page);await page.getByRole('combobox',{name:'配裝職業',exact:true}).selectOption('ranger');await returnToDummy(page);
   const dummy=page.getByRole('region',{name:'傷害木樁',exact:true});
   const skill=dummy.getByRole('combobox',{name:'目前角色技能',exact:true});await skill.selectOption('aimed_bolt');
   const jerry=dummy.getByRole('region',{name:'Jerry 現行版條件試算',exact:true});await jerry.waitFor();
   const stun=jerry.getByRole('combobox',{name:'目標已暈眩',exact:true});assert.equal(await stun.inputValue(),'');assert.equal(await jerry.locator('[data-jerry-explicit-hit]').count(),0);
   await stun.selectOption('no');const hit=()=>jerry.locator('[data-jerry-explicit-hit]').getAttribute('data-jerry-explicit-hit').then(Number);const ordinary=await hit();assert.ok(ordinary>0);
   await stun.selectOption('yes');await page.waitForFunction(ordinary=>{const value=Number(document.querySelector('[data-jerry-explicit-hit]')?.getAttribute('data-jerry-explicit-hit'));return Math.abs(value/ordinary-2)<1e-8;},ordinary);assert.ok(Math.abs((await hit())/ordinary-2)<1e-8);
   const version=dummy.getByRole('combobox',{name:'木樁規則版本',exact:true});await version.selectOption('reference');await jerry.waitFor({state:'detached'});assert.equal(await version.inputValue(),'reference');assert.equal(await jerry.count(),0);
   await skill.selectOption('blitz_beat');const hans=dummy.getByRole('region',{name:'HANS 多目標明確命中試算',exact:true});await hans.waitFor();await hans.getByText('多目標技能試算（HANS 先行）',{exact:true}).click();
   const mechanic=hans.getByRole('combobox',{name:'HANS 觸發方式'});assert.equal(await mechanic.inputValue(),'');await mechanic.selectOption('falcon-dive');await hans.getByRole('combobox',{name:'主目標命中次數',exact:true}).waitFor({state:'visible'});
   assert.equal(await hans.getByRole('table',{name:'各目標命中試算'}).count(),0);
   const selects=hans.locator('select').all();const controls=await selects;await controls[1].selectOption('3');for(let i=2;i<controls.length;i++)await controls[i].selectOption(i===2?'1':'0');
   const table=hans.getByRole('table',{name:'各目標命中試算'});await table.waitFor();assert.match(await table.innerText(),/23.1/);assert.equal(await table.getByRole('row').count(),controls.length);
   // Select events can resolve before React commits the version switch. Require
   // actual DOM removal, not hidden content or a zero-result approximation.
   await version.selectOption('jerry');await hans.waitFor({state:'detached'});assert.equal(await version.inputValue(),'jerry');assert.equal(await hans.count(),0);
   await skill.selectOption('aimed_bolt');await dummy.locator('[data-jerry-explicit-condition="aimed_bolt"]').waitFor({state:'visible'});await jerry.waitFor({state:'visible'});assert.equal(await stun.inputValue(),'');
   // Repeat using the actual native select keyboard path, not a scripted DOM event.
   await version.scrollIntoViewIfNeeded();await version.focus();await version.press('ArrowDown');await version.press('Enter');await jerry.waitFor({state:'detached'});assert.equal(await version.inputValue(),'reference');
   await skill.selectOption('blitz_beat');await hans.waitFor({state:'visible'});await hans.getByText('多目標技能試算（HANS 先行）',{exact:true}).click();assert.equal(await hans.getByRole('combobox',{name:'HANS 觸發方式'}).inputValue(),'');
   await version.scrollIntoViewIfNeeded();await version.focus();await version.press('Home');await version.press('Enter');await hans.waitFor({state:'detached'});assert.equal(await version.inputValue(),'jerry');assert.equal(await hans.count(),0);
   assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+2));assert.deepEqual(errors,[]);
   console.log('PASS explicit Jerry and HANS conditions',width);
  }finally{await context.close()}
 }
});
