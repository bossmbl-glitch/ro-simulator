import {useState} from 'react';
import type {Card,Kind} from './types';
import {abilityTriggers,cardAbilityDetails,cardAbilityText,cardSets,cardSetEffect} from './card-abilities';
import {cardAbilities} from './card-combat-score';
import {RAID_DIFFICULTIES,cardAbilityLevel} from './raid-difficulties';
import {plusLimit,RAID_GS_RULES} from './card-gs-rules';
import officialMvpDescriptions from './data/hans-mvp-descriptions.json';
import {OPENING_SKILL,PORING_ABILITY_TEXT,OPENING_SKILL_LIMIT_TEXT} from './v0220';

const levelLabel=(level:number)=>level===1?'未改造':level===7?'副本版':level>=18?'副本 +'+(level-17):level>=13?RAID_DIFFICULTIES[level-12].name:level>=8?'改⁵＋'+(level-7):'改 '+(level-1);

export function CardAbilityPanel({card,lap,baseId,plus=0}:{card:Card;lap:number;baseId:number;plus?:number}){
 if(baseId===OPENING_SKILL.cardId)return <div className="card-gs-section"><h3>特殊能力 · {OPENING_SKILL.title}</h3><p><strong>觸發</strong> · 進場</p><p>{PORING_ABILITY_TEXT}</p><p>{OPENING_SKILL_LIMIT_TEXT}</p><p className="card-gs-note">固定特殊能力，未納入額外 GS 加分；不提供王卡尋寶率。<a href="?page=combat#abilities">查看開場技能選擇機制</a></p></div>;
 const ability=cardAbilities[baseId];
 const details=cardAbilityDetails[baseId];
 if(!ability||!details)return null;
 const level=cardAbilityLevel(card.raidVariant?7:lap,card.raidDifficulty,plus,!!card.raidVariant);
 const comparisonLevels=card.raidVariant?[7,13,14,15,16,17,...Array.from({length:RAID_GS_RULES[baseId]?.rank==='mini'?3:5},(_,i)=>18+i)]:Array.from({length:6+plusLimit(baseId)},(_,i)=>i<6?i+1:i+2);
 const officialDescriptions=officialMvpDescriptions.descriptions as Record<string,string[]>;
 const officialEffect=officialDescriptions[baseId]?.[level-1];
 const effects=cardAbilityText(baseId,level)?.match(/[^。]+。?/g)??[];
 return <div className="card-gs-section">
  <h3>特殊能力 · {levelLabel(level)}</h3>
  <p><strong>觸發</strong> · {abilityTriggers[details.trigger]}</p>
  <ul className="combat-key-points">{effects.map(effect=><li key={effect}>{effect}</li>)}</ul>
  {baseId===4144&&<div className="combat-details" aria-label="俄塞里斯卡疊加規則">
   <strong>多張卡片如何疊加？</strong>
   <ul className="combat-key-points">
    <li><strong>滿 HP 復活次數：可累加。</strong> 未改造至改 5 分別提供 1–6 次。</li>
    <li><strong>重生之怒：</strong>每局首次復活僅觸發一次，插多張也不增加觸發次數。</li>
    <li><strong>尋寶率：</strong>王卡不疊加，只取最高值。</li>
   </ul>
   <p>例：改 1（2 次）＋改 5（6 次）＝每局 8 次滿 HP 復活。</p>
   <small className="combat-note">依 11/25 客戶端稽核及 11/29 遊戲裝備面板回報；尚未逐次實戰驗證。</small>
  </div>}
  {officialEffect&&<details className="combat-details"><summary>查看 {baseId===4988?'HANS（版本待確認）':'HANS V'+officialMvpDescriptions.version} 遊戲原文</summary><p>{officialEffect}</p></details>}
  <p><strong>尋寶率 +{Math.round(ability.discovery*100)} 個百分點</strong> · <a href="?page=combat#discovery">王卡取最高值</a></p>
  <details className="combat-details"><summary>比較各改造等級</summary>
   <div className="card-level-comparison">{comparisonLevels.map(value=><details key={value} className="combat-effect-group">
    <summary>{levelLabel(value)}{value===level?'（目前）':''}</summary><p>{officialDescriptions[baseId]?.[value-1]??cardAbilityText(baseId,value)}</p>
   </details>)}</div>
  </details>
 </div>;
}

export function CardSetPreview({cards,lap,openDetail}:{cards:Map<number,Card>;lap:number;openDetail:(kind:Kind,id:number)=>void}){
 const [index,setIndex]=useState(0);
 const combo=cardSets[index];
 const viaLink=location.hash==='#card-sets';
 return <details className="combat-details card-set-preview" id="card-sets" open={viaLink||undefined}>
  <summary>王卡套裝與效果預覽</summary>
  <div className="combat-tool-controls">
   <label className="combat-field">套裝<select aria-label="套裝" value={index} onChange={event=>setIndex(Number(event.target.value))}>{cardSets.map((set,i)=>
    <option key={set.sealed} value={i}>{set.name}</option>
   )}</select></label>
  </div>
  <p><strong>主卡 {levelLabel(lap)}</strong> · {cardSetEffect(combo.sealed,lap)}</p>
  <p className="combat-note">同時裝備下方兩張卡即生效。搭檔卡不限改造等級。</p>
  <div className="chips">{[combo.sealed,combo.partner].map(id=><button key={id} className="search-more" type="button" onClick={()=>openDetail('card',id)}>
   {cards.get(id)?.name||'卡片 #'+id}
  </button>)}</div>
 </details>;
}
