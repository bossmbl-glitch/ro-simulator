import {openDummyManagement,returnToDummy} from './dummy-role-navigation.mjs';
import {dummyCompare,openDummyDetails,chooseDummyTrial,openV2Fields} from './dummy-acceptance-helpers.mjs';
import {wrapDummyV2} from '../src/historical-dps.ts';
import {captureDummyV2} from '../src/dummy-v2-adapter.ts';
import {dummyV2Sources} from '../src/dummy-v2-report.ts';
import assert from 'node:assert/strict';
import {withPreview} from './preview-browser.mjs';
await withPreview({},async(browser,base)=>{
 for(const width of [390,1280]){
  const context=await browser.newContext({viewport:{width,height:900}}),page=await context.newPage();page.setDefaultTimeout(15000);
  const errors=[];page.on('pageerror',e=>errors.push(e.message));
  try{
   await page.goto(new URL('?page=card-loadout&dummy=1',base).href,{waitUntil:'networkidle'});
   const dummy=page.getByRole('region',{name:'傷害木樁',exact:true});await dummy.waitFor();
   await openDummyManagement(page);
   await page.getByRole('combobox',{name:'配裝職業',exact:true}).selectOption('guillotine_cross');await returnToDummy(page);await dummyCompare(dummy);
   const bag=await page.evaluate(()=>JSON.parse(localStorage.getItem('ro-simulator:card-loadout:v1')).owned);
   await dummy.getByLabel('實測單次暴擊（選填）',{exact:true}).fill('100');
   const saveDps=dummy.getByRole('button',{name:'保存本次木樁至角色歷史',exact:true});
   assert.equal(await saveDps.isEnabled(),false);
   await openDummyManagement(page);
   const profiles=page.locator('.simulation-profiles');
   await profiles.getByLabel('角色名稱',{exact:true}).fill('木樁歷史測試');
   await profiles.getByRole('button',{name:'新增模擬角色',exact:true}).click();
   await returnToDummy(page);await dummyCompare(dummy);
   await dummy.getByLabel('實測單次暴擊（選填）',{exact:true}).fill('100');
   assert.equal(await saveDps.isEnabled(),true);
   const initialRaw=await page.evaluate(()=>localStorage.getItem('ro-simulator:card-loadout:v1'));
   await dummy.getByText('實測 DPS 與模型誤差',{exact:true}).click({timeout:3000});
   const observed=dummy.getByRole('region',{name:'實測DPS登記',exact:true});
   const actualAll=observed.getByRole('spinbutton',{name:'手填實測全場 DPS',exact:true});
   const actualMain=observed.getByRole('spinbutton',{name:'手填實測主目標 DPS',exact:true});
   const confirmObserved=observed.getByRole('checkbox',{name:'我已核對實測為目前角色、配裝與場景',exact:true});
   await actualAll.fill('125');await actualMain.fill('500');
   assert.equal(await confirmObserved.isEnabled(),false);assert.equal(await saveDps.isEnabled(),false);
   await actualAll.fill('500');await actualMain.fill('125');
   assert.equal(await saveDps.isEnabled(),false);await confirmObserved.check();
   assert.equal(await saveDps.isEnabled(),true);
   assert.match(await observed.innerText(),/估算 − 手填實測/);
   assert.equal(await page.evaluate(()=>localStorage.getItem('ro-simulator:card-loadout:v1')),initialRaw);
   await saveDps.click();
   await dummy.getByText(/上次木樁結果與場景已保存/).waitFor();
   const snapshots=()=>page.evaluate(()=>{const d=JSON.parse(localStorage.getItem('ro-simulator:card-loadout:v1'));return d.characters.profiles[d.characters.activeId].snapshots;});
   const frozen=(await snapshots())[0].result.dps;
   assert.equal(frozen.status,'recorded-model');assert.equal(frozen.basis,'measured-input-estimate');
   assert.equal(frozen.measuredCrit,100);assert.equal(frozen.jerry.inputs.duration,30);assert.equal(frozen.jerry.hits.length,4);
   assert.deepEqual(frozen.observedDps,{all:500,primary:125});
   assert.ok(frozen.jerry.allDps>0&&frozen.jerry.primaryDps<=frozen.jerry.allDps);
   await chooseDummyTrial(dummy,{index:1});
   assert.equal(await dummy.getByRole('tabpanel',{name:'試用卡片',exact:true}).getByRole('button',{name:/保存/}).count(),0);
   await dummy.getByRole('tab',{name:'傷害戰報',exact:true}).click();
   await dummy.getByText('實測 DPS 與模型誤差',{exact:true}).click();
   assert.equal(await actualAll.inputValue(),'');assert.equal(await actualMain.inputValue(),'');
   assert.equal(await saveDps.isEnabled(),true);
   assert.equal((await snapshots()).length,1);

   // Opt in only after the unchanged default v1 flow. No implicit v2 write.
   const toggle=dummy.getByText('目前配裝傷害試算',{exact:true});
   const preview=dummy.getByRole('region',{name:'v2 唯讀試算',exact:true});
   await preview.waitFor();
   const before=await snapshots();
   await actualAll.fill('800');await confirmObserved.check();
   await dummy.getByLabel('每波命中間隔（秒）',{exact:true}).fill('1');
   assert.equal(await actualAll.inputValue(),'');assert.equal(await confirmObserved.isChecked(),false);
   await openDummyDetails(toggle);await openV2Fields(preview);
   const calculate=preview.getByRole('button',{name:'重新試算傷害',exact:true});
   const confirm=preview.getByRole('checkbox',{name:'確認本次試算條件'});
   const field=name=>preview.getByRole('spinbutton',{name,exact:true});
   assert.ok(await calculate.isVisible());
   for(const [label,value] of [['角色固定血量 %','80'],['主目標固定血量 %','90'],['角色最大 HP','500'],
    ['裝備與卡片原始迴避 %','0'],['受擊間隔（秒）','0.00000001'],['每次受到的傷害','20']]){
    await field(label).fill(value);
   }
   await confirm.check();await calculate.click();
   await preview.getByText(/超過 14,400 次/).waitFor();
   await field('受擊間隔（秒）').fill('1');
   assert.equal(await calculate.isEnabled(),false);
   await confirm.check();await calculate.click();
   await preview.getByText(/傷害估算（非遊戲實測）/).waitFor();
   await preview.getByText('來源傷害（Jerry／參考）',{exact:true}).click();
   await preview.getByText(/^迴旋斬：/).waitFor();
   assert.match(await preview.getByText(/^迴旋斬：/).innerText(),/正傷害 120 次）／.*正傷害 120 次）/);
   await preview.getByText('燃燒・伊芙莉特：未配置／未配置',{exact:true}).waitFor();
   assert.equal(await preview.getByRole('button',{name:'保存 v2 木樁歷史',exact:true}).isEnabled(),true);
   assert.deepEqual(await snapshots(),before,'preview does not implicitly save');
   assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+2));
   const diagnostics=preview.getByRole('region',{name:'v2 傷害事件診斷',exact:true});
   const model=diagnostics.getByRole('combobox',{name:'診斷模型',exact:true});
   const scope=diagnostics.getByRole('combobox',{name:'診斷範圍',exact:true});
   const source=diagnostics.getByRole('combobox',{name:'明細來源',exact:true});
   const rows=diagnostics.getByRole('list',{name:'模型事件明細'}).getByRole('listitem');
   assert.equal(await model.count(),0);
   await diagnostics.getByRole('button',{name:'追蹤本次事件'}).click();
   await model.waitFor();
   assert.equal(await model.inputValue(),'jerry');assert.equal(await scope.inputValue(),'all');
   await diagnostics.getByText(/正傷害命中 120 次/).waitFor();
   assert.equal(await rows.count(),10);
   const firstTrace=await rows.first().innerText();
   assert.match(firstTrace,/事件 ID：jerry:0/);
   assert.match(firstTrace,/模型公式代入：100/);
   assert.match(firstTrace,/因果父事件 ID：原始直擊，無父事件/);
   await diagnostics.getByText('比較兩個模型的傷害與命中',{exact:true}).click();
   const comparison=diagnostics.getByRole('table',{name:'同場景雙模型比較'});
   const totals=comparison.getByRole('row').filter({hasText:'合計'}).getByRole('cell');
   await comparison.waitFor();
   assert.match(await totals.nth(0).innerText(),/／120$/);
   assert.equal(await totals.nth(2).innerText(),'0／0');
   const timeline=diagnostics.getByRole('table',{name:'分段模型傷害',exact:true});
   assert.equal(await timeline.count(),0);
   await diagnostics.getByText('傷害時間軸',{exact:true}).click();
   await timeline.waitFor();
   const checkTimeline=async(index,hits)=>{
    const bins=await timeline.locator('tbody tr').evaluateAll(rows=>rows.map(r=>[Number(r.cells[1].dataset.damage),Number(r.cells[2].textContent)]));
    assert.equal(bins.length,6);
    assert.equal(bins.reduce((n,b)=>n+b[1],0),hits);
    const cells=await timeline.locator('td[data-damage]').evaluateAll(nodes=>nodes.map(n=>[n.dataset.damage,n.textContent]));
    assert.equal(cells.length,7);
    for(const [raw,label] of cells){
     assert.ok(Number(raw)>0);
     assert.equal(label,Number(raw).toLocaleString('zh-TW',{maximumFractionDigits:2}));
    }
    const damage=await timeline.locator('tfoot td').first().getAttribute('data-damage');
    const count=await timeline.locator('tfoot td').last().innerText();
    assert.equal(damage+'／'+count,await totals.nth(index).innerText());
    assert.ok(Math.abs(bins.reduce((n,b)=>n+b[0],0)-Number(damage))<=Number(damage)*1e-12);
   };
   await checkTimeline(0,120);
   await diagnostics.getByRole('button',{name:'下一頁事件'}).click();
   await diagnostics.getByText('共 120 筆 · 第 2／12 頁',{exact:true}).waitFor();
   await source.selectOption('direct');
   await diagnostics.getByText('共 120 筆 · 第 1／12 頁',{exact:true}).waitFor();
   assert.equal(await rows.first().innerText(),firstTrace);
   await checkTimeline(0,120);
   await scope.selectOption('main');await checkTimeline(0,30);
   await model.selectOption('reference');
   await checkTimeline(1,30);
   console.log('PASS v2 timeline '+width+'px: opt-in intervals, model totals, scopes, independent of detail filters');
   await diagnostics.getByText(/正傷害命中 30 次/).waitFor();
   assert.equal(await source.inputValue(),'');
   assert.match(await totals.nth(1).innerText(),/／30$/);
   assert.equal(await totals.nth(2).innerText(),'0／0');
   console.log('PASS v2 same-scene comparison '+width+'px: all and primary hits and deltas');
   assert.ok((await rows.allInnerTexts()).every(line=>line.includes('主目標')&&line.includes('迴旋斬 · 直擊')));
   assert.match(await rows.first().innerText(),/事件 ID：reference:0/);
   assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+2));
   await field('主目標固定血量 %').fill('');
   assert.equal(await diagnostics.count(),0);
   console.log('PASS v2 event diagnostics '+width+'px: opt-in worker, model, scope, filter, pages and invalidation');
   assert.equal(await preview.getByRole('status').count(),0);
   assert.equal(await calculate.isEnabled(),false);
   await chooseDummyTrial(dummy,{index:1});
   await dummy.getByRole('tabpanel',{name:'試用卡片'}).getByRole('region',{name:'比較試用傷害',exact:true}).waitFor();
   assert.equal(await dummy.getByRole('tabpanel',{name:'試用卡片',exact:true}).getByRole('button',{name:/保存/}).count(),0);
   await dummy.getByRole('tab',{name:'傷害戰報',exact:true}).click();
   await toggle.click();
   assert.deepEqual(await snapshots(),before);
   assert.deepEqual(await page.evaluate(()=>JSON.parse(localStorage.getItem('ro-simulator:card-loadout:v1')).owned),bag);
   console.log('PASS v2 preview '+width+'px: budget, explicit confirmation, invalidation, no snapshot or bag writes');

   // The primary report is now auto-recaptured on return. Scope legacy
   // ranking checks to the legacy table so the two independent reports never mix.
   const legacyTable=dummy.getByRole('table',{name:'新舊版本傷害排名',exact:true});
   const legacyReport=dummy.getByRole('region',{name:'完整模型戰報',exact:true}).filter({has:page.getByRole('table',{name:'新舊版本傷害排名',exact:true})});
   const amounts=()=>legacyTable.locator('[data-damage]').evaluateAll(nodes=>nodes.map(n=>Number(n.getAttribute('data-damage'))));
   const all=await amounts();assert.ok(all.length>=2&&all.every(n=>Number.isFinite(n)&&n>0));
   await dummy.getByText('查看試算依據',{exact:true}).click();assert.deepEqual(await amounts(),all);
   // Evidence note follows the exact trial identity without modifying a save.
   await dummy.getByRole('tab',{name:'試用卡片',exact:true}).click();
   const evidence=dummy.getByRole('tabpanel',{name:'試用卡片'}).getByText(/伏擊（4678）：歷史圖鑑/);
   assert.equal(await evidence.count(),0);
   await dummy.getByLabel('搜尋卡片',{exact:true}).fill('傘蜥王');
   await chooseDummyTrial(dummy,'4678');
   await openDummyDetails(dummy.getByRole('tabpanel',{name:'試用卡片'}).getByText('進階：來源與限制',{exact:true}));
   await evidence.waitFor();
   assert.match(await evidence.innerText(),/未受到傷害.*並非要求站立不動.*實際判定仍待核/);
   assert.equal(await dummy.getByRole('tabpanel',{name:'試用卡片',exact:true}).getByRole('button',{name:/保存/}).count(),0);
   await dummy.getByRole('tab',{name:'傷害戰報',exact:true}).click();
   await dummy.getByRole('tab',{name:'試用卡片',exact:true}).click();
   await dummy.getByLabel('搜尋卡片',{exact:true}).fill('');
   await dummy.getByRole('tab',{name:'傷害戰報',exact:true}).click();
   assert.equal(await evidence.count(),0);
   assert.deepEqual(await amounts(),all);
   assert.deepEqual(await snapshots(),before);
   await legacyReport.getByRole('combobox',{name:/^排名依據/}).selectOption('primary');
   const primary=await amounts();assert.ok(primary.every((n,i)=>n>0&&n<=all[i]));
   await legacyReport.getByRole('combobox',{name:/^排名依據/}).selectOption('all');assert.deepEqual(await amounts(),all);
   await dummy.getByLabel('測試時間（秒）',{exact:true}).fill('1');assert.notDeepEqual(await amounts(),all);
   assert.deepEqual((await snapshots())[0].result.dps,frozen);
   assert.doesNotMatch(await dummy.innerText(),/hans-ro-fanwiki|ro\.hans-webgametw\.com/);
   await openDummyManagement(page);
   await profiles.getByRole('button',{name:'保存角色快照',exact:true}).click();
   const ordinary=(await snapshots())[1].result.dps;
   assert.equal(ordinary.status,'not-recorded','ordinary GS snapshot must not reuse stale DPS');
   await profiles.getByText('歷史快照（2）',{exact:true}).click();
   const archived=profiles.getByRole('region',{name:'手填實測 DPS 與模型差異',exact:true});
   assert.match(await archived.innerText(),/全場.*500/s);assert.match(await archived.innerText(),/主目標.*125/s);
   assert.equal((await snapshots())[0].result.dps.observedDps.all,500);
   await page.reload({waitUntil:'networkidle'});await profiles.getByText('歷史快照（2）',{exact:true}).click();
   assert.match(await archived.innerText(),/全場.*500/s);assert.match(await archived.innerText(),/主目標.*125/s);
   assert.deepEqual((await snapshots())[0].result.dps,frozen);


   assert.deepEqual(await page.evaluate(()=>JSON.parse(localStorage.getItem('ro-simulator:card-loadout:v1')).owned),bag);
   assert.deepEqual(errors,[]);assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+2));
   // Exercise the real reader in this isolated context only. Keep the v1 and GS snapshots.
   const first=(await snapshots())[0];
   const scene={modelId:first.rulesVersionId,job:first.draft.job,skill:'rolling_cutter',level:1,mode:'raid',skillBonus:0,
    trial:false,signatureEnabled:false,burnCrit:false,unmodeledCards:[],duration:1,gap:2,targetCount:1,targetsHit:1,
    radius:1,hurtGap:0,crit:0,critMultiplier:2,dotBonus:0,hpBonus:0,burnMultiplier:1,
    incomingDamage:0,playerHp:80,primaryHp:90,primaryBoss:false,playerMaxHp:100,rawGearCardFlee:0,
    catalogIds:[],abilities:[],direct:{basis:'measured-input-estimate',measuredCrit:246,overflow:0}};
   const pair=captureDummyV2({dummySources:dummyV2Sources,simulateTrainingDummy(s){
    const report=Object.fromEntries(dummyV2Sources.map(k=>[k,{damage:0,primary:0,hits:0,activations:0}]));
    const damage=s.direct(0,false);
    report.direct={damage,primary:damage,hits:1,activations:1};return report;
   }},scene,{trialId:'',hurtGap:'0',incomingDamage:'0',playerHp:'80',primaryHp:'90',measured:'246',jerrySignature:'1'});
   const draft={...first.draft,selected:{}};
   const dps=wrapDummyV2(pair,scene.modelId,draft,10000);
   const key='ro-simulator:card-loadout:v1';
   await page.evaluate(({key,snapshot})=>{
    const d=JSON.parse(localStorage.getItem(key));
    d.characters.profiles[d.characters.activeId].snapshots.push(snapshot);
    localStorage.setItem(key,JSON.stringify(d));
   },{key,snapshot:{...first,id:'synthetic-v2',draft,result:{...first.result,dps}}});
   await page.reload({waitUntil:'networkidle'});
   await profiles.getByText('歷史快照（3）',{exact:true}).click();
   const row=profiles.locator('li').filter({hasText:'rolling-cutter-dummy-v2'}).first();
   await row.getByText('查看凍結的木樁場景與每目標輸入',{exact:true}).click();
   await row.getByText(/手填實測單次暴擊：246/).waitFor();
   await row.getByText(/查看 41 個來源/).click();
   await row.getByText('迴旋斬：123／123',{exact:true}).waitFor();
   await row.getByText('燃燒・地獄火柱：0／0',{exact:true}).waitFor();
   assert.deepEqual((await snapshots()).map(s=>s.result.dps),[frozen,ordinary,dps]);
   assert.equal((await snapshots())[1].result.dps.status,'not-recorded');
   assert.deepEqual(await page.evaluate(k=>JSON.parse(localStorage.getItem(k)).owned,key),bag);
   assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+2));
   const corrupt=await page.evaluate(k=>{
    const d=JSON.parse(localStorage.getItem(k));
    delete d.characters.profiles[d.characters.activeId].snapshots[2].result.dps.pair.reference.report.pillarBurn;
    const raw=JSON.stringify(d);localStorage.setItem(k,raw);return raw;
   },key);
   await page.reload({waitUntil:'networkidle'});
   await page.getByText(/角色資料損毀，已停止自動儲存/).first().waitFor();
   assert.equal(await page.evaluate(k=>localStorage.getItem(k),key),corrupt);
   assert.deepEqual(errors,[]);
   console.log('PASS dummy '+width+'px: measured input, detail/ranking stability, scenario invalidation, unchanged bag');
  }finally{await context.close();}
 }
 for(const width of [390,1280])await checkMixedTrace(browser,base,width);
});

