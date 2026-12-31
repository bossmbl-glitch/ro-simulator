import {CardRankEvidence} from './CardRankEvidence';
import type {ReleaseBundle} from '../game-release-data';
import {latestAbilityRank,latestPairEffect} from '../latest-card-ability';
import {displayCardEffects,displayCardScore,displayCardMultiplier,displayCardPlusLimit} from '../latest-card-math';
import {jerryAscensionAnnouncement} from '../jerry-card-ascension';
import {isJerryBeelzebub} from '../jerry-card-observations';
import {useLayoutEffect,useMemo,useRef} from 'react';
import type {ReactNode} from 'react';
import type {Card,LapRules,Stage} from '../types';
import {cardEffects,cardId,cardMultiplier,cardName,cardPlusMultiplier,gsRepresentativeJob,gsScalingForJob,GS_SCALING_LABELS,hpPenaltyOverflow,plusCardScore} from '../laps';
import {cardGsContribution,rankCardsByGs} from '../card-ranking';
import {baseCardId,highestCardVersions} from '../card-quick-filters';
import {canFuse,formatFee,jerryFusionTier,levelCost,plusMax,TIER_LABELS} from '../card-fusion';
import {PendingBadge} from '../PendingBadge';
import {chapterSets,cardSets,cardSetEffect} from '../card-abilities';
import {RAID_DIFFICULTIES,cardAbilityLevel} from '../raid-difficulties';
import {RAID_GS_RULES,osirisPlusEstimated} from '../card-gs-rules';
import {RaidDifficultyFusion} from '../RaidDifficultyFusion';
import {useFusionPrices} from '../fusion-prices';
import {CardVersionPrice} from '../CardTradePrice';
import {cardVersionKey} from '../card-loadout';
import {observedCardPrice} from '../card-trade-prices';
import {CardAbilityPanel,ChapterSet} from '../CardAbilityPanel';
import {cardSlot,Chip} from './controls';
import shieldRules from '../data/hans-shield-onehand.json' with {type:'json'};

const versionLabel=(card:Card)=>card.raidVariant?(RAID_DIFFICULTIES.find(d=>d.id===card.raidDifficulty)?.name??'普通')+'團本':'一般卡片';
const scoreText=(score:number|null)=>score===null?'—':'+'+score+' GS';
const scoreSpeech=(score:number|null)=>score===null?'尚未確認':'+'+score+' GS';
const scoreFor=(card:Card,rules:LapRules,lap:number,plus:number,job:string,m?:ReleaseBundle)=>displayCardScore(card,rules,lap,plus,job,m);
const plusLevels=(max:number)=>Array.from({length:max},(_,index)=>index+1);
const rankName=(index:number,label:string)=>index===0?'原卡':index<=5?'改'+'¹²³⁴⁵'[index-1]:label;
// The detail remounts per card id, so a version switch carries its focus target across the remount.
let versionFocus:{group:string;id:number}|null=null;

