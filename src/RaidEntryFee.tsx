import {formatPrice} from './format-price';

interface Fee {announced:number;client:number;verified:boolean}

export function RaidEntryFee({fee}:{fee:Fee}) {
 return <p className="raid-entry-fee">
  <strong>入場費</strong>　{formatPrice(fee.announced)} Zeny · 首次通關前免費，進場才扣（V0.18.0 公告）
  {!fee.verified&&<>
   {' '}<span className="pending-badge">待驗證</span>
   <small>客戶端預設只有 {formatPrice(fee.client)}，實際金額由伺服器設定；公告與客戶端不同，請以進場提示為準。</small>
  </>}
 </p>;
}
