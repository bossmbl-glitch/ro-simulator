import {useMemo,useState} from 'react';
import {attackPower} from './damage-formula';
import {cooldownSeconds} from './combat-calculators';
import {computeOverflowDamage} from './overflow-damage';
import {characterJobDamageFactor} from './loadout-damage';
import type {projectedPanel} from './loadout-attributes';
import {characterCardMetrics,type CardOption,type FitSlot} from './card-loadout';
import {dummyCardAbility,dummySources,simulateTrainingDummy,type DummySource} from './loadout-training-dummy';
import {LoadoutCardEffects} from './LoadoutCardEffects';
import bossSkills from './data/hans-boss-skill-multipliers.json';
import balance from './data/hans-job-balance-layers.json';
import signatures from './data/hans-v0370-advanced-signatures.json';

type Panel = ReturnType<typeof projectedPanel>;
type Props = {
 job:string; cardStep:number; slots:FitSlot[]; options:CardOption[]; panel:Panel; skillBonus:number; gearFlee:number;
 panelFor:(cards:(CardOption|null)[])=>Panel;
};

const labels:Record<DummySource,string> = {
 direct:'迴旋斬',ambush:'迴旋斬・伏擊',ifrit:'燃燒・伊芙莉特',
 firework:'迴旋斬・爆竹',stomp:'冰原踐踏',volley:'變異連射',
 scythe:'巴風特・惡魔之鐮',pharaoh:'法老詛咒',thunder:'連鎖閃電',earthquake:'變異震地',colossus:'巨像踐踏',burrow:'鑽地突刺',
 areaBurn:'燃燒・範圍命中',pillar:'地獄火柱',pillarBurn:'燃燒・地獄火柱',phantom:'幻影分身',energyLink:'能量線',
 meteor:'隕石',bomb:'炸彈',sun:'太陽審判',servant:'冥王的僕從',overload:'魔力過載',
 burningKnight:'死靈騎士・對燃燒增傷',samurai:'元靈武士・低血增傷',highHp:'高血量增傷',lowHp:'低血量增傷',demonBlood:'魔王之血',execute:'目標低血增傷',
 curse:'王之詛咒・增傷',frostBite:'長夜狼嚎',solstice:'冬至・晝長',nightmare:'永夜・標記與濺射',
 retribution:'受擊反擊',reflect:'免傷反射',guardReflect:'反射與護盾',tentacle:'觸手反擊',avatar:'化身・暗影彈',
 sandWolves:'沙狼群',beastPack:'召喚獸群',hatch:'蟲巢・孵化',frozenDebt:'封印債',
};
const rollingSignature=signatures.jobs.find(job=>job.id==='guillotine_cross')
 ?.options.flatMap(option=>option.skills).find(skill=>skill.id==='rolling_cutter');
const formatter=new Intl.NumberFormat('zh-TW',{maximumFractionDigits:2});
const compact=(number:number)=>{
 for(const [threshold,unit] of [[1e16,'京'],[1e12,'兆'],[1e8,'億'],[1e4,'萬']] as const) {
  if(Math.abs(number)>=threshold)return formatter.format(number/threshold)+' '+unit;
 }
 return formatter.format(number);
};
const numberIn=(value:string,fallback:number,min:number,max:number)=>{
 const result=value.trim()===''?fallback:Number(value);
 return Number.isFinite(result)?Math.min(max,Math.max(min,result)):fallback;
};

function DummyField({label,value,onChange,min,max,step='any',placeholder}:{
 label:string;value:string;onChange:(value:string)=>void;min:number;max:number;step?:number|'any';placeholder?:string;
}) {
 return <label>{label}<input type="number" inputMode="decimal" min={min} max={max} step={step}
  value={value} placeholder={placeholder} onChange={event=>onChange(event.target.value)}/></label>;
}

