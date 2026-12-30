import type {Card} from '../types';
import type {ReleaseBundle} from '../game-release-data';
import {latestPairEffect} from '../latest-card-ability';
import {cardSets,cardSetEffect,chapterSets,chapterSetNotes,setTierLines,splitSetText} from '../card-abilities';
import {levelLabel} from '../CardAbilityPanel';
import {cardSlot} from './controls';

const norm=(value:string)=>value.normalize('NFKC').trim().toLowerCase();

function Member({id,cards,open,active,role}:{id:number;cards:Map<number,Card>;open:(id:number,keyboard:boolean)=>void;active?:number;role?:string}){
 const card=cards.get(id);
 return <button type="button" className={'card-set-member'+(active===id?' on':'')} aria-current={active===id||undefined} onClick={event=>open(id,event.detail===0)}>
  {role&&<small className="card-set-role">{role}</small>}
  <span className="card-set-member-name">{card?.name??'卡片 #'+id}</span>
  {card&&<small className="card-set-member-slot">{cardSlot(card)}</small>}
 </button>;
}

/** 卡片套裝總覽：多卡套裝 S1～S17（S9 起為無際篇章）與王卡雙卡套裝，每組列出成員、件數門檻、效果與限制。 */
export function CardSetsView({cards,lap,query,open,active,latestMechanics}:{cards:Map<number,Card>;lap:number;query:string;open:(id:number,keyboard:boolean)=>void;active?:number;latestMechanics?:ReleaseBundle}){
 const terms=norm(query).split(/\s+/).filter(Boolean);
 const hit=(texts:string[])=>{const all=norm(texts.join(' '));return terms.every(term=>all.includes(term));};
 const names=(ids:readonly number[])=>ids.map(id=>cards.get(id)?.name??'');
 const groups=chapterSets.filter(set=>hit([set.id,set.name,set.text,'套裝',...names(set.members)]));
 const pairEffect=(id:number)=>latestMechanics?latestPairEffect(latestMechanics,id,lap):cardSetEffect(id,lap);
 const pairs=cardSets.filter(set=>hit([set.name,'王卡套裝','套裝',pairEffect(set.sealed)??'',...names([set.sealed,set.partner])]));
 return <div className="card-sets-view" id="card-sets">
  <p className="card-sets-intro">共 {chapterSets.length+cardSets.length} 組：多卡套裝 {chapterSets.length} 組、王卡套裝 {cardSets.length} 組。點卡名看卡片詳情；相同卡片只計一次。</p>
  {groups.length>0&&<section className="card-sets-section" aria-labelledby="card-sets-group-title">
   <h2 id="card-sets-group-title">多卡套裝 <small>{groups.length} 組</small></h2>
   <div className="card-sets-grid">{groups.map(set=>{
    const {effect,limit}=splitSetText(set.text);
    const unit=set.pairs?'對':'件';
    return <article key={set.id} className="card-set-entry" aria-labelledby={'card-set-'+set.id}>
     <header><h3 id={'card-set-'+set.id}>{!latestMechanics&&<span className="card-set-code">{set.id}</span>}{set.name}</h3>
      <span className="card-set-tiers">{set.tiers.map(n=>n+' '+unit).join('／')}</span></header>
     <ul className="card-set-effects">{setTierLines(effect).map(line=><li key={line}>{line}</li>)}</ul>
     {chapterSetNotes(set,id=>cards.get(id)?.name??'卡片 #'+id).map(note=><p key={note} className="card-set-note">{note}</p>)}
     <div className="card-set-members" role="group" aria-label={set.name+' 成員卡'}>
      {set.pairs?set.pairs.map(pair=><div key={pair[0]} className="card-set-pair">{pair.map(id=><Member key={id} id={id} cards={cards} open={open} active={active}/>)}</div>)
       :set.members.map(id=><Member key={id} id={id} cards={cards} open={open} active={active}/>)}
     </div>
     {limit&&<p className="card-set-limit"><strong>主戰場、世界王、PVP</strong>：{limit}</p>}
    </article>;
   })}</div>
  </section>}
  {pairs.length>0&&<section className="card-sets-section" aria-labelledby="card-sets-pair-title">
   <h2 id="card-sets-pair-title">王卡套裝 <small>{pairs.length} 組 · 主卡 {levelLabel(lap)}</small></h2>
   <p className="card-set-note">同時裝備主卡與搭檔卡即生效；搭檔卡不限改造等級，效果數值依上方選的週目（主卡改造等級）。</p>
   <div className="card-sets-grid">{pairs.map(set=><article key={set.sealed} className="card-set-entry" aria-labelledby={'card-set-K'+set.sealed}>
    <header><h3 id={'card-set-K'+set.sealed}>{set.name}</h3><span className="card-set-tiers">2 件</span></header>
    <ul className="card-set-effects"><li>{pairEffect(set.sealed)??'此等級效果未收錄'}</li></ul>
    <div className="card-set-members" role="group" aria-label={set.name+' 成員卡'}>
     <Member id={set.sealed} cards={cards} open={open} active={active} role="主卡"/>
     <Member id={set.partner} cards={cards} open={open} active={active} role="搭檔"/>
    </div>
   </article>)}</div>
  </section>}
  {!groups.length&&!pairs.length&&<div className="empty-state">沒有符合搜尋的卡片套裝</div>}
 </div>;
}
