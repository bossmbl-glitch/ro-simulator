import {useId,useState} from 'react';
import {GS_CLASSES,GS_EFFECT_OPTIONS,estimateGs,type GsClass} from './equipment-gs';
import {EQUIPMENT_QUALITIES} from './equipment-stats';
import {Field,Result} from './CombatTools';
import {NumberInput} from './NumberInput';
import {GsCheatSheet} from './GsCheatSheet';

interface Row{key:number;stat:string;value:number}
const EXAMPLE={atk:77,matk:0,def:0,tier:8,quality:4,rows:[['agi',8],['vit',8],['haste',8],['maxHp',40]] as const};
export function EquipmentGsTool(){
 const id=useId();
 const [cls,setCls]=useState<GsClass>('melee');
 const [atk,setAtk]=useState(0),[matk,setMatk]=useState(0),[def,setDef]=useState(0),[tier,setTier]=useState(1),[quality,setQuality]=useState(0);
 const [raid,setRaid]=useState(false);
 const [rows,setRows]=useState<Row[]>([]);
 const [next,setNext]=useState(1);
 const result=estimateGs({cls,atk,matk,def,tier,quality,raid,effects:rows});
 const update=(key:number,patch:Partial<Row>)=>setRows(list=>list.map(r=>r.key===key?{...r,...patch}:r));
 function applyExample(){
  setCls('melee');setAtk(EXAMPLE.atk);setMatk(EXAMPLE.matk);setDef(EXAMPLE.def);setTier(EXAMPLE.tier);setQuality(EXAMPLE.quality);setRaid(false);
  setRows(EXAMPLE.rows.map(([stat,value],i)=>({key:next+i,stat,value})));setNext(next+EXAMPLE.rows.length);
 }
 return <div className="combat-tool equipment-gs-tool">
  <GsCheatSheet/>
  <div className="combat-tool-heading"><h2>裝備 GS 試算</h2><p>照遊戲裝備卡片的最終顯示值填入（含難度加成及額外詞綴），不要再次乘倍率。副本品級會依 Tier+1 計固定分。</p></div>
  <div className="combat-tool-fields">
   <label className="combat-field" htmlFor={id+'cls'}><span>職業類型</span><select id={id+'cls'} value={cls} onChange={e=>setCls(e.target.value as GsClass)}>{GS_CLASSES.map(([key,label])=><option key={key} value={key}>{label}</option>)}</select></label>
   <label className="combat-field" htmlFor={id+'q'}><span>裝備品質</span><select id={id+'q'} value={quality} onChange={e=>setQuality(Number(e.target.value))}>{EQUIPMENT_QUALITIES.map((label,i)=><option key={label} value={i}>{label}</option>)}</select></label>
   <label className="combat-field" htmlFor={id+'t'}><span>Tier（卡片顯示的數字）</span><select id={id+'t'} value={tier} onChange={e=>setTier(Number(e.target.value))}>{Array.from({length:11},(_,i)=>i+1).map(n=><option key={n} value={n}>T{n}</option>)}</select></label>
   <label className="combat-field" htmlFor={id+'raid'}><span>裝備品級</span><select id={id+'raid'} value={raid?'raid':'normal'} onChange={e=>setRaid(e.target.value==='raid')}><option value="normal">一般</option><option value="raid">副本（含高難度）</option></select></label>
   <Field label="ATK" value={atk} onChange={setAtk}/>
   <Field label="MATK" value={matk} onChange={setMatk}/>
   <Field label="DEF" value={def} onChange={setDef} step={0.1}/>
  </div>
  <div className="equipment-gs-rows">
   <strong>詞條（固定、隨機都照填）</strong>
   {rows.map(row=>{
    const option=GS_EFFECT_OPTIONS.find(x=>x.id===row.stat)!;
    return <div className="equipment-gs-row" key={row.key}>
     <select aria-label="詞條種類" value={row.stat} onChange={e=>update(row.key,{stat:e.target.value})}>{GS_EFFECT_OPTIONS.map(o=><option key={o.id} value={o.id}>{o.label}</option>)}</select>
     <NumberInput aria-label="數值" min={-1000} max={100000} value={row.value} onNumber={n=>update(row.key,{value:n})}/>
     <span>{option.unit==='pct'?'%':''}</span>
     <button type="button" aria-label="刪除這行" onClick={()=>setRows(list=>list.filter(r=>r.key!==row.key))}>×</button>
    </div>;
   })}
   <div className="equipment-gs-actions">
    <button type="button" className="search-more" onClick={()=>{setRows(list=>[...list,{key:next,stat:'str',value:0}]);setNext(next+1);}}>＋ 新增詞條</button>
    <button type="button" className="search-more" onClick={applyExample}>套用範例（T8 傳說長戟）</button>
   </div>
  </div>
  <div className="combat-tool-results" aria-live="polite"><Result label="試算 GS" value={String(result.total)} detail={GS_CLASSES.find(([k])=>k===cls)![1]}/></div>
  <details className="combat-tool-advanced"><summary>各項貢獻</summary><ul className="equipment-gs-parts">{result.parts.map((p,i)=><li key={i}><span>{p.label}</span><b>{p.value.toFixed(1)}</b></li>)}</ul></details>
  <p className="combat-note">技能傷害詞綴（例如「○○ 傷害 +15%」）只有你的職業會這招才計分，不會就別填。不含精煉、升星與卡片。依客戶端公式換算，已用兩件 T8 傳說裝備核對近戰類與遊戲顯示一致。</p>
 </div>;
}
