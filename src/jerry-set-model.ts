import {cardSets,chapterSets} from './card-abilities.ts';
import {cardAbilities} from './card-combat-score.ts';
import {cardAbilityLevel,RAID_DIFFICULTIES} from './raid-difficulties.ts';
import {plusLimit,RAID_GS_RULES} from './card-gs-rules.ts';
import {RAID_FUSION_PREVIEW} from './raid-fusion-preview.ts';
import setsSource from './data/hans-card-sets.json' with {type:'json'};
import type {Card} from './types.ts';
import {immutableJson} from './version-core.ts';

/** Pure, opt-in set model. This is the existing documented HANS reference,
 * not a certified Jerry live-game rule version. Never reads/writes a role or inventory. */
export const JERRY_SET_REFERENCE=Object.freeze({
 source:'hans-card-sets.json / card-abilities.ts / hans-card-abilities.json',
 version:setsSource.version,
 confidence:'estimated' as const,
 scope:'Documented set membership and explicitly modeled effects only; Jerry live parity unverified',
});
type GroupDefinition={
 id:string;name:string;members:readonly number[];tiers:readonly number[];text:string;
 alias?:Readonly<Record<string,number>>;need?:Readonly<Record<string,number>>;
 pairs?:readonly (readonly number[])[];pairsAny?:readonly (readonly string[])[];
 byRegion?:Readonly<Record<string,readonly number[]>>;region?:string;
 params?:Readonly<Record<string,unknown>>;
};
const groups=chapterSets as unknown as readonly GroupDefinition[];
export type SetCardInput={
 key:string;card:Pick<Card,'id'|'raidVariant'|'raidDifficulty'>;lap:number|null;plus:number;
};
export type SetCardVersion=Readonly<{
 key:string;cardId:number;baseId:number;lap:number|null;plus:number;level:number;raidDifficulty:number|null;copies:number;
}>;
export type SetMembership=Readonly<{
 setId:string;name:string;kind:'group'|'pair';count:number;unit:'cards'|'pairs';
 exactCards:readonly SetCardVersion[];matchedBaseIds:readonly number[];distinctMembers:readonly number[];
 matchedPairs:readonly (readonly number[])[];regionalPairs:readonly (readonly string[])[];
 activatedTiers:readonly number[];missingRequiredTiers:readonly number[];
}>;

function exactVersion(option:SetCardInput,cardStep:number,maxLap:number):SetCardVersion{
 const {card,plus,lap,key}=option;
 if(!Number.isSafeInteger(card.id)||card.id<=0||!Number.isInteger(plus)||plus<0||plus>5)throw Error('Invalid equipped set card identity');
 const baseId=card.id%cardStep;
 if(baseId<=0)throw Error('Invalid equipped base card identity');
 if(card.raidVariant){
  const difficulty=RAID_DIFFICULTIES.find(row=>row.id===card.raidDifficulty);
  const rank=RAID_GS_RULES[baseId]?.rank;
  if(!difficulty||!rank||difficulty.idOffset*cardStep+baseId!==card.id||lap!==null||difficulty.id!==0&&plus!==0||
   plus>RAID_FUSION_PREVIEW[rank].levels.length)
   throw Error('Unrecognized raid set card version');
 }else if(card.id!==baseId||card.raidDifficulty!==undefined||(!plus&&(lap===null||!Number.isInteger(lap)||lap<1||lap>maxLap))||plus>0&&(lap!==null||plus>plusLimit(baseId)))
  throw Error('Unrecognized ordinary set card version');
 const expected=card.id+':'+plus+(lap===null?'':':'+lap);
 if(key!==expected)throw Error('Equipped card key/version mismatch');
 const level=cardAbilityLevel(card.raidVariant?7:lap??maxLap,card.raidDifficulty,plus,!!card.raidVariant);
 return {key,cardId:card.id,baseId,lap,plus,level,raidDifficulty:card.raidVariant?card.raidDifficulty!:null,copies:1};
}
const sortedNumbers=(values:Iterable<number>)=>[...new Set(values)].sort((a,b)=>a-b);
function groupMembership(set:GroupDefinition,cards:readonly SetCardVersion[]):SetMembership{
 const exactCards=cards.filter(card=>set.members.includes(card.baseId));
 const matchedBaseIds=sortedNumbers(exactCards.map(card=>card.baseId));
 // Only the explicit set alias is permitted. Hero/base aliases elsewhere never
 // imply membership (an explicitly registered hero identity is distinct).
 const distinctMembers=sortedNumbers(matchedBaseIds.map(id=>set.alias?.[id]??id));
 const have=new Set(distinctMembers);
 const matchedPairs=(set.pairs??[]).filter(pair=>pair.every(id=>have.has(id)));
 const haveRegion=(region:string)=>set.byRegion?.[region]?.some(id=>have.has(id));
 const regionalPairs=(set.pairsAny??[]).filter(pair=>pair.every(haveRegion));
 const count=set.pairs?matchedPairs.length:distinctMembers.length;
 const reached=set.tiers.filter(tier=>set.pairsAny?regionalPairs.length>0&&count>=tier:count>=tier);
 const missingRequiredTiers=reached.filter(tier=>set.need?.[tier]!==undefined&&!have.has(set.need[tier]));
 return {setId:set.id,name:set.name,kind:'group',count,unit:set.pairs?'pairs':'cards',exactCards,matchedBaseIds,distinctMembers,
  matchedPairs,regionalPairs,activatedTiers:reached.filter(tier=>!missingRequiredTiers.includes(tier)),missingRequiredTiers};
}
/** Accept only exact configured CardOption identities. Multiple copies/versions
 * of the same base card count once, but exact distinct versions are retained
 * for parameter selection. A malformed version fails closed. */
