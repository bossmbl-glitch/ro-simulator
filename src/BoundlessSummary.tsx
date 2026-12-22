import {useEffect,useRef} from 'react';
import type {Stage} from './types';
import bd1 from './data/hans-bd1.json';
import './boundless.css';

const ANCHORS=['#boundless-summary','#element-forge'];
const fmt=(value:number)=>value.toLocaleString('en-US');
const clock=(seconds:number)=>Math.floor(seconds/60)+':'+String(seconds%60).padStart(2,'0');
const pct=(value:number)=>Math.round(value*100)+'%';

const regionName=new Map(bd1.regions.map(region=>[region.id,region.name]));
const stoneById=new Map(bd1.eleForge.stones.map(stone=>[stone.id,stone]));
const hiddenByRegion=new Map(bd1.hiddenBosses.map(boss=>[boss.region,boss]));
const minGs=Math.min(...bd1.lapGS),maxGs=Math.max(...bd1.lapGS);
const gsRange=fmt(minGs)+'～'+fmt(maxGs);

/** Region rotation cheat sheet and element forge rules for the Boundless chapter. */
export function BoundlessSummary(){
 const ref=useRef<HTMLDetailsElement>(null);
 useEffect(()=>{
  const open=()=>{
   if(!ANCHORS.includes(window.location.hash)||!ref.current)return;
   ref.current.open=true;
   document.getElementById(window.location.hash.slice(1))?.scrollIntoView({block:'start'});
  };
  open();
  window.addEventListener('hashchange',open);
  return ()=>window.removeEventListener('hashchange',open);
 },[]);
 return <details className="boundless-summary" id="boundless-summary" ref={ref}>
  <summary>五區循環速查與屬性鍛造（{bd1.stageIds.length} 關・建議戰力 {fmt(bd1.recommendedGs)}+）</summary>
  <div className="boundless-body">
   <p className="boundless-note">1～{bd1.lapGS.length} 週目入場 GS 門檻 {gsRange}，官方公告建議實戰戰力 {fmt(bd1.recommendedGs)}+；首領／小王有機會升級「・T10・無際」（有效 Tier 11）。</p>
   <p className="boundless-note boundless-hidden-rule">隱藏王規則：{hiddenRuleText()}</p>
   <h3>五區循環速查</h3>
   <table className="boundless-table">
    <thead><tr><th scope="col">區域・怪物屬性</th><th scope="col">掉落屬性石</th><th scope="col">鑰匙 → 助攻區域</th><th scope="col">隱藏王</th></tr></thead>
    <tbody>{bd1.regions.map(region=>{
     const hidden=hiddenByRegion.get(region.id);
     return <tr key={region.id}>
      <th scope="row" data-label="區域"><strong>{region.name}</strong><span className="boundless-ele">{region.elementNames.join('／')}</span></th>
      <td data-label="屬性石">{region.drops.map(drop=>drop.name+'（'+(stoneById.get(drop.id)?.elementName??drop.element)+'）').join('、')}</td>
      <td data-label="鑰匙">{region.keyName} → {regionName.get(region.helps)??region.helps}</td>
      <td data-label="隱藏王">{hidden?hidden.name:'—'}</td>
     </tr>;
    })}</tbody>
   </table>
   <p className="boundless-note boundless-ele-hint">各關推薦屬性、別用屬性（0% 無效）與王特殊規則，請直接展開下方各關卡查看。</p>
   <section className="boundless-forge" id="element-forge" aria-label="屬性鍛造">
    <h3>屬性鍛造（鐵匠第 4 分頁）</h3>
    <ul>
     <li><strong>永久武器轉屬（屬性鍛造）</strong>：主城<strong>鐵匠（忽克連）</strong>→ 第 4 分頁「屬性鍛造」；解鎖無際篇章後可用，需連線中操作。</li>
     <li>消耗上方 {bd1.eleForge.stones.length} 種屬性石替武器賦予屬性，<strong>僅在無際篇章生效</strong>。</li>
     <li>初始武器、卡普拉倉庫內的武器、本身固定屬性的武器（{bd1.eleForge.fixedWeapons.length} 把）不可鍛造。</li>
     <li>與目前屬性相同時不扣石；遠征中不可使用。</li>
     <li><strong>限時轉屬（屬性轉換器／券）</strong>：<strong>角色面板 → 戰力（Gearscore）旁「屬性轉換器」按鈕</strong>；以點數購買，或使用各區區域王首通送的轉換器券（每張 {bd1.eleForge.voucher.hours} 小時），<strong>僅在無際篇章生效</strong>；遠征中不可使用。</li>
    </ul>
   </section>
  </div>
 </details>;
}

