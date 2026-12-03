// Every line follows the V0.19.1 client code (static reading, not in-game testing).
import {attackPower,basicAttackPower} from './damage-formula';

const stats:[string,string][]=[
 ['STR','近戰 ATK +3、遠程 ATK +1'],
 ['DEX','遠程 ATK +3、雙重施放 +0.1%；另影響施法時間'],
 ['INT','MATK +3'],
 ['AGI','急速 +0.67（99 點約讓冷卻縮短 40%）、閃避 +0.2%'],
 ['VIT','最大 HP +2%、每秒回復 +0.1、藥水效果 +2%'],
 ['LUK','暴擊率 +0.3%、閃避 +0.1%、雙重施放 +0.05%'],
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
  <p className="combat-lead">直接攻擊的傷害是下面各段<strong>相乘</strong>。依 V0.19.1 遊戲程式整理，未逐項實測。</p>
  <dl className="combat-defenses">{layers.map(([name,text])=><div key={name}><dt>{name}</dt><dd>{text}</dd></div>)}</dl>
  <p className="combat-note">另有怪物狀態（防禦姿態、標記、冰凍石化等）以及天賦、卡片、裝備的特殊條件倍率，這裡沒有全列。持續傷害分開計算。職業倍率看<a href="?page=balance">職業平衡</a>，受到的傷害看<a href="?page=combat#defense">承傷與減傷</a>。</p>

  <h3>每 1 點素質</h3>
  <dl className="combat-defenses">{stats.map(([name,text])=><div key={name}><dt>{name}</dt><dd>{text}</dd></div>)}</dl>
  <p className="combat-note">自己配點超過 99 的 STR／INT／DEX，對 ATK／MATK 的貢獻減半。ATK 另外包含裝備。</p>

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
