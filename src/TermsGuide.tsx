// Plain-language notes on stats players asked about. Every line follows the V0.19.1 client code
// (static reading, not in-game testing); add a term only after finding where the game uses it.
const terms:[string,string][]=[
 ['穿透率','只影響射出去的投射物技能。投射物打中敵人後，有機率穿過去繼續打下一個；成功就再判定一次，失敗就停。單次機率最高算 75%，這樣的額外穿透最多 8 次。本身就會穿透的技能另有保證穿透，實際個數以遊戲內為準；原本就能無限貫穿的技能不受影響。'],
 ['投射物飛行速度','投射物飛得更快。'],
 ['範圍、近戰距離、移動速度','加成越高，每多一點的實際效果越少。例如面板加成合計 +80%，實際約 +57%。'],
 ['對頭目與菁英怪傷害','打頭目或菁英怪時提高傷害。'],
 ['對頭目與不死系傷害','打頭目或不死系怪物時提高傷害。和上一項是分開的兩種加成，打頭目時兩種都算。'],
 ['低 HP 時傷害','自己的 HP 低於最大值 40%時提高傷害。劍士的「狂暴」天賦會讓你永遠算低 HP。'],
 ['持續傷害','提高燃燒、流血、中毒這類每秒扣血的傷害。'],
 ['暗之障壁（技能）','附近有敵人時才會施放，周圍沒有敵人時角色不會放。護盾擋下 3 次攻擊（天賦可增加次數），基本冷卻 18 秒。沒施放時，靠「施放時觸發」的加成也不會啟動。'],
];

export function TermsGuide(){
 return <div className="combat-guide">
  <h2>詞條說明</h2>
  <p className="combat-lead">常見詞條與技能在戰鬥裡實際做什麼。依 V0.19.1 遊戲程式整理，未逐項實測。</p>
  <dl className="combat-defenses">{terms.map(([name,text])=><div key={name}><dt>{name}</dt><dd>{text}</dd></div>)}</dl>
  <p className="combat-note">急速、施法急速、範圍的換算請看<a href="?page=combat#timing">急速與冷卻</a>、<a href="?page=combat#cast">施法急速</a>、<a href="?page=combat#geometry">範圍與距離</a>。</p>
 </div>;
}
