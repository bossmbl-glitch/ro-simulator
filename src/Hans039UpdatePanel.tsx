import {useEffect,useState} from 'react';
import {exactRelease,loadReleaseIndex,loadReleasePack,type GameReleaseSnapshot} from './game-release-data';
import {isHans039Snapshot,makeHans039Preview} from './hans-v0390-preview';
function Special039Ranks({descriptions}:{descriptions:readonly string[]}){
 const [rank,setRank]=useState(0);
 return <section><label>登錄索引<select aria-label="0.39 特效登錄索引" value={rank} onChange={e=>setRank(Number(e.target.value))}>{descriptions.map((_,i)=><option key={i} value={i}>{i+1}</option>)}</select></label><p>{descriptions[rank]}</p><small>索引依公開表順序，不假定遊戲階級；未確認實際觸發。</small></section>
}
const slots:Record<string,string>={shoes:'鞋子',garment:'披肩',weapon:'武器',shield:'盾牌',accessory:'飾品',armor:'護甲',headgear:'頭飾'};
export function Hans039UpdatePanel({snapshot}:{snapshot:GameReleaseSnapshot}){
 const [open,setOpen]=useState(false),[failed,setFailed]=useState(false),[model,setModel]=useState<ReturnType<typeof makeHans039Preview>>(null);
 useEffect(()=>{if(!open)return;let live=true;setFailed(false);setModel(null);
  Promise.all([loadReleasePack(snapshot,'catalog'),loadReleasePack(snapshot,'mechanics')]).then(([c,m])=>{if(!live)return;const r=makeHans039Preview(snapshot,c,m);if(r)setModel(r);else setFailed(true)}).catch(()=>{if(live)setFailed(true)});
  return()=>{live=false}
 },[open,snapshot.commit]);
 return <details className="release-status hans039-update" onToggle={e=>setOpen(e.currentTarget.open)}><summary>0.39 新增卡片與套裝（先行）</summary>
  <p><strong>王域未開放；遠征王印／遠征精英效果暫停。</strong> 公開資料登錄不代表已取得或生效；Jerry 仍凍結在 0.38。</p>
  {open&&(failed?<p role="alert">0.39 公開資料無法核對，不採用其他版本替代。</p>:!model?<p role="status">核對 0.39 獨立資料包…</p>:<section aria-label="0.39 已核對新增資料">
   <p><strong>10 張卡片、2 張新增特效、2 個暫停套裝</strong> · 原裝備、技能、職業與 0.38 對照點不變。</p>
   {(['domain-unopened','raid-unverified'] as const).map(status=><section key={status}><h4>{status==='domain-unopened'?'王域（7 張，未開放）':'遠征副本（3 張，取得待遊戲內確認）'}</h4><ul>{model.cards.filter(c=>c.status===status).map(c=><li key={c.id}><details><summary>{c.name} · {slots[c.slot]??c.slot}</summary>{c.raidName&&<p>副本登錄：{c.raidName}（取得待遊戲內確認）</p>}<ul>{c.bonuses.map(b=><li key={b}>{b}</li>)}</ul><p>{c.registeredEffectLevels?c.registeredEffectLevels+' 階特效登錄（未接入傷害）':'未登錄新的特殊能力階數'}</p>{c.effectDescriptions.length>0&&<Special039Ranks descriptions={c.effectDescriptions}/>}</details></li>)}</ul></section>)}
   <h4>新遠征卡套（效果暫停）</h4>{model.sets.map(s=><details key={s.id}><summary>{s.name} · {s.tiers.join('／')} 件 · 暫停生效</summary><p>{s.members.map(c=>c.name).join('、')}</p><p>公告中尚未生效的規則：{s.announcedRuleText}</p><p>公告後才核驗套裝效果；此處不計任何戰鬥收益。</p></details>)}
   <p>另有 3 個副本卡片登錄與 mini／MVP 分類變更；王域卡仍不能由分類推定為可合成。</p>
   <p><a href={'https://github.com/hans-ro-fanwiki/hans-ro-fanwiki.github.io/commit/'+model.commit} target="_blank" rel="noreferrer">0.39 公開維基來源</a></p>
  </section>)}
 </details>;
}

/** Private current catalog stays mounted and frozen. Only a separate
 * read-only preview is inserted on relevant wiki pages, never role editing. */
export function Hans039LatestPanel(){
 const [snapshot,setSnapshot]=useState<GameReleaseSnapshot|null>(null),[failed,setFailed]=useState(false);
 useEffect(()=>{let active=true;loadReleaseIndex().then(index=>{if(!active)return;const next=exactRelease(index,'0.39.0');if(isHans039Snapshot(next))setSnapshot(next);else setFailed(true)}).catch(()=>{if(active)setFailed(true)});return()=>{active=false}},[]);
 return failed?<p role="alert">HANS 0.39 先行資料無法核對；Jerry 現行資料保持不變。</p>:snapshot?<Hans039UpdatePanel snapshot={snapshot}/>:null;
}
