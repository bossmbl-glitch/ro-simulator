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
   await page.reload({waitUntil:'networkidle'});await dummy.waitFor();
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
   assert.equal(values[12],'未設定，傷害未知');
   assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+2));
   const duration=dummy.getByLabel('測試時間（秒）',{exact:true});
   await duration.fill('10');assert.equal(await table.count(),0);await duration.fill('30');
   const measured=dummy.getByLabel('實測單次暴擊（選填）',{exact:true});
   await measured.fill('50');assert.equal(await compare.count(),0);await measured.fill('');
   const trial=dummy.getByRole('combobox',{name:'試用未裝備卡片',exact:true});
   await trial.selectOption({index:1});assert.equal(await compare.count(),0);await trial.selectOption('');
   assert.equal(await raw(),before);
   await compare.click();await table.waitFor();
   const click=name=>page.getByRole('button',{name,exact:true}).click();
   await click('手動配裝');await click('武器方案 3');await click('傷害木樁');
   assert.equal(await table.count(),0);
   const [all,primary]=await dummy.locator('.dummy-metrics').allTextContents();
   assert.equal(all,'全場 DPS　'+values[8]+' → '+values[10]);
   assert.equal(primary,'主目標 DPS　'+values[9]+' → '+values[11]);
   assert.deepEqual(errors,[]);
   console.log('PASS weapon comparison '+width+'px: identical, unknown, guards, unchanged save and actual switch');
  }finally{await context.close();}
 }
});
