import assert from 'node:assert/strict';
import {withPreview} from './preview-browser.mjs';
import {openDummyDetails} from './dummy-acceptance-helpers.mjs';
await withPreview({},async(browser,base)=>{
 for(const width of [390,1280]){
  const context=await browser.newContext({viewport:{width,height:900}}),page=await context.newPage();page.setDefaultTimeout(15000);
  const errors=[];page.on('pageerror',e=>errors.push(e.message));
  try{
   await page.goto(new URL('?page=card-loadout&dummy=1',base).href,{waitUntil:'networkidle'});
   const dummy=page.getByRole('region',{name:'傷害木樁',exact:true});await dummy.waitFor();
   await dummy.getByRole('tab',{name:'卡片特效',exact:true}).click();
   const effects=dummy.getByRole('region',{name:'完整卡片及套裝特效圖鑑',exact:true});await effects.waitFor();
   await effects.getByRole('button',{name:'查看全部',exact:true}).click();
   const before=await page.evaluate(()=>localStorage.getItem('ro-simulator:card-loadout:v1'));
   async function open(id){
    await effects.getByLabel('卡片特效搜尋').fill(String(id));
    const card=effects.locator('[data-card-id="'+id+'"]');await card.waitFor();
    await openDummyDetails(card.locator('summary').first());
    await openDummyDetails(card.locator('[data-card-advanced]>summary'));
    const panel=card.locator('[data-v3-repeat-reference="'+id+'"]');
    assert.equal(await panel.count(),1,'repeat panel '+id);
    await openDummyDetails(panel.locator('summary').first());
    return {card,panel};
   }
   async function config(panel,choice,count='2',first='1',every='2',duration='30'){
    await panel.getByLabel('重複事件類型').selectOption(choice);
    await panel.getByLabel('重複情境模式').selectOption('ordinary');
    await panel.getByLabel('事件角色').selectOption('player');
    await panel.getByLabel('情境總期間（秒）').fill(duration);
    await panel.getByLabel('事件時序').selectOption('count');
    await panel.getByLabel(choice==='ready-cast'?'首次就緒時間（秒）':choice==='move-hit'?'首次移動確認時間（秒）':'首次事件時間（秒）').fill(first);
    await panel.getByLabel('重複次數').fill(count);
    await panel.getByLabel('每次間隔（秒）').fill(every);
   }
   async function clickResult(panel){
    await panel.getByRole('button',{name:'查看重複事件參考'}).click();
    const result=panel.getByRole('region',{name:'明確重複事件結果',exact:true});await result.waitFor();
    assert.match(await result.innerText(),/不加入 DPS/);
    assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+2),'overflow / '+width);
    return result;
   }
   let {card:detail,panel}=await open(4145);
   assert.ok(await detail.locator('[data-v3-reference="4145"]').count()>=1,'original reference preserved');
   await config(panel,'ready-cast','2','8','8');
   await panel.getByLabel('每次就緒後施法延遲（秒）').fill('1');
   await panel.getByLabel('明確施放技能 ID').fill('rolling_cutter');
   await panel.getByLabel('效果前剩餘冷卻（秒）').fill('14');
   let result=await clickResult(panel);
   assert.match(await result.innerText(),/已執行隔離參考模型/);
   assert.equal(await result.getByText(/參考縮減 7 秒/).count(),2);
   // Blank field remains unknown rather than retaining old result or guessing a cast.
   await panel.getByLabel('明確施放技能 ID').fill('');
   assert.equal(await result.count(),0);
   result=await clickResult(panel);assert.match(await result.innerText(),/未代入|省略 2 筆/);

   ({panel}=await open(4357));await config(panel,'hit');
   await panel.getByLabel('命中／擊殺目標 ID（擊殺可留空）').fill('scenario-target');
   await panel.getByLabel(/^目標類型/).selectOption('normal');
   await panel.getByLabel('判定前 HP').fill('5');await panel.getByLabel('最大 HP').fill('100');
   result=await clickResult(panel);assert.match(await result.innerText(),/血量門檻符合；未推定擊殺/);
   assert.doesNotMatch(await result.innerText(),/單次參考傷害/);
   await config(panel,'kill','3','1','1');
   await panel.getByLabel(/^目標類型/).selectOption('normal');
   await panel.getByLabel('明確擊殺來源').selectOption('execute4357');
   result=await clickResult(panel);assert.match(await result.innerText(),/3 層/);

   ({panel}=await open(4144));await config(panel,'revive');
   await panel.getByLabel('平均單次命中（選填）').fill('100');
   await panel.getByLabel('範圍候選目標 ID（選填）').fill('target-a');
   await panel.getByLabel('範圍目標類型').selectOption('normal');
   await panel.getByLabel('實際假設距離（公尺）',{exact:true}).fill('2');
   await panel.getByLabel('範圍目標是否存活').selectOption('yes');
   result=await clickResult(panel);assert.match(await result.innerText(),/單次參考傷害：target-a/);assert.match(await result.innerText(),/僅首次復活有效/);

   ({panel}=await open(4403));await config(panel,'kill');
   await panel.getByLabel(/^目標類型/).selectOption('elite');
   await panel.getByLabel('明確擊殺來源').selectOption('ordinary');
   await panel.getByLabel('剩餘冷卻的技能 ID（選填）').fill('rolling_cutter');
   await panel.getByLabel('該技能剩餘冷卻（秒）').fill('1');
   result=await clickResult(panel);assert.equal(await result.getByText(/依輸入可套用 1 秒/).count(),2);

   ({panel}=await open(4131));await config(panel,'cast','9','1','1');
   await panel.getByLabel('明確施放技能 ID').fill('rolling_cutter');
   await panel.getByLabel('此次施法明確納入計數').selectOption('yes');
   await panel.getByLabel('該技能明確可以雙重施放').selectOption('yes');
   result=await clickResult(panel);assert.match(await result.innerText(),/本次符合必定雙重施放條件/);

   async function radius(p){
    await p.getByLabel('平均單次命中（選填）').fill('100');
    await p.getByLabel('範圍候選目標 ID（選填）').fill('radius-target');
    await p.getByLabel('範圍目標類型').selectOption('normal');
    await p.getByLabel('實際假設距離（公尺）',{exact:true}).fill('1');
    await p.getByLabel('範圍目標是否存活').selectOption('yes');
   }
   async function hit(p){
    await p.getByLabel('命中／擊殺目標 ID（擊殺可留空）').fill('scenario-target');
    await p.getByLabel(/^目標類型/).selectOption('normal');
    await p.getByLabel('明確符合事件資格').selectOption('yes');
    await p.getByLabel('效果前傷害（選填）').fill('100');
   }
   ({panel}=await open(4988));await config(panel,'hurt','2','2','15');
   await panel.getByLabel('效果前來傷').fill('100');
   result=await clickResult(panel);assert.match(await result.innerText(),/參考可能阻擋 100/);
   ({panel}=await open(4363));await config(panel,'hurt');
   await panel.getByLabel('已確認 HP 損失').fill('100');await panel.getByLabel('效果前來傷').fill('100');
   result=await clickResult(panel);assert.match(await result.innerText(),/減傷/);assert.match(await result.innerText(),/不自動生成治療 tick/);
   ({panel}=await open(4996));await config(panel,'hurt');
   await panel.getByLabel('判定前 HP').fill('20');await panel.getByLabel('最大 HP').fill('100');await panel.getByLabel('效果前來傷').fill('30');await radius(panel);
   result=await clickResult(panel);assert.match(await result.innerText(),/保留 HP 1/);assert.match(await result.innerText(),/單次參考傷害：radius-target/);
   ({panel}=await open(4994));await config(panel,'kill');
   await panel.getByLabel(/^目標類型/).selectOption('normal');await panel.getByLabel('明確擊殺來源').selectOption('ordinary');await radius(panel);
   await panel.getByLabel('指定隨機值').fill('0');result=await clickResult(panel);assert.equal(await result.getByText(/單次參考傷害：radius-target/).count(),2);
   ({panel}=await open(4995));await config(panel,'interval','2','20','20','60');
   await panel.getByLabel('判定前 HP').fill('50');await panel.getByLabel('最大 HP').fill('100');
   await panel.getByLabel('若有隨機分支，明確結果').selectOption('heal');result=await clickResult(panel);assert.equal(await result.getByText(/參考回復/).count(),2);
   ({panel}=await open(4305));await config(panel,'hit');await hit(panel);await radius(panel);await panel.getByLabel('指定隨機值').fill('0');
   result=await clickResult(panel);assert.equal(await result.getByText(/單次參考傷害：radius-target/).count(),2);
   ({panel}=await open(4318));await config(panel,'hit');await hit(panel);await panel.getByLabel('指定隨機值').fill('0');await panel.getByLabel('命中前已冰凍').selectOption('no');
   result=await clickResult(panel);assert.equal(await result.getByText(/控制：scenario-target · 冰凍/).count(),2);
   ({panel}=await open(4458));await config(panel,'hit','20','1','1');await hit(panel);await panel.getByLabel('效果前護甲').fill('0');
   result=await clickResult(panel);assert.match(await result.innerText(),/命中計數/);assert.match(await result.innerText(),/倍率參考/);
   ({panel}=await open(4472));await config(panel,'hit','20','1','1');await hit(panel);await radius(panel);
   await panel.getByLabel('獨立假設震擊傷害基準').fill('100');result=await clickResult(panel);assert.match(await result.innerText(),/單次參考傷害：radius-target/);
   await panel.getByLabel('獨立假設震擊傷害基準').fill('');result=await clickResult(panel);assert.doesNotMatch(await result.innerText(),/單次參考傷害/);

   async function chainTarget(p){
    await p.getByLabel('明確第一個連鎖目標 ID').fill('chain-target');
    await p.getByLabel('連鎖目標類型').selectOption('normal');
    await p.getByLabel('連鎖跳躍距離（公尺）').fill('1');
    await p.getByLabel('連鎖目標是否存活').selectOption('yes');
   }
   async function learned(p){
    await p.getByLabel('明確已學技能 ID').fill('skill');
    await p.getByLabel('明確已選定技能 ID').fill('skill');
    await p.getByLabel('技能效果前傷害').fill('100');
    await p.getByLabel('明確隨機值').fill('0');
   }
   ({panel}=await open(4134));await config(panel,'basic-hit');
   await panel.getByLabel('效果前命中傷害').fill('100');await panel.getByLabel('明確隨機值').fill('0');
   await panel.getByLabel('判定前 HP').fill('50');await panel.getByLabel('最大 HP').fill('100');await chainTarget(panel);
   result=await clickResult(panel);assert.match(await result.innerText(),/已含於卡片面板的吸血率/);assert.equal(await result.getByText(/單次參考傷害：chain-target/).count(),2);
   ({panel}=await open(4980));await config(panel,'basic-hit');await learned(panel);
   result=await clickResult(panel);assert.equal(await result.getByText(/技能參考：skill/).count(),2);
   ({panel}=await open(4638));await config(panel,'double-cast');
   await panel.getByLabel('明確技能 ID').fill('skill');await panel.getByLabel('技能效果前傷害').fill('100');await panel.getByLabel('明確隨機值').fill('0');
   result=await clickResult(panel);assert.match(await result.innerText(),/僅投影預覽/);
   await panel.getByLabel('此次雙重施放是否由回聲引起').selectOption('no');result=await clickResult(panel);assert.equal(await result.getByText(/技能參考：skill/).count(),2);
   ({panel}=await open(4137));await config(panel,'kill');await panel.getByLabel(/^目標類型/).selectOption('elite');
   result=await clickResult(panel);assert.equal(await result.getByText(/倍率參考/).count(),2);
   ({panel}=await open(4146));await config(panel,'kill');await panel.getByLabel(/^目標類型/).selectOption('normal');await panel.getByLabel('明確擊殺來源').selectOption('ordinary');
   await panel.getByLabel('指定隨機值').fill('0');await panel.getByLabel('平均單次命中').fill('100');await chainTarget(panel);
   result=await clickResult(panel);assert.equal(await result.getByText(/單次參考傷害：chain-target/).count(),2);
   ({panel}=await open(4991));await config(panel,'basic-hit');await learned(panel);await chainTarget(panel);await panel.getByLabel('獨立假設連鎖傷害基準').fill('100');
   result=await clickResult(panel);assert.equal(await result.getByText(/單次參考傷害：chain-target/).count(),2);
   ({panel}=await open(300199));await config(panel,'interval','2','12','12','30');await radius(panel);
   result=await clickResult(panel);assert.equal(await result.getByText(/目標控制：radius-target/).count(),2);assert.equal(await result.getByText(/目標 radius-target 受傷倍率/).count(),2);
   ({panel}=await open(300272));await config(panel,'hit','15','1','1');await hit(panel);await radius(panel);
   await panel.getByLabel('此次命中明確納入審判計數').selectOption('yes');await panel.getByLabel('獨立假設審判主目標基準').fill('100');await panel.getByLabel('獨立假設審判濺射基準').fill('50');
   result=await clickResult(panel);assert.match(await result.innerText(),/單次參考傷害：scenario-target/);assert.match(await result.innerText(),/單次參考傷害：radius-target/);
   ({panel}=await open(4686));await config(panel,'cast');
   await panel.getByLabel('明確施放技能 ID').fill('skill');await panel.getByLabel('施法原冷卻時間（秒，未加代價）').fill('10');
   result=await clickResult(panel);assert.match(await result.innerText(),/主人代價：技能冷卻/);assert.match(await result.innerText(),/參考變動量/);
   ({panel}=await open(4688));await config(panel,'regen');
   await panel.getByLabel('明確回復來源').selectOption('natural');await panel.getByLabel('效果前回復量').fill('100');
   result=await clickResult(panel);assert.match(await result.innerText(),/主人代價：自然／移動回復/);assert.match(await result.innerText(),/參考變動量/);
   await config(panel,'hit','12','1','1');await panel.getByLabel('判定前 HP').fill('50');await panel.getByLabel('最大 HP').fill('100');
   await panel.getByLabel('此次命中明確納入吸血計數').selectOption('yes');result=await clickResult(panel);assert.match(await result.innerText(),/主人護盾/);

   async function ready(p){
    await p.getByLabel('明確冷卻就緒').selectOption('yes');
   }
   async function dodge(p){
    await p.getByLabel('明確成功閃避').selectOption('yes');
    await p.getByLabel('明確符合事件資格').selectOption('yes');
    await ready(p);
   }
   async function lowHp(p){
    await p.getByLabel('判定前 HP').fill('20');
    await p.getByLabel('最大 HP').fill('100');
    await p.getByLabel('明確血量檢查').selectOption('yes');
    await ready(p);
   }
   ({panel}=await open(4143));await config(panel,'health-check','2','1','45','60');await lowHp(panel);
   result=await clickResult(panel);assert.equal(await result.getByText(/治療率參考/).count(),2);assert.match(await result.innerText(),/不估整段總回復/);
   ({panel}=await open(4372));await config(panel,'health-check','2','1','30','60');await lowHp(panel);await radius(panel);
   result=await clickResult(panel);assert.equal(await result.getByText(/主人護盾/).count(),2);assert.equal(await result.getByText(/單次參考傷害：radius-target/).count(),2);
   ({panel}=await open(4197));await config(panel,'hurt','2','1','5','30');
   await panel.getByLabel('判定前 HP').fill('20');await panel.getByLabel('最大 HP').fill('100');await panel.getByLabel('效果前來傷').fill('30');await ready(panel);
   result=await clickResult(panel);assert.doesNotMatch(await result.innerText(),/保留 HP 1/);
   await panel.getByLabel('已排除其他保護後確認致死判定').selectOption('yes');result=await clickResult(panel);assert.equal(await result.getByText(/保留 HP 1/).count(),1);
   ({panel}=await open(4490));await config(panel,'dodge','2','1','7','30');await dodge(panel);
   result=await clickResult(panel);assert.match(await result.innerText(),/明確充能/);assert.doesNotMatch(await result.innerText(),/單次參考傷害/);
   ({panel}=await open(4983));await config(panel,'dodge');await dodge(panel);
   await panel.getByLabel('判定前 HP').fill('50');await panel.getByLabel('最大 HP').fill('100');result=await clickResult(panel);assert.equal(await result.getByText(/參考回復/).count(),2);
   ({panel}=await open(4510));await config(panel,'dodge','2','1','7','30');await dodge(panel);
   result=await clickResult(panel);assert.equal(await result.getByText(/狀態參考：移動速度/).count(),2);
   ({panel}=await open(4516));await config(panel,'dodge');await dodge(panel);await radius(panel);
   await panel.getByLabel('指定隨機值').fill('0');await panel.getByLabel('獨立假設香蕉雨傷害基準').fill('100');
   result=await clickResult(panel);assert.equal(await result.getByText(/單次參考傷害：radius-target/).count(),2);
   ({panel}=await open(4525));await config(panel,'hurt','2','1','7','30');await ready(panel);await radius(panel);
   await panel.getByLabel(/^明確受傷/).selectOption('yes');await panel.getByLabel('明確符合事件資格').selectOption('yes');await panel.getByLabel('指定隨機值').fill('0');
   result=await clickResult(panel);assert.equal(await result.getByText(/控制：radius-target · 暈眩/).count(),2);
   ({panel}=await open(4672));await config(panel,'dodge','2','1','7','30');await dodge(panel);
   result=await clickResult(panel);assert.equal(await result.getByText(/狀態參考：替身窗口/).count(),2);assert.doesNotMatch(await result.innerText(),/單次參考傷害/);
   ({panel}=await open(4607));await config(panel,'kill');await panel.getByLabel(/^目標類型/).selectOption('normal');
   await panel.getByLabel('明確擊殺來源').selectOption('ordinary');await radius(panel);await panel.getByLabel('判定前 HP').fill('50');await panel.getByLabel('最大 HP').fill('100');
   await panel.getByLabel('獨立假設屍爆傷害基準').fill('100');result=await clickResult(panel);
   assert.equal(await result.getByText(/單次參考傷害：radius-target/).count(),2);assert.equal(await result.getByText(/參考回復/).count(),2);

   ({panel}=await open(4376));await config(panel,'kill');await panel.getByLabel(/^目標類型/).selectOption('elite');
   result=await clickResult(panel);assert.match(await result.innerText(),/生成機會（非實際生成）：祭品/);assert.doesNotMatch(await result.innerText(),/單次參考傷害/);
   for(const id of [4669,4681]){
    ({panel}=await open(id));await config(panel,'kill');await panel.getByLabel(/^目標類型/).selectOption('normal');
    await panel.getByLabel('明確擊殺來源').selectOption('ordinary');await panel.getByLabel('指定隨機值').fill('0');
    result=await clickResult(panel);assert.match(await result.innerText(),/生成機會（非實際生成）/);assert.doesNotMatch(await result.innerText(),/單次參考傷害/);
   }
   ({panel}=await open(4684));await config(panel,'kill','22','1','1','30');await panel.getByLabel(/^目標類型/).selectOption('normal');
   await panel.getByLabel('明確擊殺來源').selectOption('ordinary');
   result=await clickResult(panel);assert.match(await result.innerText(),/明確計數/);assert.match(await result.innerText(),/已達條件/);assert.doesNotMatch(await result.innerText(),/單次參考傷害/);
   ({panel}=await open(4683));await config(panel,'hurt');
   await panel.getByLabel('明確事件已命中').selectOption('yes');await panel.getByLabel('明確攻擊者 ID').fill('attacker');
   await panel.getByLabel('攻擊者類型').selectOption('normal');await panel.getByLabel('獨立假設反射傷害基準').fill('100');
   result=await clickResult(panel);assert.equal(await result.getByText(/單次參考傷害：attacker/).count(),2);
   ({panel}=await open(300244));await config(panel,'move');
   await panel.getByLabel('明確已觸發陷阱').selectOption('yes');await panel.getByLabel('明確陷阱目標 ID').fill('trap-target');await panel.getByLabel('陷阱目標類型').selectOption('normal');
   await panel.getByLabel('獨立假設顯示公式 DPS 基準').fill('100');await panel.getByLabel('明確移速公式操作數').fill('1');
   result=await clickResult(panel);assert.equal(await result.getByText(/顯示公式比率參考/).count(),2);assert.doesNotMatch(await result.innerText(),/單次參考傷害/);
   ({panel}=await open(300249));await config(panel,'hurt');await panel.getByLabel(/^明確受傷/).selectOption('yes');await panel.getByLabel('明確目標 ID（逗號分隔').fill('a,b');
   await panel.getByLabel('獨立假設顯示公式 DPS 基準').fill('100');await panel.getByLabel('明確 HP 公式操作數').fill('1');
   result=await clickResult(panel);assert.equal(await result.getByText(/顯示公式比率參考/).count(),2);assert.doesNotMatch(await result.innerText(),/單次參考傷害/);
   ({panel}=await open(27328));await config(panel,'interval','2','15','15','40');await panel.getByLabel('明確符合定時機會').selectOption('yes');
   result=await clickResult(panel);assert.match(await result.innerText(),/掉落／尋寶參考/);assert.equal(await result.getByText(/倍率參考/).count(),2);
   ({panel}=await open(27308));await config(panel,'fatal');await panel.getByLabel('判定前 HP').fill('20');await panel.getByLabel('最大 HP').fill('100');await panel.getByLabel('效果前來傷').fill('30');
   await panel.getByLabel('明確致死判定').selectOption('yes');await panel.getByLabel('明確選定此保命效果').selectOption('yes');await panel.getByLabel('與4996共用剩餘冷卻').fill('0');
   result=await clickResult(panel);assert.equal(await result.getByText(/保留 HP 1/).count(),1);
   ({panel}=await open(4692));await config(panel,'fatal');await panel.getByLabel('判定前 HP').fill('20');await panel.getByLabel('最大 HP').fill('100');await panel.getByLabel('效果前來傷').fill('30');
   await panel.getByLabel('明確致死判定').selectOption('yes');await panel.getByLabel('明確符合事件資格').selectOption('yes');await ready(panel);
   result=await clickResult(panel);assert.equal(await result.getByText(/狀態參考：不死窗口/).count(),1);assert.doesNotMatch(await result.innerText(),/單次參考傷害/);

   ({panel}=await open(4123));await config(panel,'move-hit','2','1','5','30');
   await panel.getByLabel('每次明示移動後明示命中延遲').fill('1');await panel.getByLabel('持續移動時間').fill('2');await ready(panel);await panel.getByLabel('明確符合移動條件').selectOption('yes');
   await panel.getByLabel('明確主命中目標 ID').fill('main');await panel.getByLabel('明確符合蓄力命中資格').selectOption('yes');await panel.getByLabel('明確效果前命中傷害').fill('100');
   await panel.getByLabel('獨立假設濺射傷害基準').fill('100');await radius(panel);result=await clickResult(panel);
   assert.equal(await result.getByText(/倍率參考/).count(),2);assert.equal(await result.getByText(/單次參考傷害：radius-target/).count(),2);
   ({panel}=await open(4399));await config(panel,'hit');await hit(panel);await panel.getByLabel('明確事件已命中').selectOption('yes');await panel.getByLabel('明確命中來源').selectOption('ordinary');
   result=await clickResult(panel);assert.equal(await result.getByText(/明確目標標記/).count(),2);assert.doesNotMatch(await result.innerText(),/單次參考傷害/);
   ({panel}=await open(4685));await config(panel,'kill');await panel.getByLabel(/^目標類型/).selectOption('normal');await panel.getByLabel('明確擊殺來源').selectOption('ordinary');
   await panel.getByLabel('指定隨機值').fill('0');result=await clickResult(panel);assert.match(await result.innerText(),/生成機會（非實際生成）/);
   ({panel}=await open(4687));await config(panel,'move');await panel.getByLabel('移動距離（公尺）').fill('2');result=await clickResult(panel);assert.match(await result.innerText(),/生成機會（非實際生成）/);
   await config(panel,'movement-state');await panel.getByLabel('主人明確站定').selectOption('yes');result=await clickResult(panel);assert.match(await result.innerText(),/主人代價/);
   async function exactRef(p){
    await p.getByLabel('明確參考目標 ID').fill('target-ref');await p.getByLabel('參考目標類型').selectOption('normal');
    await p.getByLabel('明確目標距離').fill('1');await p.getByLabel('明確目標存活').selectOption('yes');await p.getByLabel('獨立假設顯示公式 DPS 基準').fill('100');
    await p.getByLabel('是否明確有啟用鑰匙特效').selectOption('no');
   }
   ({panel}=await open(27304));await config(panel,'hit');await exactRef(panel);await panel.getByLabel('明確先前已命中該目標').selectOption('yes');await panel.getByLabel('明確穿透比率操作數').fill('1');
   result=await clickResult(panel);assert.equal(await result.getByText(/顯示比率參考：target-ref/).count(),2);
   ({panel}=await open(27310));await config(panel,'interval','2','10','10','30');await exactRef(panel);await panel.getByLabel('判定前 HP').fill('50');await panel.getByLabel('最大 HP').fill('100');
   result=await clickResult(panel);assert.equal(await result.getByText(/顯示比率參考：target-ref/).count(),2);
   ({panel}=await open(27329));await config(panel,'interval');await exactRef(panel);await panel.getByLabel('明確確認最近目標').selectOption('yes');await panel.getByLabel('明確急速比率操作數').fill('1');
   result=await clickResult(panel);assert.equal(await result.getByText(/顯示比率參考：target-ref/).count(),2);assert.doesNotMatch(await result.innerText(),/單次參考傷害/);
   ({panel}=await open(4354));await config(panel,'dodge','2','1','6','30');await dodge(panel);
   result=await clickResult(panel);assert.equal(await result.getByText(/狀態參考：同步窗口/).count(),2);
   ({panel}=await open(4690));await config(panel,'hurt');await panel.getByLabel(/^明確受傷/).selectOption('yes');await panel.getByLabel('明確符合事件資格').selectOption('yes');await ready(panel);await panel.getByLabel('明確每次受傷前計數').fill('14');
   result=await clickResult(panel);assert.match(await result.innerText(),/明確計數/);assert.equal(await result.getByText(/狀態參考：憤怒窗口/).count(),1);
   ({panel}=await open(27209));await config(panel,'hit');await hit(panel);await panel.getByLabel('明確事件已命中').selectOption('yes');await panel.getByLabel('此次命中前明確毒層數').fill('2');await panel.getByLabel('明確確認目標當前毒層').selectOption('yes');
   result=await clickResult(panel);assert.equal(await result.getByText(/明確目標毒層/).count(),2);assert.doesNotMatch(await result.innerText(),/單次參考傷害/);
   await config(panel,'poison-tick');await panel.getByLabel('明確毒傷目標 ID').fill('poison-target');await panel.getByLabel('明確確認毒傷 tick').selectOption('yes');await panel.getByLabel('此 tick 明確有效毒層數').fill('2');
   await panel.getByLabel('明確確認目標當前毒層').selectOption('yes');await panel.getByLabel('獨立假設毒傷基準').fill('100');await panel.getByLabel('明確確認使用此獨立基準').selectOption('yes');
   result=await clickResult(panel);assert.equal(await result.getByText(/單次參考傷害：poison-target/).count(),2);

   ({panel}=await open(4367));await config(panel,'hit');await hit(panel);await radius(panel);await panel.getByLabel('主命中實際假設距離').fill('3');
   await panel.getByLabel('明確每次命中前計數').fill('7');await panel.getByLabel('明確唯一獵鷹候選目前HP').fill('100');
   result=await clickResult(panel);assert.equal(await result.getByText(/單次參考傷害：radius-target/).count(),2);assert.equal(await result.getByText(/倍率參考/).count(),2);
   async function areaBasis(p){
    await p.getByLabel('明確效果中心／路徑起點 ID').fill('center');await radius(p);await p.getByLabel('獨立假設傷害基準').fill('100');await p.getByLabel('明確確認使用此獨立基準').selectOption('yes');
   }
   ({panel}=await open(4526));await config(panel,'hit');await hit(panel);await areaBasis(panel);await panel.getByLabel('明確每次命中前計數').fill('9');
   result=await clickResult(panel);assert.equal(await result.getByText(/單次參考傷害：radius-target/).count(),2);
   ({panel}=await open(4529));await config(panel,'hit');await hit(panel);await areaBasis(panel);await ready(panel);await panel.getByLabel('指定隨機值').fill('0');
   result=await clickResult(panel);assert.equal(await result.getByText(/單次參考傷害：radius-target/).count(),2);
   ({panel}=await open(4582));await config(panel,'hit');await hit(panel);await areaBasis(panel);await panel.getByLabel('明確每次命中前計數').fill('7');
   result=await clickResult(panel);assert.equal(await result.getByText(/單次參考傷害：radius-target/).count(),2);assert.match(await result.innerText(),/攻速加成參考/);
   ({panel}=await open(4592));await config(panel,'hit');await hit(panel);await ready(panel);await panel.getByLabel('明確每次命中前計數').fill('5');
   result=await clickResult(panel);assert.match(await result.innerText(),/四咬觸發機會/);assert.doesNotMatch(await result.innerText(),/單次參考傷害/);
   ({panel}=await open(4242));await config(panel,'hurt');await panel.getByLabel(/^明確受傷/).selectOption('yes');await panel.getByLabel('明確符合事件資格').selectOption('yes');
   await panel.getByLabel('明確每次受傷前計數').fill('9');await panel.getByLabel('明確護甲點數').fill('10');
   await panel.getByLabel('明確效果中心／路徑起點 ID').fill('center');await radius(panel);
   result=await clickResult(panel);assert.equal(await result.getByText(/單次參考傷害：radius-target/).count(),2);
   ({panel}=await open(4407));await config(panel,'kill');await panel.getByLabel(/^目標類型/).selectOption('normal');await panel.getByLabel('明確符合事件資格').selectOption('yes');
   await panel.getByLabel('明確每次擊殺前計數').fill('24');await panel.getByLabel('明確效果中心／路徑起點 ID').fill('center');await radius(panel);
   result=await clickResult(panel);assert.equal(await result.getByText(/單次參考傷害：radius-target/).count(),2);
   ({panel}=await open(4698));await config(panel,'hit');await hit(panel);await areaBasis(panel);await panel.getByLabel('明確每次命中前計數').fill('19');
   await panel.getByLabel('明確確認有序前方路徑').selectOption('yes');await panel.getByLabel('明確此單一目標在前方路徑').selectOption('yes');
   result=await clickResult(panel);assert.equal(await result.getByText(/單次參考傷害：radius-target/).count(),2);
   ({panel}=await open(27298));await config(panel,'hit');await hit(panel);await panel.getByLabel('明確每次命中前計數').fill('9');
   await panel.getByLabel('明確事件已命中').selectOption('yes');await panel.getByLabel('明確護甲點數').fill('100');await panel.getByLabel('明確確認上述效果前傷害為觸發基準').selectOption('yes');
   result=await clickResult(panel);assert.equal(await result.getByText(/單次參考傷害：scenario-target/).count(),2);
   ({panel}=await open(27360));await config(panel,'hit');await hit(panel);await radius(panel);await ready(panel);
   await panel.getByLabel('明確事件已命中').selectOption('yes');await panel.getByLabel('指定隨機值').fill('0');await panel.getByLabel('獨立假設傷害基準').fill('100');
   await panel.getByLabel('明確確認使用此獨立基準').selectOption('yes');await panel.getByLabel('明確確認效果起點').selectOption('yes');
   result=await clickResult(panel);assert.equal(await result.getByText(/單次參考傷害：radius-target/).count(),2);

   async function timedTarget(p){
    await p.getByLabel('明確事件目標 ID').fill('timed-target');await p.getByLabel('事件目標類型').selectOption('normal');
    await p.getByLabel('明確目標距離').fill('1');await p.getByLabel('明確目標存活').selectOption('yes');
   }
   async function confirmedEvent(p){await p.getByLabel('明確確認此事件（每次情境假設）').selectOption('yes');}
   async function independentBasis(p){await p.getByLabel('獨立假設傷害基準').fill('100');await p.getByLabel('明確確認使用此獨立基準').selectOption('yes');}
   ({panel}=await open(4392));await config(panel,'turret-shot');await confirmedEvent(panel);await timedTarget(panel);await independentBasis(panel);
   await panel.getByLabel('明確炮塔索引').fill('0');await panel.getByLabel('明確急速比率操作數').fill('1');await panel.getByLabel('確認該目標是實際最近目標').selectOption('yes');await panel.getByLabel('確認爆發只有此中心目標').selectOption('yes');
   result=await clickResult(panel);assert.equal(await result.getByText(/單次參考傷害：timed-target/).count(),2);
   ({panel}=await open(4419));await config(panel,'grant-break','2','12','12','30');await confirmedEvent(panel);await panel.getByLabel('明確確認每次連結的後事件').selectOption('yes');
   await panel.getByLabel('每次明示前事件後明示連結事件延遲').fill('1');await panel.getByLabel('最大 HP').fill('100');await radius(panel);
   result=await clickResult(panel);assert.equal(await result.getByText(/單次參考傷害：radius-target/).count(),2);assert.equal(await result.getByText(/明確連結護盾破盾/).count(),2);
   ({panel}=await open(4508));await config(panel,'spawn-sting','2','8','8','30');await confirmedEvent(panel);await panel.getByLabel('明確確認每次連結的後事件').selectOption('yes');
   await panel.getByLabel('每次明示前事件後明示連結事件延遲').fill('2');await timedTarget(panel);await independentBasis(panel);
   result=await clickResult(panel);assert.equal(await result.getByText(/單次參考傷害：timed-target/).count(),2);
   for(const [id,choice] of [[4591,'cone-cast'],[27225,'time-rift-cast']]){
    ({panel}=await open(id));await config(panel,choice,'2','10','10','30');await confirmedEvent(panel);await timedTarget(panel);await independentBasis(panel);
    await panel.getByLabel('明確目標與朝向夾角絕對值').fill('15');result=await clickResult(panel);assert.equal(await result.getByText(/單次參考傷害：timed-target/).count(),2);
   }
   ({panel}=await open(27306));await config(panel,'holy-ray','2','10','10','30');await confirmedEvent(panel);await timedTarget(panel);
   await panel.getByLabel('獨立輸入前三秒總輸出').fill('100');await panel.getByLabel('明確確認最強目標').selectOption('yes');
   result=await clickResult(panel);assert.equal(await result.getByText(/單次參考傷害：timed-target/).count(),2);
   ({panel}=await open(300145));await config(panel,'hex-apply','2','6','6','30');await confirmedEvent(panel);await timedTarget(panel);
   await panel.getByLabel('獨立輸入前三秒總輸出').fill('100');result=await clickResult(panel);assert.equal(await result.getByText(/獨立詛咒期間預算/).count(),2);assert.doesNotMatch(await result.innerText(),/單次參考傷害/);
   ({panel}=await open(300148));await config(panel,'hit');await hit(panel);await radius(panel);await independentBasis(panel);
   await panel.getByLabel('明確每次命中前計數').fill('7');await panel.getByLabel('明確事件已命中').selectOption('yes');await panel.getByLabel('明確確認效果起點').selectOption('yes');
   await panel.getByLabel('明確攻擊範圍公式操作數').fill('1');await panel.getByLabel('確認範圍操作數單位').selectOption('yes');await panel.getByLabel('是否明確有啟用鑰匙特效').selectOption('no');
   result=await clickResult(panel);assert.equal(await result.getByText(/單次參考傷害：radius-target/).count(),2);
   ({panel}=await open(4674));await config(panel,'hit');await hit(panel);await panel.getByLabel('明確事件已命中').selectOption('yes');await panel.getByLabel('明確目標存活').selectOption('yes');
   await panel.getByLabel('明確目前魅惑目標狀態').selectOption('none');await panel.getByLabel('指定隨機值').fill('0');result=await clickResult(panel);
   assert.equal(await result.getByText(/控制：scenario-target · 魅惑/).count(),2);assert.doesNotMatch(await result.innerText(),/單次參考傷害/);

   for(const id of [4457,4509]){
    ({panel}=await open(id));await config(panel,'rate-window');await panel.getByLabel('是否明確有啟用相關鑰匙特效').selectOption('no');
    await panel.getByLabel('全窗口明確有效堆疊／蜂數').fill('1');await panel.getByLabel('整個穩定窗口持續').fill('1');await panel.getByLabel('獨立假設顯示公式 DPS 基準').fill('100');
    await panel.getByLabel('明確正規化持續傷害／閃避比率').fill('.2');await panel.getByLabel('全窗口狀態與基準明確固定').selectOption('yes');
    result=await clickResult(panel);assert.equal(await result.getByText(/顯示比率窗口/).count(),2);assert.doesNotMatch(await result.innerText(),/單次參考傷害/);
   }
   for(const id of [4342,4676]){
    ({panel}=await open(id));await config(panel,'hurt');await panel.getByLabel(/^明確受傷/).selectOption('yes');await panel.getByLabel('明確符合事件資格').selectOption('yes');
    await panel.getByLabel('最大 HP').fill('100');await panel.getByLabel('明確此受擊前儲能量').fill('10');await panel.getByLabel('明確儲能輸入來源').selectOption('actual-hp-loss');
    await independentBasis(panel);await panel.getByLabel('明確全滿後已釋放').selectOption('yes');await panel.getByLabel('明確效果中心／路徑起點 ID').fill('center');await radius(panel);
    if(id===4676)await panel.getByLabel('明確已取得護盾量').fill('15');
    result=await clickResult(panel);assert.equal(await result.getByText(/獨立儲能/).count(),2);assert.equal(await result.getByText(/單次參考傷害：radius-target/).count(),2);
   }
   ({panel}=await open(27025));await config(panel,'kill','2','1','11','30');await panel.getByLabel(/^目標類型/).selectOption('normal');await panel.getByLabel('明確擊殺來源').selectOption('ordinary');
   await panel.getByLabel('指定隨機值').fill('0');await panel.getByLabel('明確每次擊殺前存活召喚數').fill('0');await panel.getByLabel('明確確認此情境的召喚實例').selectOption('yes');
   result=await clickResult(panel);assert.equal(await result.getByText(/明示召喚情境/).count(),2);assert.doesNotMatch(await result.innerText(),/單次參考傷害/);
   ({panel}=await open(27125));await config(panel,'hurt');await panel.getByLabel('明確事件已命中').selectOption('yes');await panel.getByLabel('已確認 HP 損失').fill('10');await ready(panel);await radius(panel);
   await panel.getByLabel('指定隨機值').fill('0');await panel.getByLabel('明確最大HP基準歸屬').selectOption('player');await panel.getByLabel('明確該歸屬最大 HP').fill('100');await panel.getByLabel('明確確認最大HP基準').selectOption('yes');
   result=await clickResult(panel);assert.equal(await result.getByText(/單次參考傷害：radius-target/).count(),2);
   ({panel}=await open(27224));await config(panel,'hurt-shield-break','2','1','7','30');await panel.getByLabel('明確事件已命中').selectOption('yes');await panel.getByLabel('已確認 HP 損失').fill('10');
   await ready(panel);await panel.getByLabel('最大 HP').fill('100');await panel.getByLabel('明確此受擊前是否已有護盾').selectOption('no');await panel.getByLabel('明確此情境授盾事件').selectOption('yes');
   await panel.getByLabel('明確確認每次連結的後事件').selectOption('yes');await panel.getByLabel('每次明示前事件後明示連結事件延遲').fill('1');await independentBasis(panel);await radius(panel);
   result=await clickResult(panel);assert.equal(await result.getByText(/主人護盾/).count(),2);assert.equal(await result.getByText(/單次參考傷害：radius-target/).count(),2);
   ({panel}=await open(300019));await config(panel,'dragon-opportunity','2','8','8','30');await confirmedEvent(panel);await panel.getByLabel('明確距前次機會時間差').fill('8');
   await radius(panel);await independentBasis(panel);await panel.getByLabel('明確確認效果起點').selectOption('yes');await panel.getByLabel('明確此目標位於前方').selectOption('yes');
   result=await clickResult(panel);assert.equal(await result.getByText(/單次參考傷害：radius-target/).count(),2);
   ({panel}=await open(300195));await config(panel,'cycle-tick','2','10','10','30');await confirmedEvent(panel);await panel.getByLabel('明確距前次機會時間差').fill('10');
   await panel.getByLabel('明確確認每次連結的後事件').selectOption('yes');await panel.getByLabel('每次明示前事件後明示連結事件延遲').fill('1');await panel.getByLabel('明確此循環 tick 序次').fill('1');await panel.getByLabel('明確首次 tick 相對循環起點延遲').fill('1');
   await radius(panel);await independentBasis(panel);await panel.getByLabel('明確確認效果起點').selectOption('yes');
   result=await clickResult(panel);assert.equal(await result.getByText(/明確 tick 序次/).count(),2);assert.equal(await result.getByText(/單次參考傷害：radius-target/).count(),2);
   ({panel}=await open(4590));await config(panel,'hit');await hit(panel);await panel.getByLabel('明確事件已命中').selectOption('yes');await panel.getByLabel('明確目標存活').selectOption('yes');
   await panel.getByLabel('明確此目標命中前標記層數').fill('5');await panel.getByLabel('明確標記是否仍有效').selectOption('yes');result=await clickResult(panel);
   assert.equal(await result.getByText(/控制：scenario-target · 睡眠/).count(),2);assert.doesNotMatch(await result.innerText(),/單次參考傷害/);
   ({card:detail,panel}=await open(4001));assert.match(await panel.innerText(),/不提供重複進場試算/);assert.equal(await panel.getByLabel('重複事件類型').count(),0);
   assert.ok(await detail.locator('[data-v3-reference="4001"]').count()>=1,'single opening reference remains');

   ({panel}=await open(4342));await config(panel,'dodge');
   await panel.getByLabel('明確成功閃避').selectOption('yes');
   await panel.getByLabel('明確符合事件資格').selectOption('yes');
   result=await clickResult(panel);assert.match(await result.innerText(),/僅投影預覽（未執行處理器）/);
   assert.doesNotMatch(await result.innerText(),/單次參考傷害/);
   assert.equal(await page.evaluate(()=>localStorage.getItem('ro-simulator:card-loadout:v1')),before,'scenario must not mutate saves');
   assert.deepEqual(errors,[]);
   console.log('PASS 83 repeat handlers + 4001 opening-only + generic preview / '+width+'px');
  }finally{await context.close();}
 }
});
