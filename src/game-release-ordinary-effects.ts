import {compareGameVersions,releaseCardEvidence,type ReleaseBundle} from './game-release-data.ts';
import type {ReleaseEffectMode,ReleaseEffectResult} from './game-release-effect-rules.ts';

const specs={
 4019:{event:'擊殺、機率成功，且冷卻已就緒',damage:'平均單次傷害',targets:'實際被彈跳咬到的敵人數'},
 4023:{event:'定時到點、尚未達召喚上限'},
 4072:{event:'此攻擊者受擊反擊已成立、冷卻已就緒',damage:'已確認的反彈基準傷害',maxHp:true},
 4074:{event:'已確認達命中次數門檻',damage:'平均單次傷害',targets:'實際踩地範圍內敵人數',hpBonus:true},
 4089:{event:'已確認達命中次數門檻、冷卻已就緒',damage:'這次命中的傷害',targets:'實際突刺命中敵人數'},
 4106:{event:'定時到點、落點與命中敵人已確認',damage:'平均單次傷害',targets:'實際光柱命中敵人數'},
 4113:{event:'普攻命中、機率成功，已確認被選取技能與冷卻',damage:'該技能正常施放的傷害'},
 4122:{event:'技能命中，回血冷卻已就緒',hp:true,maxHp:true},
 4124:{event:'同敵人疊滿詛咒層數',damage:'這次命中的傷害',targets:'實際爆炸命中敵人數'},
 4136:{event:'命中，已知斬殺判定當下 HP',targetHp:true,targetKind:true},
 4229:{event:'擊殺，冷卻條件已就緒，該秒無其他一般擊殺減冷卻',targetKind:true},
 4230:{event:'分身存在期間命中敵人',damage:'這次命中的傷害'},
 4299:{event:'能量線已連結，命中其中一隻且冷卻就緒',damage:'這次命中的傷害',targets:'實際連結敵人數（含原命中目標）'},
 4316:{event:'已確認受傷且冷卻就緒',maxHp:true},
 4438:{event:'命中，已知收割判定時目標 HP',damage:'增傷前的傷害',targetHp:true,targetKind:true}
} satisfies Record<number,{event:string;damage?:string;targets?:string;maxHp?:boolean;hpBonus?:boolean;hp?:boolean;targetHp?:boolean;targetKind?:boolean}>;
type OrdinarySpec={event:string;damage?:string;targets?:string;maxHp?:boolean;hpBonus?:boolean;hp?:boolean;targetHp?:boolean;targetKind?:boolean};
export const releaseOrdinaryCardSpec=(id:number):OrdinarySpec|null=>Object.hasOwn(specs,id)?specs[id as keyof typeof specs]:null;
export type OrdinaryEventInput={cardId:number;rankIndex:number;copies:number;mode:ReleaseEffectMode;event:'unspecified'|'confirmed'|'not-triggered';damage?:number;targets?:number;maxHp?:number;hpBonus?:number;hp?:number;targetHp?:number;targetKind?:'normal'|'elite'|'boss'};
type Row=Extract<ReleaseEffectResult,{status:'known'}>['rows'][number];
const valid=(v:unknown):v is number=>typeof v==='number'&&Number.isFinite(v)&&v>=0&&v<=1e12;
const percent=(v:unknown):v is number=>valid(v)&&v<=100;
const pos=(v:unknown):v is number=>valid(v)&&v>0;
const unknown=(reason:string):ReleaseEffectResult=>({status:'unknown',reason});
const pct=(label:string,v:number):Row=>({label,value:v*100,unit:'%'});
const sec=(label:string,value:number):Row=>({label,value,unit:'秒'});
const times=(label:string,value:number):Row=>({label,value,unit:'次'});
const number=(label:string,value:number,unit:Row['unit']):Row=>({label,value,unit});
export function releaseOrdinaryCardExample(version:string,bundle:ReleaseBundle,input:OrdinaryEventInput):ReleaseEffectResult{
 const {cardId,rankIndex,copies,mode,event}=input;
 const spec=releaseOrdinaryCardSpec(cardId);
 if(!spec||compareGameVersions(version,'0.35.0')<0||compareGameVersions(version,'0.38.0')>0)return unknown('此版未核對普通卡獨立效果');
 if(copies!==1)return unknown('多張普通卡計數、冷卻與疊層規則未核對；只試算單張');
 if(mode!=='ordinary'&&!(cardId===4074&&mode==='world-boss'))return unknown('此模式適用方式未核對，不以一般模式代替');
 const e=releaseCardEvidence(bundle,String(cardId));
 if(!Number.isSafeInteger(rankIndex)||rankIndex<1||rankIndex>e.levels.length||!e.special[rankIndex-1])return unknown('此階精確參數未核對');
 const p=e.levels[rankIndex-1];
 if(!p||typeof p!=='object'||Array.isArray(p))return unknown('此階精確參數未核對');
 const q=p as Record<string,unknown>;
 const param=(key:string)=>valid(q[key])?q[key] as number:NaN;
 const known=(rows:Row[],note:string):ReleaseEffectResult=>({status:'known',referenceOnly:true,description:e.special[rankIndex-1],rows,note});
 if(event==='unspecified')return unknown('請先指定該次觸發事件或判定條件，不假設觸發頻率');
 if(event==='not-triggered')return known([], '此明示事件不成立，不發動特效；不代表整場傷害為零。');
 if(event!=='confirmed')return unknown('事件無法核對');
 if(spec.damage&&!valid(input.damage))return unknown('請填入已確認的傷害基準');
 if(spec.targets&&(!Number.isSafeInteger(input.targets)||!pos(input.targets)||input.targets>1000))return unknown('請填入實際命中／連結敵人數');
 if(spec.maxHp&&!pos(input.maxHp))return unknown('請輸入最大 HP');
 if(spec.hpBonus&&!valid(input.hpBonus))return unknown('請輸入最大 HP 加成百分比');
 if(spec.hp&&!percent(input.hp))return unknown('請填入當時 HP 百分比');
 if(spec.targetHp&&!percent(input.targetHp))return unknown('請填入目標判定 HP 百分比');
 if(spec.targetKind&&!['normal','elite','boss'].includes(input.targetKind??''))return unknown('請選普通、菁英或頭目');
 let rows:Row[]=[];let note='依同版卡文與精確階參數算單次明示事件；不推算整場觸發、實戰 DPS 或其他乘區。';
 const damage=input.damage??0,targets=input.targets??1,hp=input.maxHp??0;
 const perTarget=(amount:number,count=targets)=>[number('單一目標特效傷害',amount,'傷害'),number('本次特效傷害合計',amount*count,'傷害')];
 switch(cardId){
  case 4019:
   if(targets>param('bounce'))return unknown('實際命中數超過此階彈跳上限');
   rows=[...perTarget(damage*param('mult')),pct('擊殺觸發機率',param('chance')),sec('冷卻',param('cd'))];break;
  case 4023:rows=[times('本次召喚沙狼',1),times('同時最多沙狼',param('maxN')),sec('召喚間隔',param('every')),sec('咬擊間隔',param('bite'))];note='召喚事件明確；近3秒 DPS 與暴擊率基準未完整核對，因此不估計狼群傷害。';break;
  case 4072:rows=[number('明示反彈基準對應傷害',damage*param('refl'),'傷害'),number('護盾',hp*param('shield'),'HP'),sec('同一攻擊者冷卻',param('cd'))];note='僅使用使用者確認的反彈基準，不假設護盾前後傷害或反射對象；不推算 DPS。';break;
  case 4074:rows=[...perTarget(damage*param('mult')*(1+(input.hpBonus??0)/100*param('hpMul'))*(mode==='world-boss'?.5:1)),times('命中次數門檻',param('n')),sec('非頭目移速減半時間',param('secs'))];break;
  case 4089:rows=[...perTarget(damage*param('mult')),times('命中次數門檻',param('n')),sec('冷卻',param('cd'))];break;
  case 4106:rows=[...perTarget(damage*param('mult')),sec('定時間隔',param('every'))];break;
  case 4113:rows=[number('一次明示技能傷害',damage*param('mult'),'傷害'),pct('普攻觸發機率',param('chance')),sec('冷卻',param('cd'))];note='指定已學技能且機率成功；不猜免費施放權重、連鎖或冷卻消耗。';break;
  case 4122:if(input.hp!>=param('hp')*100)return known([pct('低血傷害額外加成',0)],'低血條件不成立；此條件外回血是否生效尚待核對。');
   rows=[pct('傷害額外加成',param('dmg')),number('單次回血量',hp*param('heal'),'HP'),sec('回血冷卻',param('cd'))];break;
  case 4124:rows=[...perTarget(damage*param('mult')),times('引爆層數門檻',param('stacks')),sec('未續疊消失時間',param('secs'))];break;
  case 4136:{const triggered=input.targetKind!=='boss'&&input.targetHp!<=param('hp')*100;rows=[times('本次斬殺',triggered?1:0),times('本次獲得嗜血層數',triggered?(input.targetKind==='elite'?param('elite'):1):0),pct('每層傷害加成',param('per')),times('嗜血上限',param('stacks')),sec('未斬殺消失時間',param('secs'))];note='HP 是已知斬殺判定當下數值；不把擊倒視作一般傷害或推測判定在命中前後。';break;}
  case 4229:{const big=input.targetKind!=='normal';rows=[sec('本次技能剩餘冷卻縮短',big?param('big'):Math.min(param('per'),param('max'))),...(big?[]:[sec('一般敵人每秒縮短上限',param('max'))])];break;}
  case 4230:rows=[number('分身該次傷害',damage*param('pct'),'傷害'),sec('分身持續時間',param('secs'))];break;
  case 4299:if(targets>param('n'))return unknown('實際連結數超過該階上限');
   rows=[number('每個其他連結敵人傷害',damage*param('pct'),'傷害'),number('其他連結敵人傷害合計',damage*param('pct')*(targets-1),'傷害'),sec('冷卻',param('cd'))];break;
  case 4316:rows=[pct('受到傷害減免',param('red')),number('每秒回復',hp*param('heal'),'HP'),sec('持續時間',param('secs')),sec('冷卻',param('cd'))];break;
  case 4438:{const triggered=input.targetHp!<param('hp')*100;const m=triggered?param(input.targetKind==='boss'?'boss':'mult'):1;rows=[number('此條件下傷害倍率',m,'×'),number('明示單次傷害',damage*m,'傷害')];break;}
 }
 return rows.length&&rows.every(r=>Number.isFinite(r.value)&&r.value>=0)?known(rows,note):unknown('此階必要參數不完整，不填推測值');
}
