import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {withPreview} from './preview-browser.mjs';
const root='public/data/game-releases/';
const index=JSON.parse(readFileSync(root+'index.json'));
function catalog(version){const s=index.snapshots.find(s=>s.version===version);return JSON.parse(gunzipSync(readFileSync(root+s.packs.catalog.file)))['public/data/catalog.json'];}
const older=catalog('0.28.35'),newer=catalog('0.39.0');
const newItem=newer.items.find(i=>!older.items.some(o=>o.id===i.id));
assert.ok(newItem);
await withPreview({},async(browser,base)=>{
 for(const width of [390,1280]){
  const ctx=await browser.newContext({viewport:{width,height:900}}),page=await ctx.newPage();page.setDefaultTimeout(20000);
  const errors=[];page.on('pageerror',e=>errors.push(e.message));
  const requests=[];page.on('request',r=>requests.push(r.url()));
  try{
   await page.goto(new URL('?page=items',base).href,{waitUntil:'networkidle'});
   const original=await page.evaluate(()=>localStorage.getItem('ro-simulator:card-loadout:v1'));
   await page.getByRole('button',{name:'查看遊戲版本資料',exact:true}).click();
   const view=page.getByRole('region',{name:'遊戲版本資料瀏覽',exact:true});
   await view.getByText('878 筆符合條件 · 裝備',{exact:true}).waitFor();
   const cutoff=view.getByRole('combobox',{name:'Jerry 對照分界',exact:true});
   await view.getByRole('button',{name:'Jerry 對照版',exact:true}).click();
   await view.getByText('尚未設定 Jerry 對照分界',{exact:true}).waitFor();
   await cutoff.selectOption('0.28.35');
   await view.getByText('806 筆符合條件 · 裝備',{exact:true}).waitFor();
   const query=view.getByRole('searchbox',{name:'查詢名稱或 ID',exact:true});
   await query.fill(String(newItem.id));await view.getByText('0 筆符合條件 · 裝備',{exact:true}).waitFor();
   await view.getByRole('button',{name:'HANS 先行參考',exact:true}).click();
   // A new exact ID can be found in HANS later data, not in the earlier Jerry reference.
   await view.getByRole('button',{name:new RegExp(newItem.name)}).first().waitFor();
   await view.getByRole('button',{name:new RegExp(newItem.name)}).first().click();
   await view.getByRole('region',{name:'版本資料明細',exact:true}).waitFor();
   assert.match(await view.getByRole('region',{name:'版本資料明細',exact:true}).innerText(),/0\.39\.0/);
   await query.fill('');
   await view.getByRole('button',{name:'比較 Jerry／先行差異',exact:true}).click();
   const diff=view.getByRole('region',{name:'版本資料差異',exact:true});await diff.waitFor();
   assert.match(await diff.innerText(),/新增 \d+ · 移除 \d+ · 內容修改/);
   await view.getByRole('button',{name:'只看分界後新增／變更',exact:true}).click();
   const futureCount=await view.getByText(/\d+ 筆符合條件 · 裝備/).innerText();
   assert.ok(Number(futureCount.match(/^\d+/)[0])<878);
   await query.fill(String(newItem.id));await view.getByRole('button',{name:new RegExp(newItem.name)}).first().waitFor();
   await query.fill('');await view.getByRole('button',{name:'顯示完整 HANS 版本',exact:true}).click();
   await cutoff.selectOption('0.37.0');
   await view.getByRole('button',{name:'Jerry 對照版',exact:true}).click();
   await view.getByText('878 筆符合條件 · 裝備',{exact:true}).waitFor();
   assert.match(await view.locator('div.release-status').innerText(),/0\.37\.0/);
   await view.getByRole('combobox',{name:'版本資料類別'}).selectOption('cards');
   await view.getByText('482 筆符合條件 · 卡片',{exact:true}).waitFor();
   await view.getByRole('button',{name:'HANS 先行參考',exact:true}).click();
   await view.getByText('492 筆符合條件 · 卡片',{exact:true}).waitFor();
   await query.fill('4604');await view.locator('.release-list').getByRole('button',{name:/闇答萊屍之靴/}).click();
   await view.getByText('副本卡登錄；實際開放、掉落及兌換待遊戲確認。',{exact:true}).waitFor();
   await cutoff.selectOption('0.38.0');
   await view.getByRole('button',{name:'Jerry 對照版',exact:true}).click();
   await view.getByText('0 筆符合條件 · 卡片',{exact:true}).waitFor();
   await query.fill('');await view.getByText('482 筆符合條件 · 卡片',{exact:true}).waitFor();
   await view.getByRole('button',{name:'歷史節點',exact:true}).click();
   await view.getByRole('combobox',{name:'歷史維基節點'}).selectOption('0.28.35');
   await view.getByText('392 筆符合條件 · 卡片',{exact:true}).waitFor();
   await view.getByRole('combobox',{name:'版本資料類別'}).selectOption('skills');
   await view.getByText('246 筆符合條件 · 技能',{exact:true}).waitFor();
   assert.equal(await page.evaluate(()=>localStorage.getItem('ro-simulator:card-loadout:v1')),original);
   assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+2));
   await page.getByRole('button',{name:'返回現有圖鑑／試算',exact:true}).click();
   assert.equal(await view.count(),0);
   assert.ok(!requests.some(url=>/^https?:/.test(url)&&new URL(url).origin!==new URL(base).origin),'unexpected upstream request');
   assert.deepEqual(errors,[]);
   console.log('PASS independent historical version browsing, no model/save change',width);
  }finally{await ctx.close()}
 }
});
