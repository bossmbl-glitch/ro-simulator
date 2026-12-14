import type {Card,LapRules} from './types';
import {cardVersionKey} from './card-loadout';
import {cardPriceTrend,observedCardPrice,UNQUOTED_FIFTH_TIER_POINTS} from './card-trade-prices';
import {formatPrice} from './format-price';

export function CardTradePrice({tradeKey,estimate=false,average,version,fifthTierKey}:{
 tradeKey:string;estimate?:boolean;average?:number;version?:string;fifthTierKey?:string;
}) {
 const exact = observedCardPrice(tradeKey);
 const reference = average === undefined && !exact && fifthTierKey ? observedCardPrice(fifthTierKey) : undefined;
 const quote = exact ?? reference;
 const quotedKey = reference && fifthTierKey ? fifthTierKey : tradeKey;
 const label = average !== undefined ? '自填成交均價' : quote?.kind === 'reported' ? '玩家回報'
  : quote?.kind === 'average' ? '近期成交均價' : '最低掛價';
 const date = quote?.date;
 const value = average ?? quote?.value;
 return <small className="card-trade-price">
  {reference ? '改⁵參考 · ' : version && version+' · '}
  {value !== undefined ? <>{label} {formatPrice(value)} 點／張
   {average === undefined && date && <><CardPriceTrend tradeKey={quotedKey}/> · <time dateTime={date}>{date.slice(5).replace('-','/')}</time></>}
  </> : estimate ? '推估 '+formatPrice(UNQUOTED_FIFTH_TIER_POINTS)+'以下／張' : '暫無成交資料'}
 </small>;
}

export function CardPriceTrend({tradeKey}:{tradeKey:string}) {
 const trend = cardPriceTrend(tradeKey);
 if (!trend) return null;
 const label = trend === 'up' ? '價格上漲' : '價格下跌';
 return <span className={'card-price-trend card-price-trend-'+trend} role="img" aria-label={label} title={label}>
  {trend === 'up' ? '↑' : '↓'}
 </span>;
}

export function CardVersionPrice({card,rules,lap,plus}:{card:Card;rules:LapRules;lap:number;plus:number}){
 const regular=!card.raidVariant&&!plus;
 return <CardTradePrice tradeKey={cardVersionKey(card,lap,plus)} estimate={regular&&lap===rules.max}
  fifthTierKey={regular&&lap<rules.max?cardVersionKey(card,rules.max,0):undefined}/>;
}
