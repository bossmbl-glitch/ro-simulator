import {observedCardPrice,TRADE_SNAPSHOT_DATE,UNQUOTED_FIFTH_TIER_POINTS} from './card-trade-prices';
import {formatPrice} from './format-price';

export function CardTradePrice({tradeKey,estimate=false,average,version,fifthTierKey}:{
 tradeKey:string;estimate?:boolean;average?:number;version?:string;fifthTierKey?:string;
}) {
 const exact = observedCardPrice(tradeKey);
 const reference = average === undefined && !exact && fifthTierKey ? observedCardPrice(fifthTierKey) : undefined;
 const quote = exact ?? reference;
 const label = average !== undefined ? '自填成交均價' : quote?.kind === 'reported' ? '玩家回報'
  : quote?.kind === 'average' ? '近期成交均價' : '最低掛價';
 const date = quote?.kind === 'reported' ? quote.date : TRADE_SNAPSHOT_DATE;
 const value = average ?? quote?.value;
 return <small className="card-trade-price">
  {reference ? '改⁵參考 · ' : version && version+' · '}
  {value !== undefined ? <>{label} {formatPrice(value)} 點／張
   {average === undefined && <> · <time dateTime={date}>{date.slice(5).replace('-','/')}</time></>}
  </> : estimate ? '推估 '+formatPrice(UNQUOTED_FIFTH_TIER_POINTS)+'以下／張' : '暫無成交資料'}
 </small>;
}
