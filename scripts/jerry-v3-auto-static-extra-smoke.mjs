import {openDummyManagement,returnToDummy} from './dummy-role-navigation.mjs';
import assert from 'node:assert/strict';
import {withPreview} from './preview-browser.mjs';
import {dummyCompare,openDummyDetails,openV2Fields,chooseDummyTrial} from './dummy-acceptance-helpers.mjs';

await withPreview({args:['--no-sandbox']},async(browser,base)=>{
 for(const width of [390,1280]){
  const context=await browser.newContext({viewport:{width,height:900}}),page=await context.newPage();
  page.setDefaultTimeout(20000);
  const errors=[];page.on('pageerror',e=>errors.push(e.message));
  const key='ro-simulator:card-loadout:v1';
  try{
   await page.goto(new URL('?page=card-loadout&dummy=1',base).href,{waitUntil:'networkidle'});
   const dummy=page.getByRole('region',{name:'傷害木樁',exact:true});
   await dummy.waitFor();await page.waitForFunction(k=>!!localStorage.getItem(k),key);
   const selected={'armor:0':'4392:0:6','armor:1':'4674:0:6','accessory-left:0':'4590:0:6','accessory-right:0':'4686:0:6','shoes:0':'27209:0:6','main:0':'27360:0:6'};
   await page.evaluate(({key,selected})=>{
    const state=JSON.parse(localStorage.getItem(key));state.draft={...state.draft,job:'guillotine_cross',off:'shield',selected,statPlan:{...state.draft.statPlan,other:{...state.draft.statPlan.other,luk:400}}};localStorage.setItem(key,JSON.stringify(state));
   },{key,selected});
   await page.reload({waitUntil:'networkidle'});await dummy.waitFor();await dummyCompare(dummy);
   await openDummyManagement(page);
   const profiles=page.locator('.simulation-profiles');
   await profiles.getByLabel('角色名稱',{exact:true}).fill('RC4靜態與目標計數參考驗收');
   await profiles.getByRole('button',{name:'新增模擬角色',exact:true}).click();
   await returnToDummy(page);
   await dummyCompare(dummy);
   await dummy.getByRole('combobox',{name:'主目標',exact:true}).selectOption('boss');
   for(const [label,value] of [['實測單次暴擊（選填）','100'],['測試時間（秒）','6'],['目標總數','2'],['每波命中幾隻','2'],['每波命中間隔（秒）','.5']])await dummy.getByLabel(label,{exact:true}).fill(value);
   await openDummyDetails(dummy.getByText('目前配裝傷害試算',{exact:true}));
   const preview=dummy.getByRole('region',{name:'v2 唯讀試算',exact:true});
   await preview.waitFor();assert.equal(await preview.getAttribute('data-equipped-count'),'6');
   await openV2Fields(preview);
   for(const [label,value] of [['角色固定血量 %','80'],['主目標固定血量 %','1'],['角色最大 HP','500'],['裝備與卡片原始迴避 %','0'],['受擊間隔（秒）','0'],['每次受到的傷害','0']])await preview.getByRole('spinbutton',{name:label,exact:true}).fill(value);
   await preview.getByRole('checkbox',{name:'確認本次試算條件'}).check();
   const raw=await page.evaluate(k=>localStorage.getItem(k),key);
   await preview.getByRole('button',{name:'重新試算傷害',exact:true}).click();
   let totals;try{totals=await preview.getByText(/^全場 DPS：Jerry/).innerText()}catch(err){console.error(await preview.innerText());throw err;}
   const auto=preview.getByRole('region',{name:'V3 本場自動參考',exact:true});
   await auto.getByText('V3 本場自動參考（不計入 DPS）',{exact:true}).click();
   await auto.locator('[data-auto-reference="ready"]').waitFor();
   assert.equal(await auto.locator('[data-auto-slot]').count(),12);
   for(const [slot,card] of Object.entries(selected)){
    const entries=auto.locator('[data-auto-slot="'+slot+'"][data-auto-card-key="'+card+'"]');
    assert.equal(await entries.count(),2);
    for(const entry of await entries.all())await entry.locator('summary').first().click();
   }
   const text=await auto.innerText();
   assert.match(text,/登錄每張常駐 3 座，同階級 1 張/);
   assert.match(text,/基礎宣告台數 3；不是已觀測砲台/);
   assert.match(text,/登錄基礎技能冷卻代價 \+8%/);
   assert.match(text,/目標 target:1（類型未知）首次 6 筆模型直擊發生於 2.5 秒內/);
   assert.match(text,/目標 target:0（主目標首領）首次 5 筆模型直擊發生於 2 秒內/);
   assert.match(text,/首筆機率條件候選：登錄機率 6%/);
   assert.match(text,/首筆機率條件候選：登錄機率 10%/);
   assert.equal((text.match(/首筆機率條件候選/g)||[]).length,4);
   assert.equal((text.match(/僅為條件式層數上限／門檻候選/g)||[]).length,4);
   assert.match(text,/未確認實際層數、刷新、控場或傷害/);
   assert.match(text,/24／24 筆正傷害模型直擊/);
   assert.equal(await preview.getByText(/^全場 DPS：Jerry/).innerText(),totals);
   assert.equal(await page.evaluate(k=>localStorage.getItem(k),key),raw);
   assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+2));
   // An edited advanced field invalidates capture, not merely the totals.
   const hpField=preview.getByRole('spinbutton',{name:'主目標固定血量 %',exact:true});
   await hpField.click();await hpField.press('Control+A');await hpField.press('2');
   await auto.waitFor({state:'detached'});assert.equal(await auto.count(),0);assert.equal(await preview.getByRole('button',{name:'重新試算傷害',exact:true}).isEnabled(),false);
   await hpField.press('Control+A');await hpField.press('1');
   assert.equal(await auto.count(),0,'return to prior numeric input does not revive stale reference');
   await preview.getByRole('checkbox',{name:'確認本次試算條件'}).check();
   await preview.getByRole('button',{name:'重新試算傷害',exact:true}).click();
   await auto.waitFor();
   await chooseDummyTrial(dummy,{index:1});
   await auto.waitFor({state:'detached'});assert.equal(await auto.count(),0,'trial has no automatic reference panel');
   await chooseDummyTrial(dummy,'');
   // Returning to the report starts a fresh default-scene capture automatically.
   // It must not revive the previously expanded V3 result (target HP was 1%).
   await auto.waitFor();
   assert.equal(await auto.locator('[data-auto-reference="ready"]').count(),0,'previous expanded reference must not survive trial');
   await openV2Fields(preview);
   assert.equal(await preview.getByRole('spinbutton',{name:'主目標固定血量 %',exact:true}).inputValue(),'100');
   assert.equal(await preview.getByRole('spinbutton',{name:'角色固定血量 %',exact:true}).inputValue(),'100');
   assert.equal(await dummy.getByLabel('實測單次暴擊（選填）',{exact:true}).inputValue(),'100','original measured hit retained on return');
   assert.equal(await page.evaluate(k=>localStorage.getItem(k),key),raw);
   assert.deepEqual(errors,[]);
   console.log('PASS RC4 V3 current-only static/target candidates '+width+'px');
  }finally{await context.close();}
 }
});