type StageElementInfo={
 monsterElements:string[];
 avoidZero:Array<{id:string;name:string;scope:string}>;
 weak:Array<{id:string;name:string;min:number;max:number}>;
 recommended:Array<{id:string;name:string;min:number;max:number}>;
 safe:string[];
 specialNotes:string[];
};
const stageElementsById=bd1.stageElements as Record<string,StageElementInfo|undefined>;

const STAGE_NOTES:Record<string,string>={
 bd1_ma_fild:'【迷途】每 30 秒起霧（12 秒），霧內降速 35% 且視野縮小，走出霧區',
 bd1_ma_buwaya:'【暗流】水流會推人推怪；巨鱷每 25 秒放假鱷魚，10 秒未清會撲咬',
 bd1_ma_turtle:'【龜甲陣】3 隻以上烏龜擠一起減傷 30%；烏龜將軍 75%/50%/25% 血反傷 30%（6 秒）',
 bd1_ma_hosp:'【夢魘】睡意滿會睡著 1.5 秒，擊殺可降睡意（蜂后王漿可減緩）；噩夢死神半血召怪',
 bd1_ma_lake:'【月蝕／漲潮】每 35 秒水流推人；巴科納瓦 66%/33% 血變身並放扇形吐息',
 bd1_lava_f1:'【熔岩池】站池內扣血（潮汐護符縮小）；鈽鐳巨人王【岩殼】吸小傷（地震術、天崩地裂 ×3）',
 bd1_lava_b:'波伊塔塔 50% 血前【熔岩甲殼】非水只剩 10% 傷；【熔岩池】站池內扣血（潮汐護符縮小）',
 bd1_marsh_f1:'【毒瘴】挨打疊層扣血降回血（時之沙漏消更快）；溫古力安特每 12 秒吐網降速 35%',
 bd1_marsh_b:'【毒瘴】挨打疊層扣血降回血；蜂后每 20 秒召 6 隻蜂（10 秒未清撲咬）並放雷雲暈眩',
 bd1_relic_f1:'【詛咒】離開光圈疊層降攻降速（熔岩之核降上限）；死者之王每 8 秒亡者復甦',
 bd1_relic_b:'墮落女武神每 30 秒【審判】真實傷害（最大 HP 需高於參考血量 5%+）；50% 血以下改用不死技能',
 bd1_phant_f1:'【時間停滯】每 30 秒放 3 停滯圈（6 秒），圈內技能 CD 停住；墨蛇君每 20 秒召 4 隻構造體',
 bd1_phant_b:'夜勝魔每 25 秒【幻影分身】16 秒只吃 25% 傷（聖遺物碎片標真身 3 秒）、30% 血倒回 10 秒前；【時間停滯】圈內停 CD',
};

/** Per-stage element recommendations, 0% immunities, and boss rules for Boundless stages. */
export function BoundlessStageElementNote({stageId}:{stageId:string}){
 const info=stageElementsById[stageId];
 if(!info)return null;
 let goodLabel='可用';
 const goodPills:Array<{text:string;kind:'best'|'ok'|'muted'}>=[];
 if(info.recommended.length){
  goodLabel='推薦';
  for(const entry of info.recommended){
   goodPills.push({text:entry.name+' '+Math.round(entry.min*100)+'–'+Math.round(entry.max*100)+'%',kind:'best'});
  }
  for(const name of info.safe)goodPills.push({text:name,kind:'ok'});
 }else if(info.safe.length===1&&info.avoidZero.length===9){
  goodLabel='推薦';
  goodPills.push({text:info.safe[0]+' 100%',kind:'best'});
 }else if(info.safe.length===9&&info.weak.length===1){
  goodLabel='可用';
  goodPills.push({text:'全屬性 100%',kind:'ok'});
  goodPills.push({text:'僅'+info.weak[0].name+' '+pct(info.weak[0].min),kind:'muted'});
 }else{
  goodLabel='可用';
  for(const name of info.safe)goodPills.push({text:name,kind:'ok'});
 }
 const bossAvoid=info.avoidZero.filter(entry=>entry.scope==='boss');
 const mobAvoid=info.avoidZero.filter(entry=>entry.scope==='mob');
 const stageNote=STAGE_NOTES[stageId];
 return <div className="boundless-stage-ele" role="group" data-stage={stageId} aria-label="本關屬性提示">
  <div className="ele-row">
   <span className="ele-row-label" data-tone="good">{goodLabel}</span>
   <div className="ele-pills">{goodPills.map(pill=><span className="ele-pill" data-kind={pill.kind} key={pill.text}>{pill.text}</span>)}</div>
  </div>
  {info.avoidZero.length>0&&<div className="ele-row">
   <span className="ele-row-label" data-tone="avoid">別用 0%</span>
   <div className="ele-pills">
    {bossAvoid.map(entry=><span className="ele-pill" data-kind="avoid" key={entry.id}>{entry.name}</span>)}
    {mobAvoid.map(entry=><span className="ele-pill" data-kind="avoid-mob" key={entry.id}>{entry.name}·小怪</span>)}
   </div>
  </div>}
  {stageNote&&<div className="ele-row ele-row-note">
   <span className="ele-row-label" data-tone="special">注意</span>
   <div className="ele-notes"><span className="ele-note">{stageNote}</span></div>
  </div>}
 </div>;
}

