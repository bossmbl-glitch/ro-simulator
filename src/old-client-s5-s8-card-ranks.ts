import table from './data/old-client-s5-s8-card-ranks.json' with {type:'json'};
export const OLD_CARD_RANK_SOURCE={version:table.version,sourceSHA:table.sourceSHA,rankOrder:table.rankOrder,serverVerified:false};
type RankRow=Readonly<Record<string,number>>;
const cards=table.cards as Record<string,{offsetUtf16:number;rows:RankRow[]}>;
export function oldS5S8CardRank(cardId:number,index:number,version:string,sourceSHA:string){
 if(version!==OLD_CARD_RANK_SOURCE.version||sourceSHA!==OLD_CARD_RANK_SOURCE.sourceSHA||!Number.isSafeInteger(cardId)||!Number.isInteger(index)||index<0||index>=22||!Object.hasOwn(cards,String(cardId)))return null;
 const card=cards[String(cardId)],row=card.rows[index];if(!row)return null;
 return {cardId,index,source:OLD_CARD_RANK_SOURCE,offsetUtf16:card.offsetUtf16,values:{...row}};
}
type S7ParentInput={version:string;sourceSHA:string;cardId:4352|4679|4242|4462;rankIndex:number;avg:number;maxHpPct:number;armor:number;mode:'ordinary'|'pvp-like';/** explicitly supplied source's aK (S4 scalar), not a re-hit */aK:number;/** null means confirmed no card 4996 */rank4996:number|null};
const fin=(x:unknown):x is number=>typeof x==='number'&&Number.isFinite(x)&&x>=0;
/** Nominal historical amount that native bst receives. Not a hit/contact or current-game formula. */
export function oldS7ParentAmount(i:S7ParentInput){
 if(![4352,4679,4242,4462].includes(i.cardId)||!['ordinary','pvp-like'].includes(i.mode)||![i.avg,i.maxHpPct,i.armor,i.aK].every(fin)||i.aK<=0||i.rank4996!==null&&!Number.isInteger(i.rank4996))return null;
 const row=oldS5S8CardRank(i.cardId,i.rankIndex,i.version,i.sourceSHA)?.values;if(!row)return null;
 let amount:number,radius=row.r;
 if(i.cardId===4242)amount=i.avg*row.mult*(1+i.armor*row.armK);
 else if(i.cardId===4462){
  const modifier=i.rank4996===null?0:oldS5S8CardRank(4996,i.rank4996,i.version,i.sourceSHA)?.values.setR;if(modifier===undefined)return null;
  radius+=modifier;amount=i.avg*row.mult*(1+i.maxHpPct*row.hpMul)*(i.mode==='pvp-like'?.5:1);
 }else amount=i.avg*row.mult*(1+i.maxHpPct*row.hpMul)*i.aK;
 return Number.isFinite(amount)&&Number.isFinite(radius)?{cardId:i.cardId,radius,parentAmount:amount,source:OLD_CARD_RANK_SOURCE}:null;
}
