// Formulas checked against the V0.19.2 client snapshot.
import {attackPower,basicAttackPower} from './damage-formula';
import v0260 from './data/hans-v0260.json';
const s0260=v0260.stats;

const stats:[string,string][]=[
 ['STR','近戰 ATK +3、遠程 ATK +1'],
 ['DEX','遠程 ATK +3、雙重施放 +0.1%；另影響施法時間'],
 ['INT','MATK +3'],
 ['AGI',`急速 +0.67（99 點約讓冷卻縮短 40%）、閃避 +0.2%；V${v0260.version} 遊戲面板註明${s0260.agiNote}`],
 ['VIT',`最大 HP +2%、每秒回復 +0.1、藥水效果 +2%；V${v0260.version} 起另有傷害 +${s0260.vitDamagePct}%、減傷評分 +${s0260.vitReductionRating}`],
 ['LUK',`暴擊率 +0.3%、閃避 +0.1%、雙重施放 +0.05%；V${v0260.version} 起另有暴擊傷害 +${s0260.lukCritDamage}`],
];

const layers:[string,string][]=[
 ['技能加成','技能基礎傷害 ×（1 + 天賦與技能強化的傷害加成）。部分技能另有遊戲內建的固定修正倍率。'],
 ['威力','由 ATK（遠程用遠程 ATK）或 MATK 換算，見下表。'],
 ['職業倍率','每個職業和部分技能不同，團本另有數值。'],
 ['全域傷害','卡片、裝備等「傷害 +%」，多數先相加。'],
 ['場內等級','每升 1 級傷害 +3%（10 級是 ×1.27）。'],
 ['傷害類增益','傷害、士氣、祝福三種增益各自相乘。'],
 ['條件加成','低 HP、對頭目與不死系、對頭目與菁英怪、站定不動等，各自相乘。'],
 ['暴擊','暴擊時 ×1.6 起，再加暴擊傷害。暴擊率超過 100% 的部分，每 1% 轉成暴擊傷害 +5%（PvP 減半）。'],
 ['浮動','每一下隨機 ×0.9～1.1。'],
];

const samples=[50,100,200,300];
const times=(value:number)=>'×'+value.toFixed(value<10?2:1);

export function DamageGuide(){
 return <div className="combat-guide">
  <h2>傷害公式</h2>
  <p className="combat-lead">直接攻擊的傷害是下面各段<strong>相乘</strong>。依 HANS V0.19.2 客戶端核對。</p>
  <dl className="combat-defenses">{layers.map(([name,text])=><div key={name}><dt>{name}</dt><dd>{text}</dd></div>)}</dl>
  <p className="combat-note">另有怪物狀態（防禦姿態、標記、冰凍石化等）以及天賦、卡片、裝備的特殊條件倍率，這裡沒有全列。持續傷害分開計算。職業倍率看<a href="?page=balance">職業平衡</a>，受到的傷害看<a href="?page=combat#defense">承傷與減傷</a>。</p>

  <details className="combat-details"><summary>目標修正怎麼疊加？</summary>
   <p>同一個詞條對單一目標只判定一次。頭目同時符合「對頭目與不死系」和「對頭目與菁英怪」，這兩個乘區各生效一次。若目標有標記，另乘標記的傷害倍率。</p>
   <p>例如對頭目與不死系 +20%、對頭目與菁英怪 +30%、標記 +10%，三段合計 ×1.20 ×1.30 ×1.10＝×1.716。</p>
  </details>
  <details className="combat-details"><summary>中毒、流血與燃燒怎麼算？</summary>
   <ul>
    <li><strong>中毒</strong>使用技能自己的毒傷基值。每秒傷害＝毒傷基值 × 技能毒傷倍率 × 通用傷害倍率 × 該技能的職業倍率 × 威力 ×（1＋毒傷害加成＋持續傷害加成）。毒傷加速等比例縮短持續時間並提高每秒傷害，縮時上限 50%。每 0.5 秒結算，另套用當下的毒易傷和石化修正。部分毒系神祇另有堆疊。</li>
    <li><strong>流血</strong>以觸發該次命中的實際傷害 × 流血比例 ×（1＋持續傷害加成），各筆攤在 3 秒內，每 0.5 秒結算。</li>
    <li><strong>燃燒</strong>由來源提供本次燃燒量，再乘（1＋持續傷害加成）。重複點燃會把未結算部分加進新一輪燃燒；具有燃燒暴擊能力時，每次結算可獨立暴擊。</li>
   </ul>
  </details>

  <h3>每 1 點素質</h3>
  <dl className="combat-defenses">{stats.map(([name,text])=><div key={name}><dt>{name}</dt><dd>{text}</dd></div>)}</dl>
  <p className="combat-note">自己配點超過 99 的 STR／INT／DEX，對 ATK／MATK 的貢獻減半。ATK 另外包含裝備。</p>
  <p className="combat-note">V0.26.0 新增的 VIT、LUK 效果依公告整理：不算進戰力，對人戰也有效；在傷害公式中屬於哪一段尚未從用戶端核對。同版起，在關卡、節慶、無限之塔、世界王撿到的裝備（副本、對人戰除外），第一條六圍詞綴有一半機率換成職業主屬性（近戰 STR、法系 INT、遠程 DEX）。</p>

  <h3>ATK／MATK 換算威力</h3>
  <p>威力不是直線成長：ATK 越高，每多 1 點的效果越大。</p>
  <ul>
   <li>一轉：1 + 0.045 ×（ATK ÷ 15.46）²</li>
   <li>二轉與三轉：1 + 0.0075 ×（ATK ÷ 15.46）³，且不低於一轉算式的 1.5 倍</li>
  </ul>
  <table className="combat-table damage-table">
   <thead><tr><th>ATK</th><th>一轉技能</th><th>二、三轉技能</th><th>一轉普攻</th><th>二、三轉普攻</th></tr></thead>
   <tbody>{samples.map(atk=><tr key={atk}><th>{atk}</th><td>{times(attackPower(atk,1))}</td><td>{times(attackPower(atk,2))}</td><td>{times(basicAttackPower(atk,1))}</td><td>{times(basicAttackPower(atk,2))}</td></tr>)}</tbody>
  </table>
  <p className="combat-note">普攻吃的威力比技能少（指數 0.5，二轉起 0.65，部分天賦可再提高）；弓和槍的普攻例外，吃完整的技能威力。表中只算 ATK／MATK 換算，天賦等可能再提高。</p>
 </div>;
}
