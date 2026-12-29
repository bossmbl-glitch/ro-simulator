import assert from 'node:assert/strict';
import {withPreview} from './preview-browser.mjs';
await withPreview({},async(browser,base)=>{
 for(const width of [390,1280]){
  const context=await browser.newContext({viewport:{width,height:900}}),page=await context.newPage();
  page.setDefaultTimeout(12000);
  const errors=[];page.on('pageerror',e=>errors.push(e.message));
  try{
   const key='ro-simulator:card-loadout:v1',card='4678:0:6';
   const raw=()=>page.evaluate(k=>localStorage.getItem(k),key);
   await page.goto(new URL('?page=card-loadout',base).href,{waitUntil:'networkidle'});
   await page.waitForFunction(k=>!!JSON.parse(localStorage.getItem(k))?.draft,key);
   await page.evaluate(({key,card})=>{
    const d=JSON.parse(localStorage.getItem(key));d.owned={[card]:23,"4678:0:5":5};delete d.inventoryJournal;
    d.draft.selected={'garment:0':card};localStorage.setItem(key,JSON.stringify(d));
   },{key,card});
   async function open(){
    await page.reload({waitUntil:'networkidle'});
    await page.getByRole('button',{name:'我的庫存',exact:true}).click();
    {const advanced=page.locator('.inventory-advanced-tools');if(await advanced.getAttribute('open')===null)await advanced.locator('summary').first().click(); }await page.getByText('實體卡片占用對帳',{exact:true}).click();
   }
   await open();
   const region=page.getByRole('region',{name:'實體卡片占用對帳',exact:true});
   const input=region.getByLabel('實體占用清單'),before=await raw();
   const click=name=>region.getByRole('button',{name,exact:true}).click();
   const prepare=async()=>{await region.getByRole('checkbox').check();await click('預覽實體對帳');};
   const b='4678:0:5';
   await input.fill(['甲,x,'+card,'甲,y,'+b,'乙,z,'+card].join('\n'));
   await prepare();await click('確認保存實體對帳');
   const original=await raw(),swap=region.getByRole('region',{name:'批次換卡觀察'});
   const start=async()=>{
    await region.getByText('登記已完成的批次換卡',{exact:true}).click();
    await swap.getByLabel('換卡角色 ID').fill('甲');
   };
   await start();
   const slots=swap.getByLabel('換卡孔位'),counts=swap.getByLabel('未插卡冊');
   const preview=async()=>{await swap.getByRole('checkbox').check();await click('預覽整批換卡');};
   const first='x,'+card+','+b;
   await slots.fill(first+'\ny,'+b+','+card);
   await counts.fill(card+',23,23');await preview();
   assert.match(await swap.innerText(),/缺少未插張數/);
   const lines=card+',23,23\n'+b+',5,5';
   await counts.fill(lines);await preview();
   assert.ok((await swap.innerText()).includes('x · '+card+' → '+b));
   assert.match(await swap.innerText(),/未插 5 → 5/);
   await click('取消換卡預覽');assert.equal(await raw(),original);
   await preview();
   await page.evaluate(key=>{
    const write=Storage.prototype.setItem;window.unblock=()=>Storage.prototype.setItem=write;
    Storage.prototype.setItem=function(k,v){if(k===key)throw new DOMException('quota','QuotaExceededError');return write.call(this,k,v);};
   },key);
   await click('確認保存整批換卡');assert.match(await swap.innerText(),/換卡未保存/);
   assert.equal(await raw(),original);assert.equal(await counts.inputValue(),lines);
   await page.evaluate(()=>window.unblock());await click('確認保存整批換卡');
   await open();
   const saved=JSON.parse(await raw()),state=saved.inventoryJournal.state;
   assert.equal(state.history.length,2);assert.deepEqual(saved.owned,JSON.parse(original).owned);
   assert.equal(state.occupied.x.cardKey,b);assert.equal(state.occupied.y.cardKey,card);
   assert.deepEqual(state.occupied.z,{ownerId:'乙',cardKey:card});
   await start();await slots.fill('y,'+card+','+b);
   await counts.fill(card+',23,24\n'+b+',5,4');await preview();
   assert.match(await swap.innerText(),/未插 23 → 24/);
   assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+2));
   await click('確認保存整批換卡');
   const last=JSON.parse(await raw());
   assert.equal(last.inventoryJournal.state.history.length,3);
   assert.deepEqual(last.owned,{[card]:24,[b]:4});
   assert.deepEqual(last.draft,JSON.parse(before).draft);
   assert.deepEqual(errors,[]);
   console.log('PASS observed swap',width,'cancel, quota retry, permutation, reload, replacement');
  }finally{await context.close();}
 }
});
