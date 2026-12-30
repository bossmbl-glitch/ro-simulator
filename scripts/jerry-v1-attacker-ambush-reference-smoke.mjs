import assert from 'node:assert/strict';
import {withPreview} from './preview-browser.mjs';
import {openDummyDetails} from './dummy-acceptance-helpers.mjs';
await withPreview({},async(browser,base)=>{
 for(const width of [390,1280]){
  const context=await browser.newContext({viewport:{width,height:900},isMobile:width<500,hasTouch:width<500});
  const page=await context.newPage();page.setDefaultTimeout(15000);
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
    const card=effects.locator('[data-card-id="'+id+'"]');await card.waitFor();await openDummyDetails(card.locator('summary').first());
    await openDummyDetails(card.locator('[data-card-advanced]>summary'));
    assert.equal(await card.locator('[data-v2-coverage-evidence="'+id+'"]').count(),1,'existing V2 evidence preserved');
    const panel=card.locator('[data-attacker-ambush-reference="'+id+'"]');await panel.waitFor();assert.equal(await panel.getAttribute('open'),null);
    await openDummyDetails(panel.locator('summary').first());await panel.getByLabel('對照場景',{exact:true}).selectOption('ordinary');
    await panel.getByLabel('確認隔離基礎效果（無超頻、套裝等修正）',{exact:true}).selectOption('yes');
    return panel;
   }
   async function calc(p){
    await p.getByRole('button',{name:'計算明示事件對照',exact:true}).click();
    const result=p.getByRole('region',{name:'明示事件對照結果',exact:true});await result.waitFor();
    assert.match(await result.innerText(),/不加入木樁戰報或共用 DPS/);
    assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+2),'overflow '+width);
    return result;
   }
   const guard=await open(4673);
   const fill=(p,l,v)=>p.getByLabel(l,{exact:true}).fill(v);
   const select=(p,l,v)=>p.getByLabel(l,{exact:true}).selectOption(v);
   await fill(guard,'本次受擊時間（秒）','1.1');await fill(guard,'實際攻擊者 ID','A');
   await select(guard,'本次確實受到命中','yes');await select(guard,'本次受擊結果','full');
   await select(guard,'該攻擊者冷卻已就緒','yes');await fill(guard,'前置減免後、進盾前傷害','100');await fill(guard,'本次 HP 實損（獨立基準）','0');await fill(guard,'最大 HP','1000');
   let r=await calc(guard);assert.match(await r.innerText(),/盾完全擋下仍算受擊/);assert.match(await r.innerText(),/進盾前傷害假設\s*100 ×/);assert.match(await r.innerText(),/HP 實損假設\s*0 × [\d.]+ = 0/);assert.match(await r.innerText(),/真正遊戲基準未知，不合計/);
   await fill(guard,'本次 HP 實損（獨立基準）','');
   assert.equal(await r.count(),0,'stale result cleared');r=await calc(guard);assert.match(await r.innerText(),/HP 實損假設\s*未知（未提供）/);
   await select(guard,'本次受擊結果','hp');await fill(guard,'本次 HP 實損（獨立基準）','30');
   await openDummyDetails(guard.getByText('進階：先前受擊與時間邊界',{exact:true}));
   await select(guard,'提供一筆明示的先前受擊','yes');await fill(guard,'先前受擊時間（秒）','1');
   await select(guard,'先前確實受到命中','yes');await fill(guard,'先前攻擊者 ID','A');await select(guard,'先前個別冷卻已就緒','yes');
   r=await calc(guard);assert.match(await r.innerText(),/同攻擊者間隔未達登錄冷卻/);assert.doesNotMatch(await r.innerText(),/進盾前傷害假設/);
   await fill(guard,'先前攻擊者 ID','B');r=await calc(guard);assert.match(await r.innerText(),/明示攻擊者：A/);assert.match(await r.innerText(),/HP 實損假設\s*30 ×/);
   await select(guard,'該攻擊者冷卻已就緒','');r=await calc(guard);assert.match(await r.innerText(),/需明示該攻擊者冷卻就緒/);assert.doesNotMatch(await r.innerText(),/進盾前傷害假設/);
   const ambush=await open(4678);
   await fill(ambush,'本次命中時間（秒）','3');await fill(ambush,'受擊目標 ID','enemy');await select(ambush,'本次符合資格的下一擊','yes');
   await select(ambush,'有效無傷害時間窗已確認','yes');await fill(ambush,'有效無傷害時間（秒）','2.5');await fill(ambush,'伏擊前本擊傷害','100');
   r=await calc(ambush);assert.match(await r.innerText(),/須明示開場、受傷後或再就緒相位/);assert.doesNotMatch(await r.innerText(),/本擊增量/);
   await select(ambush,'伏擊相位','opening');await select(ambush,'伏擊已就緒','yes');
   r=await calc(ambush);assert.match(await r.innerText(),/恰好無傷害門檻須獨立確認/);
   await openDummyDetails(ambush.getByText('進階：先前受擊與時間邊界',{exact:true}));await select(ambush,'確認恰好無傷害門檻可觸發','yes');
   r=await calc(ambush);assert.match(await r.innerText(),/伏擊後本擊傷害\s*[\d.,]+/);assert.match(await r.innerText(),/濺射：未知／本參考未建模/);
   await select(ambush,'提供一筆明示的先前受擊','yes');await fill(ambush,'先前受擊時間（秒）','1');await select(ambush,'先前確實受到命中','yes');
   await select(ambush,'先前受擊結果','full');await fill(ambush,'先前 HP 實損','0');
   r=await calc(ambush);assert.match(await r.innerText(),/是否有效受傷未知/);assert.doesNotMatch(await r.innerText(),/伏擊後本擊傷害/);
   await select(ambush,'先前受擊是否屬伏擊的有效受傷','yes');r=await calc(ambush);assert.match(await r.innerText(),/無傷害區間與明示有效受傷事件矛盾/);
   await select(ambush,'先前受擊是否屬伏擊的有效受傷','no');await select(ambush,'伏擊相位','rearm');
   r=await calc(ambush);assert.match(await r.innerText(),/本擊增量\s*[\d.,]+/);
   await select(ambush,'伏擊已就緒','');r=await calc(ambush);assert.match(await r.innerText(),/未提供不計伏擊/);assert.doesNotMatch(await r.innerText(),/本擊增量/);
   assert.equal(await page.evaluate(()=>localStorage.getItem('ro-simulator:card-loadout:v1')),before,'no role save mutation');
   assert.deepEqual(errors,[]);console.log('PASS attacker/ambush UI',width);
  }finally{await context.close();}
 }
});
