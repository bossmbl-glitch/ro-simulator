import {advancedSignatureReference} from './advanced-signature-reference';
import {hansSignatureOverlapReference} from './hans-signature-overlap-reference';
export function AdvancedSignatureReference({job,skill,selected=false,onSelected}:{job:string;skill:string;selected?:boolean;onSelected?:(value:boolean)=>void}){
 const reference=advancedSignatureReference(job,skill,'expedition');
 const overlap=hansSignatureOverlapReference({job,skill,mode:'expedition',target:'normal',selected});
 const raid=hansSignatureOverlapReference({job,skill,mode:'raid',target:'boss',selected});
 return <div className="dummy-box dummy-signature-reference" aria-label="進階三轉參考係數">
  {reference?<><strong>{import.meta.env.VITE_JERRY_PRIVATE_SITE==='1'?'進階三轉 · ':'HANS 先行版 · '}{reference.optionName}</strong>
   <p>一般遠征 ×{reference.expedition}　團本 ×{reference.raid}</p>
   {onSelected&&overlap&&<label className="dummy-check"><input type="checkbox" checked={selected} onChange={e=>onSelected(e.target.checked)}/>在本次 HANS 先行單擊試算中選擇此招牌</label>}
   {overlap&&<p>遠征原係數 ×{overlap.baselineFactor} → ×{overlap.factor.toFixed(4)}；{raid&&'團本首領 ×'+raid.factor.toFixed(4)+'。'}重疊增幅取較高值。</p>}
   <small>{import.meta.env.VITE_JERRY_PRIVATE_SITE==='1'?'技能係數僅供參考，尚未計入戰報。':'來源 V0.37.0。已驗證的重疊只影響相符的 HANS 先行單擊估算，不套入 Jerry 或完整戰報。'}</small>
  </>:<p>此職業的這招技能尚未登錄進階三轉係數。</p>}
 </div>;
}
