/** UI classification from the documented group-set rules, not a damage
 * calculation. Distinguishes independently emitted damage, modifiers and
 * non-damage effects. It does not add any group effect to the current run. */
export type SetResultScope='event-damage'|'modifier'|'survival'|'utility'|'unknown';
export function groupSetResultScope(id:string,tiers:readonly number[]):SetResultScope{
 switch(id){
  case 'S1':case 'S3':case 'S5':case 'S11':return 'event-damage';
  case 'S6':return tiers.includes(4)?'event-damage':'modifier';
  case 'S7':return tiers.includes(4)?'event-damage':'survival';
  case 'S2':case 'S4':case 'S8':case 'S10':case 'S15':return 'modifier';
  case 'S9':case 'S12':case 'S13':case 'S14':case 'S17':return 'survival';
  case 'S16':return 'utility';
  default:return 'unknown';
 }
}
export const setResultScopeText:Record<Exclude<SetResultScope,'unknown'>,{label:string;detail:string}>={
 'event-damage':{label:'額外傷害',detail:'套裝傷害尚未計入本場，不能顯示為零。'},
 'modifier':{label:'傷害／觸發調整',detail:'影響原有傷害或觸發條件；尚未計入本場，不另外加一筆傷害。'},
 'survival':{label:'生存與防禦',detail:'主要提供防禦、生存或區域效果，不是額外攻擊。'},
 'utility':{label:'鑰匙與外觀',detail:'圖鑑記載鑰匙效果和外觀獎勵；不獨立計為傷害。'},
};