export function CardDetail({card,allCards,rules,stages,lap,plus:selectedPlus,gsJob,setPlus,setLap,setGsJob,setVersion,artwork,routes,onRelated,latestMechanics}:{
 card:Card;allCards:Card[];rules:LapRules;stages:ReadonlyMap<string,Stage>;lap:number;plus:number;gsJob:string;
 setPlus:(plus:number)=>void;setLap:(lap:number)=>void;setGsJob:(job:string)=>void;setVersion:(card:Card)=>void;
 artwork:ReactNode;routes:ReactNode;onRelated:(id:number)=>void;latestMechanics?:ReleaseBundle;
}){
 const raid=!!card.raidVariant;
 const maxPlus=displayCardPlusLimit(card,rules,latestMechanics);
 const plus=selectedPlus<=maxPlus?selectedPlus:0;
 const baseId=baseCardId(card,rules);
 const versions=allCards.filter(c=>baseCardId(c,rules)===baseId);
 const mult=displayCardMultiplier(card,rules,lap,plus,latestMechanics);
 const score=scoreFor(card,rules,lap,plus,gsJob,latestMechanics);
 const observedJerry=isJerryBeelzebub(card);
 const hansMult=observedJerry?(plus?cardPlusMultiplier(card,rules,plus,'hans-reference'):cardMultiplier(card,rules,lap,'hans-reference')):undefined;
 const hansScore=observedJerry?(plus?plusCardScore(card,rules,plus,gsJob,'hans-reference'):cardGsContribution(card,rules,lap,gsJob,'hans-reference')):null;
 const classes=[GS_SCALING_LABELS[0],GS_SCALING_LABELS[2],GS_SCALING_LABELS[1]].flatMap(({id,label})=>{
  const job=gsRepresentativeJob(rules,id);
  return job?[{id,label,job,score:scoreFor(card,rules,lap,plus,job,latestMechanics)}]:[];
 });
 const group=gsScalingForJob(rules,gsJob);
 const maxClass=Math.max(1,...classes.map(row=>row.score??0));
 const peers=useMemo(()=>{
  if(!card.equipSlot)return [];
  const sameSlot=allCards.filter(candidate=>candidate.equipSlot===card.equipSlot);
  const rows=plus?sameSlot.flatMap(candidate=>{
   const value=scoreFor(candidate,rules,rules.max,plus,gsJob,latestMechanics);
   return value===null?[]:[{card:candidate,score:value}];
  }).sort((a,b)=>b.score-a.score||a.card.id-b.card.id):rankCardsByGs(sameSlot,rules,lap,gsJob,'jerry-current',latestMechanics);
  return highestCardVersions(rows,rules);
 },[allCards,card.equipSlot,rules,lap,plus,gsJob,latestMechanics]);
 const exactPeer=peers.findIndex(row=>row.card.id===card.id);
 const place=score===null||!peers.length?0:exactPeer>=0?exactPeer+1:
  1+peers.filter(row=>baseCardId(row.card,rules)!==baseId&&row.score>score).length;
 const rankLabel=classes.find(row=>row.id===group)?.label;
 const stageLabel=raid?versionLabel(card)+(plus?'＋'+plus:''):plus?'改⁵＋'+plus:rules.labels[lap-1];
 const overflow=mult!==null&&hpPenaltyOverflow(card,mult);
 const root=useRef<HTMLElement>(null);
 useLayoutEffect(()=>{
  const target=versionFocus;
  versionFocus=null;
  if(target?.id!==card.id)return;
  const active=(group:string)=>root.current?.querySelector<HTMLButtonElement>('[data-focus-group="'+group+'"] [aria-pressed="true"]');
  (active(target.group)??active('versions'))?.focus({preventScroll:true});
 },[card.id]);
 const pickVersion=(group:string,version:Card)=>{
  if(version.id!==card.id)versionFocus={group,id:version.id};
  setVersion(version);
 };
 const notes=useRef<HTMLDetailsElement>(null);
 const showNotes=()=>{
  if(!notes.current)return;
  notes.current.open=true;
  notes.current.querySelector('summary')?.focus();
 };
 const notesId='card-notes-'+card.id;
 const pending=()=> <button type="button" className="card-pending" aria-controls={notesId} aria-label="待確認：展開資料來源與待確認說明" onClick={showNotes}>待確認</button>;
 const raidRank=RAID_GS_RULES[baseId]?.rank;
 const tier=raid&&raidRank?raidRank:jerryFusionTier(card,stages);
 const sets=cardSets.filter(set=>set.sealed===baseId||set.partner===baseId);
 const upgradeLevels=[0,...plusLevels(maxPlus)];
 const costs=canFuse(card);
 const hasUpgradeTable=costs||maxPlus>0;
 const title=cardName(card,rules,lap)+(plus?'+'+plus:'');
 return <article className="card-inspector" ref={root}>
  <div className="detail-hero">{artwork}<div className="hero-info"><h2>{title}</h2><p>鑲嵌部位：{cardSlot(card)} · {TIER_LABELS[tier]}</p></div></div>
  <div className="card-version-controls">
   {versions.length>1&&<div className="card-detail-controls card-edition-controls" role="group" aria-label="卡片版本" data-focus-group="versions">{versions.map(version=><Chip key={version.id} active={version.id===card.id} onClick={()=>pickVersion('versions',version)}>{versionLabel(version)}</Chip>)}</div>}
   {(!raid||maxPlus>0)&&<div className="card-rank-controls" role="group" aria-label={raid?'副本合成等級':'選擇週目與合成等級'}>
    {!raid&&<div className="card-detail-controls card-rank-choices" role="group" aria-label="改造階級">
     {rules.labels.map((label,index)=><button key={label} type="button" className={'chip '+(!plus&&index+1===lap?'selected':'')} title={label} aria-pressed={!plus&&index+1===lap} onClick={()=>setLap(index+1)}>{rankName(index,label)}</button>)}
    </div>}
    {maxPlus>0&&<div className="card-detail-controls card-plus-choices" role="group" aria-label="合成階級">
     {raid&&<Chip active={!plus} onClick={()=>setPlus(0)}>未合成</Chip>}
     {plusLevels(maxPlus).map(level=><Chip key={level} active={plus===level} onClick={()=>setPlus(level)}>＋{level}</Chip>)}
    </div>}
   </div>}
  </div>

  <section className="card-gs-section card-score-overview">
   <div className="card-gs-title"><h3>卡片 GS <small>{latestMechanics?'試算':'貢獻'}</small></h3><strong>{score===null?'尚未確認':scoreText(score)}</strong>{(score===null||baseId===4988||overflow||baseId===4144&&!raid&&osirisPlusEstimated(plus))&&pending()}</div>
   <div className="card-class-bars" role="group" aria-label="GS 計算類型">
    {classes.map(row=><button key={row.id} type="button" aria-label={row.label.replace('系','')+' GS '+scoreSpeech(row.score)} aria-pressed={row.id===group} onClick={()=>setGsJob(row.job)}>
     <span>{row.label.replace('系','')} GS</span>
     <strong>{scoreText(row.score)}</strong>
     <span className="card-score-track" aria-hidden="true">{row.score!==null&&<span style={{width:(Math.max(0,row.score)/maxClass*100)+'%'}}/>}</span>
    </button>)}
   </div>
   {!group&&<p className="gs-unknown">請重新選擇計算類型。</p>}
   {place>0&&<div className="card-slot-rank"><strong>同部位第 {place}／{peers.length}</strong> <small>（{stageLabel}{rankLabel?'・'+rankLabel:''}）</small>
    <span className="card-rank-track" aria-hidden="true"><i style={{left:(peers.length===1?0:(place-1)/(peers.length-1)*100)+'%'}}/></span>
   </div>}
   {raid?<div className="card-raid-score" role="group" aria-label="副本難度 GS 對照" data-focus-group="raid">
    {versions.filter(v=>v.raidVariant).map(version=><button key={version.id} type="button" className="chip" aria-pressed={version.id===card.id} onClick={()=>pickVersion('raid',version)}>
     <span>{versionLabel(version)}</span><strong>{scoreText(scoreFor(version,rules,lap,plus,gsJob,latestMechanics))}</strong>
    </button>)}
   </div>:null}
   {(card.equipSlot==='weapon'||card.equipSlot==='shield')&&<p className="card-gs-note">卡片本身 GS，未含武器／盾牌加成。</p>}
  </section>
  <h3 className="sheet-section">卡片效果</h3>
  <div className="bonus-list card-effect-chips">{displayCardEffects(card,rules,lap,plus,latestMechanics).map((value,index)=><span key={index} data-tone={/[-−]\s*\d/.test(value)?'negative':/\+\s*\d/.test(value)?'positive':undefined}>{value}</span>)}{(overflow||raid&&plus>0)&&pending()}</div>
  <CardAbilityPanel card={card} lap={lap} baseId={baseId} plus={plus} latestMechanics={latestMechanics}/>
  {chapterSets.filter(set=>set.members.includes(baseId)).map(set=>
   <details key={set.id} className="combat-details">
    <summary>套裝【{set.name}】 · {set.tiers.join('／')}{set.pairs?' 對':' 件'}</summary>
    <ChapterSet set={set} cards={new Map(allCards.map(c=>[c.id,c]))} open={onRelated} current={baseId}/>
   </details>)}
  {sets.length>0&&<section className="card-gs-section">
   <h3>王卡套裝</h3>
   {sets.map(set=><details className="combat-details" key={set.sealed}>
    <summary>{set.name}</summary>
    <p>{(latestMechanics?latestPairEffect(latestMechanics,set.sealed,set.sealed===baseId?latestAbilityRank(card,lap,plus):lap):cardSetEffect(set.sealed,set.sealed===baseId?cardAbilityLevel(raid?7:lap,card.raidDifficulty,plus,raid):lap))??'此等級套裝效果尚未確認'}</p>
    <p className="combat-note">同時裝備兩張卡即生效。搭檔卡不限改造等級。</p>
    <button type="button" className="search-more" onClick={()=>onRelated(set.sealed===baseId?set.partner:set.sealed)}>{allCards.find(c=>c.id===(set.sealed===baseId?set.partner:set.sealed))?.name??'查看搭配卡片'}</button>
   </details>)}
  </section>}
  <h3 className="sheet-section">取得方式</h3>
  {routes}
  <details className="combat-details card-source-notes">
   <summary>卡片價格</summary>
   <CardVersionPrice card={card} rules={rules} lap={lap} plus={plus}/>
  </details>
  {hasUpgradeTable&&<CardUpgradeTable key={card.id} card={card} rules={rules} stages={stages} gsJob={gsJob} plus={plus} levels={upgradeLevels} onLevel={setPlus} pending={pending} latestMechanics={latestMechanics}/>}
  {raid&&raidRank&&<details className="combat-details card-raid-fusion">
   <summary>副本難度升階</summary>
   <RaidDifficultyFusion kind={raidRank}/>
  </details>}
  {(card.equipSlot==='weapon'||card.equipSlot==='shield')&&<details className="combat-details card-source-notes"><summary>武器／盾牌加成說明</summary><p className="card-gs-note">V0.28.0／V0.28.1：{card.equipSlot==='shield'?`鑲在盾牌上（且不是拿雙手武器）時卡片效果 ×${shieldRules.shield.cardMultiplier}（V0.28.1 由 ×${shieldRules.shieldCardMultiplierBefore} 調整），盾牌戰力 ×${shieldRules.shield.gsMultiplier}`:`鑲在單手武器上時卡片效果 ×${shieldRules.oneHandWithShield.cardMultiplier}（拿不拿盾牌都算），拿盾牌時武器戰力另 ×${shieldRules.oneHandWithShield.gsMultiplier}；雙手武器與左手武器（雙刀）不加成`}。上方 GS 是卡片本身的分數，未含這項加成。</p></details>}
  {!latestMechanics&&<CardRankEvidence card={card} rules={rules} stages={stages} lap={lap} plus={plus}/>}
  <details className="combat-details card-source-notes" id={notesId} ref={notes}>
   <summary>{latestMechanics?'數值說明':'資料來源與待確認說明'}</summary>
   <div className="lap-meta">{!latestMechanics&&<>卡片 ID：{!raid&&plus?baseId+(6+plus)*rules.cardStep:cardId(card,rules,lap)} · </>}效果倍率 {mult===null?'待確認':'×'+mult}</div>
  {observedJerry&&latestMechanics&&<p className="card-gs-note">先前遊戲面板曾顯示近戰 127 GS；目前試算數值仍需新版實測核對。</p>}
  {observedJerry&&!latestMechanics&&<section className="card-gs-note" aria-label="Jerry 別西卜版本觀察">
   <p>Jerry 別西卜改⁵（普通副本原 ID 6004145）：12/29 面板回報未合成效果 ×3.5、近戰 127 GS。現有模型重新計算，其餘計算類型及 ＋1～＋5 尚待遊戲核對；合成沿用既有相對倍率，未直接放大 127 GS。</p>
   <details><summary>獨立 HANS 歷史參考（不套用 Jerry）</summary>
    <p>HANS 普通副本舊參考倍率 ×{hansMult}：{cardEffects(card,rules,lap,hansMult).join(' · ')}；目前選擇的 GS 類型 {hansScore===null?'待核':scoreText(hansScore)}。非 Jerry 遊戲面板。</p>
   </details>
  </section>}
   <p>GS 依 HANS 客戶端與已核對的遊戲樣本試算，尚未與遊戲面板逐張比對。</p>
   {card.fieldProvenance.name==='candidate'&&<p>卡名暫依 HANS 的怪物譯名顯示。卡片原圖待核對。</p>}
   {baseId===4988&&<p>闇●神射手的庇護卡片的倍率與 GS 係數尚未證實，上面的 GS 只是試算；玩家截圖的 GS 是近戰職業的顯示值，遠程職業可能不同。取得方式為玩家回報掉在第四章最後一關，尚未經官方或實測確認。</p>}
   {card.id===4144&&<><p>此卡的復活次數隨週目增加；GS 依官方特殊公式，每提升一週目增加基礎 GS 的 30%。</p><p>玩家實測：改⁵＋1 為 240 GS、＋2 為 330 GS（三系相同）。＋3～＋5 依實測每級＋90 GS 推算為 420／510／600（試算），遊戲內數字不同請回報。</p></>}
   {raid&&<p>副本卡片的 GS 為效果換算分數與該卡專屬保底兩者較高值，不受一般週目選擇影響。</p>}
   {raid&&maxPlus>0&&<p>副本卡＋N 的倍率取自公開客戶端的副本合成預設值。普通副本卡的 GS 為試算，目前只和遊戲核對過一例（闇答萊屍卡片・副本＋2，433 GS）。高難度卡能否合成＋N、倍率是否直接相乘，都沒有遊戲內佐證，不顯示 GS。</p>}
   {(overflow||upgradeLevels.some(level=>level>0&&hpPenaltyOverflow(card,cardPlusMultiplier(card,rules,level))))&&<p>負面效果和正面一樣會被放大（遊戲實測：闇●騎士領主 賽依連卡片 改⁵＋1 的最大 HP −34.6%）。放大後最大 HP 減幅超過 100%，遊戲怎麼顯示、怎麼算 GS 沒有實測，這裡的數字與 GS 僅供參考。</p>}
   {maxPlus>0&&<p>哪一級的數字和遊戲對不上、或你有實測？歡迎回報，感謝。</p>}
  </details>
 </article>;
}