export function resolveJerrySets(equipped:readonly SetCardInput[],cardStep:number,maxLap=6):readonly SetMembership[]{
 if(!Number.isSafeInteger(cardStep)||cardStep<=1||!Number.isInteger(maxLap)||maxLap<=0||maxLap>6)throw Error('Invalid set identity scope');
 const cards=equipped.map(option=>exactVersion(option,cardStep,maxLap));
 const counts=new Map<string,SetCardVersion>();
 for(const card of cards){const prior=counts.get(card.key);counts.set(card.key,prior?{...prior,copies:prior.copies+1}:card);}
 const unique=[...counts.values()].sort((a,b)=>a.baseId-b.baseId||a.key.localeCompare(b.key));
 const pairs=cardSets.map(set=>{
  const exactCards=unique.filter(card=>card.baseId===set.sealed||card.baseId===set.partner);
  const matchedBaseIds=sortedNumbers(exactCards.map(card=>card.baseId));
  const active=matchedBaseIds.includes(set.sealed)&&matchedBaseIds.includes(set.partner);
  return {setId:'K'+set.sealed,name:set.name,kind:'pair' as const,count:matchedBaseIds.length,unit:'cards' as const,
   exactCards,matchedBaseIds,distinctMembers:matchedBaseIds,matchedPairs:active?[[set.sealed,set.partner]]:[],regionalPairs:[],
   activatedTiers:active?[2]:[],missingRequiredTiers:[]};
 });
 return immutableJson([...groups.map(set=>groupMembership(set,unique)),...pairs]);
}

export type SetMode='expedition'|'raid'|'pvp'|'guild-war'|'battlefield'|'world-boss'|'unknown';
export type SetElement='fire'|'water'|'wind'|'earth'|'holy'|'ghost'|'neutral'|'dark'|'poison'|'undead';
export type SetHazard='lava-pool'|'poison-haze'|'relic-judgment'|'time-stop';
export type SetHurtEvent=Readonly<{kind:'hurt';time:number;lastShieldAt?:number|null;incomingDamage?:number;element?:SetElement;hazard?:SetHazard|'none'}>;
export type SetScene=Readonly<{
 mode:SetMode;stageId?:string;chapter?:number;stationarySeconds?:number;
 playerHpFraction?:number;maxHp?:number;inTimeStop?:boolean;event?:SetHurtEvent|{kind:'other';time:number};
}>;
export type IncomingMatch={kind:'any'}|{kind:'elements';elements:readonly string[];excludeHazards?:readonly string[]}|{kind:'hazard';hazard:SetHazard};
export type SetOperation=
 | {kind:'incoming-reduction';fraction:number;match:IncomingMatch}
 | {kind:'shield-grant';fraction:number;amount:number;time:number;cooldownSeconds:number}
 | {kind:'stat-add';stat:'flee'|'maxHpPct';fraction:number}
 | {kind:'hazard-cap';hazard:SetHazard;maxStacks:number}
 | {kind:'hazard-warning';hazard:SetHazard;seconds:number}
 | {kind:'cooldown-duration-multiplier';multiplier:number}
 | {kind:'cooldown-recovery-rate';hazard:SetHazard;multiplier:number}
 | {kind:'key-effect-multiplier';multiplier:number}
 | {kind:'cosmetic-reward';appearanceId:number;title:string}
 | {kind:'card-param-override';target:SetCardVersion;parameter:string;value:number}
 | {kind:'event-rule';trigger:'falcon-hit'|'spirit-hit'|'marked-kill'|'frost-nova'|'offering-pickup';parameters:Readonly<Record<string,string|number|boolean>>};
