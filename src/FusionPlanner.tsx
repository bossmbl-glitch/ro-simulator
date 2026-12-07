import {useEffect,useMemo,useState} from 'react';
import {FUSION_LEVELS,FUSION_RULES,FUSION_SOURCE,TIER_LABELS,bestRow,catchUpLevel,formatFee,formatValue,fusionCardName,fusionRow,fusionRows,fusionStats,levelCost,otherEffects,statLabel,topValue} from './card-fusion';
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
  const norm=(text:string)=>text.normalize('NFKC').toLowerCase().trim();
  const terms=norm(query).split(/[\s,，、]+/).filter(Boolean);
  const searching=terms.length>0;
  useEffect(()=>{setPinned([]);},[stat,slot]);
  useEffect(()=>{setOpenId(null);},[slot]);
  const pickSlot=(id:string)=>{setSlotPick(id);try{localStorage.setItem(SLOT_KEY,id);}catch{/* optional */}};
  const pinnedRows=pinned.map(id=>(searching?allRows:rows).find(row=>row.card.id===id)).filter((row):row is FusionRow=>!!row);
  // Cards from different slots cannot replace each other, so 全部 has no automatic baseline.
  const auto=searching||pinnedRows.length||slot==='all'?null:(bestRow(rows,['mvp','hidden'])||bestRow(rows));
  const baseRows=pinnedRows.length?pinnedRows:auto?[auto]:[];
  const baseIds=new Set(baseRows.map(row=>row.card.id));
  const target=baseRows.length?Math.max(0,...baseRows.map(row=>row.levels[0])):Infinity;
  const comparable=(a:FusionRow,b:FusionRow)=>!!a.card.equipSlot&&a.card.equipSlot===b.card.equipSlot&&a.percent===b.percent;
  const targetFor=(row:FusionRow)=>Math.max(-Infinity,...baseRows.filter(base=>comparable(base,row)).map(base=>base.levels[0]));
  const togglePin=(id:number)=>setPinned(list=>{
    if(list.includes(id))return list.filter(item=>item!==id);
    const next=allRows.find(row=>row.card.id===id);
    if(!next)return list;
    const matching=new Set(allRows.filter(row=>comparable(row,next)).map(row=>row.card.id));
    return [...list.filter(item=>matching.has(item)),id];
  });
  const value=(row:FusionRow)=>sort==='max'?topValue(row):row.levels[0];
  const browseRows=rows.filter(row=>tier==='all'||row.tier===tier)
    .sort((a,b)=>Number(baseIds.has(b.card.id))-Number(baseIds.has(a.card.id))||Number(b.percent)-Number(a.percent)||value(b)-value(a)||b.levels[0]-a.levels[0]||a.card.id-b.card.id);
  const uniqueCards=useMemo(()=>[...new Map(cards.map(card=>[card.id,card])).values()],[cards]);
  const shown=searching?uniqueCards.flatMap(card=>{
    const name=norm([card.name,card.originalName,...(card.nameAliases??[])].filter(Boolean).join(' '));
    if(!terms.some(term=>name.includes(term)))return [];
    for(const candidate of [stat,...card.effects.map(effect=>effect.stat)]){
      const row=fusionRow(card,candidate);
      if(row)return [{row,rowStat:candidate}];
    }
    return [];
  }):browseRows.map(row=>({row,rowStat:stat}));
  const updateQuery=(value:string)=>{setQuery(value);setOpenId(null);};
  const chips=showAllStats?stats:stats.filter((item,index)=>index<VISIBLE_STATS||item.stat===stat);
  const setPrice=(id:number,raw:string)=>{
    const value=Number(raw.replace(/[^\d]/g,''));
    const next={...prices};
    if(value>0)next[id]=value;else delete next[id];
    setPrices(next);
    savePrices(next);
  };

  return <div className="fx">
    <h2 className="fx-step">1. 選擇卡片</h2>
    <div className="fx-search">
      <input type="search" value={query} onChange={event=>updateQuery(event.target.value)} placeholder="搜尋卡名（多張可用空格分隔）" aria-label="搜尋卡片（所有部位）"/>
      {query&&<button type="button" onClick={event=>{
        event.currentTarget.parentElement?.querySelector('input')?.focus();
        updateQuery('');
      }}>清除</button>}
    </div>
    {!searching&&<div className="fx-segment fx-slots" role="group" aria-label="插卡部位">
      {([['all','全部'],...SLOTS] as [string,string][]).map(([id,label])=>{const count=id==='all'?allRows.length:slotCounts[id]||0;
        return <button type="button" key={id} className={slot===id?'active':''} aria-pressed={slot===id} disabled={!count} onClick={()=>pickSlot(id)}>{label} <small>{count}</small></button>;})}
    </div>}
    <details className="fx-disclosure">
      <summary>屬性與排序 <small>{statLabel(stat)} · {searching?'全站卡名搜尋':`${TIER_FILTERS.find(([id])=>id===tier)?.[1]} · ${sort==='base'?'依改⁵':'依最高等級'}`}</small></summary>
      {searching&&<p className="fx-status">搜尋涵蓋所有部位及卡片等級，優先顯示所選屬性。等級篩選與排序用於部位瀏覽。</p>}
    <div className={'fx-chips'+(showAllStats?' open':'')} role="group" aria-label="選擇屬性">
      {chips.map(item=><button type="button" key={item.stat} className={'fx-chip'+(item.stat===stat?' active':'')} aria-pressed={item.stat===stat} onClick={()=>onAttr(item.stat)}>{item.label}</button>)}
      {stats.length>VISIBLE_STATS&&<button type="button" className="fx-chip fx-more" aria-expanded={showAllStats} onClick={()=>setShowAllStats(value=>!value)}>{showAllStats?'收合':'更多'}</button>}
    </div>
    {!searching&&<div className="fx-toolbar">
      <div className="fx-segment" role="group" aria-label="卡片等級">
        {TIER_FILTERS.map(([id,label])=><button type="button" key={id} className={tier===id?'active':''} aria-pressed={tier===id} onClick={()=>setTier(id)}>{label}</button>)}
      </div>
      <div className="fx-segment" role="group" aria-label="排序">
        <button type="button" className={sort==='base'?'active':''} aria-pressed={sort==='base'} onClick={()=>setSort('base')}>依改⁵</button>
        <button type="button" className={sort==='max'?'active':''} aria-pressed={sort==='max'} onClick={()=>setSort('max')}>依最高等級</button>
      </div>
    </div>}
    </details>

    <h2 className="fx-step">2. 展開卡片查看方案</h2>
    {searching&&<p className="fx-status" role="status">全部部位 · {shown.length} 張符合的可合成卡片</p>}
    {baseRows.length>0&&<details className="fx-disclosure">
      <summary>對照 <small>{statLabel(stat)} · 改⁵ {formatValue(target,baseRows[0].percent)}</small></summary>
      <div className="fx-baseline">
        <strong>{baseRows.map(row=>fusionCardName(row.card)).join('、')}</strong>
        {pinnedRows.length>0&&<button type="button" onClick={()=>setPinned([])}>重設對照</button>}
      </div>
    </details>}
    {shown.length===0?<div className="fx-empty">
      {searching?'找不到符合名稱的可合成卡片。':<>此部位沒有符合等級的卡片。 {tier!=='all'&&<button type="button" onClick={()=>setTier('all')}>顯示全部等級</button>}</>}
    </div>:<ul className="fx-list">
      {shown.map(({row,rowStat})=><FusionCard key={row.card.id} slotLabel={searching||slot==='all'?SLOTS.find(([id])=>id===row.card.equipSlot)?.[1]:undefined} row={row} stat={rowStat} rules={rules} target={rowStat===stat?targetFor(row):-Infinity} isBaseline={baseIds.has(row.card.id)} pinned={pinned.includes(row.card.id)}
        open={openId===row.card.id} price={prices[row.card.id]} onToggle={()=>setOpenId(openId===row.card.id?null:row.card.id)}
        onBaseline={rowStat===stat?()=>togglePin(row.card.id):undefined} onSelectStat={()=>onAttr(rowStat)} onPrice={value=>setPrice(row.card.id,value)}/>)}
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
    <p className="fx-source">資料：{FUSION_SOURCE.version} 伺服器合成設定（{FUSION_SOURCE.fetchedAt}），之後可能調整。第四章分級、倍率與特殊能力已依 V0.21.0 客戶端更新，費用及合成資格沿用上次伺服器設定，尚待同版確認。</p>
  <p className="pending-note"><strong>待驗證</strong>俄塞里斯（4144）改⁵＋N 的戰力（GS）算法，公告只給復活次數（每級多 2 次），沒有 GS 公式。改⁵＋1 在遊戲內卡片詳情實測為 240 GS；＋2 以上沒有實測，這裡不顯示。</p>
    <p className="fx-updated">最後更新 <time dateTime={updatedAt}>{updatedLabel}</time>（台灣時間）</p>
  </div>;
}

