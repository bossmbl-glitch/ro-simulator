import {useEffect,useMemo,useState} from 'react';
import {FUSION_LEVELS,FUSION_RULES,FUSION_SOURCE,TIER_LABELS,bestRow,catchUpLevel,formatFee,formatValue,fusionCardName,fusionRows,fusionStats,levelCost,otherEffects,statLabel,topValue} from './card-fusion';
import type {FusionRow,FusionTier} from './card-fusion';
import {cardAbilityText} from './card-abilities';
import {cardAbilityLevel} from './raid-difficulties';
import type {Card,LapRules} from './types';
import './fusion.css';

type TierFilter='all'|FusionTier;
type SortBy='base'|'max';
const VISIBLE_STATS=10;
const PRICE_KEY='ro-fusion-prices';
const SLOT_KEY='ro-fusion-slot';
const SLOTS:[string,string][]=[['weapon','武器'],['armor','盔甲'],['headgear','頭飾'],['garment','披肩'],['shoes','鞋子'],['accessory','飾品'],['shield','盾牌']];
const TIER_FILTERS:[TierFilter,string][]=[['all','全部'],['mvp','王卡'],['hidden','隱藏王'],['mini','小王'],['normal','一般']];
const number=new Intl.NumberFormat('zh-TW',{maximumFractionDigits:2});
const updatedAt=import.meta.env.VITE_WIKI_UPDATED_AT as string;
const updatedLabel=new Intl.DateTimeFormat('sv-SE',{
  timeZone:'Asia/Taipei',year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',hourCycle:'h23',
}).format(new Date(updatedAt)).replace(/-/g,'/');

function loadPrices():Record<string,number>{
  try{return JSON.parse(localStorage.getItem(PRICE_KEY)||'{}')||{};}catch{return {};}
}
function savePrices(prices:Record<string,number>){
  try{localStorage.setItem(PRICE_KEY,JSON.stringify(prices));}catch{/* storage is optional */}
}
function money(value:number):string{
  return value>=1e4?formatFee(value):number.format(value);
}

