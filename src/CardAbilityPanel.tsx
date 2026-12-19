import {useState} from 'react';
import type {Card,Kind} from './types';
import {chapterSets,abilityTriggers,cardAbilityDetails,cardAbilityText,cardSets,cardSetEffect} from './card-abilities';
import {cardAbilities} from './card-combat-score';
import {RAID_DIFFICULTIES,cardAbilityLevel} from './raid-difficulties';
import {OPENING_SKILL,PORING_ABILITY_TEXT,OPENING_SKILL_LIMIT_TEXT} from './v0220';

const levelLabel=(level:number)=>level===1?'未改造':level===7?'副本版':level>=18?'副本 +'+(level-17):level>=13?RAID_DIFFICULTIES[level-12].name:level>=8?'改⁵＋'+(level-7):'改 '+(level-1);

export function CardAbilityPanel({card,lap,baseId,plus=0}:{card:Card;lap:number;baseId:number;plus?:number}){
 if(baseId===OPENING_SKILL.cardId)return <div className="card-gs-section"><h3>特殊能力 · {OPENING_SKILL.title}</h3><p><strong>觸發</strong> · 進場</p><p>{PORING_ABILITY_TEXT}</p><p>{OPENING_SKILL_LIMIT_TEXT}</p><details className="combat-details"><summary>固定能力說明</summary><p className="card-gs-note">固定特殊能力，未納入額外 GS 加分；不提供王卡尋寶率。<a href="?page=combat#abilities">查看開場技能選擇機制</a></p></details></div>;
 const ability=cardAbilities[baseId];
 const details=cardAbilityDetails[baseId];
 if(!ability||!details)return null;
 const level=cardAbilityLevel(card.raidVariant?7:lap,card.raidDifficulty,plus,!!card.raidVariant);
 const effects=cardAbilityText(baseId,level)?.match(/[^。]+。?/g)??[];
 return <div className="card-gs-section">
  <h3>特殊能力 · {levelLabel(level)}</h3>
  <p><strong>觸發</strong> · {abilityTriggers[details.trigger]}</p>
  <ul className="combat-key-points">{effects.map(effect=><li key={effect}>{effect}</li>)}</ul>
  {baseId===4144&&<details className="combat-details" aria-label="俄塞里斯卡疊加規則">
   <summary>多張卡片如何疊加？</summary>
   <ul className="combat-key-points">
    <li><strong>滿 HP 復活次數：可累加。</strong> 未改造至改 5 分別提供 1–6 次。</li>
    <li><strong>重生之怒：</strong>每局首次復活僅觸發一次，插多張也不增加觸發次數。</li>
    <li><strong>尋寶率：</strong>王卡不疊加，只取最高值。</li>
   </ul>
   <p>例：改 1（2 次）＋改 5（6 次）＝每局 8 次滿 HP 復活。</p>
   <small className="combat-note">依 11/25 客戶端稽核及 11/29 遊戲裝備面板回報；尚未逐次實戰驗證。</small>
  </details>}
  {ability.discovery>0&&<p><strong>尋寶率 +{Math.round(ability.discovery*100)} 個百分點</strong> · <a href="?page=combat#discovery">王卡取最高值</a></p>}
 </div>;
}

export function ChapterSet({set,cards,open,current}:{set:typeof chapterSets[number];cards:Map<number,Card>;open:(id:number)=>void;current?:number}){
 const member=(id:number)=>id===current?<strong key={id}>{cards.get(id)?.name}</strong>:
  <button type="button" key={id} className="search-more" onClick={()=>open(id)}>{cards.get(id)?.name||'#'+id}</button>;
 return <>
  <p>{set.text}</p>
  <p className="combat-note">相同卡片只計一次。{set.alias&&'變異版與同職業原卡合計一件。'}</p>
  {set.pairs?set.pairs.map(pair=><div key={pair[0]} className="chips">{pair.map(member)}</div>):
   <div className="chips">{set.members.map(member)}</div>}
 </>;
}

export function CardSetPreview({cards,lap,openDetail}:{cards:Map<number,Card>;lap:number;openDetail:(kind:Kind,id:number)=>void}){
 const [index,setIndex]=useState(0);
 const combo=cardSets[index];
 const group=chapterSets[index-cardSets.length];
 const viaLink=location.hash==='#card-sets';
 return <details className="combat-details card-set-preview" id="card-sets" open={viaLink||undefined}>
  <summary>王卡套裝與效果預覽</summary>
  <div className="combat-tool-controls">
   <label className="combat-field">套裝<select aria-label="套裝" value={index} onChange={event=>setIndex(Number(event.target.value))}>{cardSets.map((set,i)=>
    <option key={set.sealed} value={i}>{set.name}</option>
   )}{chapterSets.map((set,i)=><option key={set.id} value={i+cardSets.length}>{set.id} · {set.name}</option>)}</select></label>
  </div>
  {group?<ChapterSet set={group} cards={cards} open={id=>openDetail('card',id)}/>:<>
  <p><strong>主卡 {levelLabel(lap)}</strong> · {cardSetEffect(combo.sealed,lap)}</p>
  <p className="combat-note">同時裝備下方兩張卡即生效。搭檔卡不限改造等級。</p>
  <div className="chips">{[combo.sealed,combo.partner].map(id=><button key={id} className="search-more" type="button" onClick={()=>openDetail('card',id)}>
   {cards.get(id)?.name||'卡片 #'+id}
  </button>)}</div></>}
 </details>;
}
