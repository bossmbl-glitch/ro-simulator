import latest from './data/hans-v02840.json' with {type:'json'};
import expansion from './data/hans-card-sets.json' with {type:'json'};
import mvpDescriptions from './data/hans-mvp-descriptions.json' with {type:'json'};
import {cardAbilities} from './card-combat-score.ts';
import {OPENING_SKILL,PORING_ABILITY_TEXT} from './v0220.ts';

export const abilityTriggers = {
 move:'移動', hit:'命中', basic:'普攻命中', critical:'暴擊', cast:'施放技能',
 hurt:'受擊', dodge:'閃避', kill:'擊殺', health:'HP 門檻', interval:'定時', revive:'復活', start:'進場',
} as const;
export type AbilityTrigger = keyof typeof abilityTriggers;
export const abilityTags = {lifesteal:'吸血',burn:'燃燒',shield:'護盾',conditional:'條件增傷',openingSkill:'開場技能選擇'} as const;
type AbilityTag = keyof typeof abilityTags;
type Params = Record<string,number>;
type Description = (p:Params,level?:number)=>string;
interface Details {trigger:AbilityTrigger;tags?:AbilityTag[];describe:Description}
const pct = (value:number)=>Number((value*100).toFixed(3))+'%';
const num = (value:number)=>Number(value.toFixed(2));

/** 暴擊系核心卡共用說明（V0.30.1）。打回目標的總量為 solo ×（K − 其他敵人數）÷ K，K 取 soloN 與彈跳數較小者；冷卻中的暴擊只保留 2 秒。 */
const soloText=(p:Params,bounce=Infinity)=>`旁邊沒有其他敵人時，目標自己受到單隻傷害的 ${pct(p.solo)}；其他敵人不到 ${Math.min(p.soloN,bounce)} 隻時，依缺少的比例打回目標。`;
const overflowText=(p:Params)=>`冷卻中的暴擊有 ${pct(p.ov)} 併進下一次（只保留 2 秒）。`;
const CRIT_LIMIT='PVP、公會戰、主戰場暴擊加成減半（不低於原本）；世界王沒有新加成。';

