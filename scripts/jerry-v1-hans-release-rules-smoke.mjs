import assert from 'node:assert/strict';
import {withPreview} from './preview-browser.mjs';
await withPreview({},async(browser,base)=>{
 for(const width of [390,1280]){
  const ctx=await browser.newContext({viewport:{width,height:900}}),page=await ctx.newPage();page.setDefaultTimeout(20000);
  const errors=[];page.on('pageerror',e=>errors.push(e.message));
  try{
   await page.goto(new URL('?page=items',base).href,{waitUntil:'networkidle'});
   await page.getByRole('button',{name:'查看遊戲版本資料',exact:true}).click();
   const view=page.getByRole('region',{name:'遊戲版本資料瀏覽',exact:true});
   await view.getByText('878 筆符合條件 · 裝備',{exact:true}).waitFor();
   await view.getByText('此版本機制與獨立試算',{exact:true}).click();
   const gear=view.getByRole('region',{name:'版本裝備倍率',exact:true});await gear.waitFor();
   const hell5=gear.getByRole('row').filter({has:page.getByRole('rowheader',{name:'地獄Ⅴ',exact:true})});await hell5.waitFor();
   assert.deepEqual(await hell5.getByRole('cell').allTextContents(),['1.65','2.3','1.13','1.36']);
   assert.match(await gear.innerText(),/主屬性 28、暴擊率 28\.589%/);
   await view.getByRole('button',{name:'歷史節點',exact:true}).click();
   await view.getByRole('combobox',{name:'歷史維基節點'}).selectOption('0.28.35');
   await view.getByText('806 筆符合條件 · 裝備',{exact:true}).waitFor();
   await gear.getByText('難度與整件／額外詞綴倍率',{exact:true}).waitFor();
   assert.equal(await gear.getByRole('rowheader',{name:'地獄Ⅴ',exact:true}).count(),0);
   await view.getByRole('combobox',{name:'版本資料類別'}).selectOption('cards');
   await view.getByText('392 筆符合條件 · 卡片',{exact:true}).waitFor();
   const stack=view.getByRole('region',{name:'版本異●卡疊加戰力',exact:true});
   await stack.getByText(/未登錄 V0\.38/).waitFor();
   await view.getByRole('button',{name:'HANS 先行參考',exact:true}).click();
   await stack.getByRole('combobox',{name:'疊加戰力卡片'}).waitFor();
   await stack.getByRole('combobox',{name:'疊加戰力卡片'}).selectOption('4699');
   await stack.getByRole('spinbutton',{name:'疊加卡張數'}).fill('9');
   await stack.getByRole('spinbutton',{name:'鬼牌暴擊率'}).fill('495');
   await stack.getByText('額外 GS：1,115',{exact:true}).waitFor();
   await stack.getByRole('spinbutton',{name:'疊加卡張數'}).fill('15');
   await stack.getByText('額外 GS：1,088',{exact:true}).waitFor();
   await stack.getByRole('combobox',{name:'疊加戰力卡片'}).selectOption('4708');
   await stack.getByRole('spinbutton',{name:'疊加卡張數'}).fill('2');
   await stack.getByText('額外 GS：0',{exact:true}).waitFor();
   await stack.getByRole('checkbox',{name:'符合來源指定的搭配卡條件'}).check();
   await stack.getByText('額外 GS：31',{exact:true}).waitFor();
   // Current Jerry role must not be silently given new HANS cards; trial is read-only.
   await page.goto(new URL('?page=card-loadout&dummy=1',base).href,{waitUntil:'networkidle'});
   const key='ro-simulator:card-loadout:v1';await page.waitForFunction(k=>!!localStorage.getItem(k),key);
   await page.evaluate(k=>{const d=JSON.parse(localStorage.getItem(k));d.draft.job='guillotine_cross';d.draft.selected={};d.owned={'4694:0:6':9};localStorage.setItem(k,JSON.stringify(d));},key);
   await page.reload({waitUntil:'networkidle'});
   await page.getByRole('group',{name:'配裝分頁'}).getByRole('button',{name:'角色狀態',exact:true}).click();
   const baseline=await page.evaluate(k=>localStorage.getItem(k),key);
   await page.getByText('HANS 先行：異●卡額外戰力',{exact:true}).click();
   const role=page.getByRole('region',{name:'HANS角色疊加戰力參考'});
   await role.getByText(/目前未插入此來源/).waitFor();
   await role.getByText('先行卡片假設試插（不改原配裝）',{exact:true}).click();
   await role.getByRole('spinbutton',{name:'異●瘋兔假設張數',exact:true}).fill('2');
   await role.getByText(/假設配裝額外 GS：125/).waitFor();
   assert.equal(await page.evaluate(k=>localStorage.getItem(k),key),baseline,'no save/inventory modifications');
   assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+2));assert.deepEqual(errors,[]);
   console.log('PASS HANS version-specific rule and read-only current role stack',width);
  }finally{await ctx.close()}
 }
});
