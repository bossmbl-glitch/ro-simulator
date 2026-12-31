import {useMemo} from 'react';
import type {RoleCombatState} from './role-combat-state';
import type {SharedDummyScene} from './dummy-preferences';
import {prepareRoleBattleCandidateInput} from './role-battle-candidate-input';
import {SharedRoleBattlePanel} from './FullRoleBattleReport';

/** Internal development preview only. Upstream role state is the sole role
 * input; no new equipment, stat, skill or saved-preference state here. */
export default function InternalRoleBattleCandidate({role,scene,available}:{role:RoleCombatState|undefined;scene:SharedDummyScene|null;available:boolean}){
 const prepared=useMemo(()=>role&&scene&&available?prepareRoleBattleCandidateInput(role,{
  scene,
  // No additional observed learning records were supplied. The bridge uses
  // the existing verified talent-selected skill linkage, not guessed learning.
  observedLearnedSkillIds:[],
  initialRollingStacks:0,
  crossSkillTieOrder:null,
  advanced:false,
 }):null,[role,available,scene?.mode,scene?.primaryBoss,scene?.targetCount,scene?.targetsHit,scene?.radius,scene?.duration]);
 return <section className="dummy-box" aria-label="全角色戰報（內部候選）">
  <h3>全角色戰報 <small>內部候選</small></h3>
  <p className="loadout-effects">沿用目前角色與戰鬥環境。計入角色已選技能及明確登錄的一轉基礎候選技能；並非實際技能欄紀錄，其他來源不當作零傷害。</p>
  <p className="loadout-effects">歷史技能與目前圖鑑資料尚未完全對版。普通攻擊、暴擊／雙重施放、動態觸發、技能先後與進階效果仍待核對；本次只作普通命中、起始堆疊為 0 的候選試算，非完整實戰 DPS。</p>
  {!available?<p role="status">目前配裝尚無完整可核對資料，暫不計算。</p>:
   !scene?<p role="status">請核對戰鬥環境設定。</p>:
   !role||!role.skills?<p role="status">正在核對角色與已選技能。</p>:
   !prepared?<p role="status">目前角色能力、卡片或技能來源未能核對，暫不計算。</p>:
   !prepared.native.canReplayAsCandidate?<p role="status">目前沒有可核對的技能命中事件。不代表角色實際傷害為零；確認天賦與技能來源後才可試算。</p>:
   <SharedRoleBattlePanel input={prepared.input}/>}
 </section>;
}
