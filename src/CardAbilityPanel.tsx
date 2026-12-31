import type {Card} from './types';
import type {ReleaseBundle} from './game-release-data';
import {latestAbilityRank,latestAbilityRankLabel,latestAbilityDisplay,latestAbilityMeta} from './latest-card-ability';
import {chapterSets,abilityTriggers,cardAbilityDetails,cardAbilityText} from './card-abilities';
import {cardAbilities} from './card-combat-score';
import {RAID_DIFFICULTIES,cardAbilityLevel} from './raid-difficulties';
import {OPENING_SKILL,PORING_ABILITY_TEXT,OPENING_SKILL_LIMIT_TEXT} from './v0220';

export const levelLabel=(level:number)=>level===1?'未改造':level===7?'副本版':level>=18?'副本 +'+(level-17):level>=13?RAID_DIFFICULTIES[level-12].name:level>=8?'改⁵＋'+(level-7):'改 '+(level-1);

export function CardAbilityPanel({card,lap,baseId,plus=0,latestMechanics}:{card:Card;lap:number;baseId:number;plus?:number;latestMechanics?:ReleaseBundle}){
 if(baseId===OPENING_SKILL.cardId)return <div className="card-gs-section card-special-ability"><h3>特殊能力 · {OPENING_SKILL.title}</h3><p className="card-trigger"><strong>觸發</strong><span>進場</span></p><p>{PORING_ABILITY_TEXT}</p><p>{OPENING_SKILL_LIMIT_TEXT}</p><details className="combat-details"><summary>固定能力說明</summary><p className="card-gs-note">固定特殊能力，未納入額外 GS 加分；不提供王卡尋寶率。<a href="?page=combat#abilities">查看開場技能選擇機制</a></p></details></div>;
 if(latestMechanics){
  const rank=latestAbilityRank(card,lap,plus),entry=latestAbilityDisplay(latestMechanics,baseId,rank);
  if(entry.status==='absent')return null;
  if(entry.status==='unknown')return <div className="card-gs-section card-special-ability"><h3>特殊能力</h3><p>此階級的特殊能力尚未確認。</p></div>;
  return <div className="card-gs-section card-special-ability" aria-label="特殊能力與觸發條件">
   <h3>特殊能力 · {latestAbilityRankLabel(entry.rank,card.raidDifficulty)}</h3>
   {latestAbilityMeta(baseId)&&<p className="card-trigger"><strong>觸發</strong><span>{latestAbilityMeta(baseId)!.label}</span></p>}
   <div className="card-ability-text">{entry.description.split(/(?<=。)|\r?\n/).filter(line=>line.trim()).map((line,index)=><p key={index}>{line}</p>)}</div>
   {entry.discovery!==null&&!entry.description.includes('尋寶率')&&<p className="card-treasure-note"><strong>尋寶率 +{Number((entry.discovery*100).toFixed(3))}%</strong> · <a href="?page=combat#discovery">王卡取最高值</a></p>}
  </div>;
 }
 const ability=cardAbilities[baseId];
 const details=cardAbilityDetails[baseId];
 if(!ability||!details)return null;
 const level=cardAbilityLevel(card.raidVariant?7:lap,card.raidDifficulty,plus,!!card.raidVariant);
 const effects=cardAbilityText(baseId,level)?.match(/[^。]+。?/g)??[];
 return <div className="card-gs-section card-special-ability">
  <h3>特殊能力 · {levelLabel(level)}</h3>
  <p className="card-trigger"><strong>觸發</strong><span>{abilityTriggers[details.trigger]}</span></p>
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
  {ability.discovery>0&&<p className="card-treasure-note"><strong>尋寶率 +{Math.round(ability.discovery*100)} 個百分點</strong> · <a href="?page=combat#discovery">王卡取最高值</a></p>}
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
