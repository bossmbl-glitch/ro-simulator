import {GS_CLASSES,GS_EFFECT_OPTIONS,gsPerUnit,type GsClass} from './equipment-gs';

const label=(id:string)=>GS_EFFECT_OPTIONS.find(x=>x.id===id)!.label;
const fmt=(n:number)=>String(Math.round(n*100)/100);
const TIERS:ReadonlyArray<{rank:string;name:string;stats:readonly string[]}>=[
 {rank:'S',name:'最高',stats:['damageMult','haste','damageReduction']},
 {rank:'A',name:'很高',stats:['flee','critChance','maxHpPct']},
 {rank:'B',name:'中等',stats:['doubleChance','speedMult','stunChance','areaMult','dotDmg','skill']},
 {rank:'C',name:'偏低',stats:['bossUndeadMult','expMult','critMult','lowHpDamage','zenyMult','potionMult']},
];
const CLASS_SPEC:Record<GsClass,{sub:string;main:readonly string[];extra:readonly string[];avoid:string}>={
 melee:{sub:'主打 STR',main:['str','dex'],extra:['reachMult','doubleChance'],avoid:'INT、投射物飛行速度'},
 ranged:{sub:'主打 DEX',main:['dex','str'],extra:['pierceChance','extraProjectiles','projSpeedMult','doubleChance'],avoid:'近戰距離'},
 magic:{sub:'主打 INT',main:['int','dex'],extra:['castHaste','doubleChance'],avoid:'STR、近戰距離'},
};
const unitText=(id:string)=>GS_EFFECT_OPTIONS.find(x=>x.id===id)!.unit==='pct'?'每 +1%':'每 +1 點';

/** 詞條速查：分數全部由 equipment-gs.ts 的權重算出，和計算機同一來源。 */
export function GsCheatSheet(){
 const value=(cls:GsClass,id:string)=>id==='skill'?0.6:gsPerUnit(cls,id);
 return <details className="gs-cheat" open>
  <summary><strong>詞條速查圖</strong><small>不想開計算機，看這張就好</small></summary>
  <p className="combat-note">分數 = 每 +1% 或 +1 點的 GS 分數；數字越大越划算。GS 分數高不等於實戰最強。</p>
  <h3>三系通用（分數相同）</h3>
  <div className="gs-tiers">
   {TIERS.map(t=><div className="gs-tier" key={t.rank} data-rank={t.rank}>
    <div className="gs-tier-badge"><b>{t.rank}</b><span>{t.name}</span></div>
    <ul>{t.stats.map(id=><li key={id}><span>{id==='skill'?'技能傷害':label(id)}</span><b>{fmt(value('melee',id))}</b></li>)}</ul>
   </div>)}
  </div>
  <h3>各職業系：主屬性與專屬加分</h3>
  <div className="gs-classes">
   {GS_CLASSES.map(([cls,name])=>{const spec=CLASS_SPEC[cls];return <section className="gs-class" data-class={cls} key={cls} aria-label={name}>
    <h4>{name}<small>{spec.sub}</small></h4>
    <p className="gs-sub">主屬性（每 +1 點）</p>
    <ul>{spec.main.map(id=><li key={id}><span>{label(id)}</span><b>{fmt(value(cls,id))}</b></li>)}</ul>
    <p className="gs-sub">專屬加分</p>
    <ul>{spec.extra.map(id=><li key={id}><span>{label(id)}<small>{unitText(id)}</small></span><b>{fmt(value(cls,id))}</b></li>)}</ul>
    <p className="gs-avoid"><b>低分別選：</b>{spec.avoid}</p>
   </section>;})}
  </div>
  <div className="gs-flat">
   <strong>固定數值：單位是「點」，不能和 % 直接比</strong>
   <p>護甲 +1 = {fmt(gsPerUnit('melee','armor'))} 分　·　HP 回復每秒 +1 = {fmt(gsPerUnit('melee','regen'))} 分　·　最大 HP +1 = {fmt(gsPerUnit('melee','maxHp'))} 分　·　AGI／VIT／LUK +1 = {fmt(gsPerUnit('melee','agi'))} 分</p>
  </div>
  <div className="gs-flat">
   <strong>「急速」和「施法急速」是兩個詞條</strong>
   <p>急速 %（縮短技能冷卻）三系每 +1% 都是 {fmt(gsPerUnit('magic','haste'))} 分；施法急速 % 只有魔法系每 +1% 是 {fmt(gsPerUnit('magic','castHaste'))} 分。例：魔法系 DEX +10 = {fmt(gsPerUnit('magic','dex')*10)} 分，急速 +10% = {fmt(gsPerUnit('magic','haste')*10)} 分（打平），施法急速 +10% = {fmt(gsPerUnit('magic','castHaste')*10)} 分。</p>
  </div>
 </details>;
}
