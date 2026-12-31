import {useEffect,useMemo,useState} from 'react';
import type {Card} from './types';
import type {ReleaseBundle} from './game-release-data';
import type {CardOption} from './card-loadout';
import {latestAbilityDisplay,latestAbilityMeta,latestAbilityRank,latestAbilityRankLabel,latestPairEffect} from './latest-card-ability';
import type {latestRoleSetMembership} from './latest-role-set-membership';
import {cardSets} from './card-abilities';
import {EquippedDamageBreakdown} from './EquippedDamageBreakdown';
import type {V2Report} from './dummy-v2-scene';
import type {EffectCatalogNavigation} from './DummyEffectCatalog';
import './latest-dummy-effects.css';
type Group={id:string;name:string;members:number[];text:string;tiers:number[]};
export function LatestDummyEffects({catalog,mechanics,equipped,cardStep,navigation,membership,run}:{run?:{report:V2Report};membership?:ReturnType<typeof latestRoleSetMembership>;catalog:readonly Card[];mechanics:ReleaseBundle;equipped:readonly CardOption[];cardStep:number;navigation?:EffectCatalogNavigation}){
 const [view,setView]=useState<'card'|'set'>('card'),[query,setQuery]=useState(''),[onlyEquipped,setOnlyEquipped]=useState(true),[selected,setSelected]=useState<number|null>(null),[rank,setRank]=useState(6);
 const owned=useMemo(()=>new Map(equipped.map(c=>[c.card.id%cardStep,c])),[equipped,cardStep]);
 const special=useMemo(()=>catalog.filter(c=>latestAbilityDisplay(mechanics,c.id,1).status==='known'),[catalog,mechanics]);
 const shown=special.filter(c=>(!onlyEquipped||owned.has(c.id))&&(c.name+' '+(latestAbilityDisplay(mechanics,c.id,rank).status==='known'?(latestAbilityDisplay(mechanics,c.id,rank) as {description:string}).description:'')).includes(query.trim()));
 const pick=(c:Card)=>{setSelected(c.id);const current=owned.get(c.id);setRank(current?latestAbilityRank(current.card,current.lap??6,current.plus)??6:6)};
 useEffect(()=>{if(!navigation)return;if(navigation.kind==='set'){setView('set');return;}const found=special.find(x=>x.id===Number(navigation.id));if(found){setView('card');setOnlyEquipped(false);setQuery('');pick(found)}},[navigation,special]);
 const card=shown.find(c=>c.id===selected)??shown[0];
 useEffect(()=>{if(card&&selected!==card.id)pick(card)},[card?.id,selected]);
 const ability=card?latestAbilityDisplay(mechanics,card.id,rank):null;
 const meta=card?latestAbilityMeta(card.id):null;
 const groups=(mechanics['src/data/hans-card-sets.json'] as {sets:Group[]}).sets;
 return <section className="latest-dummy-effects" aria-label="卡片特效">
  <EquippedDamageBreakdown equipped={equipped} cardStep={cardStep} mechanics={mechanics} run={run}/>
  <div className="latest-dummy-tabs"><button type="button" aria-pressed={view==='card'} onClick={()=>setView('card')}>單卡特效</button><button type="button" aria-pressed={view==='set'} onClick={()=>setView('set')}>套裝特效</button></div>
  {view==='card'?<><label>搜尋卡片<input type="search" value={query} onChange={e=>{setQuery(e.target.value);setSelected(null)}} placeholder="卡片名稱或效果"/></label><label className="latest-dummy-check"><input type="checkbox" checked={onlyEquipped} onChange={e=>{setOnlyEquipped(e.target.checked);setSelected(null)}}/>只顯示已裝備卡片</label>
   <div className="latest-dummy-grid"><div className="latest-dummy-list" aria-label="特效卡片清單">{shown.map(c=><button type="button" key={c.id} aria-pressed={card?.id===c.id} onClick={()=>pick(c)}>{c.name}<small>{owned.has(c.id)?'已裝備':'未裝備'}</small></button>)}{!shown.length&&<p>沒有符合條件的卡片，可切換查看全部。</p>}</div>
   {card&&<div className="latest-dummy-detail"><h3>{card.name}</h3><label>卡片階級<select value={rank} onChange={e=>setRank(Number(e.target.value))}>{Array.from({length:22},(_,i)=><option key={i+1} value={i+1}>{i===16?'地獄Ⅳ／Ⅴ':latestAbilityRankLabel(i+1)}</option>)}</select></label>
    {meta&&<p><strong>觸發方式：</strong>{meta.label}</p>}{ability?.status==='known'?<p>{ability.description}</p>:<p>特效數值待確認。</p>}
    <p className="latest-dummy-note">特效依圖鑑顯示，實際觸發次數與傷害須由遊戲木樁確認。</p></div>}</div></>
  :<div className="latest-dummy-sets"><label>套裝卡階級<select value={rank} onChange={e=>setRank(Number(e.target.value))}>{Array.from({length:22},(_,i)=><option key={i+1} value={i+1}>{i===16?'地獄Ⅳ／Ⅴ':latestAbilityRankLabel(i+1)}</option>)}</select></label>{groups.map(g=>{const m=membership?.status!=='unknown'?membership?.groups.find(row=>row.id===g.id):undefined;return <details key={g.id}><summary>{g.name}</summary>{m?<p>{m.unit==='pairs'?'已湊齊 '+m.count+' 對':'已裝備 '+m.count+' 種'} · {m.activeTiers.length?'已達成 '+m.activeTiers.join('／')+(m.unit==='pairs'?' 對':' 件'):'尚未達成'}{m.remainingTiersKnown?'':'（部分插卡待確認）'}</p>:<p>目前套裝成員待確認。</p>}<ul>{g.members.map(id=><li key={id}>{catalog.find(c=>c.id===id)?.name??'待確認'}</li>)}</ul><p>{g.text}</p></details>})}{cardSets.map(set=><details key={set.sealed}><summary>{set.name}</summary><p>{catalog.find(c=>c.id===set.sealed)?.name??'待確認'} ＋ {catalog.find(c=>c.id===set.partner)?.name??'待確認'}</p><p>{latestPairEffect(mechanics,set.sealed,rank)??'套裝效果待確認'}</p></details>)}</div>}
 </section>
}
