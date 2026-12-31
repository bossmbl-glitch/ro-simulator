import {CompactNumber} from './CompactNumber';
import type {CardOption} from './card-loadout';
import type {ReleaseBundle} from './game-release-data';
import type {V2Report} from './dummy-v2-scene';
import {latestCompatibleDummyAbility} from './latest-compatible-dummy-ability';
import {latestAbilityDisplay,latestAbilityRank} from './latest-card-ability';
import type {DummySource} from './dummy-v2-engine';
import {sourceNames} from './dummy-v2-labels';

type Props={equipped:readonly CardOption[];cardStep:number;mechanics?:ReleaseBundle;run?:{report:V2Report}};
type Entry={label:string;count:number};
/** Group by actual modeled event source. Never divide a shared effect's
 * damage across cards or reuse another rank's unverified parameters. */
export function EquippedDamageBreakdown({equipped,cardStep,mechanics,run}:Props){
 const modeled=new Map<DummySource,Map<string,Entry>>(),unknown=new Map<string,Entry>(),stats=new Map<string,Entry>();
 function add(group:Map<string,Entry>,card:CardOption){
  const previous=group.get(card.key);group.set(card.key,{label:card.name,count:(previous?.count??0)+1});
 }
 for(const card of equipped){
  const ability=latestCompatibleDummyAbility(card,cardStep,mechanics);
  if(ability){const group=modeled.get(ability.effect)??new Map<string,Entry>();add(group,card);modeled.set(ability.effect,group);continue}
  const rank=latestAbilityRank(card.card,card.lap??6,card.plus);
  const knownSpecial=mechanics&&rank!==null&&rank!==undefined&&latestAbilityDisplay(mechanics,card.card.id%cardStep,rank).status==='known';
  add(card.special.length||knownSpecial?unknown:stats,card);
 }
 const sum=(source:DummySource)=>{
  const ids:DummySource[]=source==='pillar'?['pillar','pillarBurn']:[source];
  return ids.reduce((n,id)=>n+(run?.report[id]?.damage??0),0);
 };
 const entries=(group:Map<string,Entry>)=>[...group.values()].map(c=>c.label+' ×'+c.count).join('、');
 const lines=[...modeled].sort(([a],[b])=>sum(b)-sum(a));
 return <section className="dummy-box" aria-label="已裝備卡片傷害">
  <h4>已裝備卡片傷害（{equipped.length} 張）</h4>
  {!equipped.length?<p>目前配裝沒有卡片。</p>:<>
   {lines.length>0&&<table className="dummy-report dummy-wide-report" aria-label="卡片特效傷害明細"><thead><tr><th>卡片／特效</th><th>全場傷害</th></tr></thead><tbody>
    {lines.map(([source,group])=><tr key={source}><th scope="row">{entries(group)}<small>{sourceNames[source]}</small></th>
     <td>{run?<b data-damage={sum(source)}><CompactNumber value={sum(source)}/></b>:'待試算'}{run&&sum(source)===0&&<small>本場無正傷害</small>}</td></tr>)}
   </tbody></table>}
   {!!unknown.size&&<details open={!lines.length}><summary>未計入的特效（{[...unknown.values()].reduce((n,c)=>n+c.count,0)} 張）</summary><p>同版公式或結算條件待核，不以 0 或其他版本替代。</p><ul>{[...unknown].map(([key,c])=><li key={key}>{c.label} ×{c.count}</li>)}</ul></details>}
   {!!stats.size&&<details><summary>屬性／無獨立特效（{[...stats.values()].reduce((n,c)=>n+c.count,0)} 張）</summary><p>隨配裝屬性影響技能，沒有可單獨歸屬的傷害事件。</p><ul>{[...stats].map(([key,c])=><li key={key}>{c.label} ×{c.count}</li>)}</ul></details>}
   {!!lines.length&&<small>同類效果合計，並非逐張分攤；模型估算，不是實測。</small>}
  </>}
 </section>;
}
