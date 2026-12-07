import {useMemo,useState} from 'react';
import {cardOptions} from './card-loadout';
import {lapSuffix} from './laps';
import {estimateEarlierCardPrices, estimateLaterCardPrices, TRADE_AVERAGES, TRADE_SNAPSHOT_DATE} from './card-trade-prices';
import type {Card,LapRules} from './types';
import './card-market.css';

const pointFormat = new Intl.NumberFormat('zh-TW',{maximumFractionDigits:1});
const normalize = (text:string) => text.trim().normalize('NFKC').toLowerCase();

export function CardMarket({cards,rules}:{cards:Card[];rules:LapRules}) {
 const [query,setQuery] = useState('');
 const [versionFilter,setVersionFilter] = useState('');
 const [sort,setSort] = useState('high');
 const [includeEstimates,setIncludeEstimates] = useState(false);
 const data = useMemo(() => {
  const options = cardOptions(cards,rules,rules.jobs[0].id);
  const earlier = estimateEarlierCardPrices(options,rules);
  const later = estimateLaterCardPrices(options,rules);
  const byKey = new Map(options.map(option => [option.key,option]));
  type PriceRow = {key:string;name:string;version:string;searchText:string;price:number;estimate?:string;reference?:string};
  return options.flatMap<PriceRow>(option => {
   const {lap,version,name,key,card} = option;
   const row = {key,name:card.name,version:lap === null ? version : (lapSuffix(rules,lap).replace(/^[・·\s]+/,'') || '原卡'),
    searchText:[name,...(card.nameAliases ?? [])].join(' ')};
   const average = TRADE_AVERAGES[key];
   if (average !== undefined) return [{...row,price:average}];
   const assumptions = [[earlier.get(key),'往前'],[later.get(key),'往後']] as const;
   return assumptions.flatMap(([estimate,direction]) => estimate ? [{...row,key:key+direction,price:estimate.value,
    estimate:direction,reference:byKey.get(estimate.reference)?.name}] : []);
  });
 },[cards,rules]);
 const visible = data.filter(row => includeEstimates || !row.estimate);
 const versions = [...new Set(visible.map(row => row.version))].sort((a,b) => a.localeCompare(b,'zh-TW',{numeric:true}));
 const search = normalize(query);
 const results = visible.filter(row => (!versionFilter || row.version === versionFilter) &&
  normalize(row.searchText+' '+row.version).includes(search)).sort((a,b) => {
   const nameOrder = a.name.localeCompare(b.name,'zh-TW') || a.version.localeCompare(b.version,'zh-TW',{numeric:true});
   return sort === 'name' ? nameOrder : (sort === 'low' ? a.price-b.price : b.price-a.price) || nameOrder;
  });
 return <section className="card-market" aria-label="卡片成交均價">
  <p>資料取自 <time dateTime={TRADE_SNAPSHOT_DATE}>{TRADE_SNAPSHOT_DATE}</time> 遊戲交易畫面的最近成交均價。</p>
  <div className="loadout-fields">
   <label>搜尋卡片<input type="search" value={query} onChange={event => setQuery(event.target.value)} placeholder="卡名或版本"/></label>
   <label>版本<select aria-label="物價版本" value={versionFilter} onChange={event => setVersionFilter(event.target.value)}>
    <option value="">全部版本</option>
    {versions.map(version => <option key={version}>{version}</option>)}
   </select></label>
   <label>排序<select aria-label="物價排序" value={sort} onChange={event => setSort(event.target.value)}>
    <option value="high">價格高到低</option>
    <option value="low">價格低到高</option>
    <option value="name">卡名</option>
   </select></label>
  </div>
  <label className="loadout-effect-toggle"><input type="checkbox" checked={includeEstimates}
   onChange={event => {setIncludeEstimates(event.target.checked);setVersionFilter('');}}/>顯示合成推估</label>
  {includeEstimates && <p>往前推估：成品均價扣掉合成費，再除以材料張數。往後推估：材料均價乘以張數，再加合成費。自動配卡使用成交均價。</p>}
  <p role="status">{results.length} 筆</p>
  {results.length ? <table className="card-market-table">
   <thead><tr><th scope="col">卡片</th><th scope="col">版本</th><th scope="col">價格（點／張）</th></tr></thead>
   <tbody>{results.map(row => <tr key={row.key}>
    <th scope="row">{row.name}</th><td>{row.version}</td>
    <td><strong>{pointFormat.format(row.price)}</strong>
     {row.estimate && <small><span className="card-market-estimate">推估</span> {row.estimate}{row.reference && ' · 參考 '+row.reference}</small>}
    </td>
   </tr>)}</tbody>
  </table> : <p>目前沒有符合的物價資料。</p>}
 </section>;
}
