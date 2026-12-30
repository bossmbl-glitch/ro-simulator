import assert from 'node:assert/strict';
import {withPreview} from './preview-browser.mjs';
await withPreview({},async(browser,base)=>{
 for(const width of [390,1280]){
  const ctx=await browser.newContext({viewport:{width,height:900}}),page=await ctx.newPage();page.setDefaultTimeout(25000);
  const errors=[];page.on('pageerror',e=>errors.push(e.message));
  try{
   await page.goto(new URL('?page=card-loadout&dummy=1',base).href,{waitUntil:'networkidle'});
   const key='ro-simulator:card-loadout:v1';await page.waitForFunction(k=>!!localStorage.getItem(k),key);
   const baseline=await page.evaluate(k=>localStorage.getItem(k),key);
   await page.goto(new URL('?page=items',base).href,{waitUntil:'networkidle'});
   await page.getByRole('button',{name:'查看遊戲版本資料',exact:true}).click();
   const view=page.getByRole('region',{name:'遊戲版本資料瀏覽',exact:true});
   await view.getByText('878 筆符合條件 · 裝備',{exact:true}).waitFor();
   // RC20 audited mechanics are explicitly historical 0.38; 0.39 is reference-only.
   await view.getByRole('button',{name:'歷史節點',exact:true}).click();
   await view.getByRole('combobox',{name:'歷史維基節點'}).selectOption('0.38.0');
   await view.getByText('878 筆符合條件 · 裝備',{exact:true}).waitFor();
   await view.getByText('此版本機制與獨立試算',{exact:true}).click();
   const gear=view.getByRole('region',{name:'版本裝備倍率',exact:true});
   await gear.getByText('地獄Ⅴ及 T11 裝備取得／升階',{exact:true}).click();
   await gear.getByRole('rowheader',{name:'T11・地獄Ⅴ',exact:true}).last().waitFor();
   assert.match(await gear.innerText(),/升階材料／費用/);
   assert.match(await gear.innerText(),/未公開/);
   await gear.getByText('地獄Ⅴ額外詞綴試算（維基顯示）',{exact:true}).click();
   await gear.getByRole('combobox',{name:'裝備詞綴握持'}).selectOption('2');
   await gear.getByText('主屬性 +56',{exact:true}).waitFor();
   await gear.getByText('暴擊傷害：待核實',{exact:true}).waitFor();
   await view.getByRole('combobox',{name:'版本資料類別'}).selectOption('cards');
   await view.getByText('482 筆符合條件 · 卡片',{exact:true}).waitFor();
   const query=view.getByRole('searchbox',{name:'查詢名稱或 ID'});
   await query.fill('4019');await view.locator('.release-list').getByRole('button',{name:/蜂兵卡片/}).click();
   await view.getByText('版本卡片特效與套裝',{exact:true}).click();
   const detail=view.getByRole('region',{name:'版本卡片特殊能力'});
   await detail.getByRole('option',{name:'地獄Ⅳ／Ⅴ（17）',exact:true}).waitFor({state:'attached'});
   const event=detail.getByRole('region',{name:'HANS 普通卡單次事件試算'});
   await event.getByText(/請先指定該次觸發事件/).waitFor();
   await event.getByRole('combobox',{name:'普通卡單次觸發條件'}).selectOption('confirmed');
   await event.getByRole('spinbutton',{name:'平均單次傷害'}).fill('100');
   await event.getByRole('spinbutton',{name:'實際被彈跳咬到的敵人數'}).fill('4');
   await event.getByText('本次特效傷害合計：244.96 傷害',{exact:true}).waitFor();
   await event.getByRole('combobox',{name:'普通卡單次觸發條件'}).selectOption('not-triggered');
   await event.getByText(/不代表整場傷害為零/).waitFor();
   await detail.getByRole('combobox',{name:'登錄階索引'}).selectOption('17');
   await event.getByRole('combobox',{name:'普通卡單次觸發條件'}).selectOption('confirmed');
   await event.getByRole('spinbutton',{name:'平均單次傷害'}).fill('100');
   await event.getByRole('spinbutton',{name:'實際被彈跳咬到的敵人數'}).fill('4');
   await event.getByText('本次特效傷害合計：1,306.4 傷害',{exact:true}).waitFor();
   await query.fill('4693');await view.locator('.release-list').getByRole('button',{name:/異●波利/}).click();
   const summary=view.getByText('版本卡片特效與套裝',{exact:true});
   if(!await summary.evaluate(el=>el.parentElement.open))await summary.click();
   const calc=view.getByRole('region',{name:'HANS 卡片獨立效果試算'});
   await calc.getByRole('spinbutton',{name:'假設插卡張數'}).fill('6');
   await calc.getByText('傷害延遲比例：100 %',{exact:true}).waitFor();
   await calc.getByRole('combobox',{name:'特效試算戰鬥模式'}).selectOption('world-boss');
   await calc.getByText(/未明示世界王/).waitFor();
   assert.equal(await page.evaluate(k=>localStorage.getItem(k),key),baseline);
   assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+2));
   assert.deepEqual(errors,[]);
   console.log('PASS RC20 HANS: 15 exact event references, new card bounds, T11 gear, no role writes',width);
  }finally{await ctx.close()}
 }
});
