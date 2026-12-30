import assert from 'node:assert/strict';
import {withPreview} from './preview-browser.mjs';
import {openDummyDetails} from './dummy-acceptance-helpers.mjs';

await withPreview({},async(browser,base)=>{
 for(const width of [390,1280]){
  const ctx=await browser.newContext({viewport:{width,height:900},isMobile:width<500,hasTouch:width<500});
  const page=await ctx.newPage(),errors=[];page.on('pageerror',e=>errors.push(e.message));page.setDefaultTimeout(15000);
  try{
   await page.goto(new URL('?page=card-loadout&dummy=1',base).href,{waitUntil:'networkidle'});
   const dummy=page.getByRole('region',{name:'傷害木樁',exact:true});await dummy.waitFor();
   await dummy.getByRole('tab',{name:'卡片特效',exact:true}).click();
   const effects=dummy.getByRole('region',{name:'完整卡片及套裝特效圖鑑',exact:true});await effects.waitFor();
   await effects.getByRole('button',{name:'查看全部',exact:true}).click();
   const before=await page.evaluate(()=>localStorage.getItem('ro-simulator:card-loadout:v1'));
   async function open(id){
    await effects.getByLabel('卡片特效搜尋').fill(String(id));
    const card=effects.locator('[data-card-id="'+id+'"]');await card.waitFor();await openDummyDetails(card.locator('summary').first());
    await openDummyDetails(card.locator('[data-card-advanced]>summary'));
    const panel=card.locator('[data-explicit-target-reference="'+id+'"]');assert.equal(await panel.count(),1);
    assert.equal(await panel.getAttribute('open'),null,'collapsed initially');
    await openDummyDetails(panel.locator('summary').first());return panel;
   }
   async function target(p,i,id,kind,x){
    if(i>1)await p.getByRole('button',{name:'新增候選目標',exact:true}).click();
    await p.getByLabel('目標 '+i+' ID',{exact:true}).fill(id);
    await p.getByLabel('目標 '+i+' 種類',{exact:true}).selectOption(kind);
    await p.getByLabel('目標 '+i+' X（公尺）',{exact:true}).fill(String(x));
    await p.getByLabel('目標 '+i+' Y（公尺）',{exact:true}).fill('0');
    await p.getByLabel('目標 '+i+' 存活',{exact:true}).selectOption('yes');
   }
   async function setup(p){
    await p.getByLabel('場景',{exact:true}).selectOption('ordinary');
    await p.getByLabel('啟動時間（秒）',{exact:true}).fill('1');
    await p.getByLabel('作用原點 X（公尺）',{exact:true}).fill('0');
    await p.getByLabel('作用原點 Y（公尺）',{exact:true}).fill('0');
    await p.getByLabel('啟動計時已就緒',{exact:true}).selectOption('yes');
    await p.getByLabel('作用原點與幾何已確認',{exact:true}).selectOption('yes');
    await p.getByLabel('候選清單完整',{exact:true}).selectOption('yes');
    await target(p,1,'boss','boss',2);await target(p,2,'elite','elite',1);await target(p,3,'near','normal',.2);
   }
   async function calc(p){
    await p.getByRole('button',{name:'計算明示目標事件'}).click();
    const r=p.getByRole('region',{name:'明示目標結果'});await r.waitFor();
    assert.match(await r.innerText(),/不加入木樁戰報或 DPS/);
    assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+2),'overflow '+width);
    return r;
   }
   async function hit(p,id){
    await p.getByLabel('另回放一次命中').selectOption('yes');
    await p.getByLabel('命中時間（秒）',{exact:true}).fill('1.5');
    await p.getByLabel('受擊目標 ID',{exact:true}).fill(id);
    await p.getByLabel('命中符合特效觸發',{exact:true}).selectOption('yes');
    await p.getByLabel('命中時完整清單／座標／存活與啟動時相同',{exact:true}).selectOption('yes');
    await p.getByLabel('此次特效冷卻已就緒',{exact:true}).selectOption('yes');
   }
   for(const id of [4374,4972]){
    const p=await open(id);await setup(p);
    let r=await calc(p);assert.match(await r.innerText(),/只列合格候選/);assert.doesNotMatch(await r.innerText(),/指定選取：/);
    await p.getByLabel('指定選取 ID（逗號分隔）').fill('boss,near');
    await p.getByLabel('明確確認選取').selectOption('yes');
    r=await calc(p);assert.match(await r.innerText(),/優先規則衝突/);
    await p.getByLabel('指定選取 ID（逗號分隔）').fill('boss,elite');await hit(p,'boss');
    await p.getByLabel('當前仍連結 ID（逗號分隔）').fill('boss,elite');
    await p.getByLabel('當前連結名單已確認').selectOption('yes');
    await p.getByLabel('連結前本擊傷害').fill('100');
    r=await calc(p);assert.match(await r.innerText(),/boss → elite：共享傷害/);
    assert.doesNotMatch(await r.innerText(),/boss → near/);
    await p.getByLabel('此次特效冷卻已就緒',{exact:true}).selectOption('');
    assert.equal(await r.count(),0,'stale result cleared');
    r=await calc(p);assert.match(await r.innerText(),/冷卻是否就緒須明確確認/);assert.doesNotMatch(await r.innerText(),/共享傷害 [0-9]/);
   }
   const p=await open(4485);await setup(p);
   await p.getByLabel('指定選取 ID（逗號分隔）').fill('elite');await p.getByLabel('明確確認選取').selectOption('yes');
   await hit(p,'elite');await p.getByLabel('命中之前仍有印記').selectOption('yes');await p.getByLabel('印記前傷害',{exact:true}).fill('100');
   await p.getByLabel('本擊確實暴擊').selectOption('yes');await p.getByLabel('實際暴擊本擊傷害（不同於印記前基準）').fill('150');
   await p.getByLabel('暴擊率（0–100%）').fill('50');await p.getByLabel('兩秒內原始暴擊累積').selectOption('none');
   await p.getByLabel('指定擴散 ID（逗號分隔）').fill('near');await p.getByLabel('擴散幾何已確認').selectOption('yes');await p.getByLabel('擴散名單已確認').selectOption('yes');
   let r=await calc(p);assert.match(await r.innerText(),/指定選取：elite（菁英/);assert.match(await r.innerText(),/印記目標 elite/);assert.match(await r.innerText(),/elite → near：暴擊擴散/);assert.doesNotMatch(await r.innerText(),/elite → boss/);
   await p.getByLabel('實際暴擊本擊傷害（不同於印記前基準）').fill('');r=await calc(p);assert.match(await r.innerText(),/需要實際暴擊傷害/);assert.doesNotMatch(await r.innerText(),/暴擊擴散 [0-9]/);
   await p.getByLabel('命中時完整清單／座標／存活與啟動時相同',{exact:true}).selectOption('no');r=await calc(p);assert.match(await p.innerText(),/命中事件未知/);assert.doesNotMatch(await r.innerText(),/印記目標 elite/);
   assert.equal(await page.evaluate(()=>localStorage.getItem('ro-simulator:card-loadout:v1')),before);
   assert.deepEqual(errors,[]);console.log('PASS explicit target UI',width);
  }finally{await ctx.close();}
 }
});
