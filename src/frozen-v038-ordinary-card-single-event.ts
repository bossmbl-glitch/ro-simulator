import {immutableJson} from './version-core.ts';
/** Frozen HANS 0.38 reference only; five audited ordinary cards, one explicit
 * per-target event. Never used by JERRY V2 or a historical/live damage total. */
export const ORDINARY_EVENT_SOURCE=Object.freeze({
 version:'0.38.0' as const,
 frozenCommit:'19a55cb6c2401529d029b9e7bbc49d4fb918d463',
 comparedCommit:'f404f5de8093f12de939ae952249e837e4527f98',
 catalogSha:'fe735811e96b45e43d56cb6f365b65d4af1a56c7769908098206e781a0a95458',catalogBytes:2462977,
 mechanicsSha:'185a248c1d98198162b08bf7eec05a4e25d45c827f434cf2756b66022fdd2106',mechanicsBytes:1462862,
 comparedAbilityFileSha:'001878033eebaca4a7e9c55007ed05c3ea1213acec73471c2243a790fa8ac1f6',
 comparedSetFileSha:'809cd0d9e3ef24c12e5ec6dfed718a2acdeac61f384766121060606ec97ea9ee',
 scope:'Exact ordinary-card registered rank coefficient and description; no gameplay observation, no schedule/geometry/stack inference. The ordinary 25% text is already reflected in its displayed coefficient; never rescale.',
});
const schemas={4023:'bite crit dK every maxN mult xK',4019:'bounce cd chance mult range',4072:'cd refl shield',4074:'hpMul mult n r secs',4089:'cd len mult n w'} as const;
export type OrdinaryEventCardId=keyof typeof schemas;
type Common=Readonly<{rankIndex:number;targetId:string;confirmedSingleCard:boolean}>;
type Mode='expedition'|'raid'|'pvp'|'guild-war'|'battlefield'|'world-boss';
export type OrdinarySingleEventInput=Common & (
 {id:4023;biteConfirmed:boolean;prior3sDps:number;critRateRatio:number} |
 {id:4019;killConfirmed:boolean;cooldownReady:boolean;roll:number;targetBiteConfirmed:boolean;averageHit:number} |
 {id:4072;receivedHitConfirmed:boolean;attackerCooldownReady:boolean;attackerId:string;reflectionBasisConfirmed:boolean;reflectedDamageBasis:number;maxHp:number} |
 {id:4074;thresholdConfirmed:boolean;targetInRadiusConfirmed:boolean;targetBoss:boolean;mode:Mode;averageHit:number;maxHpBonusRatio:number} |
 {id:4089;thresholdConfirmed:boolean;cooldownReady:boolean;lineHitConfirmed:boolean;triggeringHit:number});
