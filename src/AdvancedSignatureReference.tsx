import {advancedSignatureReference} from './advanced-signature-reference';
export function AdvancedSignatureReference({job,skill}:{job:string;skill:string}){
 const reference=advancedSignatureReference(job,skill,'expedition');
 return <div className="dummy-box dummy-signature-reference" aria-label="進階三轉參考係數">
  {reference?<><strong>HANS 先行版 · {reference.optionName}</strong>
   <p>一般遠征 ×{reference.expedition}　團本 ×{reference.raid}</p>
   <small>來源 V0.37.0。需實際選擇該招牌；Jerry 適用與重疊增幅尚待核對，因此不直接乘入戰報。</small>
  </>:<p>此職業的這招技能尚未登錄進階三轉係數。</p>}
 </div>;
}
