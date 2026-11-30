export function PendingBadge({label='待驗證'}:{label?:string}) {
 return <span className="pending-badge" title="公告與客戶端不一致，或只有客戶端資料、尚未在遊戲內確認">{label}</span>;
}
