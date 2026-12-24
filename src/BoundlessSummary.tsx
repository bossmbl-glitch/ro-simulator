import {useEffect,useRef,useState} from 'react';
import type {Stage} from './types';
import bd1 from './data/hans-bd1.json';
import {STAGE_NOTE_DETAILS} from './boundless-notes';
import './boundless.css';

const ANCHORS=['#boundless-summary','#element-forge'];
const fmt=(value:number)=>value.toLocaleString('en-US');
const clock=(seconds:number)=>Math.floor(seconds/60)+':'+String(seconds%60).padStart(2,'0');
const pct=(value:number)=>Math.round(value*100)+'%';

const regionName=new Map(bd1.regions.map(region=>[region.id,region.name]));
const stoneById=new Map(bd1.eleForge.stones.map(stone=>[stone.id,stone]));
const hiddenByRegion=new Map(bd1.hiddenBosses.map(boss=>[boss.region,boss]));
const upgrade=bd1.eleForge.upgrade;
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
   <p className="boundless-note boundless-ele-hint">各關推薦屬性、別用屬性（0% 無效）與王戰機制，可直接點下方各關標題列的「⚠ 注意」膠囊或展開關卡查看。</p>
   <section className="boundless-forge" id="element-forge" aria-label="屬性鍛造">
    <h3>屬性鍛造（鐵匠第 4 分頁）</h3>
    <ul>
     <li><strong>永久武器轉屬（屬性鍛造）</strong>：主城<strong>鐵匠（忽克連）</strong>→ 第 4 分頁「屬性鍛造」；解鎖無際篇章後可用，需連線中操作。</li>
     <li>消耗上方 {bd1.eleForge.stones.length} 種屬性石替武器賦予屬性，可升到 <strong>+{upgrade.maxLevel}</strong>，同屬性傷害最高 <strong>+{pct(upgrade.maxBonus)}</strong>，也會提升戰力。失敗只扣屬性石和卡普拉點數，不降級、不損壞。</li>
     <li><strong>手別倍率 ×{upgrade.handMultiplier}</strong>：雙手武器（含弓、拳刃、樂器、鞭子），以及副手空著或拿盾牌的單手武器，+{upgrade.maxLevel} 為 +{pct(upgrade.maxBonus*upgrade.handMultiplier)}。雙刀兩把屬性相同時相加，+{upgrade.maxLevel} 兩把為 +{pct(upgrade.maxBonus*2)}。</li>
     <li><strong>生效範圍</strong>：無際篇章，以及第一～五章一般關、英雄關、每日個人王與試煉洞窟（{upgrade.chapterElements.join('、')} {upgrade.chapterElements.length} 種）。副本、世界王、公會戰、主戰場、PVP、無限之塔不算。</li>
     <li>攻擊屬性要和鍛造屬性相同才有加成。在無際篇章開了別種屬性的轉換器，就沒有鍛造加成；第一～五章不受轉換器與屬性相剋影響。</li>
     <li>屬性石可 {upgrade.exchangeRate}:1 兌換，聖骸遺跡、幽冥幻境也會掉落。換成其他屬性會回到 +1。</li>
     <li>各級成功率、費用與加成由伺服器設定，請看遊戲圖書館「裝備強化」。</li>
     <li>初始武器、卡普拉倉庫內的武器、本身固定屬性的武器（{bd1.eleForge.fixedWeapons.length} 把）不可鍛造。</li>
     <li>遠征中不可鍛造。</li>
     <li><strong>限時轉屬（屬性轉換器／券）</strong>：<strong>角色面板 → 戰力（Gearscore）旁「屬性轉換器」按鈕</strong>；以點數購買，或使用各區區域王首通送的轉換器券（每張 {bd1.eleForge.voucher.hours} 小時，只在該區域生效），<strong>僅在無際篇章生效</strong>；遠征中不可使用。選「無屬性」0 點即可取消，回到武器原本或鍛造的屬性。開啟後，固定屬性的魔法技能會自動採用傷害較高的屬性。注意念屬性打無屬性怪物僅 0～25%（無屬性 Lv2～4 為 0%）。</li>
    </ul>
   </section>
  </div>
 </details>;
}

type StageElementInfo={
 monsterElements:string[];
 official:Array<{target:string;attack:string[];min:number;max:number}>;
 usable:Array<{id:string;name:string;min:number;max:number}>;
 hidden?:{name:string;element:string;level:number;attack:string[];rate:number};
 avoidZero:Array<{id:string;name:string;scope:string;against:string[]}>;
 weak:Array<{id:string;name:string;min:number;max:number}>;
 recommended:Array<{id:string;name:string;min:number;max:number}>;
 safe:string[];
 specialNotes:string[];
};
const stageElementsById=bd1.stageElements as Record<string,StageElementInfo|undefined>;

