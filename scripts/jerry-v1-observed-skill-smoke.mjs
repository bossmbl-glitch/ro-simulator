import assert from 'node:assert/strict';
import {withPreview} from './preview-browser.mjs';
await withPreview({},async(browser,base)=>{
 for(const width of [390,1280]){
  const context=await browser.newContext({viewport:{width,height:900}}),page=await context.newPage();page.setDefaultTimeout(15000);
  const errors=[];page.on('pageerror',e=>errors.push(e.message));
  try{
   await page.goto(new URL('?page=card-loadout&dummy=1',base).href,{waitUntil:'networkidle'});
   await page.getByRole('combobox',{name:'配裝職業',exact:true}).selectOption('mage');
   const profiles=page.locator('.simulation-profiles');
   await profiles.getByLabel('角色名稱',{exact:true}).fill('測試法師');
   await profiles.getByRole('button',{name:'新增模擬角色',exact:true}).click();
   const original=await page.evaluate(()=>localStorage.getItem('ro-simulator:card-loadout:v1'));
   await page.getByText('其他職業／技能：實測命中模型',{exact:true}).click();
   const region=page.getByRole('region',{name:'其他技能實測命中模型',exact:true});
   const skill=region.getByRole('combobox',{name:'實測技能',exact:true});
   await skill.waitFor();await skill.selectOption('firebolt');
   assert.equal(await skill.locator('option[value="rolling_cutter"]').count(),0);
   const calculate=region.getByRole('button',{name:'計算實測命中模型'});
   assert.equal(await calculate.isEnabled(),false);
   const field=name=>region.getByRole('spinbutton',{name,exact:true});
   for(const [name,value] of [['主目標普通單次直傷','40'],['主目標暴擊單次直傷','100'],['測試秒數','2'],['每波實測命中間隔（秒）','1'],['目標總數','2'],['每波命中目標數','2'],['小怪距主目標（公尺）','1'],['其他目標普通單次直傷','20'],['其他目標暴擊單次直傷','60']])await field(name).fill(value);
   await region.getByText('面板與受擊條件（必須核對）',{exact:true}).click();
   for(const [name,value] of [['原始暴擊率 %（含溢出）','100'],['面板暴擊倍率','2'],['持續傷害加成 %','0'],['HP 加成 %（不含 VIT）','0'],['受擊間隔（秒）','0'],['每次受到的傷害','0'],['角色固定血量 %','100'],['主目標固定血量 %','100'],['角色最大 HP','500'],['裝備／卡片原始迴避 %','0']]) await field(name).fill(value);
   const confirmation=region.getByRole('checkbox',{name:/確認這是同一角色/});
   await confirmation.check();await calculate.click();
   await region.getByText(/全場 DPS：舊模型 160／參考模型 160/).waitFor();
   assert.match(await region.getByText(/主目標 DPS：/).innerText(),/100／參考模型 100/);
   assert.match(await region.getByRole('table').innerText(),/火箭術/);
   assert.equal(await region.getByRole('button',{name:/保存/}).count(),0);
   assert.equal(await page.evaluate(()=>localStorage.getItem('ro-simulator:card-loadout:v1')),original);
   assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+2));
   await field('主目標普通單次直傷').fill('50');assert.equal(await calculate.isEnabled(),false);
   assert.equal(await region.getByText(/全場 DPS：/).count(),0);
   await region.getByRole('combobox',{name:'實測模型比較方式',exact:true}).selectOption('card-parameters');
   assert.equal(await calculate.isEnabled(),false);
   await confirmation.check();await calculate.click();
   await region.getByText(/全場 DPS：基礎參數 160／HANS 12\/29 參數 160/).waitFor();
   assert.match(await region.innerText(),/相同參考 v2 行為/);
   assert.equal(await page.evaluate(()=>localStorage.getItem('ro-simulator:card-loadout:v1')),original);
   assert.deepEqual(errors,[]);
   console.log('PASS observed skill '+width);
  }finally{await context.close()}
 }
});
