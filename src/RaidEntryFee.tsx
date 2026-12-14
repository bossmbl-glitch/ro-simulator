interface Fee {announced:number;client:number;verified:boolean}
export {formatPrice as money} from './format-price';
import {formatPrice as money} from './format-price';

export function RaidEntryFee({fee}:{fee:Fee}) {
 return <p className="raid-entry-fee">
  <strong>入場費</strong>　{money(fee.announced)} Zeny · 首次通關前免費，進場才扣（V0.18.0 公告原價；V0.27.0 公告入場費減半，實際金額待驗證）
  {!fee.verified&&<>
   {' '}<span className="pending-badge">待驗證</span>
   <small>客戶端預設只有 {money(fee.client)}，實際金額由伺服器設定；公告與客戶端不同，請以進場提示為準。</small>
  </>}
 </p>;
}
