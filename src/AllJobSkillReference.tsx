import type {SkillCatalog} from './skills';
import {allJobSkillReference} from './all-job-skill-reference';
import {CompactNumber} from './CompactNumber';
export function AllJobSkillReference({catalog,job,skill}:{catalog:SkillCatalog;job:string;skill:string}){
 const ref=allJobSkillReference(catalog,job,skill,1);
 if(!ref)return null;
 return <details className="dummy-detail" data-skill-reference={skill}>
  <summary>技能係數與觸發條件</summary>
  <div className="dummy-box">
   <p>Lv.1 基礎係數：{ref.base===null?'未取得':<CompactNumber value={ref.base}/>}　登錄冷卻：{ref.cooldown===null?'未取得':ref.cooldown+' 秒'}</p>
   {ref.event&&<p>{ref.event}</p>}
   <small>{ref.baseSource??'尚缺基礎係數。'}{ref.eventSource&&' 觸發說明版本 '+ref.eventSource+'。'}{ref.completeModel?' 已有配裝推估。':' 完整傷害公式仍待接入；這些係數不是傷害或 DPS。'}</small>
  </div>
 </details>;
}
