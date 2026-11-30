import sets from './data/hans-gear-sets.json';
import {PendingBadge} from './PendingBadge';

export function GearSetGuide() {
 return <div className="combat-guide">
  <h2>裝備套裝</h2>
  <p className="combat-lead">穿齊同套的指定裝備可得額外加成。公告沒提，資料來自客戶端 V{sets.version} 的套裝表。<PendingBadge/></p>
  <div className="gear-set-list">
   {sets.sets.map(set=><details className="combat-details gear-set" key={set.id}>
    <summary>{set.name}<small>{set.pieces.length} 件</small></summary>
    <p className="gear-set-source">{set.source}</p>
    <ul className="gear-set-pieces" aria-label={set.name+'成員'}>
     {set.pieces.map(options=><li key={options.map(item=>item.id).join('-')}>{options.map(item=><a key={item.id} href={'?page=items&detail=item:'+item.id}>{item.name}</a>).reduce<React.ReactNode[]>((all,node,index)=>index?[...all,'／',node]:[node],[])}</li>)}
    </ul>
    <dl className="gear-set-bonuses">
     {set.bonuses.map(bonus=><div key={bonus.pieces}><dt>{bonus.pieces} 件</dt><dd>{bonus.effects.join('、')}</dd></div>)}
    </dl>
   </details>)}
  </div>
  <p className="combat-note">{sets.policy}</p>
 </div>;
}
