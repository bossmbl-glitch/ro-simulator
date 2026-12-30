import {cardName} from '../laps';
import {displayCardEffects,displayCardScore,latestCardRank} from '../latest-card-math';
import type {ReleaseBundle} from '../game-release-data';
import type {Card,LapRules} from '../types';
import {CardVersionPrice} from '../CardTradePrice';
import {cardSlot} from './controls';
import {cardSetsOf} from '../card-abilities';
import {useState} from 'react';
import type {ReactNode,Ref} from 'react';
import {cardRankOf} from '../card-quick-filters';
import './cards.css';

export type CardRow={card:Card;lap:number;plus:number;score:number|null};
export const cardRowKey=(row:CardRow)=>[row.card.id,row.lap,row.plus].join(':');

export function CardList({rows,count,total,rules,gsJob,ranked,active,onOpen,artwork,onMore,empty,latestMechanics}:{
 rows:CardRow[];count:number;total:number;rules:LapRules;gsJob:string;ranked:boolean;active?:{id:number;lap:number;plus:number};
 onOpen:(row:CardRow,trigger:HTMLButtonElement,keyboard:boolean)=>void;artwork:(card:Card)=>ReactNode;onMore:()=>void;empty:ReactNode;latestMechanics?:ReleaseBundle;
}){
 const [comparison,setComparison]=useState<CardRow[]>([]);
 const compare=(row:CardRow)=>setComparison(previous=>previous.some(r=>cardRowKey(r)===cardRowKey(row))?previous.filter(r=>cardRowKey(r)!==cardRowKey(row)):previous.length===2?previous:[...previous,row]);
 const scoreFor=(row:CardRow)=>displayCardScore(row.card,rules,row.lap,row.plus,gsJob,latestMechanics);
 const rankName=(card:Card)=>({normal:"小怪",mini:"小王",mvp:"MVP"})[latestMechanics?latestCardRank(card,latestMechanics)??cardRankOf(card):cardRankOf(card)];
 const scale=rows.reduce((max,row)=>Math.max(max,row.score??0),1);
 return <div className="cards-list card-results">
  {comparison.length>0&&<section className="card-comparison-tray" aria-label="卡片比較">
   <header><strong>卡片比較（{comparison.length}/2）</strong><button type="button" onClick={()=>setComparison([])}>清除比較</button></header>
   <p className="card-compare-note">{comparison.length===1?'再選一張卡片即可比較。':'比較目前選定的確切卡片與階級；GS 依目前計算類型，非角色實戰傷害。'}</p>
   <div className="card-comparison-grid">{comparison.map(row=>{
    const points=scoreFor(row);
    return <div key={cardRowKey(row)}><b>{cardName(row.card,rules,row.lap)}{row.plus>0&&'+'+row.plus}</b><small>{!latestMechanics&&<>#{row.card.id} · </>}{cardSlot(row.card)} · {rankName(row.card)}</small><strong className="card-compare-value">{points===null?'GS 待核':points+' GS'}</strong><ul>{displayCardEffects(row.card,rules,row.lap,row.plus,latestMechanics).map((effect,index)=><li key={index}>{effect}</li>)}</ul><button type="button" aria-label={'移除比較 '+cardRowKey(row)} onClick={()=>compare(row)}>移除</button></div>;
   })}</div>
  </section>}
  {rows.slice(0,count).map((row,index)=>{
   const {card,lap,plus,score}=row;
   const key=cardRowKey(row);
   const effects=displayCardEffects(card,rules,lap,plus,latestMechanics);
   const checked=comparison.some(candidate=>cardRowKey(candidate)===key);
   return <div className="card-result-line" key={key}><button type="button" id={'card-row-'+key} key={key} className="result-card loot-result card-with-gs card-result"
    data-card-row={key} aria-current={active?.id===card.id&&active.lap===lap&&active.plus===plus||undefined} onClick={event=>onOpen(row,event.currentTarget,event.detail===0)}>
    {ranked&&<span className="card-result-rank"><span aria-hidden="true">{index+1}</span><span className="card-sr-only">第 {index+1} 名</span></span>}
    {artwork(card)}
    <span className="result-main">
     <strong>{cardName(card,rules,lap)}{plus>0&&'+'+plus}{plus>0&&<small className="plus-tag"> 試算</small>}</strong>
     <span className="card-result-slot">{cardSlot(card)}{cardSetsOf(card.id%1000000).map(set=><span key={set.id} className="card-set-tag" title={'卡片套裝【'+set.name+'】'}>套裝・{set.name}</span>)}</span>
     <span className="card-result-category">{rankName(card)}{card.raidVariant?' · 副本':''}</span>
     <span className="card-result-effects" title={effects.join(' · ')}>{effects.slice(0,3).join(' · ')}</span>
     <CardVersionPrice card={card} rules={rules} lap={lap} plus={plus}/>
    </span>
    <span className="ranking-score">{score===null?<><span aria-hidden="true">—</span><span className="card-sr-only">GS 尚未確認</span></>:'+'+score}<small aria-hidden={score===null||undefined}>GS</small>
     {score!==null&&<span className="card-score-track" aria-hidden="true"><span style={{width:(Math.max(0,score)/scale*100)+'%'}}/></span>}
    </span>
   </button><button type="button" className="card-result-compare" aria-label={'比較 '+cardName(card,rules,lap)+(plus?'+'+plus:'')} aria-pressed={checked} disabled={!checked&&comparison.length===2} title={!checked&&comparison.length===2?'請先移除其中一張已選卡片':undefined} onClick={()=>compare(row)}>{checked?'已選':'比較'}</button></div>;
  })}
  {total>count&&<button type="button" className="load-more" onClick={onMore}>顯示更多（還有 {total-count} 件）</button>}
  {!total&&empty}
 </div>;
}

export function CardWorkbench({list,detail,listRef,detailRef,footer}:{
 list:ReactNode;detail:ReactNode;listRef:Ref<HTMLDivElement>;detailRef:Ref<HTMLElement>;footer?:ReactNode;
}){
 return <div className={'card-workbench'+(detail?' has-inspector':'')}>
  <div className="card-workbench-list" ref={listRef}>{list}{footer}</div>
  {detail&&<aside className="card-workbench-detail" aria-label="卡片詳情" tabIndex={-1} ref={detailRef}>{detail}</aside>}
 </div>;
}
