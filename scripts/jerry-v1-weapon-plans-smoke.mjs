import {openDummyManagement,returnToDummy,compactRoleSelector} from './dummy-role-navigation.mjs';
import {dummyCompare,openDummyDetails,chooseDummyTrial,openV2Fields} from './dummy-acceptance-helpers.mjs';
import assert from 'node:assert/strict';
import {withPreview} from './preview-browser.mjs';
await withPreview({},async(browser,base)=>{
 for(const width of [390,1280]){
  const context=await browser.newContext({viewport:{width,height:900}}),page=await context.newPage();
  page.setDefaultTimeout(12000);
  const errors=[];page.on('pageerror',e=>errors.push(e.message));
  try{
   await page.goto(new URL('?page=card-loadout&dummy=1',base).href,{waitUntil:'networkidle'});
   const dummy=page.getByRole('region',{name:'傷害木樁',exact:true});await dummy.waitFor();
   const key='ro-simulator:card-loadout:v1';
   await page.evaluate(key=>{
    const data=JSON.parse(localStorage.getItem(key));
    const blank={off:'shield',extra:{},selected:{},locked:{}};
    data.draft.job='guillotine_cross';
    data.draft.weaponPlans={active:0,stored:[null,blank,{...blank,gearLoadout:{main:{
     itemId:1117,version:'normal:1',quality:2,refine:0,stars:0,affixes:[],skillDamage:{id:'rolling_cutter',bonus:25}
    }}},null]};
    localStorage.setItem(key,JSON.stringify(data));
   },key);
   await page.reload({waitUntil:'networkidle'});await dummy.waitFor();await dummyCompare(dummy);
   const raw=()=>page.evaluate(key=>localStorage.getItem(key),key);
   const before=await raw();
   await dummy.getByText('四武器方案比較（同場景）',{exact:true}).click();
   const compare=dummy.getByRole('button',{name:'比較四個武器方案',exact:true});
   const table=dummy.getByRole('table',{name:'武器方案 DPS',exact:true});
   await dummy.getByLabel('每波命中間隔（秒）',{exact:true}).fill('1');
   await compare.click();await table.waitFor();
   const values=await table.locator('tbody td').allTextContents();
   assert.deepEqual(values.slice(0,4),values.slice(4,8));
   assert.notDeepEqual(values.slice(0,4),values.slice(8,12));
   assert.deepEqual(values.slice(12,16),values.slice(0,4));
   assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+2));
   const duration=dummy.getByLabel('測試時間（秒）',{exact:true});
   await duration.fill('10');assert.equal(await table.count(),0);await duration.fill('30');
   const measured=dummy.getByLabel('實測單次暴擊（選填）',{exact:true});
   await measured.fill('50');assert.equal(await compare.count(),0);await measured.fill('');
   await chooseDummyTrial(dummy,{index:1});
   assert.equal(await dummy.getByRole('tabpanel',{name:'試用卡片',exact:true}).getByRole('button',{name:'比較四個武器方案',exact:true}).count(),0);
   await dummy.getByRole('tab',{name:'傷害戰報',exact:true}).click();
   assert.equal(await table.count(),0,'a trial invalidates stale four-plan results but returning restores original comparison');
   assert.equal(await raw(),before);
   await compare.click();await table.waitFor();
   const click=name=>page.getByRole('button',{name,exact:true}).click();
   await click('武器方案 3');await dummyCompare(dummy);
   await dummy.getByLabel('每波命中間隔（秒）',{exact:true}).fill('1');
   assert.equal(await table.count(),0);
   const all=await dummy.locator('.dummy-metrics').filter({hasText:/^全場 DPS　/}).innerText();
   const primary=await dummy.locator('.dummy-metrics').filter({hasText:/^主目標 DPS　/}).innerText();
   assert.equal(all,'全場 DPS　'+values[8]+' → '+values[10]);
   assert.equal(primary,'主目標 DPS　'+values[9]+' → '+values[11]);
   // Preferences persist only on explicit save, and are scoped to the role draft.
   await dummy.getByText('木樁場景偏好',{exact:true}).click();
   const saveScene=dummy.getByRole('button',{name:'儲存目前木樁場景',exact:true});
   const stored=()=>page.evaluate(key=>JSON.parse(localStorage.getItem(key)),key);
   const prior=await stored();
   await duration.fill('10');assert.ok(!(await stored()).draft.dummyPreferences);
   await saveScene.click();await dummy.getByText(/木樁場景偏好已保存於本機/).waitFor();
   assert.equal((await stored()).draft.dummyPreferences.duration,'10');
   assert.equal((await stored()).draft.dummyPreferences.gap,'1');
   assert.deepEqual((await stored()).owned,prior.owned);
   await openDummyManagement(page);
   const profiles=page.locator('.simulation-profiles');
   await profiles.getByLabel('角色名稱',{exact:true}).fill('場景 A');
   await profiles.getByRole('button',{name:'新增模擬角色',exact:true}).click();
   await profiles.getByLabel('角色名稱',{exact:true}).fill('場景 B');
   await profiles.getByRole('button',{name:'新增模擬角色',exact:true}).click();
   await returnToDummy(page);
   if(!await saveScene.isVisible())await dummy.getByText('木樁場景偏好',{exact:true}).click();
   await duration.fill('20');await measured.fill('123');await saveScene.click();
   const second=await stored();
   assert.equal(second.draft.dummyPreferences.duration,'20');
   assert.equal(Object.hasOwn(second.draft.dummyPreferences,'measured'),false);
   await compactRoleSelector(page).selectOption({label:'場景 A'});
   assert.equal(await duration.inputValue(),'10');
   await compactRoleSelector(page).selectOption({label:'場景 B'});
   assert.equal(await duration.inputValue(),'20');
   await page.reload({waitUntil:'networkidle'});await dummy.waitFor();
   assert.equal(await duration.inputValue(),'20');assert.equal(await measured.inputValue(),'');
   await dummy.getByText('木樁場景偏好',{exact:true}).click();
   const beforeFailure=await raw();
   await page.evaluate(k=>{const fn=Storage.prototype.setItem;window.restorePrefWrite=()=>Storage.prototype.setItem=fn;
    Storage.prototype.setItem=function(name,value){if(name===k)throw new DOMException('quota','QuotaExceededError');return fn.call(this,name,value);};},key);
   await duration.fill('25');await saveScene.click();
   await dummy.getByText(/偏好未保存/).waitFor();assert.equal(await raw(),beforeFailure);assert.equal(await duration.inputValue(),'25');
   await page.evaluate(()=>window.restorePrefWrite());await saveScene.click();
   await dummy.getByText(/木樁場景偏好已保存於本機/).waitFor();
   assert.equal((await stored()).draft.dummyPreferences.duration,'25');assert.deepEqual((await stored()).owned,prior.owned);
   console.log('PASS dummy preferences '+width+'px: explicit save, independent roles, reload, no measurements, quota retry');
   assert.deepEqual(errors,[]);
   console.log('PASS weapon comparison '+width+'px: identical, unknown, guards, unchanged save and actual switch');
  }finally{await context.close();}
 }
});
