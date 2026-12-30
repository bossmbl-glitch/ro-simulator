import {dummyCardIds,type DummyEffect,type DummyAbility} from './dummy-v2-engine.ts';
import {isV2EffectCard} from './dummy-v2-scene.ts';
import {releaseCardEvidence,type GameReleaseSnapshot,type ReleaseBundle} from './game-release-data.ts';
const schemas:Readonly<Record<number,string>>={4121:'cd len mult n w',4128:'cd refl',4147:'pct r solo soloN xK',4148:'mult r secs stacks',4168:'every mult r range',4236:'every mult r range',4238:'bounce n pct range',4243:'every heal mult r range',4263:'max per',4276:'burn',4330:'cd pct',4352:'hpMul mult n r',4359:'every fleeK fleeMax pct secs',4365:'mult per r secs stacks',4374:'cd every n pct range secs',4386:'mult n r',4430:'pct xK',4441:'low',4456:'dmg hp red',4462:'hpMul mult n r secs',4485:'bounce cd dmg every ov pct range secs setDmg setSecs solo soloN xK',4487:'burn cd ov pct r setPct setSoul xK',4488:'every max pct range rate setMax',4534:'cd chance mult r stun',4601:'max per secs',4651:'hpMul mult n r',4673:'cd refl shield',4675:'bounce crit killAdd maxB mult n range xK',4677:'bite crit dK every maxN mult xK',4678:'mult r splash still',4679:'hpMul mult n r',4682:'antPerSec cd hpK hpMul mult n r secs spawn vMax',4689:'bite cHp every maxN mult',4691:'every pct r secs',4968:'every fleeK fleeMax pct secs',4970:'every mult r range',4971:'bounce gap mult range stacks',4972:'cd every n pct range secs',4975:'mult per r secs stacks',4976:'cd len mult n w',4978:'mult r secs stacks',4979:'cd dmg heal hp',4985:'boss hp mult',4989:'cd dmg heal hp',4990:'bounce gap mult range stacks',4992:'cd pct per r secs stacks',4993:'cd every f0 max ov pct per r rampN setMax setPer setR solo soloN xK',4997:'bounce cd mult ov range setX solo soloN xK'};
const heroMap:Readonly<Record<number,number>>={4651:4352,4968:4359,4970:4236,4971:4990,4972:4374,4975:4365,4976:4121,4978:4148,4979:4989};
const effects=new Map<number,DummyEffect>(Object.entries(dummyCardIds).map(([k,v])=>[v,k as DummyEffect]));
const record=(v:unknown):v is Record<string,unknown>=>!!v&&typeof v==='object'&&!Array.isArray(v);
const compatible=(v:unknown,schema:string):v is Record<string,number>=>record(v)&&Object.keys(v).sort().join(' ')===schema&&Object.values(v).every(n=>typeof n==='number'&&Number.isFinite(n)&&n>=0);
const changed=(id:number,rank:number)=>id===4456&&rank>=13||id===4534&&rank===17||id===4601&&rank>=16&&rank<=17||id===4985&&rank>=15&&rank<=17;
export const FROZEN_V2_REFERENCE_IDS=Object.freeze(Object.keys(schemas).map(Number));
export type FrozenV2Reference={status:'known';referenceOnly:true;liveGameVerified:false;version:'0.38.0';sourceCommit:string;id:number;rankIndex:number;canonicalId:number;paramsChangedFromLegacyAtA5839:boolean;description:string;ability:DummyAbility}|{status:'unknown';reason:string};
const unknown=(reason:string):FrozenV2Reference=>({status:'unknown',reason});
/** Packs must be integrity-verified by loadReleasePack. Key schemas are
 * audited exact A5839 input contracts, never old numerical parameters. */
export function frozenV2CardReference(s:GameReleaseSnapshot,c:ReleaseBundle,m:ReleaseBundle,id:number,rankIndex:number):FrozenV2Reference{
 if(s.version!=='0.38.0'||s.commit!=='19a55cb6c2401529d029b9e7bbc49d4fb918d463'||s.packs.catalog.sha256!=='fe735811e96b45e43d56cb6f365b65d4af1a56c7769908098206e781a0a95458'||s.packs.mechanics.sha256!=='185a248c1d98198162b08bf7eec05a4e25d45c827f434cf2756b66022fdd2106')return unknown('凍結資料來源不符');
 if(!Number.isSafeInteger(id)||!Object.hasOwn(schemas,id)||!isV2EffectCard(id)||!Number.isSafeInteger(rankIndex)||rankIndex<1||rankIndex>22)return unknown('無此精確卡片登錄/階級的V2參考接口');
 const cat=c['public/data/catalog.json'],sets=m['src/data/hans-card-sets.json'];
 if(!record(cat)||!Array.isArray(cat.cards)||cat.cards.filter(x=>record(x)&&x.id===id).length!==1||!record(sets)||!record(sets.hero))return unknown('卡片正本或英雄對應待核');
 const frozenHero=Object.hasOwn(sets.hero,String(id))?sets.hero[String(id)]:undefined,legacyHero=heroMap[id];
 if(frozenHero!==legacyHero)return unknown('英雄身分映射與V2接口不符');
 const canonicalId=legacyHero??id,effect=effects.get(canonicalId),e=releaseCardEvidence(m,String(id));
 if(!effect||e.levels.length!==22||e.levels.some(x=>!compatible(x,schemas[id])))return unknown('參數欄位/數值/階級不相容，隔離不執行');
 const text=e.special.length?e.special:e.descriptions;
 if(text.length!==22||text.some(x=>!x.trim())||(e.special.length&&e.descriptions.length))return unknown('精確階級描述不完整');
 const params=e.levels[rankIndex-1];if(!compatible(params,schemas[id]))return unknown('精確階級參數不符');
 return {status:'known',referenceOnly:true,liveGameVerified:false,version:'0.38.0',sourceCommit:s.commit,id,rankIndex,canonicalId,paramsChangedFromLegacyAtA5839:changed(id,rankIndex),description:text[rankIndex-1],ability:{effect,hero:legacyHero!==undefined,level:rankIndex,params:{...params}}};
}
