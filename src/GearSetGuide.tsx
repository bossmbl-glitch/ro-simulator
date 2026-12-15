import {useState} from 'react';
import sets from './data/hans-gear-sets.json';
import {PendingBadge} from './PendingBadge';

export function GearSetGuide({standalone=false}:{standalone?:boolean}) {
 const [query,setQuery]=useState('');
 const [tier,setTier]=useState('all');
 const keyword=query.trim().toLowerCase();
 const shown=sets.sets.filter(set=>(tier==='all'||(tier==='old'?!set.tier:String(set.tier)===tier))&&(!keyword||set.name.toLowerCase().includes(keyword)||set.pieces.some(slot=>slot.some(piece=>piece.name.toLowerCase().includes(keyword)))));
 return <div className="combat-guide">
  {!standalone&&<h2>裝備套裝</h2>}
  <p className="combat-note">V0.28.13 起開放<a href="?page=combat&codex=1#newsys">套裝圖鑑</a>（19 套淬鍊登錄，帳號全角色永久加成）。</p>
  {standalone&&<div className="gear-set-tools">
   <input type="search" aria-label="搜尋套裝或裝備名稱" placeholder="套裝或裝備名稱" value={query} onChange={event=>setQuery(event.target.value)}/>
   <div className="chips" role="group" aria-label="套裝 Tier">{([['all','全部'],['old','早期'],['8','T8'],['9','T9'],['10','T10']] as const).map(([value,label])=><button type="button" key={value} className={'chip'+(tier===value?' selected':'')} aria-pressed={tier===value} onClick={()=>setTier(value)}>{label}</button>)}</div>
   <p className="gear-set-count" role="status">共 {shown.length} 套</p>
  </div>}
  <details className="combat-details"><summary>套裝判定與兌換</summary>
  <p className="combat-lead">穿齊同套的指定裝備可得額外加成。V0.18.1 公告提到 T8～T10 共 11 套，加上原有 5 套與 V0.25.0 第五章「沙之王朝套裝」，客戶端 V{sets.version} 套裝表共 {sets.sets.length} 套。同一套穿越多件效果越好。<PendingBadge/></p>
  <p className="combat-note">客戶端以物品 ID 與最低 Tier 判定套裝：一般與副本高難度皆可計件，T9 可計入 T8 套裝、T10 可計入 T9 套裝，T9 地獄裝仍不能計入要求 T10 的套裝；第五章「沙之王朝套裝」另要求每件皆須為伺服器升級之「T10・第五章」精良品（有效 Tier 11）；V0.26.0 公告第五章英雄模式的「T10・英雄」裝備也算進這套。同一部位的替代物品只計一件；難度不乘套裝加成。</p>
  <p className="combat-note">兌換：遠征副本管理員的自選套裝箱——T8 公告寫 90 個遠征刻印；T10 自選裝備客戶端資料為 180 顆（未見公告，待驗證）。</p>
  </details>
  {!shown.length&&<div className="empty-inline"><p>沒有符合的套裝。</p><button type="button" className="search-more" onClick={()=>{setQuery('');setTier('all')}}>清除搜尋與篩選</button></div>}
  <div className="gear-set-list">
   {shown.map(set=>{const needT11='needT11'in set&&Boolean(set.needT11);return <details className="combat-details gear-set" key={set.id}>
    <summary>{set.name}<small>{needT11?'限 T10・第五章／英雄 · ':set.tier?'T'+set.tier+' · ':''}{set.pieces.length} 件</small></summary>
    <p className="gear-set-source">{set.source}</p>
    {set.get.length>0&&<ul className="gear-set-get" aria-label={set.name+'取得方式'}>{set.get.map(line=><li key={line}>{line}</li>)}</ul>}
    <ul className="gear-set-pieces" aria-label={set.name+'成員'}>
     {set.pieces.map(options=><li key={options.map(item=>item.id).join('-')}>{options.map(item=><a key={item.id} href={'?page=items&detail=item:'+item.id}>{item.name}</a>).reduce<React.ReactNode[]>((all,node,index)=>index?[...all,'／',node]:[node],[])}</li>)}
    </ul>
    <dl className="gear-set-bonuses">
     {set.bonuses.map(bonus=><div key={bonus.pieces}><dt>{bonus.pieces} 件</dt><dd>{bonus.effects.join('、')}</dd></div>)}
    </dl>
   </details>;})}
  </div>
  <p className="combat-note">{sets.policy}</p>
 </div>;
}
