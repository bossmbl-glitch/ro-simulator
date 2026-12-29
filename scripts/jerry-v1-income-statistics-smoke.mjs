import assert from 'node:assert/strict';
import {withPreview} from './preview-browser.mjs';
import {createManualInventory,previewManualInventory,commitManualInventory} from '../src/manual-inventory.ts';
const put=(journal,request)=>commitManualInventory(journal,previewManualInventory(journal,request));
const income=(id,at,counts)=>({id,at,operations:[{kind:'income',counts}]});
let journal=createManualInventory({'4678:0:6':100});
journal=put(journal,income('sunday','2026-12-27T15:59:59Z',{'4678:0:6':3}));
journal=put(journal,income('monday','2026-12-27T16:00:00Z',{'4678:0:6':2,'4678:0:5':4}));
journal=put(journal,income('new-year','2026-12-31T16:00:00Z',{'4678:0:5':1}));
journal=put(journal,income('reversed','2026-12-20T00:00:00Z',{'4430:0:6':45}));
journal=put(journal,{id:'undo-reversed',at:'2026-12-29T00:00:00Z',undo:'reversed'});
journal=put(journal,{id:'correction',at:'2026-12-29T00:00:00Z',operations:[{kind:'set-bag',counts:{'4678:0:4':80}}]});
await withPreview({},async(browser,base)=>{
 for(const width of [390,1280]){
  const context=await browser.newContext({viewport:{width,height:900}}),page=await context.newPage();page.setDefaultTimeout(15000);
  const errors=[];page.on('pageerror',e=>errors.push(e.message));
  try{
   const key='ro-simulator:card-loadout:v1';
   await page.goto(new URL('?page=card-loadout',base).href,{waitUntil:'networkidle'});await page.locator('.simulation-profiles').waitFor();
   await page.evaluate(({key,journal})=>{const data=JSON.parse(localStorage.getItem(key));data.owned=journal.state.bag;data.inventoryJournal=journal;localStorage.setItem(key,JSON.stringify(data));},{key,journal});
   await page.reload({waitUntil:'networkidle'});
   await page.getByRole('button',{name:'我的庫存',exact:true}).click();
   const incomePanel=page.locator('.inventory-income');await incomePanel.locator('summary').first().click();
   const before=await page.evaluate(key=>JSON.parse(localStorage.getItem(key)),key);
   assert.deepEqual(before.inventoryJournal,journal);
   await incomePanel.getByText('單次收入日／週／月統計',{exact:true}).click();
   const stats=incomePanel.getByRole('region',{name:'單次收入統計',exact:true});
   const total=stats.getByLabel('收入統計總計',{exact:true});
   assert.match(await total.innerText(),/已確認 3 批 · 10 張.*已撤銷 1 批.*歷史 1 筆/);
   const dates=()=>stats.locator('[data-income-period]').evaluateAll(nodes=>nodes.map(n=>[n.getAttribute('data-income-period'),Number(n.getAttribute('data-income-cards'))]));
   assert.deepEqual(await dates(),[['2027-01-01',1],['2026-12-28',6],['2026-12-27',3]]);
   const period=stats.getByRole('combobox',{name:'收入統計週期',exact:true});
   await period.selectOption('week');assert.deepEqual(await dates(),[['2026-12-28',7],['2026-12-21',3]]);
   await period.selectOption('month');assert.deepEqual(await dates(),[['2027-01',1],['2026-12',9]]);
   await stats.locator('[data-income-period="2026-12"] summary').click();
   assert.match(await stats.locator('[data-income-period="2026-12"]').innerText(),/4678:0:6.*5 張/s);
   assert.match(await stats.locator('[data-income-period="2026-12"]').innerText(),/4678:0:5.*4 張/s);
   assert.deepEqual(await page.evaluate(key=>JSON.parse(localStorage.getItem(key)),key),before,'viewing statistics must not write the existing records');
   await incomePanel.getByLabel('收入批次編號').fill('additional-income');
   await incomePanel.getByLabel('單次收入文字').fill('4678:0:6,2');
   await incomePanel.getByRole('button',{name:'預覽收入',exact:true}).click();
   await incomePanel.getByRole('button',{name:'確認收入入帳',exact:true}).click();
   assert.match(await total.innerText(),/已確認 4 批 · 12 張/);
   await incomePanel.getByText('庫存異動歷史（7）',{exact:true}).click();
   const lastUndo=incomePanel.getByRole('button',{name:'撤銷此筆',exact:true}).last();
   await lastUndo.click();
   assert.match(await total.innerText(),/已確認 3 批 · 10 張.*已撤銷 2 批/);
   assert.deepEqual(await page.evaluate(key=>JSON.parse(localStorage.getItem(key)).owned,key),before.owned);
   assert.deepEqual(errors,[]);assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+2));
   console.log('PASS income statistics '+width+'px: Taiwan periods, exact versions, excluded correction/undo, live income/undo, no read-side mutation');
  }finally{await context.close();}
 }
});