export default function LoadoutTrainingDummy({job,cardStep,slots,options,panel,skillBonus,gearFlee,panelFor}:Props) {
 const [targetCount,setTargetCount]=useState('4');
 const [targetsHit,setTargetsHit]=useState('');
 const [spread,setSpread]=useState('1');
 const [duration,setDuration]=useState('30');
 const [gap,setGap]=useState('');
 const [hurtGap,setHurtGap]=useState('');
 const [incomingDamage,setIncomingDamage]=useState('');
 const [playerHp,setPlayerHp]=useState('');
 const [primaryHp,setPrimaryHp]=useState('');
 const [measured,setMeasured]=useState('');
 const [level,setLevel]=useState('1');
 const [mode,setMode]=useState<'raid'|'expedition'>('raid');
 const [boss,setBoss]=useState(true);
 const [signature,setSignature]=useState(false);
 const [jerrySignature,setJerrySignature]=useState('');
 const [burnCrit,setBurnCrit]=useState(false);
 const [trialId,setTrialId]=useState('');
 const [trialKey,setTrialKey]=useState('');
 const [trialQuery,setTrialQuery]=useState('');
 const [replacement,setReplacement]=useState('');
 const [ranking,setRanking]=useState<'all'|'primary'>('all');

 const cardsWithEffects=useMemo(()=>{
  const byCard=new Map<string,CardOption[]>();
  for(const option of options) {
   if(!option.special.length)continue;
   const id=String(option.card.id);
   const versions=byCard.get(id)??[];
   versions.push(option);
   byCard.set(id,versions);
  }
  return [...byCard].sort(([,a],[,b])=>a[0].card.name.localeCompare(b[0].card.name,'zh-TW'));
 },[options]);
 const search=trialQuery.trim();
 const trialVersions=cardsWithEffects.find(([id])=>id===trialId)?.[1]??[];
 const trial=trialVersions.find(option=>option.key===trialKey)??trialVersions.find(option=>option.lap===6)??trialVersions[0];
 const replacementSlots=trial?slots.filter(slot=>!slot.unopened&&slot.current&&slot.type===trial.card.equipSlot):[];
 const replacementSlot=replacementSlots.find(slot=>slot.id===replacement);
 const equipped=slots.flatMap(slot=>slot.current?[slot.current]:[]);
 const trialCards=trial?[...slots.filter(slot=>slot!==replacementSlot).map(slot=>slot.current),trial]:equipped;
 const currentPanel=trial?panelFor(trialCards):panel;
 const abilityFor=(card:CardOption|null)=>card?dummyCardAbility(card,cardStep):undefined;
 const abilities=trialCards.flatMap(card=>{const ability=abilityFor(card);return ability?[ability]:[];});
 const equippedEffects=[...new Map(equipped.filter(card=>card.special.length).map(card=>[card.key,card])).values()];
 const unmodeled=[...new Map(trialCards.flatMap(card=>card?.special.length&&!abilityFor(card)?[[card.key,card] as const]:[])).values()];
 const trialEffect=trial?abilityFor(trial)?.effect:undefined;
 const size=Math.trunc(numberIn(targetCount,4,1,12));
 const hitsPerWave=Math.trunc(numberIn(targetsHit,size,1,size));
 const seconds=numberIn(duration,30,1,120);
 const waveGap=numberIn(gap,cooldownSeconds(4,currentPanel.haste),.1,120);
 const skillLevel=Math.trunc(numberIn(level,1,1,30));
 const measuredHit=numberIn(measured,0,0,1e30);
 const directAvailable=measuredHit>0||job==='guillotine_cross';
 const raid=mode==='raid';
 const jobSkillFactor=balance.K.guillotine_cross.rolling_cutter[raid?0:1];
 const bossFactor= bossSkills.jobs.guillotine_cross.rolling_cutter;
 const referenceSignature=(raid?rollingSignature?.raid:rollingSignature?.expedition)??1;
 const newSignature=signature?referenceSignature:1;
 const oldSignature=numberIn(jerrySignature,1,1,100);
 const isMainBoss=(target:number)=>boss&&target===0;
 const run=(newer:boolean,stats:Panel,active:typeof abilities,activeCards:(CardOption|null)[])=>{
  const overflow=computeOverflowDamage({doubleChancePct:stats.doubleCast,canDouble:true,pierceChancePct:stats.rawPierce,
   canPierce:false,castHastePts:0,dex:stats.stats.dex,castKind:'none',pvp:false}).totalMult;
  const hitBase=31*(1+.2*(skillLevel-1))*attackPower(stats.meleeAtk,2)*(1+stats.damageBonus/100)
   *characterJobDamageFactor('guillotine_cross')*jobSkillFactor*(1+skillBonus/100)*(newer?newSignature:oldSignature);
  return simulateTrainingDummy({
   duration:seconds,gap:waveGap,targetCount:size,targetsHit:hitsPerWave,radius:numberIn(spread,1,0,60),
   hurtGap:numberIn(hurtGap,0,0,120),crit:stats.crit,critMultiplier:stats.critMult,dotBonus:stats.dot,
   hpBonus:Math.max(0,stats.hpBonus-stats.vitHpBonus),burnMultiplier:burnCrit?stats.critMult:1,abilities:active,newer,
   incomingDamage:numberIn(incomingDamage,0,0,1e30),playerHp:numberIn(playerHp,100,0,100),primaryHp:numberIn(primaryHp,100,0,100),
   primaryBoss:boss,playerMaxHp:stats.hp,rawGearCardFlee:gearFlee+(characterCardMetrics(activeCards).get('flee%')??0),
   catalogIds:activeCards.flatMap(card=>card?[card.card.id%cardStep]:[]),
   direct:(target,critical)=>{
    if(measuredHit>0)return critical?measuredHit:measuredHit*(1+overflow)/Math.max(1,stats.critMult+overflow);
    const targetFactor=isMainBoss(target)?bossFactor*(1+stats.bossElite/100)*(1+stats.bossUndead/100):1;
    return hitBase*((critical?stats.critMult:1)+overflow)*targetFactor;
   },
  });
 };
 const previous=directAvailable?run(false,currentPanel,abilities,trialCards):undefined;
 const next=directAvailable?run(true,currentPanel,abilities,trialCards):undefined;
 const field=ranking==='all'?'damage':'primary';
 const sources=dummySources.filter(source=>source==='direct'||abilities.some(ability=>ability.effect===(source==='pillarBurn'?'pillar':source)));
 const sorted=next?[...sources].sort((a,b)=>next[b][field]-next[a][field]):sources;
 const total=(report:NonNullable<typeof next>,key:'damage'|'primary')=>dummySources.reduce((sum,source)=>sum+report[source][key],0);
 const baseline=trial&&next?run(true,panel,equipped.flatMap(card=>{const ability=abilityFor(card);return ability?[ability]:[];}),equipped):undefined;

 return <section className="loadout-section loadout-training-dummy" aria-label="傷害木樁">
  <h2>傷害木樁</h2>
  <p className="loadout-effects">迴旋斬 · 一般 PvE · 讀取目前武器方案、角色數值、天賦與插卡</p>
  <div className="dummy-layout">
   <div className="dummy-box">
    <h3>副本場景</h3>
    <div className="loadout-fields dummy-fields">
     <label>玩法<select value={mode} onChange={event=>setMode(event.target.value==='raid'?'raid':'expedition')}>
      <option value="raid">團本</option><option value="expedition">一般遠征</option>
     </select></label>
     <label>主目標<select value={boss?'boss':'normal'} onChange={event=>setBoss(event.target.value==='boss')}>
      <option value="boss">首領</option><option value="normal">一般怪</option>
     </select></label>
     <DummyField label="目標總數" value={targetCount} onChange={setTargetCount} min={1} max={12} step={1}/>
     <DummyField label="每波命中幾隻" value={targetsHit} onChange={setTargetsHit} min={1} max={size} step={1} placeholder={String(size)}/>
     <DummyField label="小怪離主目標（公尺）" value={spread} onChange={setSpread} min={0} max={60}/>
     <DummyField label="測試時間（秒）" value={duration} onChange={setDuration} min={1} max={120}/>
     <DummyField label="每波命中間隔（秒）" value={gap} onChange={setGap} min={.1} max={120} placeholder={waveGap.toFixed(2)}/>
     <DummyField label="實測單次暴擊（選填）" value={measured} onChange={setMeasured} min={1} max={1e30} placeholder="留空依配裝估算"/>
    </div>
    <details className="dummy-detail"><summary>技能等級、招牌與觸發條件</summary>
     <div className="loadout-fields dummy-fields">
      <DummyField label="迴旋斬等級" value={level} onChange={setLevel} min={1} max={30} step={1}/>
      <DummyField label="Jerry 招牌倍率" value={jerrySignature} onChange={setJerrySignature} min={1} max={100} placeholder="1"/>
      <DummyField label="角色受擊間隔（秒）" value={hurtGap} onChange={setHurtGap} min={0} max={120} placeholder="0，不受擊"/>
      <DummyField label="每次受到的傷害" value={incomingDamage} onChange={setIncomingDamage} min={0} max={1e30} placeholder="反射特效用"/>
      <DummyField label="角色固定血量 %" value={playerHp} onChange={setPlayerHp} min={0} max={100} placeholder="100"/>
      <DummyField label="主目標固定血量 %" value={primaryHp} onChange={setPrimaryHp} min={0} max={100} placeholder="100"/>
     </div>
     <label className="dummy-check"><input type="checkbox" checked={signature} onChange={event=>setSignature(event.target.checked)}/>套用 HANS 迴旋斬招牌（×{referenceSignature.toFixed(2)}）</label>
     <label className="dummy-check"><input type="checkbox" checked={burnCrit} onChange={event=>setBurnCrit(event.target.checked)}/>角色已有燃燒暴擊能力</label>
    </details>
    <h3>已裝備的卡片特效</h3>
    {equippedEffects.length?<ul className="dummy-effects">{equippedEffects.map(card=><li key={card.key}>
     <LoadoutCardEffects card={card} fallback={card.name}/> <small>{abilityFor(card)?'可試算':'可查看效果'}</small>
    </li>)}</ul>:<p className="loadout-effects">目前配裝沒有已收錄特殊效果的卡片。</p>}
    <label>搜尋特效卡<input type="search" value={trialQuery} onChange={event=>setTrialQuery(event.target.value)} placeholder="輸入卡名或特效名稱"/></label>
    <label>試用未裝備卡片<select value={trialId} onChange={event=>{setTrialId(event.target.value);setTrialKey('');setReplacement('');}}>
     <option value="">不試用</option>
     {cardsWithEffects.filter(([id,versions])=>id===trialId||!search||versions.some(option=>
      option.name.includes(search)||option.special.some(text=>text.includes(search))))
      .map(([id,versions])=><option key={id} value={id}>{versions[0].card.name}</option>)}
    </select></label>
    {trial&&<>
     <label>試用卡片階級<select value={trial.key} onChange={event=>setTrialKey(event.target.value)}>
      {trialVersions.map(option=><option key={option.key} value={option.key}>{option.name}</option>)}
     </select></label>
     <p className="loadout-effects"><LoadoutCardEffects card={trial} fallback={trial.name} label="查看試用卡效果"/></p>
    </>}
    {trial&&<label>試用方式<select value={replacementSlot?.id??''} onChange={event=>setReplacement(event.target.value)}>
     <option value="">額外試用</option>
     {replacementSlots.map(slot=><option key={slot.id} value={slot.id}>替換 {slot.current?.name}（{slot.id}）</option>)}
    </select></label>}
   </div>
   <div className="dummy-box">
    <h3>傷害戰報</h3>
    {!previous||!next?<p role="status">迴旋斬的配裝估算使用十字斬首者。你也可在上方輸入實測暴擊來試算。</p>:<>
     <div className="loadout-fields">
      <label>排名依據<select value={ranking} onChange={event=>setRanking(event.target.value==='primary'?'primary':'all')}>
       <option value="all">全部目標</option><option value="primary">只看主目標</option>
      </select></label>
     </div>
     <table className="dummy-report" aria-label="新舊版本傷害排名">
      <thead><tr><th scope="col">排名</th><th scope="col">傷害來源</th><th scope="col">Jerry 舊版</th><th scope="col">HANS 新版</th></tr></thead>
      <tbody>{sorted.map((source,index)=><tr key={source}>
       <td>{next[source][field]>0?index+1:'—'}</td>
       <th scope="row">{labels[source]}{(source===trialEffect||source==='pillarBurn'&&trialEffect==='pillar')&&<small>試用</small>}</th>
       {[previous[source],next[source]].map((result,version)=><td key={version} data-damage={result[field]}>
        {compact(result[field])}<small>{result.activations} 次觸發 · {result.hits} 次傷害</small>
       </td>)}
      </tr>)}{unmodeled.map(card=><tr key={card.key}>
       <td>—</td><th scope="row">{card.name}{card.key===trial?.key&&<small>試用</small>}</th>
       <td colSpan={2}>特效未納入傷害試算</td>
      </tr>)}</tbody>
     </table>
     <p className="dummy-metrics">全場 DPS　{compact(total(previous,'damage')/seconds)} → {compact(total(next,'damage')/seconds)}</p>
     <p className="dummy-metrics">主目標 DPS　{compact(total(previous,'primary')/seconds)} → {compact(total(next,'primary')/seconds)}</p>
     {baseline&&<p className="dummy-metrics">HANS 試用差值（已計項目）　{compact((total(next,field)-total(baseline,field))/seconds)} DPS</p>}
    </>}
    <details className="dummy-detail"><summary>查看試算依據</summary>
     <p className="loadout-effects">目前配裝暴擊率 {compact(currentPanel.crit)}%，爆傷 ×{compact(currentPanel.critMult)}，持續傷害 +{compact(currentPanel.dot)}%，迴旋斬專屬增傷 +{compact(skillBonus)}%。</p>
     <p className="loadout-effects">{measuredHit>0?'實測暴擊已包含該次天賦、裝備與目標修正。本場每個目標套同一命中基準。':'配裝估算使用技能等級、近戰威力、傷害加成、職業、天賦、裝備、雙重溢出和選定的首領及招牌係數。主目標以外一律當一般怪。'}</p>
     <p className="loadout-effects">小怪以相同半徑圍繞主目標，依距離處理彈跳及濺射。每波從主目標起依序計算命中，木樁不死亡，燃燒只計入時間內的跳傷。</p>
     <p className="loadout-effects">增傷特效只列增加的傷害，燃燒按施放來源分列。試算按固定站位、血量與受擊節奏，反射需輸入每次受到的傷害。已知套裝效果依卡片套用，擊殺、復活、隨機技能和副本減傷仍待接入。</p>
    </details>
   </div>
  </div>
 </section>;
}
