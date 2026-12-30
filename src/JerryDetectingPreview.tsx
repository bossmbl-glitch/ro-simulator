import type {SkillCatalog} from './skills';
import {jerryDetectingReference} from './jerry-current-detecting';

export function JerryDetectingPreview({catalog,job}:{catalog:SkillCatalog;job:string}){
 const ref=jerryDetectingReference(catalog,job);
 if(!ref)return null;
 return <section className="dummy-box" aria-label="獵鷹尋敵輔助效果" data-jerry-detecting>
  <h4>獵鷹尋敵｜輔助標記</h4>
  <p>標記視野內最強的 {ref.targets} 名敵人，持續 {ref.duration} 秒。</p>
  <p className="dummy-metrics">已被標記的敵人　受到傷害 +20%</p>
  <p>冷卻 {ref.cooldown} 秒。這是敵人受到傷害的調整，不是此技能的單次攻擊；不顯示假 DPS。</p>
  <small>JERRY 舊圖鑑 V{ref.sourceVersion} 的明文效果。實際選中目標、標記覆蓋率與其他增傷疊加尚未確認。</small>
 </section>;
}
