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
    const d=JSON.parse(localStorage.getItem(key));d.owned={[card]:23};delete d.inventoryJournal;
    d.draft.selected={'garment:0':card};localStorage.setItem(key,JSON.stringify(d));
   },{key,card});
   async function open(){
    await page.reload({waitUntil:'networkidle'});
    await page.getByRole('button',{name:'我的庫存',exact:true}).click();
    await page.getByText('實體卡片占用對帳',{exact:true}).click();
   }
   await open();
   const region=page.getByRole('region',{name:'實體卡片占用對帳',exact:true});
   const input=region.getByLabel('實體占用清單'),before=await raw();
   const click=name=>region.getByRole('button',{name,exact:true}).click();
   const prepare=async()=>{await region.getByRole('checkbox').check();await click('預覽實體對帳');};
   assert.match(await region.innerText(),/總持有待核對/);
   await input.fill('甲,x,'+card+'\n乙,x,'+card);await prepare();
   assert.match(await region.innerText(),/孔位重複/);
   await input.fill('甲,x,999999:0:6');await prepare();assert.match(await region.innerText(),/未知卡片版本/);
   const rows='甲,披肩1:1,'+card+'\n乙,披肩2:1,'+card;
   await input.fill(rows);await prepare();
   assert.match(await region.innerText(),/未插 23 ＋ 實體已插 2 ＝ 總持有 25/);
   await click('取消實體對帳');assert.equal(await raw(),before);
   await prepare();
   await page.evaluate(key=>{
    const write=Storage.prototype.setItem;window.unblock=()=>Storage.prototype.setItem=write;
    Storage.prototype.setItem=function(k,v){if(k===key)throw new DOMException('quota','QuotaExceededError');return write.call(this,k,v);};
   },key);
   await click('確認保存實體對帳');assert.match(await region.innerText(),/對帳未保存/);
   assert.equal(await input.inputValue(),rows);assert.equal(await raw(),before);
   await page.evaluate(()=>window.unblock());await click('確認保存實體對帳');
   const saved=JSON.parse(await raw());
   assert.deepEqual(saved.owned,{[card]:23});assert.deepEqual(saved.draft,JSON.parse(before).draft);
   assert.equal(saved.inventoryJournal.state.history.length,1);
   assert.equal(Object.keys(saved.inventoryJournal.state.occupied).length,2);
   await open();assert.match(await region.innerText(),/總持有 25/);
   assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+2));
   const back=()=>page.getByRole('button',{name:'返回模擬插卡',exact:true}).click();
   await back();
   await page.getByRole('button',{name:'產生代碼',exact:true}).click();
   const code=page.getByLabel('存檔碼',{exact:true}),backup=await code.inputValue();
   assert.deepEqual(JSON.parse(backup).data.inventoryJournal,saved.inventoryJournal);
   await page.getByRole('button',{name:'我的庫存',exact:true}).click();
   await page.getByText('單次收入／批次預覽與歷史',{exact:true}).click();
   await page.getByText('庫存異動歷史（1）',{exact:true}).click();
   await page.getByRole('button',{name:'撤銷此筆',exact:true}).click();
   const after=JSON.parse(await raw());assert.deepEqual(after.owned,saved.owned);
   assert.ok(after.inventoryJournal.state.reconciliationRequired);
   assert.deepEqual(after.inventoryJournal.state.occupied,{});assert.deepEqual(errors,[]);
   await back();
   await code.fill(backup);page.once('dialog',dialog=>dialog.accept());
   await page.getByRole('button',{name:'帶入代碼',exact:true}).click();
   assert.deepEqual(JSON.parse(await raw()).inventoryJournal,saved.inventoryJournal);
   assert.deepEqual(errors,[]);
   console.log('PASS physical',width,'23+2, unknown, duplicate, cancel, quota retry, reload, undo, v1 backup restore');
  }finally{await context.close();}
 }
});