export function FusionPlanner({cards,rules,attr,onAttr}:{cards:Card[];rules:LapRules;attr:string;onAttr:(stat:string)=>void}){
  const stats=useMemo(()=>fusionStats(cards),[cards]);
  const stat=stats.some(item=>item.stat===attr)?attr:(stats.find(item=>item.stat==='boss')||stats[0])?.stat||'';
  const [slotPick,setSlotPick]=useState(()=>{try{return localStorage.getItem(SLOT_KEY)||'weapon';}catch{return 'weapon';}});
  const [tier,setTier]=useState<TierFilter>('all');
  const [sort,setSort]=useState<SortBy>('base');
  const [showAllStats,setShowAllStats]=useState(false);
  const [pinned,setPinned]=useState<number[]>([]);
  const [query,setQuery]=useState('');
  const [openId,setOpenId]=useState<number|null>(null);
  const [prices,setPrices]=useState(loadPrices);

  const allRows=useMemo(()=>fusionRows(cards,stat),[cards,stat]);
  const slotCounts=useMemo(()=>{const m:Record<string,number>={};for(const row of allRows){const k=row.card.equipSlot||'';m[k]=(m[k]||0)+1;};return m;},[allRows]);
  const slot=slotPick==='all'||slotCounts[slotPick]?slotPick:(SLOTS.find(([id])=>slotCounts[id])?.[0]||slotPick);
  const inSlot=(row:FusionRow)=>slot==='all'||(row.card.equipSlot||'')===slot;
  const rows=useMemo(()=>allRows.filter(inSlot),[allRows,slot]);
  useEffect(()=>{setPinned([]);setOpenId(null);},[stat,slot]);
  const pickSlot=(id:string)=>{setSlotPick(id);try{localStorage.setItem(SLOT_KEY,id);}catch{/* optional */}};
  const pinnedRows=pinned.map(id=>rows.find(row=>row.card.id===id)).filter((row):row is FusionRow=>!!row);
  // Cards from different slots cannot replace each other, so 全部 has no automatic baseline.
  const auto=pinnedRows.length||slot==='all'?null:(bestRow(rows,['mvp','hidden'])||bestRow(rows));
  const baseRows=pinnedRows.length?pinnedRows:auto?[auto]:[];
  const baseIds=new Set(baseRows.map(row=>row.card.id));
  const target=baseRows.length?Math.max(0,...baseRows.map(row=>row.levels[0])):Infinity;
  const terms=query.toLowerCase().split(/[\s,，、]+/).filter(Boolean);
  const matches=(row:FusionRow)=>!terms.length||terms.some(term=>(fusionCardName(row.card)+' '+(row.card.originalName||'')).toLowerCase().includes(term));
  const otherSlotHits=terms.length?allRows.filter(row=>!inSlot(row)&&matches(row)).length:0;
  const togglePin=(id:number)=>setPinned(list=>list.includes(id)?list.filter(item=>item!==id):[...list,id]);
  const shown=useMemo(()=>{
    const value=(row:FusionRow)=>sort==='max'?topValue(row):row.levels[0];
    const rest=rows.filter(row=>!baseIds.has(row.card.id)&&(tier==='all'||row.tier===tier)&&matches(row))
      .sort((a,b)=>value(b)-value(a)||b.levels[0]-a.levels[0]||a.card.id-b.card.id);
    return [...baseRows,...rest];
  },[rows,tier,sort,query,pinned]);
  const chips=showAllStats?stats:stats.filter((item,index)=>index<VISIBLE_STATS||item.stat===stat);
  const setPrice=(id:number,raw:string)=>{
    const value=Number(raw.replace(/[^\d]/g,''));
    const next={...prices};
    if(value>0)next[id]=value;else delete next[id];
    setPrices(next);
    savePrices(next);
  };

  return <div className="fx">
    <p className="fx-updated"><em>新規則</em>依 {FUSION_SOURCE.version} 合成設定計算　最後更新 <time dateTime={updatedAt}>{updatedLabel}</time>（台灣時間）</p>
    <div className="fx-segment fx-slots" role="group" aria-label="插卡部位">
      {([['all','全部'],...SLOTS] as [string,string][]).map(([id,label])=>{const count=id==='all'?allRows.length:slotCounts[id]||0;
        return <button type="button" key={id} className={slot===id?'active':''} aria-pressed={slot===id} disabled={!count} onClick={()=>pickSlot(id)}>{label} <small>{count}</small></button>;})}
    </div>
    <div className={'fx-chips'+(showAllStats?' open':'')} role="group" aria-label="選擇屬性">
      {chips.map(item=><button type="button" key={item.stat} className={'fx-chip'+(item.stat===stat?' active':'')} aria-pressed={item.stat===stat} onClick={()=>onAttr(item.stat)}>{item.label}</button>)}
      {stats.length>VISIBLE_STATS&&<button type="button" className="fx-chip fx-more" onClick={()=>setShowAllStats(value=>!value)}>{showAllStats?'收合':'更多'}</button>}
    </div>

    {baseRows.length>0&&<div className="fx-baseline">
      <div><small>對照</small><strong>{baseRows.map(row=>fusionCardName(row.card)).join('、')}</strong><span className="fx-baseline-value">改⁵ {formatValue(target,baseRows[0].percent)}</span></div>
      {pinnedRows.length>0&&<button type="button" onClick={()=>setPinned([])}>重設</button>}
    </div>}

    <label className="fx-search"><input type="search" value={query} onChange={event=>setQuery(event.target.value)} placeholder="搜尋卡片，可輸入多個（空格分隔）" aria-label="搜尋卡片"/></label>

    <div className="fx-toolbar">
      <div className="fx-segment" role="group" aria-label="卡片等級">
        {TIER_FILTERS.map(([id,label])=><button type="button" key={id} className={tier===id?'active':''} aria-pressed={tier===id} onClick={()=>setTier(id)}>{label}</button>)}
      </div>
      <div className="fx-segment" role="group" aria-label="排序">
        <button type="button" className={sort==='base'?'active':''} aria-pressed={sort==='base'} onClick={()=>setSort('base')}>依改⁵</button>
        <button type="button" className={sort==='max'?'active':''} aria-pressed={sort==='max'} onClick={()=>setSort('max')}>依最高等級</button>
      </div>
    </div>

    {shown.length===0?<p className="fx-empty">沒有符合的卡片{otherSlotHits>0?`（其他部位有 ${otherSlotHits} 張）`:''}</p>:<ul className="fx-list">
      {shown.map(row=><FusionCard key={row.card.id} slotLabel={slot==='all'?SLOTS.find(([id])=>id===row.card.equipSlot)?.[1]:undefined} row={row} stat={stat} rules={rules} target={target} isBaseline={baseIds.has(row.card.id)} pinned={pinned.includes(row.card.id)}
        open={openId===row.card.id} price={prices[row.card.id]} onToggle={()=>setOpenId(openId===row.card.id?null:row.card.id)}
        onBaseline={()=>togglePin(row.card.id)} onPrice={value=>setPrice(row.card.id,value)}/>)}
    </ul>}

    <details className="fx-rules">
      <summary>合成規則</summary>
      <table>
        <thead><tr><th>階段</th><th>手續費（每合成 1 張）</th></tr></thead>
        <tbody>
          {FUSION_RULES.fees.map((fee,index)=><tr key={index}><td>{['原卡→改','改→改²','改²→改³','改³→改⁴','改⁴→改⁵'][index]}</td><td>{formatFee(fee)}</td></tr>)}
          {FUSION_RULES.plus.fees.map((fee,index)=><tr key={'p'+index}><td>{index===0?'改⁵→+1':`+${index}→+${index+1}`}</td><td>{formatFee(fee)}</td></tr>)}
        </tbody>
      </table>
      <table>
        <thead><tr><th>卡片</th><th>每級所需張數</th><th>最高等級</th></tr></thead>
        <tbody>
          {(['normal','mini','mvp','hidden'] as FusionTier[]).map(id=><tr key={id}><td>{TIER_LABELS[id]}</td><td>{FUSION_RULES.need[id]}</td><td>+{FUSION_RULES.plus.maxBy[id]}</td></tr>)}
        </tbody>
      </table>
      <p>每一級都用同一等級的卡合成，張數不分改¹～改⁵ 與 +N。</p>
    </details>
    <p className="fx-source">資料：{FUSION_SOURCE.version} 伺服器合成設定（{FUSION_SOURCE.fetchedAt}），之後可能調整。隱藏王倍率與特殊能力已對照 V0.19.2 客戶端。第四章分級與倍率依 V0.20.0 客戶端；費用、合成資格及實際開放仍待伺服器核對。</p>
  </div>;
}

