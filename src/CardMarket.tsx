import {useMemo,useState} from 'react';
import {cardOptions} from './card-loadout';
import {PLUS_LEVELS} from './card-gs-rules';
import {lapSuffix} from './laps';
import {cardPriceChangeRate, estimateEarlierCardPrices, estimateLaterCardPrices, observedCardPrice, LISTING_SNAPSHOT_DATE, TRADE_SNAPSHOT_DATE, UNQUOTED_FIFTH_TIER_POINTS} from './card-trade-prices';
import {formatPrice} from './format-price';
import {CardPriceTrend} from './CardTradePrice';
import type {Card,LapRules,Stage} from './types';
import './card-market.css';

const regularVersion = (rules:LapRules,lap:number) => lapSuffix(rules,lap).replace(/^[・·\s]+/,'') || '原卡';
const gainFormat = new Intl.NumberFormat('zh-TW',{style:'percent',maximumFractionDigits:1,signDisplay:'exceptZero'});
const normalize = (text:string) => text.trim().normalize('NFKC').toLowerCase();

export function CardMarket({cards,rules,stages}:{cards:Card[];rules:LapRules;stages:ReadonlyMap<string,Stage>}) {
 const [query,setQuery] = useState('');
 const [versionFilter,setVersionFilter] = useState('');
 const [versionLimit,setVersionLimit] = useState(0);
 const [sort,setSort] = useState('high');
 const [includeEstimates,setIncludeEstimates] = useState(false);
 const sortByGain = sort === 'rise' || sort === 'rise-asc';
 const data = useMemo(() => {
  const options = cardOptions(cards,rules,rules.jobs[0].id);
  const earlier = estimateEarlierCardPrices(options,rules,undefined,stages);
  const later = estimateLaterCardPrices(options,rules,undefined,stages);
  const byKey = new Map(options.map(option => [option.key,option]));
  type PriceRow = {key:string;name:string;version:string;searchText:string;price:number;gain?:number;estimate?:string;reference?:string;fallback?:boolean;listingOn?:string;reportedOn?:string;level:number|null;rank:string;rankLabel:string};
  return options.flatMap<PriceRow>(option => {
   const {lap,version,name,key,card,plus,raidTier} = option;
   const rank = raidTier ?? card.bossRank;
   const rankLabel = rank === 'mini' ? '小王' : rank === 'mvp' ? 'MVP' : '';
   const level = card.raidVariant ? null : lap ?? rules.max+plus;
   const row = {key,name:card.name,version:lap === null ? version : regularVersion(rules,lap),level,rank,rankLabel,
    searchText:[name,rankLabel,...(card.nameAliases ?? [])].join(' ')};
   const quote = observedCardPrice(key);
   if (quote) return [{...row,price:quote.value,gain:Math.max(0,cardPriceChangeRate(key)??0),listingOn:quote.kind === 'listing' ? quote.date : undefined,reportedOn:quote.kind === 'reported' ? quote.date : undefined}];
   const assumptions = [[earlier.get(key),'往前'],[later.get(key),'往後']] as const;
   const estimates = assumptions.flatMap(([estimate,direction]) => estimate ? [{...row,key:key+direction,price:estimate.value,
    estimate:direction,reference:byKey.get(estimate.reference)?.name}] : []);
   return estimates.length || lap !== rules.max ? estimates
    : [{...row,price:UNQUOTED_FIFTH_TIER_POINTS,estimate:'',fallback:true}];
  });
 },[cards,rules,stages]);
 const visible = data.filter(row => (includeEstimates || (!row.estimate && !row.fallback)) &&
  (!versionLimit || (row.level !== null && row.level <= versionLimit)));
 const limits = [...rules.labels.map((_,index) => regularVersion(rules,index+1)),
  ...Array.from({length:PLUS_LEVELS},(_,index) => '改⁵＋'+(index+1))];
 const versions = [...new Set(visible.map(row => row.version))].sort((a,b) => a.localeCompare(b,'zh-TW',{numeric:true}));
 const search = normalize(query);
 const results = visible.filter(row => (!versionFilter || row.version === versionFilter) &&
  normalize(row.searchText+' '+row.version).includes(search)).sort((a,b) => {
   const nameOrder = a.name.localeCompare(b.name,'zh-TW') || a.version.localeCompare(b.version,'zh-TW',{numeric:true});
   if (sort === 'name') return nameOrder;
   if (sortByGain) {
    const gainA = a.gain ?? 0;
    const gainB = b.gain ?? 0;
    const gainOrder = sort === 'rise-asc' && gainA && gainB ? gainA-gainB : gainB-gainA;
    return gainOrder || b.price-a.price || nameOrder;
   }
   return (sort === 'low' ? a.price-b.price : b.price-a.price) || nameOrder;
  });
 return <section className="card-market" aria-label="卡片成交均價">
  <p>成交均價取自 <time dateTime={TRADE_SNAPSHOT_DATE}>{TRADE_SNAPSHOT_DATE}</time> 至 <time dateTime={LISTING_SNAPSHOT_DATE}>{LISTING_SNAPSHOT_DATE}</time> 的交易截圖。缺少均價時採用最近一批有收錄的最低單張掛價。箭頭比較同版本、同類型的前一次價格。</p>
  <div className="loadout-fields">
   <label>搜尋卡片<input type="search" value={query} onChange={event => setQuery(event.target.value)} placeholder="卡名、版本或小王／MVP"/></label>
   <label>版本<select aria-label="物價版本" value={versionFilter} onChange={event => setVersionFilter(event.target.value)}>
    <option value="">全部版本</option>
    {versions.map(version => <option key={version}>{version}</option>)}
   </select></label>
   <label>改卡版本上限<select aria-label="改卡版本上限" value={versionLimit} onChange={event => {
    setVersionLimit(Number(event.target.value));
    setVersionFilter('');
   }}>
    <option value={0}>不限版本</option>
    {limits.map((label,index) => <option key={index} value={index+1}>{label}以下</option>)}
   </select></label>
   <label>排序<select aria-label="物價排序" value={sort} onChange={event => setSort(event.target.value)}>
    <option value="high">價格高到低</option>
    <option value="low">價格低到高</option>
    <option value="rise">漲幅高到低</option>
    <option value="rise-asc">漲幅低到高</option>
    <option value="name">卡名</option>
   </select></label>
  </div>
  <label className="loadout-effect-toggle"><input type="checkbox" checked={includeEstimates}
   onChange={event => {setIncludeEstimates(event.target.checked);setVersionFilter('');}}/>顯示合成推估</label>
  {versionLimit > 0 && <p>目前顯示 {limits[versionLimit-1]} 以下的改卡路線版本。要查副本卡，可將上限改回「不限版本」。</p>}
  {includeEstimates && <p>往前推估：成品均價扣掉合成費，再除以材料張數。往後推估：材料均價乘以張數，再加合成費。改⁵缺少均價且無法回推時，暫列推估 45 萬以下。</p>}
  <p role="status">{results.length} 筆</p>
  {results.length ? <table className="card-market-table">
   <thead><tr><th scope="col">卡片</th><th scope="col">版本</th><th scope="col">價格（點／張）</th></tr></thead>
   <tbody>{results.map(row => <tr key={row.key}>
    <th scope="row">{row.rankLabel && <><span className={`inventory-rank inventory-rank-${row.rank}`}>{row.rankLabel}</span>{' '}</>}{row.name}</th><td>{row.version}</td>
    <td><strong>{formatPrice(row.price)}{row.fallback && '以下'}</strong>{!row.estimate&&!row.fallback&&<CardPriceTrend tradeKey={row.key}/>}
     {sortByGain && row.gain ? <small>漲幅 {gainFormat.format(row.gain)}</small> : null}
     {row.reportedOn && <small><span className="card-market-estimate">玩家回報</span> <time dateTime={row.reportedOn}>{row.reportedOn}</time></small>}
     {row.listingOn && <small><span className="card-market-estimate">最低掛價</span> · <time dateTime={row.listingOn}>{row.listingOn.slice(5).replace('-','/')}</time></small>}
     {row.fallback && <small><span className="card-market-estimate">推估</span> 無成交均價</small>}
     {row.estimate && <small><span className="card-market-estimate">推估</span> {row.estimate}{row.reference && ' · 參考 '+row.reference}</small>}
    </td>
   </tr>)}</tbody>
  </table> : <p>目前沒有符合的物價資料。</p>}
 </section>;
}
