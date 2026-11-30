import sets from './data/hans-gear-sets.json';
import {PendingBadge} from './PendingBadge';

export function GearSetGuide() {
 return <div className="combat-guide">
  <h2>裝備套裝</h2>
  <p className="combat-lead">穿齊同套的指定裝備可得額外加成。V0.18.1 公告提到 T8～T10 共 11 套，加上原有 5 套，客戶端 V{sets.version} 套裝表共 {sets.sets.length} 套。同一套穿越多件效果越好。<PendingBadge/></p>
  <p className="combat-note">兌換：遠征副本管理員的自選套裝箱——T8 公告寫 90 個遠征刻印；T10 自選裝備客戶端資料為 180 顆（未見公告，待驗證）。</p>
  <div className="gear-set-list">
   {sets.sets.map(set=><details className="combat-details gear-set" key={set.id}>
    <summary>{set.name}<small>{set.tier?'T'+set.tier+' · ':''}{set.pieces.length} 件</small></summary>
    <p className="gear-set-source">{set.source}</p>
    {set.get.length>0&&<ul className="gear-set-get" aria-label={set.name+'取得方式'}>{set.get.map(line=><li key={line}>{line}</li>)}</ul>}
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