const fixedWeaponById=new Map(bd1.eleForge.fixedWeapons.map(weapon=>[weapon.id,weapon]));
const SUMMARY_HREF='?page=stages&ch=60#boundless-summary';

/** Forge eligibility for a weapon: starter weapons and fixed-element weapons cannot be forged. */
export function weaponElementForgeStatus(item:{id:number;sources:Array<{sourceType:string}>}){
 const fixed=fixedWeaponById.get(item.id);
 if(fixed)return {forgeable:false,text:'固定屬性（'+fixed.elementName+'），不可鍛造'};
 if(item.sources.some(source=>source.sourceType==='starter'))return {forgeable:false,text:'初始武器，不可鍛造'};
 return {forgeable:true,text:'可鍛造（僅無際有效）'};
}

/** One-line Boundless element forge status shown on weapon details. */
export function WeaponElementForgeNote({item}:{item:{id:number;sources:Array<{sourceType:string}>}}){
 const status=weaponElementForgeStatus(item);
 return <div className="stage-lap-note weapon-forge-note" data-forgeable={status.forgeable}>
  <p><strong>無際屬性鍛造</strong> · {status.text}{status.forgeable?'（主城鐵匠第 4 分頁；限時可另用角色面板屬性轉換器）':'（限時可另用角色面板屬性轉換器，僅無際有效）'}</p>
  <details className="weapon-forge-stones">
   <summary>{bd1.eleForge.stones.length} 種屬性石與掉落區</summary>
   <ul>{bd1.eleForge.stones.map(stone=><li key={stone.id}>
    {stone.elementName}：{stone.name} · <a href={SUMMARY_HREF}>{regionName.get(stone.region)??stone.region}</a>
   </li>)}</ul>
  </details>
 </div>;
}

function hiddenRuleText(){
 const first=bd1.hiddenBosses[0];
 return first?'於 '+clock(first.at)+' 有 '+pct(first.chance)+' 機率出現；打倒 '+first.pity+' 次仍未掉卡必定送 1 張。':'';
}

/** Compact chapter note: region tags, entry GS, host monsters and boss timings. */
export function BoundlessChapterNote({stages,monsterName}:{stages:Stage[];monsterName:(id:string)=>string}){
 const byId=new Map(stages.map(stage=>[stage.id,stage]));
 const hosts=bd1.hosts as Record<string,{ids:string[];maxAlive:number}|undefined>;
 return <details className="stage-lap-note stage-chapter-note boundless-chapter-note">
  <summary>章節解鎖與區域資訊</summary>
  <p>解鎖條件：第五章{bd1.lapLabels[bd1.unlock.lap-1]}最後一關通關，且戰力 {fmt(bd1.unlock.gs)} 以上（建議 {fmt(bd1.recommendedGs)}+）。各關入場 GS 依週目為 {bd1.lapGS.map(fmt).join('／')}。</p>
  <ul className="boundless-region-list">{bd1.regions.map(region=>{
   const boss=byId.get(region.bossStage);
   const finalBoss=boss?.bossSchedule?.find(entry=>entry.id===region.regionBoss);
   const hidden=hiddenByRegion.get(region.id);
   const host=hosts[region.stages[0]];
   return <li key={region.id}>
    <strong>{region.name}</strong>（{region.elementNames.join('／')}・{region.stages.length} 關）
    {host&&<> · 宿主怪：{host.ids.map(monsterName).join('、')}（同時最多 {host.maxAlive} 隻）</>}
    {finalBoss&&<> · 區域王 {monsterName(region.regionBoss)} {clock(finalBoss.seconds)}</>}
    {hidden&&<> · 隱藏王 {hidden.name} {clock(hidden.at)}（{pct(hidden.chance)}，{hidden.pity} 次保底）</>}
   </li>;
  })}</ul>
 </details>;
}