type Params=Readonly<Record<string,number>>;
type Row=Readonly<{id:OrdinaryEventCardId;rankIndex:number;description:string;params:Params}>;
const record=(v:unknown):v is Record<string,unknown>=>!!v&&typeof v==='object'&&!Array.isArray(v);
const finite=(v:unknown):v is number=>typeof v==='number'&&Number.isFinite(v)&&v>=0;
const token=(v:unknown):v is string=>typeof v==='string'&&!!v.trim()&&v===v.trim();
const flags=(...v:unknown[])=>v.every(f=>typeof f==='boolean');
const ref=ORDINARY_EVENT_SOURCE;
async function pack(bytes:ArrayBuffer,sha:string,length:number){
 if(bytes.byteLength!==length)throw Error('Frozen 0.38 archive length mismatch');
 const b=bytes.slice(0);
 const hash=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',b)),v=>v.toString(16).padStart(2,'0')).join('');
 if(hash!==sha)throw Error('Frozen 0.38 archive SHA mismatch');
 const value:unknown=JSON.parse(new TextDecoder().decode(b));
 if(!record(value))throw Error('Frozen 0.38 archive shape mismatch');
 return value;
}
function compatible(v:unknown,schema:string):v is Record<string,number>{
 return record(v)&&Object.keys(v).sort().join(' ')===schema&&Object.values(v).every(finite);
}
function unknown(reason:string){return {status:'unknown' as const,reason,amount:null,shieldAmount:null,slow:null,actualDamage:null,dps:null};}
function excluded(reason:string){return {status:'excluded' as const,reason,amount:null,shieldAmount:null,slow:null,actualDamage:null,dps:null};}
function evaluate(row:Row,input:OrdinarySingleEventInput){
 const p=row.params;
 if(input.confirmedSingleCard!==true||!token(input.targetId))return unknown('Need explicit one ordinary card and one target');
 let amount:number,shieldAmount:number|null=null,slow:{factor:number;seconds:number}|null=null;
 let expression:string;let operands:Record<string,number>;
 // Do not infer event occurrence, cooldown reset, target selection or RNG.
 switch(input.id){
 case 4023:
  if(!flags(input.biteConfirmed)||!finite(input.prior3sDps)||!finite(input.critRateRatio))return unknown('Explicit prior three-second DPS, crit ratio and actual eligible bite required');
  if(!input.biteConfirmed)return excluded('No confirmed bite');
  amount=input.prior3sDps*p.bite*p.dK*(1+input.critRateRatio*p.xK);
  expression='prior3sDps * bite * dK * (1 + critRateRatio * xK)';
  operands={prior3sDps:input.prior3sDps,bite:p.bite,dK:p.dK,critRateRatio:input.critRateRatio,xK:p.xK};
  break;
 case 4019:
  if(!flags(input.killConfirmed,input.cooldownReady,input.targetBiteConfirmed)||!finite(input.roll)||input.roll>=1||!finite(input.averageHit))return unknown('Require kill, cooldown eligibility, explicit [0,1) roll, confirmed target bite and average hit');
  if(!input.killConfirmed||!input.cooldownReady||input.roll>=p.chance||!input.targetBiteConfirmed)return excluded('Kill proc/target bite not eligible');
  amount=input.averageHit*p.mult;expression='averageHit * mult';operands={averageHit:input.averageHit,mult:p.mult,roll:input.roll,chance:p.chance};
  break;
 case 4072:
  if(!flags(input.receivedHitConfirmed,input.attackerCooldownReady,input.reflectionBasisConfirmed)||!token(input.attackerId)||input.attackerId!==input.targetId||!finite(input.reflectedDamageBasis)||!finite(input.maxHp)||input.maxHp<=0)return unknown('Require exact attacker, received-hit/cooldown, explicit reflect basis and positive max HP');
  if(!input.receivedHitConfirmed||!input.attackerCooldownReady)return excluded('No eligible received hit from attacker');
  if(!input.reflectionBasisConfirmed)return unknown('Reflected damage basis unknown; shielded hit is not automatically zero');
  // A confirmed fully blocked hit can be eligible. The caller must explicitly
  // establish the reflection basis; no guessed pre/post-shield convention.
  amount=input.reflectedDamageBasis*p.refl;shieldAmount=input.maxHp*p.shield;
  expression='reflectedDamageBasis * refl; maxHp * shield (separate shield)';
  operands={reflectedDamageBasis:input.reflectedDamageBasis,refl:p.refl,maxHp:input.maxHp,shield:p.shield};
  break;
 case 4074:{
  if(!flags(input.thresholdConfirmed,input.targetInRadiusConfirmed,input.targetBoss)||!finite(input.averageHit)||!finite(input.maxHpBonusRatio)||
   !['expedition','raid','pvp','guild-war','battlefield','world-boss'].includes(input.mode))return unknown('Require actual threshold/target, target boss status, mode, average hit and maximum HP bonus ratio');
  if(!input.thresholdConfirmed||!input.targetInRadiusConfirmed)return excluded('No confirmed threshold and eligible target');
  const modeFactor=['pvp','guild-war','battlefield','world-boss'].includes(input.mode)?0.5:1;
  amount=input.averageHit*p.mult*(1+input.maxHpBonusRatio*p.hpMul)*modeFactor;
  // Documented nonboss movement slow is not damage. Restricted control
  // eligibility is not inferred; no slow claim outside ordinary/raid mode.
  slow=!input.targetBoss&&modeFactor===1?{factor:0.5,seconds:p.secs}:null;
  expression='averageHit * mult * (1 + maxHpBonusRatio * hpMul) * modeFactor';
  operands={averageHit:input.averageHit,mult:p.mult,maxHpBonusRatio:input.maxHpBonusRatio,hpMul:p.hpMul,modeFactor};
  break;
 }
 case 4089:
  if(!flags(input.thresholdConfirmed,input.cooldownReady,input.lineHitConfirmed)||!finite(input.triggeringHit))return unknown('Require actual threshold, cooldown readiness, line target hit and triggering hit damage');
  if(!input.thresholdConfirmed||!input.cooldownReady||!input.lineHitConfirmed)return excluded('No eligible confirmed line hit');
  amount=input.triggeringHit*p.mult;expression='triggeringHit * mult';operands={triggeringHit:input.triggeringHit,mult:p.mult};
  break;
 }
 if(!finite(amount)||(shieldAmount!==null&&!finite(shieldAmount)))return unknown('Nonfinite reference result');
 return immutableJson({status:'reference' as const,source:ref,referenceOnly:true as const,liveGameVerified:false as const,
  cardId:row.id,rankIndex:row.rankIndex,targetId:input.targetId,description:row.description,params:row.params,
  amount,shieldAmount,slow,expression,operands,actualDamage:null,dps:null});
}
/** SHA-check both uncompressed packs, then return a closed evaluator for
 * the exact five-card data. Caller cannot inject a mutable coefficient row.
 * No fetch is performed and no existing V2 contracts are used. */
