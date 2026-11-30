import {useBalanceHistory} from './BalanceHistory';

export function GameAnnouncements() {
 const {history,error}=useBalanceHistory();
 if(error)return <p className="empty-state">遊戲公告載入失敗，請重新整理。</p>;
 if(!history)return <p role="status">載入遊戲公告…</p>;
 return <div className="combat-guide">
  <h2>遊戲公告</h2>
  <p className="combat-lead">各版本公告與客戶端快照紀錄，由新到舊。職業倍率與技能數值的變動請看「職業 → 職業平衡」。<a href="https://ro.hans-webgametw.com/" target="_blank" rel="noreferrer">HANS 原站「最新消息」</a></p>
  <div className="gear-set-list">
   {history.releases.map((release,index)=><details className="combat-details gear-set" key={release.version} open={index===0}>
    <summary>V{release.version} {release.title}<small>{release.date.slice(5).replace('-','/')}</small></summary>
    <ul>{release.notes.map(note=><li key={note}>{note}</li>)}</ul>
    {!!release.pending?.length&&<aside className="pending-note" aria-label="待驗證項目"><strong>待驗證</strong><ul>{release.pending.map(item=><li key={item}>{item}</li>)}</ul></aside>}
    {release.snapshots&&<p className="balance-source">客戶端快照 {release.snapshots.join(' → ')}</p>}
    {((release.families?.length??0)>0||release.changes.length>0)&&<p className="balance-source"><a href="?page=balance">看這版的職業平衡</a></p>}
   </details>)}
  </div>
 </div>;
}
