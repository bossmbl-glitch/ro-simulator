import {openDummyManagement,returnToDummy} from './dummy-role-navigation.mjs';
import {dummyCompare,openDummyDetails,chooseDummyTrial,chooseTrialPlacement,openV2Fields} from './dummy-acceptance-helpers.mjs';
import assert from 'node:assert/strict';
import {withPreview} from './preview-browser.mjs';

await withPreview({},async(browser,base)=>{
 for(const width of [390,1280]){
  const context=await browser.newContext({viewport:{width,height:900}}),page=await context.newPage();
  const errors=[];page.on('pageerror',e=>errors.push(e.message));
  try{
   await page.goto(new URL('?page=card-loadout&dummy=1',base).href,{waitUntil:'networkidle'});
   const dummy=page.getByRole('region',{name:'傷害木樁',exact:true});
   const storageKey='ro-simulator:card-loadout:v1';
   await dummy.waitFor();await page.waitForFunction(k=>!!localStorage.getItem(k),storageKey);
   await page.evaluate(key=>{
    const data=JSON.parse(localStorage.getItem(key));data.draft.job='guillotine_cross';
    data.draft.selected={...data.draft.selected,'accessory-left:0':'4430:0:6'};
    localStorage.setItem(key,JSON.stringify(data));
   },storageKey);
   await page.reload({waitUntil:'networkidle'});await dummy.waitFor();await dummyCompare(dummy);
   await openDummyManagement(page);
   const profiles=page.locator('.simulation-profiles');
   await profiles.getByLabel('角色名稱',{exact:true}).fill('合成 v2 試卡');
   await profiles.getByRole('button',{name:'新增模擬角色',exact:true}).click();
   await returnToDummy(page);
   const raw=()=>page.evaluate(key=>localStorage.getItem(key),storageKey);
   await page.waitForFunction(k=>!!JSON.parse(localStorage.getItem(k)).characters.activeId,storageKey);
   const before=await raw();
   await dummyCompare(dummy);
   const toggle=dummy.getByText('目前配裝傷害試算',{exact:true});
   await openDummyDetails(toggle);
   await dummy.getByRole('tab',{name:'試用卡片',exact:true}).click();
   const trial=dummy.getByRole('combobox',{name:'試用卡片',exact:true});
   await trial.selectOption('4238');
   const compare=dummy.getByRole('region',{name:'v2 試卡唯讀比較',exact:true});
   const result=compare.getByRole('region',{name:'v2 試卡比較結果',exact:true});
   const table=result.getByRole('table',{name:'v2 試卡 DPS 差值',exact:true});
   assert.equal(await compare.count(),0,'no comparison before explicit compatible hole');
   const selectVersion=dummy.getByRole('combobox',{name:'試用卡片階級',exact:true});
   await selectVersion.selectOption('4238:0:5');
   await chooseTrialPlacement(dummy,{slotId:'accessory-left:1',mode:'insert'});
   await compare.waitFor();assert.equal(await selectVersion.inputValue(),'4238:0:5');
   const calculate=compare.getByRole('button',{name:'開始試算',exact:true});
   const confirm=compare.getByRole('checkbox',{name:'確認兩套配裝的試算條件',exact:true});
   // A complete current role can start immediately, without manually entering nine fields.
   assert.equal(await calculate.isEnabled(),true);
   assert.equal(await confirm.isVisible(),false);
   await calculate.click();await table.waitFor();
   assert.equal(await table.locator('tbody tr').count(),8);
   const initialInsertedDeltas=await table.locator('[data-trial-dps-delta]').evaluateAll(nodes=>nodes.map(n=>Number(n.dataset.trialDpsDelta)));
   const fill=async()=>{
    await openDummyDetails(compare.getByText('進階：情境與面板資料',{exact:true}));
    for(const [label,value] of [
     ['角色固定血量 %','100'],['主目標固定血量 %','100'],['受擊間隔（秒）','0'],['每次受到的傷害','0'],
     ['目前配裝最大 HP','500'],['試用配裝最大 HP','600'],['目前配裝原始裝備與卡片迴避 %','0'],['試用配裝原始裝備與卡片迴避 %','0'],
    ])await compare.getByLabel(label,{exact:true}).fill(value);
    assert.equal(await calculate.isEnabled(),false);
    assert.equal(await confirm.isChecked(),false);
    await confirm.check();await calculate.click();await table.waitFor();
   };
   await fill();
   const inserted=await table.innerText();
   const finite=()=>table.locator('[data-trial-dps-delta]').evaluateAll(nodes=>nodes.map(n=>Number(n.dataset.trialDpsDelta)));
   const first=await finite();assert.equal(first.length,8);assert.ok(first.every(Number.isFinite));
   await result.getByText('試卡傷害來源（目前／試用）',{exact:true}).click();
   assert.equal(await result.getByText(/連鎖閃電：未配置／.*正傷害/).count(),2);
   assert.equal(await result.getByRole('button',{name:/保存/}).count(),0);
   await chooseTrialPlacement(dummy,{slotId:'accessory-left:0',mode:'replace'});
   await compare.getByText(/替換原卡片/).waitFor();
   assert.equal(await result.count(),0);
   await fill();assert.notEqual(await table.innerText(),inserted);
   await selectVersion.selectOption('4238:0:6');
   assert.equal(await compare.count(),0,'a version change clears the old selected hole and result');
   await chooseTrialPlacement(dummy,{slotId:'accessory-left:0',mode:'replace'});
   assert.equal(await result.count(),0);
   await fill();
   await dummy.getByRole('button',{name:/調整戰鬥設定/}).click();
   assert.equal(await result.count(),0,'return to report clears the transient comparison');
   assert.equal(await dummy.getByRole('button',{name:'保存本次木樁至角色歷史',exact:true}).isEnabled(),true);
   await dummy.getByLabel('實測單次暴擊（選填）',{exact:true}).fill('100');
   await chooseDummyTrial(dummy,'4238',{slotId:'accessory-left:1',mode:'insert'});
   await compare.waitFor();assert.equal(await calculate.isEnabled(),true);
   await selectVersion.selectOption('4238:0:5');await chooseTrialPlacement(dummy,{slotId:'accessory-left:1',mode:'insert'});
   await compare.waitFor();await calculate.click();await table.waitFor();
   assert.deepEqual(await finite(),initialInsertedDeltas,'trial estimate independent of original role measured crit');
   await chooseDummyTrial(dummy,'');await dummy.getByRole('region',{name:'v2 唯讀試算',exact:true}).waitFor();
   assert.equal(await dummy.getByLabel('實測單次暴擊（選填）',{exact:true}).inputValue(),'100','original role measured value survives trial, without being used for trial');
   assert.equal(await raw(),before,'transient trial must not write role, inventory or history');
   assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+2));
   assert.deepEqual(errors,[]);
   console.log('PASS v2 trial '+width+'px: exact-version legal insertion/replacement, measured-input isolation, automatic baseline and manual confirmation, no writes');
  }finally{await context.close();}
 }
});