// Both parent-captured effects and pooled burn are configured through the
// ordinary draft format, in an independent synthetic browser context.
async function checkMixedTrace(browser,base,width){
 const context=await browser.newContext({viewport:{width,height:900}});
 const page=await context.newPage();page.setDefaultTimeout(15000);
 const errors=[];page.on('pageerror',error=>errors.push(error.message));
 const key='ro-simulator:card-loadout:v1';
 try{
  await page.goto(new URL('?page=card-loadout&dummy=1',base).href,{waitUntil:'networkidle'});
  const dummy=page.getByRole('region',{name:'傷害木樁',exact:true});
  await dummy.waitFor();await page.waitForFunction(k=>!!localStorage.getItem(k),key);
  // Legal six-lap cards: Pharaoh (headgear), Owl Baron and Ifrit (accessories).
  // The simulator permits simulated inserts independent of the real bag.
  const selected={'head-top:0':'4148:0:6','accessory-left:0':'4238:0:6','accessory-right:0':'4430:0:6'};
  await page.evaluate(({key,selected})=>{
   const state=JSON.parse(localStorage.getItem(key));
   // Use the live model's extra LUK, not a recorded panel (excluded from live model).
   state.draft={...state.draft,job:'guillotine_cross',selected,statPlan:{...state.draft.statPlan,other:{...state.draft.statPlan.other,luk:400}}};
   localStorage.setItem(key,JSON.stringify(state));
  },{key,selected});
  await page.reload({waitUntil:'networkidle'});await dummy.waitFor();await dummyCompare(dummy);
  await openDummyManagement(page);
  const profiles=page.locator('.simulation-profiles');
  await profiles.getByLabel('角色名稱',{exact:true}).fill('合成特效追溯驗收');
  await profiles.getByRole('button',{name:'新增模擬角色',exact:true}).click();
  await returnToDummy(page);await dummyCompare(dummy);
  for(const [label,value] of [['實測單次暴擊（選填）','100'],['測試時間（秒）','6'],
   ['目標總數','2'],['每波命中幾隻','2'],['每波命中間隔（秒）','1']]){
   await dummy.getByLabel(label,{exact:true}).fill(value);
  }
  await openDummyDetails(dummy.getByText('目前配裝傷害試算',{exact:true}));
  const preview=dummy.getByRole('region',{name:'v2 唯讀試算',exact:true});await preview.waitFor();await openV2Fields(preview);
  await preview.waitFor();assert.equal(await preview.getAttribute('data-equipped-count'),'3');assert.equal(await preview.getAttribute('data-supported-count'),'3');
  await openDummyDetails(preview.getByText('本次模型條件、卡片與來源說明',{exact:true}));
  const crit=await preview.getByText(/^暴擊率 /).innerText();
  assert.ok(Number(crit.match(/^暴擊率 ([\d.]+)%/)?.[1])>=100,'synthetic LUK ensures every modeled hit is critical');
  const field=name=>preview.getByRole('spinbutton',{name,exact:true});
  for(const [label,value] of [['角色固定血量 %','80'],['主目標固定血量 %','90'],['角色最大 HP','500'],
   ['裝備與卡片原始迴避 %','0'],['受擊間隔（秒）','0'],['每次受到的傷害','0']]){
   await field(label).fill(value);
  }
  const raw=await page.evaluate(k=>localStorage.getItem(k),key);
  const stored=JSON.parse(raw);
  assert.deepEqual(stored.draft.selected,selected);
  await preview.getByRole('checkbox',{name:'確認本次試算條件'}).check();
  await preview.getByRole('button',{name:'重新試算傷害',exact:true}).click();
  const result=preview.getByText(/^傷害估算（非遊戲實測）/);
  await result.waitFor();
  const overview=await preview.getByText(/^全場 DPS：Jerry/).innerText();
  const diagnostics=preview.getByRole('region',{name:'v2 傷害事件診斷',exact:true});
  await diagnostics.getByRole('button',{name:'追蹤本次事件'}).click();
  const model=diagnostics.getByRole('combobox',{name:'診斷模型',exact:true});
  const scope=diagnostics.getByRole('combobox',{name:'診斷範圍',exact:true});
  const source=diagnostics.getByRole('combobox',{name:'明細來源',exact:true});
  await model.waitFor();
  const rows=diagnostics.getByRole('list',{name:'模型事件明細'}).getByRole('listitem');
  const next=diagnostics.getByRole('button',{name:'下一頁事件'});
  const comparison=diagnostics.getByRole('table',{name:'同場景雙模型比較'});
  await diagnostics.getByText('比較兩個模型的傷害與命中',{exact:true}).click();
  const totalRow=comparison.getByRole('row').filter({hasText:'合計'});
  const numberText=/[+-]?(?:\d+(?:\.\d+)?(?:e[+-]?\d+)?)/i;
  const sourceNames={direct:'迴旋斬 · 直擊',thunder:'連鎖閃電',pharaoh:'法老詛咒',ifrit:'燃燒・伊芙莉特'};
  function parseEvent(line){
   const [headline,idLine,formulaLine,parentLine]=line.trim().split(/\n+/).map(s=>s.trim());
   assert.match(idLine,/^事件 ID：(?:jerry|reference):\d+$/);
   assert.match(formulaLine,/^模型公式代入：/);
   assert.match(parentLine,/^因果父事件 ID：/);
   const id=idLine.slice('事件 ID：'.length);
   const formula=formulaLine.slice('模型公式代入：'.length);
   const parent=parentLine.slice('因果父事件 ID：'.length);
   const source=Object.keys(sourceNames).find(k=>headline.includes(sourceNames[k]));
   const amount=Number(headline.match(new RegExp('('+numberText.source+') 傷害$','i'))?.[1]);
   assert.ok(source&&Number.isFinite(amount)&&amount>0,line);
   return {id,formula,parent,source,headline,amount};
  }
  async function readPages(){
   const events=[];
   for(let pageIndex=0;;pageIndex++){
    assert.ok(pageIndex<20,'unexpected unbounded detail pagination');
    const count=await rows.count();assert.ok(count>0&&count<=10);
    events.push(...(await rows.allInnerTexts()).map(parseEvent));
    assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+2));
    if(!await next.isEnabled())break;
    await next.click();
   }
   assert.equal(new Set(events.map(e=>e.id)).size,events.length);
   return events;
  }
  for(const [modelIndex,modelId] of ['jerry','reference'].entries()){
   await model.selectOption(modelId);await scope.selectOption('all');
   assert.equal(await source.inputValue(),'');
   const summary=await diagnostics.getByText(/^模型總傷 /).innerText();
   const totals=await totalRow.getByRole('cell').allInnerTexts();
   const all=await readPages();
   assert.ok(all.every(e=>e.id.startsWith(modelId+':')));
   const byId=new Map(all.map(e=>[e.id,e]));
   for(const effect of ['thunder','pharaoh','ifrit']){
    const subset=all.filter(e=>e.source===effect);assert.ok(subset.length>0,effect+' must produce positive events');
    if(effect==='ifrit'){
     assert.ok(subset.every(e=>e.formula==='未捕獲，未知'&&e.parent.includes('無法指定唯一父事件')));
    }else{
     assert.ok(new Set(subset.map(e=>e.parent)).size>=2,effect+' needs distinct trigger IDs');
     for(const e of subset){
      const parent=byId.get(e.parent);assert.ok(parent&&parent.source==='direct',e.id+' exact parent must be a direct event in same model');
      assert.ok(parent.headline.includes('直擊')&&parent.formula==='100');
      const parts=e.formula.split(' * ').map(Number);
      assert.equal(parts.length,2);assert.ok(parts.every(n=>Number.isFinite(n)&&n>0));
      assert.equal(parts[0],parent.amount);
      assert.equal(parts[0]*parts[1],e.amount);
     }
    }
    await source.selectOption(effect);
    assert.deepEqual(await readPages(),subset,effect+' filtering must preserve ID, parent, operands and contribution');
    assert.equal(await diagnostics.getByText(/^模型總傷 /).innerText(),summary);
    assert.deepEqual(await totalRow.getByRole('cell').allInnerTexts(),totals);
    assert.equal(await preview.getByText(/^全場 DPS：Jerry/).innerText(),overview);
   }
   // Compare the visible detailed leaf entries with the original diagnostic total.
   const [damage,hits]=totals[modelIndex].split('／').map(Number);
   assert.equal(hits,all.length);
   assert.ok(Math.abs(all.reduce((sum,e)=>sum+e.amount,0)-damage)<=damage*1e-10);
   await source.selectOption('');await scope.selectOption('main');
   const main=all.filter(e=>e.headline.includes('主目標'));
   assert.deepEqual(await readPages(),main);
   const primaryTotals=await totalRow.getByRole('cell').allInnerTexts();
   const [primaryDamage,primaryHits]=primaryTotals[modelIndex].split('／').map(Number);
   assert.equal(primaryHits,main.length);
   assert.ok(Math.abs(main.reduce((sum,e)=>sum+e.amount,0)-primaryDamage)<=primaryDamage*1e-10);
  }
  assert.equal(await page.evaluate(k=>localStorage.getItem(k),key),raw,'v2 diagnostic and filters must not save');
  assert.deepEqual(errors,[]);
  console.log('PASS v2 mixed event provenance '+width+'px: actual thunder/pharaoh and burn, parent/operand tuples, filters, totals, no persistence or overflow');
 }finally{await context.close();}
}