function FusionCard({slotLabel,row,stat,rules,target,isBaseline,pinned,open,price,onToggle,onBaseline,onSelectStat,onPrice}:{slotLabel?:string;row:FusionRow;stat:string;rules:LapRules;target:number;isBaseline:boolean;pinned:boolean;open:boolean;price?:number;onToggle:()=>void;onBaseline?:()=>void;onSelectStat:()=>void;onPrice:(value:string)=>void}){
  const hasTarget=!isBaseline&&Number.isFinite(target);
  const reach=hasTarget?catchUpLevel(row.levels.slice(0,row.max+1),target):-1;
  const [selectedLevel,setSelectedLevel]=useState<number|null>(null);
  const planLevel=Math.min(selectedLevel??(reach>=0?reach:1),row.max);
  const isHit=(value:number)=>hasTarget&&value>=target-0.005;
  const planCost=levelCost(planLevel,row.tier);
  const others=open?otherEffects(row.card,stat,rules,row.tier,0):[];
  return <li className={'fx-card'+(open?' open':'')+(isBaseline?' is-baseline':'')}>
    <button type="button" className="fx-head" aria-expanded={open} onClick={onToggle}>
      <span className="fx-name">
        <span className="fx-title">{fusionCardName(row.card)}</span>
        <em className={'fx-tier fx-tier-'+row.tier}>{TIER_LABELS[row.tier]}</em>
        {slotLabel&&<em className="fx-note">{slotLabel}</em>}
        {row.note&&<em className="fx-note">{row.note}</em>}
        {isBaseline&&<em className="fx-flag">對照</em>}
      </span>
      <span className="fx-range">
        <small>{statLabel(stat)}</small>
        <span>{FUSION_LEVELS[0]} <b>{formatValue(row.levels[0],row.percent)}</b> → {FUSION_LEVELS[row.max]} <b>{formatValue(topValue(row),row.percent)}</b></span>
      </span>
    </button>
    {open&&<div className="fx-detail">
      <label className="fx-goal">目標等級<select value={planLevel} onChange={event=>setSelectedLevel(Number(event.target.value))}>
        {FUSION_LEVELS.slice(0,row.max+1).map((label,level)=><option key={level} value={level}>{label}</option>)}
      </select></label>
      <dl className="fx-plan">
        <div><dt>{statLabel(stat)}</dt><dd>{formatValue(row.levels[planLevel],row.percent)}</dd></div>
        <div><dt>所需改⁵卡片</dt><dd>{planCost.cards} 張</dd></div>
        <div><dt>改⁵後手續費</dt><dd>{planCost.fee?formatFee(planCost.fee):'0'} 點</dd></div>
      </dl>
      {hasTarget&&<p className="fx-status">{reach<0?'最高等級仍低於對照':reach===0?'改⁵已達到對照':`最早在 ${FUSION_LEVELS[reach]} 達到對照`}</p>}
      <details className="fx-disclosure">
        <summary>各級數值與成本 <small>{statLabel(stat)}</small></summary>
        <div className="fx-table" role="region" aria-label="各級數值與成本表" tabIndex={0}>
      <table>
        <thead><tr><th>等級</th><th>{statLabel(stat)}</th><th>改⁵ 張數</th><th>手續費</th>{price?<><th>總成本</th><th>每{row.percent?'1%':'1點'}</th></>:null}</tr></thead>
        <tbody>
          {row.levels.slice(0,row.max+1).map((value,level)=>{
            const cost=levelCost(level,row.tier);
            const total=price?cost.cards*price+cost.fee:0;
            return <tr key={level} className={isHit(value)?'hit':''}>
              <td>{FUSION_LEVELS[level]}</td><td>{formatValue(value,row.percent)}</td><td>{cost.cards}</td><td>{formatFee(cost.fee)}</td>
              {price?<><td>{money(total)}</td><td>{value>0?money(Math.round(total/value)):'—'}</td></>:null}
            </tr>;
          })}
        </tbody>
      </table>
        </div>
        <div className="fx-actions">
          <label className="fx-price"><span>單張改⁵價格（卡普拉點數）</span>
            <input inputMode="numeric" placeholder="選填" value={price?String(price):''} onChange={event=>onPrice(event.target.value)}/>
          </label>
        </div>
      </details>
      {others.length>0&&<p className="fx-others"><small>其他效果（改⁵）</small>{others.join('　')}</p>}
      {cardAbilityText(row.card.id,6)&&<details className="combat-details"><summary>各級特殊能力</summary><ul>
       {row.levels.slice(0,row.max+1).map((_,level)=><li key={level}><strong>{FUSION_LEVELS[level]}</strong>　{cardAbilityText(row.card.id,cardAbilityLevel(6,0,level))}</li>)}
      </ul></details>}
      {row.max<5&&<p className="fx-others"><small>上限</small>{TIER_LABELS[row.tier]}卡最高合成到 +{row.max}。</p>}
      <details className="fx-disclosure">
        <summary>卡片對照 <small>{statLabel(stat)}{onBaseline&&(pinned?' · 已選為對照':' · 改⁵基準')}</small></summary>
        <p className="fx-status">只比較同部位、同屬性與同單位。</p>
        <div className="fx-actions">
          <button type="button" className="fx-set-base" onClick={onBaseline??onSelectStat}>{onBaseline?(pinned?'取消對照':'設為對照'):`切換對照屬性至${statLabel(stat)}`}</button>
        </div>
      </details>
    </div>}
  </li>;
}