export async function prepareFrozenOrdinarySingleEvent(catalogBytes:ArrayBuffer,mechanicsBytes:ArrayBuffer){
 const [c,m]=await Promise.all([pack(catalogBytes,ref.catalogSha,ref.catalogBytes),pack(mechanicsBytes,ref.mechanicsSha,ref.mechanicsBytes)]);
 const cat=c['public/data/catalog.json'],abilities=m['src/data/hans-card-abilities.json'],sets=m['src/data/hans-card-sets.json'];
 if(!record(cat)||!Array.isArray(cat.cards)||!record(abilities)||!record(sets)||!record(sets.special)||!record(sets.hero))throw Error('Frozen ordinary card archive malformed');
 const rows=new Map<number,readonly Row[]>();
 for(const [idKey,schema] of Object.entries(schemas)){
  const id=Number(idKey) as OrdinaryEventCardId,card=cat.cards.filter(v=>record(v)&&v.id===id&&!v.raidVariant);
  const a=abilities[idKey],descriptions=sets.special[idKey];
  if(card.length!==1||Object.hasOwn(sets.hero,idKey)||!record(a)||!Array.isArray(a.levels)||a.levels.length!==22||
   !Array.isArray(descriptions)||descriptions.length!==22||a.levels.some(v=>!compatible(v,schema))||
   descriptions.some(v=>typeof v!=='string'||!v.includes('每張 25%')||!v.trim()))throw Error('Ordinary card evidence missing or incompatible: '+id);
  rows.set(id,immutableJson(a.levels.map((params,i)=>({id,rankIndex:i+1,description:descriptions[i],params}))));
 }
 return Object.freeze({source:ref,reference:(id:number,rankIndex:number)=>Number.isInteger(rankIndex)?rows.get(id)?.[rankIndex-1]??null:null,
  evaluate(input:OrdinarySingleEventInput){
   const row=Number.isInteger(input?.rankIndex)?rows.get(input?.id)?.[input.rankIndex-1]:undefined;
   return row?evaluate(row,input):unknown('Unverified exact ordinary card/rank');
  }});
}
