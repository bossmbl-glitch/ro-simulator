import assert from 'node:assert/strict';
import {withPreview} from './preview-browser.mjs';
await withPreview({},async(browser,base)=>{
 const context=await browser.newContext({viewport:{width:390,height:900}}),page=await context.newPage();page.setDefaultTimeout(15000);
 const errors=[];page.on('pageerror',e=>errors.push(e.message));
 try{
  await page.goto(new URL('?page=card-loadout',base).href,{waitUntil:'networkidle'});await page.locator('.simulation-profiles').waitFor();
  await page.getByRole('button',{name:'產生代碼',exact:true}).click();
  const legacy=JSON.parse(await page.getByLabel('存檔碼',{exact:true}).inputValue()),data=legacy.data;
  delete data.characters;delete data.inventoryJournal;
  data.owned={'4678:0:6':23};data.cardPrices={'4678:0:6':12.5};
  data.raidRecipes={'synthetic-recipe':{source:'synthetic-source',count:3,fee:null}};
  data.draft.ascensionTargets={defaultGoal:2,byCard:{4678:3},bySlot:{'garment:0':{cardId:4678,goal:'replace'}},currentGs:'1234',chapterFilter:'all'};
  const plan=Object.fromEntries(['off','extra','selected','locked','required','equipmentGs','gearLoadout'].flatMap(k=>data.draft[k]===undefined?[]:[[k,data.draft[k]]]));
  data.draft.weaponPlans={active:2,stored:Array.from({length:4},()=>structuredClone(plan))};
  data.saves=Array.from({length:4},(_,i)=>({name:'合成舊存檔 '+(i+1),draft:structuredClone(data.draft)}));
  await page.getByLabel('存檔碼',{exact:true}).fill(JSON.stringify(legacy));page.once('dialog',dialog=>dialog.accept());
  await page.getByRole('button',{name:'帶入代碼',exact:true}).click();
  await page.waitForFunction(()=>JSON.parse(localStorage.getItem('ro-simulator:card-loadout:v1')).saves.every(s=>s?.name?.startsWith('合成舊存檔')));
  await page.getByRole('button',{name:'產生代碼',exact:true}).click();
  const roundTrip=JSON.parse(await page.getByLabel('存檔碼',{exact:true}).inputValue()).data;
  for(const key of ['saves','owned','cardPrices','raidRecipes'])assert.deepEqual(roundTrip[key],data[key],key+' preserved in old v1/Drive payload');
  assert.equal(roundTrip.draft.weaponPlans.scope,'full-v1');assert.equal(roundTrip.draft.weaponPlans.active,2);assert.equal(roundTrip.draft.weaponPlans.stored[2],null);for(const p of roundTrip.draft.weaponPlans.stored.filter(Boolean))assert.deepEqual(p.selected,data.draft.selected);assert.deepEqual(roundTrip.draft.ascensionTargets,data.draft.ascensionTargets);
  assert.equal(Object.keys(roundTrip.characters.profiles).length,0);assert.deepEqual(roundTrip.inventoryJournal.state.bag,data.owned);
  await page.evaluate(()=>{const key='ro-simulator:card-loadout:v1',data=JSON.parse(localStorage.getItem(key));data.inventoryJournal.state.bag['4678:0:6']=999;localStorage.setItem(key,JSON.stringify(data));});
  await page.reload({waitUntil:'networkidle'});await page.locator('.simulation-profiles').waitFor();
  await page.getByRole('button',{name:'我的庫存',exact:true}).click();await page.locator('.inventory-income>summary').click();
  assert.match(await page.locator('.inventory-income').getByRole('alert').innerText(),/已停用入帳/);
  assert.equal(await page.evaluate(()=>JSON.parse(localStorage.getItem('ro-simulator:card-loadout:v1')).owned['4678:0:6']),23);
  await page.getByRole('navigation',{name:'網站工具',exact:true}).getByRole('link',{name:'私人更新管理',exact:true}).click();
  assert.match(await page.locator('.private-updates').innerText(),/存檔或交易歷史無效/);
  assert.deepEqual(errors,[]);console.log('PASS v1 compatibility: four saves/plans, prices/recipes/overrides, Drive payload shape, corrupt journal blocked');
 }finally{await context.close();}
});
