import {HERO_BASE_CARD} from './card-abilities.ts';

/** Display-only source notes. Never infer current game behavior from a wiki
 * description, alter simulation input, or promote a historical rule. */
export function dummyModelEvidence(cardIds:readonly number[]):string[]{
 const ids=new Set(cardIds.map(id=>HERO_BASE_CARD[id]??id));
 const notes:string[]=[];
 if(ids.has(4678))notes.push('傘蜥王卡片・伏擊（4678）：歷史圖鑑 0.28.40 描述為連續 2.5 秒未受到傷害，並非要求站立不動。模型以距前次伏擊及受擊的時間試算；開場、零傷害、護盾及移動的實際判定仍待核。這是卡片來源，不是盜賊同名天賦；該天賦的獨立觸發與傷害尚未驗證。');
 if(ids.has(4430)||ids.has(4487)||ids.has(4276))notes.push('燃燒：圖鑑描述伊夫利特（4430）暴擊附加 3 秒燃燒；焰王套裝主卡為地獄火柱（4487）、搭檔為伊夫利特；4276 描述燃燒可暴擊。不同來源、重複暴擊刷新、套裝及暴擊交互均未取得同版實戰證據。');
 return notes;
}