type Category='static-combat'|'damage-event'|'cooldown'|'shield-survival'|'non-combat'|'mixed';
export type SetEffect=Readonly<{
 setId:string;tier:number|null;category:Category;status:'active'|'inactive'|'unknown'|'rule-only';
 reason:string;operation:SetOperation|null;
}>;
const modeledGroupIds=new Set(['S9','S12','S13','S14','S15','S16','S17']);
// These exact chapter-60 stage identities come from the existing catalog. Do
// not infer region by substring or treat any unrecognized scene as boundless.
const stageRegions:Readonly<Record<string,string>>={
 bd1_ma_fild:'b1_malaya',bd1_ma_buwaya:'b1_malaya',bd1_ma_turtle:'b1_malaya',bd1_ma_hosp:'b1_malaya',bd1_ma_lake:'b1_malaya',
 bd1_lava_f1:'b1_lava',bd1_lava_b:'b1_lava',bd1_marsh_f1:'b1_marsh',bd1_marsh_b:'b1_marsh',
 bd1_relic_f1:'b1_relic',bd1_relic_b:'b1_relic',bd1_phant_f1:'b1_phantom',bd1_phant_b:'b1_phantom',
};
const regionOf=(id:string|undefined)=>id&&Object.hasOwn(stageRegions,id)?stageRegions[id]:undefined;
const finite=(value:unknown):value is number=>typeof value==='number'&&Number.isFinite(value);
const nonnegative=(value:unknown):value is number=>finite(value)&&value>=0;
function checkScene(scene:SetScene){
 if(!['expedition','raid','pvp','guild-war','battlefield','world-boss','unknown'].includes(scene.mode)||
  scene.chapter!==undefined&&(!Number.isSafeInteger(scene.chapter)||scene.chapter<=0)||
  scene.stationarySeconds!==undefined&&!nonnegative(scene.stationarySeconds)||
  scene.maxHp!==undefined&&(!finite(scene.maxHp)||scene.maxHp<=0)||
  scene.playerHpFraction!==undefined&&(!nonnegative(scene.playerHpFraction)||scene.playerHpFraction>1)||
  scene.event&&(!nonnegative(scene.event.time)||scene.event.kind==='hurt'&&(
   scene.event.incomingDamage!==undefined&&!nonnegative(scene.event.incomingDamage)||
   scene.event.lastShieldAt!=null&&(!nonnegative(scene.event.lastShieldAt)||scene.event.lastShieldAt>scene.event.time))))
  throw Error('Invalid explicit set scene');
 if(regionOf(scene.stageId)&&scene.chapter!==undefined&&scene.chapter!==60)throw Error('Conflicting stage chapter');
}
const normalMode=(scene:SetScene)=>scene.mode==='expedition'||scene.mode==='raid';
const restrictedPairMode=(scene:SetScene)=>['pvp','guild-war','battlefield','world-boss'].includes(scene.mode);
function stageCondition(set:GroupDefinition,scene:SetScene):'active'|'inactive'|'unknown'{
 const region=regionOf(scene.stageId);
 if(set.region){
  if(region)return region===set.region?'active':'inactive';
  if(scene.chapter!==undefined&&scene.chapter!==60)return 'inactive';
  return 'unknown';
 }
 if(set.id==='S16'||set.id==='S17'){
  if(region||scene.chapter===60)return 'active';
  return scene.chapter!==undefined?'inactive':'unknown';
 }
 return 'active';
}
const parameter=(params:Readonly<Record<string,unknown>>|undefined,key:string):number=>{
 const value=params?.[key];
 if(!nonnegative(value))throw Error('Missing or invalid documented set parameter: '+key);
 return value;
};
function row(m:SetMembership,tier:number|null,category:Category,status:SetEffect['status'],reason:string,operation:SetOperation|null=null):SetEffect{
 return {setId:m.setId,tier,category,status,reason,operation};
}
const active=(m:SetMembership,tier:number,category:Category,reason:string,op:SetOperation)=>row(m,tier,category,'active',reason,op);
function groupEffects(m:SetMembership,scene:SetScene):SetEffect[]{
 const set=groups.find(s=>s.id===m.setId)!;
 const tiers=m.activatedTiers,has=(n:number)=>tiers.includes(n);
 if(!tiers.length)return [row(m,null,'mixed','inactive','Documented membership threshold not reached')];
 const high=tiers.at(-1)!;
 if(!modeledGroupIds.has(set.id))return [row(m,high,'mixed','unknown','Membership resolved; effect calculation is not implemented in this subbatch')];
 const stage=stageCondition(set,scene);
 if(stage!=='active')return [row(m,high,'mixed',stage,'Exact region/chapter condition not satisfied or unavailable')];
 // The common restriction describes outgoing set damage, control, chance and
 // frequency, not the supplied defensive/non-combat modifiers. Do not invent
 // how these modifiers change in PvP/battlefield/world-boss/guild-war.
 if(!normalMode(scene))return [row(m,high,'mixed','unknown','Restricted/unknown mode; these modifiers lack an explicit applicable mode rule')];
 const p=set.params,num=(key:string)=>parameter(p,key);
 switch(set.id){
  case 'S9': {
   const tier=has(4)?4:2,required=num('still');
   const stationary=scene.stationarySeconds!==undefined&&scene.stationarySeconds>=required;
   const result: SetEffect[]=[stationary?active(m,tier,'shield-survival','Explicit stationary time meets threshold',
    {kind:'incoming-reduction',fraction:num(tier===4?'red4':'red2'),match:{kind:'any'}}):
    row(m,tier,'shield-survival',scene.stationarySeconds===undefined?'unknown':'inactive','Stationary time below threshold or unrecorded')];
   if(has(4)){
    const event=scene.event,cd=num('cd'),fraction=num('shield');
    if(event?.kind==='other')result.push(row(m,4,'shield-survival','inactive','Not a hurt event'));
    else if(!event||!stationary||event.lastShieldAt===undefined||scene.maxHp===undefined||!finite(event.incomingDamage)||event.incomingDamage<=0)
     result.push(row(m,4,'shield-survival','unknown','Hurt/standing/cooldown/max HP evidence missing; shield standing prerequisite not fully specified'));
    else if(event.lastShieldAt!==null&&event.time-event.lastShieldAt<cd)
     result.push(row(m,4,'shield-survival','inactive','Shield cooldown not elapsed'));
    else result.push(active(m,4,'shield-survival','Explicit hurt after standing threshold and confirmed cooldown',
     {kind:'shield-grant',fraction,amount:scene.maxHp*fraction,time:event.time,cooldownSeconds:cd}));
   }
   return result;
  }
  case 'S12':{
   const match:IncomingMatch={kind:'elements',elements:['fire','earth'],excludeHazards:['lava-pool']};
   const result=[active(m,3,'shield-survival','Exact lava region; elemental reduction excludes lava pool',{kind:'incoming-reduction',fraction:num('red3'),match})];
   if(has(6))result.push(
    active(m,6,'shield-survival','Exact lava pool damage selector',{kind:'incoming-reduction',fraction:num('pool6'),match:{kind:'hazard',hazard:'lava-pool'}}),
    active(m,6,'shield-survival','Additional elemental reduction; stacking with tier 3 not assumed',{kind:'incoming-reduction',fraction:num('red6'),match}));
   return result;
  }
  case 'S13':return [active(m,3,'static-combat','Exact marsh region',{kind:'stat-add',stat:'flee',fraction:num('flee3')}),
   ...(has(6)?[active(m,6,'shield-survival','Poison hazard cap only; no poison damage formula inferred',{kind:'hazard-cap',hazard:'poison-haze',maxStacks:num('poisonCap6')})]:[])];
  case 'S14':return [active(m,3,'static-combat','Exact relic region',{kind:'stat-add',stat:'maxHpPct',fraction:num('hp3')}),
   ...(has(6)?[active(m,6,'shield-survival','Judgment warning duration, not a damage amount',{kind:'hazard-warning',hazard:'relic-judgment',seconds:num('judgeWarn6')}),
    active(m,6,'static-combat','Additional max HP component; stacking not inferred',{kind:'stat-add',stat:'maxHpPct',fraction:num('hp6')})]:[])];
  case 'S15':return [active(m,3,'cooldown','Exact phantom region: cooldown duration reduction',{kind:'cooldown-duration-multiplier',multiplier:1-num('cd3')}),
   ...(has(6)?[scene.inTimeStop===true?active(m,6,'cooldown','Explicitly in time-stop zone',{kind:'cooldown-recovery-rate',hazard:'time-stop',multiplier:num('stopSlow6')}):
    row(m,6,'cooldown',scene.inTimeStop===false?'inactive':'unknown','Time-stop zone condition not met or unrecorded')]:[])];
  case 'S16':{
   const result=[active(m,3,'non-combat','Boundless key effect only; no direct DPS conversion',{kind:'key-effect-multiplier',multiplier:num('keyX')})];
   if(has(5)){
    const title=(p?.title5 as {zh?:unknown}|undefined)?.zh;
    if(typeof title!=='string'||!title)throw Error('Missing cosmetic title');
    result.push(active(m,5,'non-combat','Documented cosmetic unlock, not combat benefit',{kind:'cosmetic-reward',appearanceId:num('look5'),title}));
   }
   return result;
  }
  case 'S17':{
   const els=p?.els as Readonly<Record<string,readonly string[]>>|undefined;
   const eligible=m.regionalPairs.map(pair=>els?.[pair.join('+')]);
   if(eligible.some(value=>!Array.isArray(value)||value.length!==2))throw Error('Unknown elemental pair mapping');
   const elements=[...new Set(eligible.flatMap(value=>value!))];
   return [active(m,2,'shield-survival','Documented opposing region pairs; union elements, not stacking',
    {kind:'incoming-reduction',fraction:num('red2'),match:{kind:'elements',elements}})];
  }
  default:throw Error('Unexpected set');
 }
}