function FusionCard({slotLabel,row,stat,rules,target,isBaseline,pinned,open,price,onToggle,onBaseline,onPrice}:{slotLabel?:string;row:FusionRow;stat:string;rules:LapRules;target:number;isBaseline:boolean;pinned:boolean;open:boolean;price?:number;onToggle:()=>void;onBaseline:()=>void;onPrice:(value:string)=>void}){
  const reach=isBaseline?-1:catchUpLevel(row.levels.slice(0,row.max+1),target);
  const others=open?otherEffects(row.card,stat,rules,row.tier,0):[];
  return <li className={'fx-card'+(open?' open':'')+(isBaseline?' is-baseline':'')}>
    <button type="button" className="fx-head" aria-expanded={open} onClick={onToggle}>
      <span className="fx-name">
        <span className="fx-title">{fusionCardName(row.card)}</span>
        <em className={'fx-tier fx-tier-'+row.tier}>{TIER_LABELS[row.tier]}</em>
        {slotLabel&&<em className="fx-note">{slotLabel}</em>}
        {row.note&&<em className="fx-note">{row.note}</em>}
        {isBaseline&&<em className="fx-flag">對照</em>}
        {reach>=1&&<em className="fx-reach">{FUSION_LEVELS[reach]} 追上</em>}
      </span>
      <span className="fx-cells">
        {row.levels.map((value,level)=>level>row.max
          ?<span key={level} className="fx-cell off" aria-label={FUSION_LEVELS[level]+' 不開放'}><small>{FUSION_LEVELS[level]}</small><b>—</b></span>
          :<span key={level} className={'fx-cell'+(!isBaseline&&value>=target-0.005?' hit':'')}>
            <small>{FUSION_LEVELS[level]}</small><b>{formatValue(value,row.percent,1)}</b>
          </span>)}
      </span>
    </button>
    {open&&<div className="fx-detail">
      <table>
        <thead><tr><th>等級</th><th>{statLabel(stat)}</th><th>改⁵ 張數</th><th>手續費</th>{price?<><th>總成本</th><th>每{row.percent?'1%':'1點'}</th></>:null}</tr></thead>
        <tbody>
          {row.levels.slice(0,row.max+1).map((value,level)=>{
            const cost=levelCost(level,row.tier);
            const total=price?cost.cards*price+cost.fee:0;
            return <tr key={level} className={!isBaseline&&value>=target-0.005?'hit':''}>
              <td>{FUSION_LEVELS[level]}</td><td>{formatValue(value,row.percent)}</td><td>{cost.cards}</td><td>{formatFee(cost.fee)}</td>
              {price?<><td>{money(total)}</td><td>{value>0?money(Math.round(total/value)):'—'}</td></>:null}
            </tr>;
          })}
        </tbody>
      </table>
      {others.length>0&&<p className="fx-others"><small>其他效果（改⁵）</small>{others.join('　')}</p>}
      {cardAbilityText(row.card.id,6)&&<details className="combat-details"><summary>各級特殊能力</summary><ul>
       {row.levels.slice(0,row.max+1).map((_,level)=><li key={level}><strong>{FUSION_LEVELS[level]}</strong>　{cardAbilityText(row.card.id,cardAbilityLevel(6,0,level))}</li>)}
      </ul></details>}
      {row.max<5&&<p className="fx-others"><small>上限</small>{TIER_LABELS[row.tier]}卡最高合成到 +{row.max}。</p>}
      <div className="fx-actions">
        <label className="fx-price"><span>單張價格</span>
          <input inputMode="numeric" placeholder="選填" value={price?String(price):''} onChange={event=>onPrice(event.target.value)}/>
        </label>
        <button type="button" className="fx-set-base" onClick={onBaseline}>{pinned?'取消對照':'設為對照'}</button>
      </div>
    </div>}
  </li>;
}
