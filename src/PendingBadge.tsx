const REASONS={
 mismatch:'公告與客戶端不一致，或只有客戶端資料、尚未在遊戲內確認',
 announcement:'只有官方公告，客戶端資料尚未匯入、尚未在遊戲內確認',
} as const;

export function PendingBadge({label='待驗證',reason='mismatch'}:{label?:string;reason?:keyof typeof REASONS}) {
 return <span className="pending-badge" title={REASONS[reason]}>{label}</span>;
}