function CardUpgradeTable({card,rules,stages,gsJob,plus,levels,onLevel,pending,latestMechanics}:{
 card:Card;rules:LapRules;stages:ReadonlyMap<string,Stage>;gsJob:string;plus:number;levels:number[];onLevel:(plus:number)=>void;pending:()=>ReactNode;latestMechanics?:ReleaseBundle;
}){
 const {prices,setPrice}=useFusionPrices();
 const raid=!!card.raidVariant;
 const raidRank=RAID_GS_RULES[baseCardId(card,rules)]?.rank;
 const tier=raid&&raidRank?raidRank:jerryFusionTier(card,stages);
 const costs=canFuse(card)||!!(raid&&raidRank&&(card.raidDifficulty??0)===0);
 const material=costs?observedCardPrice(cardVersionKey(card,rules.max,0)):undefined;
 const price=prices[card.id]??material?.value??0;
 const cardMaxPlus=plusMax();
 const rows=costs?Array.from({length:Math.max(levels.length,cardMaxPlus+1)},(_,index)=>index):levels;
 return <section className="card-upgrades">
  <h3 className="sheet-section">{raid?'副本合成':'合成'}</h3>
  {costs&&<label className="combat-field">單張{raid?'普通副本':'改⁵'}價格（卡普拉點數）
   <input inputMode="numeric" placeholder={material?String(material.value):"選填"} value={prices[card.id]===undefined?'':String(prices[card.id])} onChange={event=>setPrice(card.id,event.target.value)}/>
  </label>}
  {material&&prices[card.id]===undefined&&<p className="card-upgrade-note">使用物價頁的{raid?'普通副本':'改⁵'}單價估算。</p>}
  <div className="card-upgrade-scroll" role="region" aria-label="各級效果與費用" tabIndex={0}>
   <table className="card-upgrade-table">
    <thead><tr><th>等級</th><th>效果</th><th>GS</th>{costs&&<><th>{raid?'普通副本':'改⁵'} 張數</th><th>手續費</th>{price>0&&<th>總成本</th>}</>}</tr></thead>
    <tbody>{rows.map(level=>{
     const preview=levels.includes(level);
     const mult=preview?displayCardMultiplier(card,rules,rules.max,level,latestMechanics):null;
     const gs=preview?scoreFor(card,rules,rules.max,level,gsJob,latestMechanics):null;
     const cost=costs&&level<=cardMaxPlus?levelCost(level,tier):null;
     const label=level?'＋'+level:raid?'副本':'改⁵';
     return <tr key={level} className={'plus-row'+(plus===level?' is-active':'')}>
      <th scope="row">{preview?<button type="button" className="chip" aria-pressed={plus===level} onClick={()=>onLevel(level)}>{label}</button>:label}</th>
      <td>{mult!==null?displayCardEffects(card,rules,rules.max,level,latestMechanics).join(' · '):'待核（僅材料試算）'}{mult!==null&&(hpPenaltyOverflow(card,mult)||gs===null)&&pending()}</td><td>{scoreText(gs)}{card.id===4144&&preview&&osirisPlusEstimated(level)&&<PendingBadge/>}</td>
      {costs&&<><td>{cost?.cards??'—'}</td><td>{cost?formatFee(cost.fee):'—'}</td>{price>0&&<td>{cost?formatFee(cost.cards*price+cost.fee):'—'}</td>}</>}
     </tr>;
    })}</tbody>
   </table>
  </div>
  {costs&&<p className="card-upgrade-note">{raid?'普通副本':'改⁵'} 張數與手續費依 Jerry {jerryAscensionAnnouncement} 規則累計（不套用 HANS 舊費率）。{raid&&levels.length<6&&' ＋4、＋5 僅材料估算，不提供未核實的效果、GS 或配裝等級。'}<a href="?page=combat&fusion=1#newsys">查看逐階需求</a>。</p>}
 </section>;
}
