import {openDummyManagement,returnToDummy} from './dummy-role-navigation.mjs';
import assert from 'node:assert/strict';
import {withPreview} from './preview-browser.mjs';
import {dummyCompare,openDummyDetails,openV2Fields,chooseDummyTrial} from './dummy-acceptance-helpers.mjs';
await withPreview({args:['--no-sandbox']},async(browser,base)=>{
 for(const width of [390,1280]){
  const context=await browser.newContext({viewport:{width,height:900}}),page=await context.newPage();page.setDefaultTimeout(20000);
  const errors=[];page.on('pageerror',e=>errors.push(e.message));const key='ro-simulator:card-loadout:v1';
  try{
   await page.goto(new URL('?page=card-loadout&dummy=1',base).href,{waitUntil:'networkidle'});
   const dummy=page.getByRole('region',{name:'傷害木樁',exact:true});await dummy.waitFor();
   await page.waitForFunction(k=>!!localStorage.getItem(k),key);
   const selected={'main:0':'4487:0:6','main:1':'300009:0:6','main:2':'4688:0:6','garment:0':'4988:0:6','armor:0':'4220:0:6','head-top:0':'4311:0:6','accessory-left:0':'4430:0:6','accessory-right:0':'4430:0:5'};
   await page.evaluate(({key,selected})=>{const state=JSON.parse(localStorage.getItem(key));state.draft={...state.draft,job:'guillotine_cross',off:'shield',selected,statPlan:{...state.draft.statPlan,other:{...state.draft.statPlan.other,luk:400}}};localStorage.setItem(key,JSON.stringify(state));},{key,selected});
   await page.reload({waitUntil:'networkidle'});await dummy.waitFor();await dummyCompare(dummy);
   await openDummyManagement(page);
   const profiles=page.locator('.simulation-profiles');
   await profiles.getByLabel('角色名稱',{exact:true}).fill('RC10目前配裝涵蓋驗收');
   await profiles.getByRole('button',{name:'新增模擬角色',exact:true}).click();await returnToDummy(page);await dummyCompare(dummy);
   const summary=dummy.locator('[data-current-config-coverage]');await openDummyDetails(summary.locator('summary').first());
   assert.match(await summary.innerText(),/本場未完成現行 V2／固定命中計算/);
   for(const [category,n] of [['shared-v2',3],['reference',2],['panel-only',2],['unknown',1]]){
    const group=summary.locator('[data-config-category="'+category+'"]');await openDummyDetails(group.locator('summary').first());
    assert.equal(await group.locator('[data-config-slot]').count(),n);
   }
   for(const [slot,card] of Object.entries(selected))assert.equal(await summary.locator('[data-config-slot="'+slot+'"][data-config-card-key="'+card+'"]').count(),1);
   assert.match(await summary.innerText(),/同類 2 孔，非單卡貢獻/);
   const sets=summary.locator('[data-config-sets]');await openDummyDetails(sets.locator('summary').first());
   assert.equal(await sets.locator('[data-config-set="K4487"]').getAttribute('data-config-set-category'),'shared-partial');
   assert.equal(await sets.locator('[data-config-set="S9"]').getAttribute('data-config-set-category'),'reference');
   assert.match(await sets.innerText(),/未達成員門檻/);
   await dummy.getByRole('combobox',{name:'主目標',exact:true}).selectOption('boss');
   for(const [label,value] of [['實測單次暴擊（選填）','100'],['測試時間（秒）','15'],['目標總數','2'],['每波命中幾隻','2'],['每波命中間隔（秒）','.5']])await dummy.getByLabel(label,{exact:true}).fill(value);
   await openDummyDetails(dummy.getByText('v2 模型預覽／尚未驗證伊芙莉特刷新',{exact:true}));
   const preview=dummy.getByRole('region',{name:'v2 唯讀試算',exact:true});await preview.getByText(/已裝備 8 張卡/).waitFor();
   await openV2Fields(preview);
   for(const [label,value] of [['角色固定血量 %','80'],['主目標固定血量 %','1'],['角色最大 HP','500'],['裝備與卡片原始迴避 %','0'],['受擊間隔（秒）','0'],['每次受到的傷害','0'],['Jerry 倍率','1']])await preview.getByRole('spinbutton',{name:label,exact:true}).fill(value);
   await preview.getByRole('checkbox',{name:'我已核對本次場景與 v2 條件'}).check();
   const saved=await page.evaluate(k=>localStorage.getItem(k),key);
   await preview.getByRole('button',{name:'計算 v2 預覽',exact:true}).click();
   const totals=await preview.getByText(/^全場 DPS：Jerry/).innerText();
   assert.match(await summary.innerText(),/已有本場現行 V2／固定命中戰報/);
   const right=summary.locator('[data-config-slot="accessory-right:0"]');
   assert.match(await right.innerText(),/燃燒・伊芙莉特 本場有正傷害/);
   await right.getByRole('button',{name:'查看此卡'}).click();
   const effects=dummy.getByRole('region',{name:'完整卡片及套裝特效圖鑑',exact:true});await effects.waitFor();
   const ifrit=effects.locator('[data-card-id="4430"]');
   await page.waitForFunction(()=>document.activeElement?.parentElement?.dataset.cardId==='4430'&&document.activeElement.parentElement.open);
   assert.equal(await ifrit.getByLabel('效果版本').inputValue(),'4430:0:5','second exact duplicate version selected');
   await dummy.getByRole('tab',{name:'傷害戰報',exact:true}).click();
   assert.equal(await preview.getByText(/^全場 DPS：Jerry/).innerText(),totals);
   await sets.locator('[data-config-set="K4487"]').getByRole('button',{name:'查看套裝'}).click();
   await page.waitForFunction(()=>document.activeElement?.parentElement?.dataset.setId==='K4487'&&document.activeElement.parentElement.open);
   await dummy.getByRole('tab',{name:'傷害戰報',exact:true}).click();
   assert.equal(await preview.getByText(/^全場 DPS：Jerry/).innerText(),totals);
   await preview.getByRole('spinbutton',{name:'主目標固定血量 %',exact:true}).fill('2');
   assert.match(await summary.innerText(),/本場未完成現行 V2／固定命中計算/);
   assert.doesNotMatch(await summary.innerText(),/本場有正傷害/);
   await chooseDummyTrial(dummy,{index:1});
   await dummy.getByRole('tab',{name:'傷害戰報',exact:true}).click();assert.match(await summary.innerText(),/正在試卡/);
   await chooseDummyTrial(dummy,'');
   assert.equal(await page.evaluate(k=>localStorage.getItem(k),key),saved);
   assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+2));
   // Fixed-hit path also uses same current configuration summary, no role data write.
   await openDummyManagement(page);
   await page.getByRole('combobox',{name:'配裝職業',exact:true}).selectOption('mage');
   await returnToDummy(page);
   await dummyCompare(dummy);
   await openDummyDetails(dummy.getByText('其他職業／技能：模型與進階校正',{exact:true}));
   const observed=dummy.getByRole('region',{name:'其他技能實測命中模型',exact:true});
   const skill=observed.getByRole('combobox',{name:'目前試算技能',exact:true});await skill.waitFor();await skill.selectOption('firebolt');
   const field=name=>observed.getByRole('spinbutton',{name,exact:true});
   await observed.getByText('進階：手動實測校正（選用）',{exact:true}).click();
   for(const [name,value] of [['主目標普通單次直傷','40'],['主目標暴擊單次直傷','100'],['測試秒數','2'],['每波實測命中間隔（秒）','1'],['目標總數','2'],['每波命中目標數','2'],['小怪距主目標（公尺）','1'],['其他目標普通單次直傷','20'],['其他目標暴擊單次直傷','60']])await field(name).fill(value);
   await openDummyDetails(observed.getByText('面板與受擊條件（必須核對）',{exact:true}));
   for(const [name,value] of [['原始暴擊率 %（含溢出）','100'],['面板暴擊倍率','2'],['持續傷害加成 %','0'],['HP 加成 %（不含 VIT）','0'],['受擊間隔（秒）','0'],['每次受到的傷害','0'],['角色固定血量 %','100'],['主目標固定血量 %','100'],['角色最大 HP','500'],['裝備／卡片原始迴避 %','0']])await field(name).fill(value);
   const observedSaved=await page.evaluate(k=>localStorage.getItem(k),key);
   await observed.getByRole('checkbox',{name:/確認這是同一角色/}).check();
   await observed.getByRole('button',{name:'計算實測命中模型'}).click();await observed.getByText(/全場 DPS：/).waitFor();
   await openDummyDetails(summary.locator('summary').first());
   assert.match(await summary.innerText(),/已有本場現行 V2／固定命中戰報/);
   await field('主目標普通單次直傷').fill('50');assert.match(await summary.innerText(),/本場未完成現行 V2／固定命中計算/);
   assert.equal(await page.evaluate(k=>localStorage.getItem(k),key),observedSaved);
   assert.deepEqual(errors,[]);
   console.log('PASS exact current configuration coverage, V2 and fixed-hit invalidation '+width+'px');
  }finally{await context.close();}
 }
});
