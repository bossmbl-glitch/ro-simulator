import {dummyCompare,openDummyDetails,chooseDummyTrial,openV2Fields} from './dummy-acceptance-helpers.mjs';
import assert from 'node:assert/strict';
import {withPreview} from './preview-browser.mjs';
await withPreview({},async(browser,base)=>{
 for(const width of [390,1280]){
  const context=await browser.newContext({viewport:{width,height:900}}),page=await context.newPage();
  page.setDefaultTimeout(15000);
  const errors=[];page.on('pageerror',e=>errors.push(e.message));
  try{
   await page.goto(new URL('?page=card-loadout&dummy=1',base).href,{waitUntil:'networkidle'});
   const dummy=page.getByRole('region',{name:'傷害木樁',exact:true});await dummy.waitFor();
   const key='ro-simulator:card-loadout:v1';
   await page.evaluate(key=>{
    const data=JSON.parse(localStorage.getItem(key));const blank={off:'shield',extra:{},selected:{},locked:{}};
    data.draft.job='guillotine_cross';
    data.draft.selected={...data.draft.selected,'head-top:0':'4148:0:6'};
    data.draft.weaponPlans={active:0,stored:[null,blank,{...blank,gearLoadout:{main:{
     itemId:1117,version:'normal:1',quality:2,refine:0,stars:0,affixes:[],skillDamage:{id:'rolling_cutter',bonus:25}
    }}},null]};
    localStorage.setItem(key,JSON.stringify(data));
   },key);
   await page.reload({waitUntil:'networkidle'});await dummy.waitFor();await dummyCompare(dummy);
   await dummy.getByLabel('每波命中間隔（秒）',{exact:true}).fill('1');
   await dummy.getByLabel('測試時間（秒）',{exact:true}).fill('6');
   await openDummyDetails(dummy.getByText('目前配裝傷害試算',{exact:true}));
   const preview=dummy.getByRole('region',{name:'v2 唯讀試算',exact:true});await preview.waitFor();await openV2Fields(preview);
   await preview.waitFor();assert.equal(await preview.getAttribute('data-equipped-count'),'1');assert.equal(await preview.getAttribute('data-supported-count'),'1');
   const raw=()=>page.evaluate(key=>localStorage.getItem(key),key);
   const before=await raw();
   const calculate=preview.getByRole('button',{name:'重新試算傷害',exact:true});
   const confirm=preview.getByRole('checkbox',{name:'確認本次試算條件'});
   for(const [label,value] of [['角色固定血量 %','100'],['主目標固定血量 %','100'],['角色最大 HP','500'],['裝備與卡片原始迴避 %','0'],['受擊間隔（秒）','0'],['每次受到的傷害','0']]){
    await preview.getByRole('spinbutton',{name:label,exact:true}).fill(value);
   }
   await confirm.check();await calculate.click();
   await preview.getByText(/傷害估算（非遊戲實測）/).waitFor();
   await preview.getByText('v2 四武器方案／單卡移除比較／升階效益',{exact:true}).click();
   const compare=preview.getByRole('region',{name:'v2 同場景方案及單卡比較',exact:true});
   await compare.getByRole('button',{name:'準備四個 v2 武器方案'}).click();
   await compare.getByRole('button',{name:'計算 v2 四方案'}).click();
   const table=compare.getByRole('table',{name:'v2 同場景比較結果'});await table.waitFor();
   const vals=await table.locator('tbody td').allTextContents();
   assert.deepEqual(vals.slice(0,4),vals.slice(4,8));
   assert.notDeepEqual(vals.slice(0,4),vals.slice(8,12));
   assert.deepEqual(vals.slice(12,16),vals.slice(0,4));
   await compare.getByRole('combobox',{name:'v2 移除孔位'}).selectOption('head-top:0');
   await compare.getByRole('button',{name:'準備 v2 單卡移除'}).click();
   await compare.getByRole('button',{name:'計算 v2 單卡移除差值'}).click();
   await table.waitFor();assert.equal(await table.locator('tbody tr').count(),2);
   const texts=await table.locator('tbody td').allTextContents();
   assert.ok(texts.every(t=>t.includes('保留效益')&&t.includes('／')));
   assert.equal(await raw(),before);
   assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+2));
   await dummy.getByLabel('測試時間（秒）',{exact:true}).fill('5');assert.equal(await table.count(),0);
   assert.deepEqual(errors,[]);
   console.log('PASS v2 comparison '+width+'px: exact four plans, actual socket removal, invalidation, unchanged storage');
  }finally{await context.close();}
 }
});