/** Per-stage element recommendations, 0% immunities, and boss mechanics; `inline` lists mechanics without a toggle. */
export function BoundlessStageElementNote({stageId,inline=false,detailOpen,onToggleDetail}:{stageId:string;inline?:boolean;detailOpen?:boolean;onToggleDetail?:()=>void}){
 const [localOpen,setLocalOpen]=useState(false);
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
 for(const entry of info.usable)goodPills.push({text:entry.name+' '+Math.round(entry.min*100)+'–'+Math.round(entry.max*100)+'%',kind:'muted'});
 const bossAvoid=info.avoidZero.filter(entry=>entry.scope==='boss');
 const mobAvoid=info.avoidZero.filter(entry=>entry.scope==='mob');
 // 同一屬性可能剋制一種怪、又打不動另一種，這時寫明是對哪種怪無效。
 const strong=new Set(info.official.flatMap(hint=>hint.attack));
 const avoidText=(entry:{name:string;against:string[]})=>strong.has(entry.name)?entry.name+'（對'+entry.against.join('／')+'屬）':entry.name;
 const stageNote=STAGE_NOTE_DETAILS[stageId];
 const isOpen=detailOpen??localOpen;
 const toggle=onToggleDetail??(()=>setLocalOpen(prev=>!prev));
 return <div className="boundless-stage-ele" role="group" data-stage={stageId} aria-label="本關屬性提示">
  <div className="ele-row">
   <span className="ele-row-label" data-tone="good">剋制</span>
   <div className="ele-pills">{info.official.map(hint=><span className="ele-pill" data-kind="best" key={hint.target}>{hint.attack.join('／')} 打{hint.target}屬怪</span>)}</div>
  </div>
  {goodPills.length>0&&<div className="ele-row">
   <span className="ele-row-label" data-tone="good">{goodLabel}</span>
   <div className="ele-pills">{goodPills.map(pill=><span className="ele-pill" data-kind={pill.kind} key={pill.text}>{pill.text}</span>)}</div>
  </div>}
  {info.avoidZero.length>0&&<div className="ele-row">
   <span className="ele-row-label" data-tone="avoid">別用 0%</span>
   <div className="ele-pills">
    {bossAvoid.map(entry=><span className="ele-pill" data-kind="avoid" key={entry.id}>{avoidText(entry)}</span>)}
    {mobAvoid.map(entry=><span className="ele-pill" data-kind="avoid-mob" key={entry.id}>{avoidText(entry)}·小怪</span>)}
   </div>
  </div>}
  {info.hidden&&<div className="ele-row">
   <span className="ele-row-label" data-tone="special">隱藏王</span>
   <div className="ele-pills"><span className="ele-pill" data-kind="muted">{info.hidden.name} {info.hidden.element} Lv{info.hidden.level}：{info.hidden.attack.join('／')} {pct(info.hidden.rate)}</span></div>
  </div>}
  {stageNote&&<div className="ele-row ele-row-note">
   <span className="ele-row-label" data-tone="special">注意</span>
   <div className="ele-notes">
    {inline?<ul className="ele-note-details">{stageNote.details.map((line,i)=><li key={i}>{line}</li>)}</ul>:<>
     <button type="button" className="ele-note ele-note-toggle" aria-expanded={isOpen} aria-controls={isOpen?'ele-note-detail-'+stageId:undefined} onClick={toggle}>
      <span className="ele-note-text">{stageNote.summary}</span>
      <span className="ele-note-caret" aria-hidden="true">{isOpen?'收合 ▴':'詳情 ▾'}</span>
     </button>
     {isOpen&&<ul id={'ele-note-detail-'+stageId} className="ele-note-details">{stageNote.details.map((line,i)=><li key={i}>{line}</li>)}</ul>}
    </>}
   </div>
  </div>}
 </div>;
}

/** Compact warning pill under a collapsed Boundless stage heading that toggles its element and mechanic panel. */
export function BoundlessStageQuickNote({stageId,stageOpen,panelOpen,onTogglePanel}:{stageId:string;stageOpen:boolean;panelOpen:boolean;onTogglePanel:()=>void}){
 if(stageOpen)return null;
 const stageNote=STAGE_NOTE_DETAILS[stageId];
 if(!stageNote)return null;
 return <div className="boundless-quick-wrap">
  <button type="button" className="boundless-note-pill" data-stage={stageId} aria-expanded={panelOpen} aria-controls={panelOpen?'boundless-quick-ele-'+stageId:undefined} onClick={onTogglePanel}>
   <span className="boundless-note-badge">⚠ 注意</span>
   <span className="boundless-note-short">{stageNote.short}</span>
   <span className="boundless-note-caret" aria-hidden="true">{panelOpen?'收合 ▴':'詳情 ▾'}</span>
  </button>
  {panelOpen&&<div id={'boundless-quick-ele-'+stageId} className="boundless-quick-panel">
   <BoundlessStageElementNote stageId={stageId} inline/>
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
 return {forgeable:true,text:'可鍛造（無際篇章與第一～五章有效）'};
}

/** One-line Boundless element forge status shown on weapon details. */
export function WeaponElementForgeNote({item}:{item:{id:number;sources:Array<{sourceType:string}>}}){
 const status=weaponElementForgeStatus(item);
 return <div className="stage-lap-note weapon-forge-note" data-forgeable={status.forgeable}>
  <p><strong>屬性鍛造</strong> · {status.text}{status.forgeable?'（主城鐵匠第 4 分頁；限時可另用角色面板屬性轉換器）':'（限時可另用角色面板屬性轉換器，僅無際有效）'}</p>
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