function pairEffects(m:SetMembership,scene:SetScene):SetEffect[]{
 if(!m.activatedTiers.length)return [row(m,null,'mixed','inactive','Exact pair not equipped')];
 const set=cardSets.find(s=>'K'+s.sealed===m.setId)!;
 const sealed=m.exactCards.filter(c=>c.baseId===set.sealed),partner=m.exactCards.filter(c=>c.baseId===set.partner);
 // The wiki says duplicate cards count once. It does not identify which exact
 // version controls a pair when both versions are equipped.
 if(sealed.length!==1||partner.length!==1)return [row(m,2,'mixed','unknown','Multiple exact card versions equipped; controlling set level not documented')];
 const a=sealed[0],b=partner[0];
 const ap=cardAbilities[a.baseId]?.levels[a.level-1],bp=cardAbilities[b.baseId]?.levels[b.level-1];
 if(!ap)return [row(m,2,'mixed','unknown','Exact sealed level parameters unavailable')];
 // Only winter-solstice pair documents mode-specific overrides. Others retain
 // unknown status outside the ordinary PvE model rather than guessing.
 if(!normalMode(scene)&&!(set.sealed===4993&&restrictedPairMode(scene)))
  return [row(m,2,'mixed','unknown','Pair modifier in this mode not explicitly documented')];
 const num=(key:string)=>parameter(ap,key),partnerNum=(key:string)=>parameter(bp,key);
 const override=(target:SetCardVersion,name:string,value:number,category:Category='static-combat')=>
  active(m,2,category,'Exact pair and sealed-level parameter; applies to specified card version only',
   {kind:'card-param-override',target,parameter:name,value});
 const eventRule=(trigger:Extract<SetOperation,{kind:'event-rule'}>['trigger'],parameters:Readonly<Record<string,string|number|boolean>>,category:Category='damage-event')=>
  row(m,2,category,'rule-only','Documented event relationship; no extra damage/replay execution inferred',{kind:'event-rule',trigger,parameters});
 switch(set.sealed){
  case 4490:return [override(a,'bounce',num('setBounce')),override(a,'dmg',num('setDmg'))];
  case 4485:return [override(a,'secs',num('setSecs')),override(a,'dmg',num('setDmg'))];
  case 4487:return [override(a,'pct',num('setPct')),override(b,'pct',num('setSoul'))];
  case 4367:return [override(a,'max',num('setMax')),override(a,'n',num('setN')),
   eventRule('falcon-hit',{targetCardId:b.cardId,targetKey:b.key,overloadStacks:1})];
  case 4488:return [override(a,'max',num('setMax')),
   eventRule('spirit-hit',{targetCardId:b.cardId,targetKey:b.key,mark:true}),
   eventRule('marked-kill',{spawnSpirits:1})];
  case 4993:return [override(a,'per',num('setPer')),override(a,'max',num('setMax')*(restrictedPairMode(scene) ? .5 : 1)),
   override(b,'r',num('setR'))];
  case 4995:return bp?[override(a,'every',num('setEvery'),'cooldown'),override(b,'chance',Math.min(.75,partnerNum('chance')+num('setChance')))]:
   [row(m,2,'mixed','unknown','Exact partner chance unavailable')];
  case 4991:{
   if(!bp||scene.playerHpFraction===undefined)return [row(m,2,'mixed','unknown','Exact demon-blood HP condition not recorded')];
   if(scene.playerHpFraction>=partnerNum('hp'))return [row(m,2,'mixed','inactive','Demon-blood HP threshold not met')];
   return [override(a,'chance',num('setChance')),override(a,'bounce',num('setBounce'))];
  }
  case 4996:return bp?[override(b,'r',partnerNum('r')+num('setR')),
   eventRule('frost-nova',{chainTargets:num('setChain'),hitMultiplier:num('setMult')})]:
   [row(m,2,'mixed','unknown','Exact stomp radius unavailable')];
  case 4997:return [eventRule('offering-pickup',{quality:'great-luck',multiplier:num('setX')},'static-combat')];
  default:throw Error('Unknown pair');
 }
}