export const cardAbilityDetails:Readonly<Partial<Record<number,Details>>> = {
 [OPENING_SKILL.cardId]:{trigger:'start',tags:['openingSkill'],describe:()=>PORING_ABILITY_TEXT},
 4123:{trigger:'move',tags:['conditional'],describe:p=>`持續移動 ${p.move} 秒可強化下一擊至 ${p.mult} 倍，周圍 ${p.r} 公尺的其他敵人另受該擊 ${pct(p.splash)} 傷害。間隔 ${p.cd} 秒。`},
 4128:{trigger:'hurt',describe:p=>`每 ${p.cd} 秒可免除一次受擊，並向該攻擊者反彈原傷害的 ${p.refl} 倍。`},
 4131:{trigger:'cast',describe:p=>`每累計施法 ${p.n} 次，最後一次保證觸發雙重施法。`},
 4134:{trigger:'basic',tags:['lifesteal'],describe:p=>`吸血增加 ${pct(p.ls)}，每秒上限為最大 HP 的 3%。普攻命中有 ${pct(p.chance)} 機率在 ${p.range} 公尺內放出連鎖蝙蝠，最多擊中 ${p.n} 個目標，各受本次命中 ${pct(p.pct)} 傷害，每個目標回復最大 HP 的 ${pct(p.heal)}。`},
 4137:{trigger:'kill',tags:['conditional'],describe:p=>`擊敗菁英或頭目後 ${p.secs} 秒內，傷害提高 ${pct(p.dmg)}。`},
 4143:{trigger:'health',describe:p=>`自身 HP 低於 ${pct(p.hp)} 時，持續 ${p.secs} 秒減傷 ${pct(p.red)} 並每秒回復最大 HP 的 ${pct(p.heal)}。冷卻 ${p.cd} 秒。`},
 4144:{trigger:'revive',describe:p=>`每局首次復活獲得 ${p.inv} 秒無敵，周圍 ${p.r} 公尺敵人受到平均單次傷害的 ${p.mult} 倍。重複插卡也只觸發一次。`},
 4145:{trigger:'cast',describe:p=>`每隔 ${p.every} 秒可讓下一次施放的技能縮短 ${pct(p.cut)} 冷卻。`},
 4147:{trigger:'critical',describe:p=>`暴擊會波及 ${p.r} 公尺內的其他敵人，追加本次命中 ${pct(p.pct)} ×（1＋暴擊率 × ${pct(p.xK)}）傷害。${soloText(p)}${CRIT_LIMIT}`},
 4168:{trigger:'interval',describe:p=>`每 ${p.every} 秒向附近敵人密集處降下隕石，半徑 ${p.r} 公尺，傷害為平均單次傷害的 ${p.mult} 倍。`},
 4197:{trigger:'hurt',describe:p=>`致命受擊時留下 1 HP，接著無敵 ${p.inv} 秒。冷卻 ${p.cd} 秒。`},
 4238:{trigger:'hit',describe:p=>`對同一敵人累計命中 ${p.n} 次時放出連鎖閃電，最多牽連 ${p.bounce} 個目標，各受本次命中 ${pct(p.pct)} 傷害。`},
 4243:{trigger:'interval',describe:p=>`每 ${p.every} 秒回復最大 HP 的 ${pct(p.heal)}，並向敵人密集處投下炸彈。炸彈半徑 ${p.r} 公尺，傷害為平均單次傷害的 ${p.mult} 倍。`},
 4263:{trigger:'health',tags:['conditional'],describe:p=>`自身每損失 10% HP，傷害增加 ${pct(p.per)}，最多增加 ${pct(p.max)}。`},
 4276:{trigger:'hit',tags:['burn','conditional'],describe:p=>`使燃燒可以暴擊，並對燃燒中的敵人額外造成 ${pct(p.burn)} 傷害。`},
 4318:{trigger:'hit',tags:['conditional'],describe:p=>`命中有 ${pct(p.chance)} 機率令非頭目冰凍 ${p.secs} 秒。對冰凍目標傷害變為 ${p.mult} 倍，擊殺時波及 ${p.r} 公尺，傷害為平均單次傷害的 ${p.shatter} 倍。`},
 4330:{trigger:'hit',describe:p=>`範圍技能可對命中目標附加 3 秒持續傷害，總額按該擊的 ${pct(p.pct)} 計算。同一目標間隔 ${p.cd} 秒。`},
 4372:{trigger:'health',tags:['shield'],describe:p=>`低於 ${pct(p.hp)} HP 時取得持續 ${p.secs} 秒的護盾，吸收量為最大 HP 的 ${pct(p.shield)}，並對 ${p.r} 公尺內敵人造成平均單次傷害的 ${p.mult} 倍。冷卻 ${p.cd} 秒。`},
 4386:{trigger:'hurt',describe:p=>`每承受 ${p.n} 次命中，對 ${p.r} 公尺內敵人回敬平均單次傷害的 ${p.mult} 倍。`},
 4399:{trigger:'kill',tags:['conditional'],describe:p=>`命中的敵人留下亡魂印記 ${p.secs} 秒；帶印記的敵人死亡時，亡魂彈向附近 ${p.bounce} 隻敵人，各造成平均單次傷害 ${p.mult} 倍，並留下印記（被亡魂擊倒的會再擴散，最多連鎖 ${p.gen} 代）。`},
 4407:{trigger:'kill',tags:['conditional'],describe:p=>`累計擊倒 ${p.kills} 個敵人時觸發落槍，對 ${p.r} 公尺內造成平均單次傷害的 ${p.mult} 倍，並提高自身傷害 ${pct(p.dmg)}，持續 ${p.secs} 秒。`},
 4419:{trigger:'interval',tags:['shield'],describe:p=>`每 ${p.every} 秒取得最大 HP ${pct(p.shield)} 的護盾。護盾破裂時，對 ${p.r} 公尺內敵人造成平均單次傷害的 ${p.mult} 倍。`},
 4430:{trigger:'critical',tags:['burn'],describe:p=>`暴擊給目標附加 3 秒燃燒，總額按本次命中 ${pct(p.pct)} ×（1＋暴擊率 × ${pct(p.xK)}）計算。${CRIT_LIMIT}`},
 4441:{trigger:'health',tags:['conditional'],describe:p=>`自身 HP 低於 40% 時提高傷害 ${pct(p.low)}。`},
 4456:{trigger:'health',tags:['conditional'],describe:p=>`自身 HP 高於 ${pct(p.hp)} 時減傷 ${pct(p.red)}，並提高輸出 ${pct(p.dmg)}。`},
 4485:{trigger:'interval',tags:['conditional'],describe:p=>`每 ${p.every} 秒標記附近的頭目或菁英 ${p.secs} 秒，對標記目標提高傷害 ${pct(p.dmg)}。暴擊標記目標時擴散到至多 ${p.bounce} 個其他目標，各受該擊 ${pct(p.pct)} ×（1＋暴擊率 × ${pct(p.xK)}）傷害，間隔 ${p.cd} 秒。${overflowText(p)}${soloText(p,p.bounce)}${CRIT_LIMIT}`},
 4487:{trigger:'critical',tags:['burn'],describe:p=>`範圍技能暴擊可對 ${p.r} 公尺內敵人追加火柱傷害 ${pct(p.pct)}，並附加 ${pct(p.burn)} 燃燒，均以本次命中為基準，再 ×（1＋暴擊率 × ${pct(p.xK)}）。間隔 ${p.cd} 秒。${overflowText(p)}${CRIT_LIMIT}`},
 4488:{trigger:'interval',describe:p=>`每 ${p.every} 秒召喚 1 個冥界亡魂環繞在身邊（最多 ${p.max} 個）；每個亡魂每 ${p.rate} 秒攻擊 ${p.range} 公尺內最近的敵人（優先打不同隻），造成平均單次傷害 ${pct(p.pct)}。`},
 4490:{trigger:'dodge',tags:['conditional'],describe:p=>`閃避成功後提高傷害 ${pct(p.dmg)}，持續 ${p.secs} 秒。接下來 ${p.shots} 次命中會釋放狐火，最多彈跳到 ${p.bounce} 個目標，各受該擊 ${pct(p.pct)} 傷害。冷卻 ${p.cd} 秒。`},
 4525:{trigger:'hurt',describe:p=>`受到命中時有 ${pct(p.chance)} 機率暈眩周圍 ${p.r} 公尺內的非頭目 ${p.secs} 秒。冷卻 ${p.cd} 秒。`},
 4534:{trigger:'hurt',describe:p=>`受擊時有 ${pct(p.chance)} 機率反擊周圍 ${p.r} 公尺，傷害為平均單次傷害的 ${p.mult} 倍，非頭目另暈眩 ${p.stun} 秒。`},
 4601:{trigger:'hit',tags:['conditional'],describe:p=>`命中頭目或不死系會標記目標 ${p.secs} 秒，對該目標的傷害每層提高 ${pct(p.per)}，最多 ${p.max} 層。`},
 4357:{trigger:'hit',tags:['conditional'],describe:p=>`斬殺：命中生命低於或等於 ${pct(p.hp)} 的非頭目即可擊倒。每次斬殺獲得嗜血，菁英給 ${p.elite} 層；每層傷害 +${pct(p.per)}，上限 ${p.stacks} 層，${p.secs} 秒未斬殺則消失。`},
 4359:{trigger:'interval',describe:p=>`幻影分身：每 ${p.every} 秒召喚分身，持續 ${p.secs} 秒；每次命中額外對同一敵人造成該次傷害的 ${pct(p.pct)}。`},
 4363:{trigger:'hurt',describe:p=>`聖母之祈：受傷後 ${p.secs} 秒減傷 ${pct(p.red)}，每秒回復最大 HP 的 ${pct(p.heal)}。冷卻 ${p.cd} 秒。`},
 4365:{trigger:'cast',tags:['conditional'],describe:p=>`魔力過載：每施放技能累積一層魔力，${p.secs} 秒未施法則消失，每層傷害 +${pct(p.per)}。達 ${p.stacks} 層時清空，對 ${p.r} 公尺內敵人造成平均單次傷害 ${p.mult} 倍。`},
 4367:{trigger:'hit',tags:['conditional'],describe:p=>`鷹眼：距離超過 1 公尺後，每公尺增傷 ${pct(p.per)}，上限 ${pct(p.max)}。每命中 ${p.n} 次，獵鷹攻擊 ${p.range} 公尺內 HP 最高的敵人，造成平均單次傷害 ${p.mult} 倍，間隔至少 ${p.cd} 秒。`},
 4374:{trigger:'interval',describe:p=>`能量線：每 ${p.every} 秒連結 ${p.range} 公尺內最多 ${p.n} 隻敵人，頭目及菁英優先，持續 ${p.secs} 秒；命中一隻時其他連結敵人受到該擊 ${pct(p.pct)} 傷害，間隔 ${p.cd} 秒。`},
 4403:{trigger:'kill',describe:p=>`超頻：擊殺敵人減少所有技能的剩餘冷卻 ${p.per} 秒（每秒最多 ${p.max} 秒）；擊殺菁英或頭目則減少 ${p.big} 秒。`},
 4980:{trigger:'basic',describe:p=>`普攻命中有 ${pct(p.chance)} 機率額外施放一個隨機已學技能，傷害為原本的 ${pct(p.mult)}。間隔 ${p.cd} 秒。`},
 4983:{trigger:'dodge',describe:p=>`成功閃避時回復最大 HP 的 ${pct(p.heal)}。間隔 ${p.cd} 秒。`},
 4985:{trigger:'health',tags:['conditional'],describe:p=>`目標 HP 低於 ${pct(p.hp)} 時，對頭目傷害為 ${p.boss} 倍，對其他目標為 ${p.mult} 倍。`},
 4988:{trigger:'start',describe:p=>`每場開始後的前 ${p.secs} 秒無敵（多張不疊加；PVP、公會戰、主戰場、世界王不生效）；尋寶率 +3%，卡片間不疊加，只算最高的一張。`},
 4992:{trigger:'hit',tags:['conditional'],describe:p=>`長夜狼嚎：每次命中在敵人身上疊 1 層霜咬（持續 ${p.secs} 秒，最多 ${p.stacks} 層），每層對該目標傷害 +${pct(p.per)}。疊滿時觸發狼嚎，對 ${p.r} 公尺內其他敵人造成該擊 ${pct(p.pct)} 傷害並各附加 1 層霜咬，原目標歸零（同一目標間隔 ${p.cd} 秒）。`},
 4993:{trigger:'interval',tags:['conditional'],describe:p=>`冬至・晝長：每經過 ${p.every} 秒傷害 +${pct(p.per)}（上限 ${pct(p.max)}；PVP、公會戰、主戰場、世界王上限減半）。暴擊打出冰暴，對 ${p.r} 公尺內其他敵人造成該擊 ${pct(p.pct)} ×（1＋暴擊率 × ${pct(p.xK)}）傷害，間隔 ${p.cd} 秒；開場強度 ${pct(p.f0)}，晝長 ${p.rampN} 層以上為 100%。${overflowText(p)}${soloText(p)}PVP、公會戰、主戰場的冰暴加成減半（不低於原本）；世界王沒有加成，晝長滿了才有冰暴。`},
 4994:{trigger:'kill',tags:['conditional'],describe:p=>`爆竹驅年：擊倒敵人有 ${pct(p.chance)} 機率點燃爆竹，對 ${p.r} 公尺內造成平均單次傷害 ${num(p.mult)} 倍；擊倒菁英或頭目必放大爆竹，對 ${p.bigR} 公尺內造成平均單次傷害 ${num(p.big)} 倍並於之後 ${p.secs} 秒傷害 +${pct(p.dmg)}（爆竹炸死不再點燃；PVP、公會戰、主戰場、世界王大爆竹倍數減半）。`},
 4995:{trigger:'interval',tags:['conditional'],describe:p=>`賀歲紅包：每 ${p.every} 秒隨機獲得一種效果：${p.secs} 秒內傷害 +${pct(p.dmg)}、回復最大 HP ${pct(p.heal)}，或下一次主攻擊傷害 ×${num(p.crit)}（PVP、公會戰、主戰場、世界王此下一次主攻擊的加成部分減半，改為 1＋(倍數−1)÷2）。`},
 4121:{trigger:'hit',describe:p=>`鑽地突刺：每命中 ${p.n} 次，朝目標放出一條長 ${p.len} 公尺的直線突刺，穿透整排敵人，每隻受到該次傷害 ${num(p.mult)} 倍的傷害（每 ${p.cd} 秒最多一次）。`},
 4146:{trigger:'kill',describe:p=>`蟻群：擊殺敵人時 ${pct(p.chance)} 機率放出兵蟻（每 ${p.cd} 秒最多一次），從最近的敵人開始彈跳咬 ${p.bounce} 隻，每隻受到平均單次傷害 ${num(p.mult)} 倍的傷害。`},
 4148:{trigger:'hit',describe:p=>`法老詛咒：命中時在敵人身上疊 1 層詛咒（${p.secs} 秒沒再疊就消失）；疊滿 ${p.stacks} 層時引爆，對牠和 ${p.r} 公尺內的敵人造成該次傷害 ${num(p.mult)} 倍的傷害。`},
 4236:{trigger:'interval',describe:p=>`太陽審判：每 ${p.every} 秒在 ${p.range} 公尺內敵人最密集的地方落下光柱，對 ${p.r} 公尺內的敵人造成平均單次傷害 ${num(p.mult)} 倍的傷害。`},
 4989:{trigger:'health',tags:['conditional'],describe:p=>`魔王之血：HP 低於 ${pct(p.hp)} 時傷害 +${pct(p.dmg)}，命中時回復 ${pct(p.heal)} 最大 HP（每 ${p.cd} 秒最多一次）。`},
 4990:{trigger:'hurt',describe:p=>`化身：受到傷害或閃避時得到 1 層化身（每 ${p.gap} 秒最多 1 層）；疊滿 ${p.stacks} 層時放出暗影彈，從最近的敵人開始連鎖彈射 ${p.bounce} 隻，每隻受到平均單次傷害 ${num(p.mult)} 倍的傷害。`},
 4991:{trigger:'basic',describe:p=>`魔王降臨：普攻命中時 ${pct(p.chance)} 機率（每 ${p.cd} 秒最多一次）隨機施放一個技能（${num(p.cast)} 倍威力），並連鎖彈射 ${p.bounce} 隻敵人，每隻受到該次傷害 ${num(p.mult)} 倍的傷害。`},
 4376:{trigger:'kill',tags:['conditional'],describe:p=>`豐收供品：擊倒菁英或頭目時掉下供品（${p.life} 秒內撿起），撿到後 ${p.secs} 秒傷害 +${pct(p.dmg)}（最多 ${p.stacks} 層；PVP、公會戰、主戰場、世界王減半）。`},
 4462:{trigger:'hit',describe:p=>`冰原踐踏：每 ${p.n} 次主攻擊命中踩地，${p.r} 公尺內敵人受到平均單次傷害 ${num(p.mult)} 倍（再乘 1＋最大 HP 加成 × ${num(p.hpMul)}），非頭目移速減半 ${p.secs} 秒（PVP、公會戰、主戰場、世界王傷害減半）。`},
 4996:{trigger:'hurt',tags:['conditional'],describe:p=>`不死之心：HP 高於 1 時受到致命傷害會保留 1 HP，放出冰霜新星，${p.r} 公尺內受到平均單次傷害 ${num(p.mult)} 倍，非頭目凍結 ${p.secs} 秒（冷卻 ${p.cd} 秒；PVP、公會戰、主戰場、世界王傷害減半）。`},
 4997:{trigger:'critical',describe:p=>`火山爆竹：暴擊時點燃爆竹，彈跳到 ${p.range} 公尺內 ${p.bounce} 隻敵人，每隻受到該次傷害 ${num(p.mult)} 倍 ×（1＋暴擊率 × ${pct(p.xK)}）。${overflowText(p)}${soloText(p,p.bounce)}彈跳與單獨打回目標各自間隔 ${p.cd} 秒。PVP、公會戰、主戰場、世界王爆竹傷害減半；世界王沒有暴擊加成、併發與打回目標。`},
};
export const chapterSets=expansion.sets;
export const HERO_BASE_CARD:Readonly<Record<number,number>>=expansion.hero;
const triggers:Record<number,AbilityTrigger>={
 4242:'hurt',4342:'hurt',4352:'hit',4354:'dodge',4392:'interval',4669:'kill',
 4672:'dodge',4673:'hurt',4674:'hit',4675:'hit',4676:'hurt',4677:'interval',4678:'hit',4679:'hit',
 4681:'kill',4682:'hurt',4683:'hurt',4684:'kill',4685:'kill',4686:'kill',4687:'move',4688:'hit',
 4689:'interval',4690:'hurt',4691:'interval',4692:'hurt',
};
const detailsById=cardAbilityDetails as Record<number,Details>;
for(const [key,lines] of Object.entries(expansion.special)){
 const id=Number(key);
 detailsById[id]={trigger:triggers[HERO_BASE_CARD[id]??id],describe:(_,level=1)=>lines[level-1]};
}
/** 無際篇章特殊能力卡：文字取自 HANS 卡片敘述（依等級），這裡只標示觸發條件與分類。 */
const boundlessAbilities:Record<number,{trigger:AbilityTrigger;tags?:AbilityTag[]}>={
 4305:{trigger:'hit'},4457:{trigger:'hurt'},4458:{trigger:'hit'},4472:{trigger:'hit'},4508:{trigger:'interval'},
 4509:{trigger:'dodge'},4510:{trigger:'dodge'},4516:{trigger:'dodge'},4526:{trigger:'hit'},4529:{trigger:'hit'},
 4582:{trigger:'hit'},4590:{trigger:'hit',tags:['conditional']},4591:{trigger:'interval'},4592:{trigger:'hit'},4607:{trigger:'kill'},
 4638:{trigger:'cast'},4698:{trigger:'hit'},27025:{trigger:'kill'},27125:{trigger:'hurt'},27209:{trigger:'hit'},
 27224:{trigger:'hurt',tags:['shield']},27225:{trigger:'interval'},27298:{trigger:'hit'},27304:{trigger:'hit'},27306:{trigger:'interval'},
 27308:{trigger:'hurt'},27310:{trigger:'interval'},27328:{trigger:'interval',tags:['conditional']},27329:{trigger:'interval'},27360:{trigger:'hit'},
 300009:{trigger:'cast'},300019:{trigger:'interval'},300145:{trigger:'interval'},300148:{trigger:'hit'},300195:{trigger:'interval'},
 300199:{trigger:'interval',tags:['conditional']},300244:{trigger:'move'},300249:{trigger:'hurt'},300272:{trigger:'hit'},
};
const descriptionLines=mvpDescriptions.descriptions as Record<string,string[]|undefined>;
for(const [key,meta] of Object.entries(boundlessAbilities)){
 const id=Number(key),lines=descriptionLines[key];
 if(!lines?.length||detailsById[id])continue;
 detailsById[id]={...meta,describe:(_,level=1)=>lines[Math.min(Math.max(level,1),lines.length)-1]};
}
for(const [hero,base] of Object.entries(HERO_BASE_CARD))detailsById[Number(hero)]??=detailsById[base];
export const cardSets = [
 {sealed:4490,partner:4263,name:'九尾',effect:(p:Params)=>`狐火彈跳 ${p.setBounce} 個目標，閃避後傷害加成提高至 ${pct(p.setDmg)}。`},
 {sealed:4485,partner:4407,name:'夢魘',effect:(p:Params)=>`夢魘標記延長到 ${p.setSecs} 秒，對標記目標傷害加成提高至 ${pct(p.setDmg)}。`},
 {sealed:4487,partner:4430,name:'焰王',effect:(p:Params)=>`火柱傷害提高至 ${pct(p.setPct)}，伊夫利特卡的燃燒基準改為該次暴擊傷害的 ${pct(p.setSoul)}（同樣再乘暴擊加成）。`},
 {sealed:4367,partner:4365,name:'魔弓',effect:(p:Params)=>`距離增傷上限 ${pct(p.setMax)}；每命中 ${p.setN} 次放出獵鷹，獵鷹命中累積 1 層魔力過載。`},
 {sealed:4488,partner:4399,name:'冥府之主',effect:(p:Params)=>`亡魂最多 ${p.setMax} 個，亡魂的攻擊會留下亡魂印記，帶印記的敵人死亡時再召喚 1 個亡魂。`},
 {sealed:4993,partner:4992,name:'冬至長夜',effect:(p:Params)=>`每 ${p.every} 秒傷害 +${pct(p.setPer)}、上限 ${pct(p.setMax)}（PVP、公會戰、主戰場、世界王上限減半）；冬至・卡崙的狼嚎範圍擴大至 ${p.setR} 公尺。`},
 {sealed:4995,partner:4994,name:'龍蛇賀歲',effect:(p:Params)=>`紅包間隔縮短至每 ${p.setEvery} 秒 1 個；新年・豬婆龍爆竹觸發率 +${pct(p.setChance)}（合計上限 75%）。`},
 {sealed:4991,partner:4989,name:'魔王之軀',effect:(p:Params)=>`魔王之血發動中（HP 低於門檻）時，觸發機率為 ${pct(p.setChance)}、連鎖彈射 ${p.setBounce} 隻。`},
 {sealed:4996,partner:4462,name:'長夜寒冬',effect:(p:Params)=>`冰原踐踏範圍 +${p.setR} 公尺，冰霜新星再連鎖 ${p.setChain} 隻（每隻 ${num(p.setMult)} 倍）。`},
 {sealed:4997,partner:4376,name:'新春賀歲',effect:(p:Params)=>`豐收供品必定是「大吉」（加成 ×${p.setX}）。`},
] as const;
export function cardAbilityText(id:number,level:number){
 if(id===OPENING_SKILL.cardId)return cardAbilityDetails[id]?.describe({});
 const ability=cardAbilities[id];
 const details=cardAbilityDetails[id];
 const params=ability?.levels[level-1];
 if(!params||!details)return undefined;
 const text=details.describe(params,level);
 const link=(latest.links as Record<number,string>)[id];
 const extra:string[]=[];
 if(link&&!text.includes(link))extra.push(link,'PVP／公會戰／主戰場：聯動效果減半');
 if(id===4354||id===4641)extra.push('複製傷害上限 '+pct(latest.lkCap));
 const merc=(latest.mercCardNotes as Record<number,string>)[id];
 if(merc&&!text.includes(merc))extra.push(merc);
 return extra.length?text.replace(/。?$/,'。')+extra.join('。')+'。':text;
}
export function cardSetEffect(sealed:number,level:number){
 const params=cardAbilities[sealed]?.levels[level-1];
 return params&&cardSets.find(set=>set.sealed===sealed)?.effect(params);
}
/** 一張卡（傳原卡 ID，即 id % 1000000）屬於哪些卡片套裝：多卡套裝 S1～S17 與王卡雙卡套裝。英雄卡依資料列出的成員判斷，不自行換算原卡。 */
export type CardSetRef={kind:'group';id:string;name:string}|{kind:'pair';id:string;name:string};
export function cardSetsOf(baseId:number):CardSetRef[]{
 return [
  ...chapterSets.filter(set=>set.members.includes(baseId)).map(set=>({kind:'group' as const,id:set.id,name:set.name})),
  ...cardSets.filter(set=>set.sealed===baseId||set.partner===baseId).map(set=>({kind:'pair' as const,id:'K'+set.sealed,name:set.name})),
 ];
}
/** 多卡套裝的說明拆成效果與「主戰場、世界王、PVP」限制兩段；資料沒寫限制時 limit 為 null。 */
export function splitSetText(text:string):{effect:string;limit:string|null}{
 const body=text.replace(/^套裝【[^】]+】（[^）]+）：/,'');
 const at=body.indexOf('主戰場、世界王、PVP：');
 return at<0?{effect:body,limit:null}:{effect:body.slice(0,at).trim(),limit:body.slice(at+'主戰場、世界王、PVP：'.length).trim()};
}
/** 「3 件：…；6 件：…」拆成每個門檻一行；門檻後可帶附註，如「7 件（要有蟻后卡）：」。S4 第一段「每湊齊一對」即第 1 對。 */
export const setTierLines=(effect:string)=>effect.split(/；(?=\d+ (?:件|對)[（：])/).map(line=>line.trim()).filter(Boolean);
/** 多卡套裝的補充說明：必要卡片（need）與變異版合計（alias）。nameOf 取卡名。 */
export function chapterSetNotes(set:typeof chapterSets[number],nameOf:(id:number)=>string):string[]{
 const unit=set.pairs?'對':'件';
 const need='need' in set&&set.need?Object.entries(set.need as Record<string,number>):[];
 return [...need.map(([count,id])=>`${count} ${unit}效果需包含「${nameOf(id)}」。`),...('alias' in set&&set.alias?['變異版與同職業原卡合計一件。']:[])];
}