/** Evaluate only known active effects. Static incoming selectors/HP/flee/cooldown
 * are not DPS. Event-rule rows deliberately are not executed or counted here. */
export function evaluateJerrySetEffects(memberships:readonly SetMembership[],scene:SetScene):readonly SetEffect[]{
 checkScene(scene);
 return immutableJson(memberships.flatMap(m=>m.kind==='group'?groupEffects(m,scene):pairEffects(m,scene)));
}
/** The caller can inspect source rows; do not guess how independent reductions
 * stack. Missing element/hazard context likewise cannot prove a zero reduction. */
export function resolveSetIncomingReduction(effects:readonly SetEffect[],event:SetHurtEvent){
 const candidates=effects.flatMap(effect=>effect.status==='active'&&effect.operation?.kind==='incoming-reduction'?[effect.operation]:[]);
 const matches:typeof candidates=[];let unknown=effects.some(effect=>effect.status==='unknown'&&(effect.category==='mixed'||effect.category==='shield-survival'));
 for(const effect of candidates){
  const match=effect.match;
  if(match.kind==='any'){matches.push(effect);continue;}
  if(match.kind==='hazard'){if(event.hazard===match.hazard)matches.push(effect);else if(event.hazard===undefined)unknown=true;continue;}
  if(event.hazard&&match.excludeHazards?.includes(event.hazard))continue;
  if(event.element===undefined||match.excludeHazards?.length&&event.hazard===undefined){unknown=true;continue;}
  if(match.elements.includes(event.element))matches.push(effect);
 }
 // Missing context or additive/multiplicative ambiguity never becomes a number.
 return immutableJson({status:unknown||matches.length>1?'unknown' as const:'known' as const,
  fraction:unknown||matches.length>1?null:matches[0]?.fraction??0,matching:matches});
}
