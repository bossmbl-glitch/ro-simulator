import type {GameReleaseSnapshot,ReleaseBundle} from './game-release-data';
import {isHans039Snapshot} from './hans-v0390-preview.ts';
const obj=(v:unknown):v is Record<string,unknown>=>!!v&&typeof v==='object'&&!Array.isArray(v);
const challenges=[10,30,100] as const;
const source='src/data/hans-v0390.json';
/** Public announcement facts only. No generated drop rates, roll probabilities,
 * real T11 stats or access rules. This does not enter any character calculator. */
export function makeHans039Gameplay(snapshot:GameReleaseSnapshot,mechanics:ReleaseBundle){
 if(!isHans039Snapshot(snapshot))return null;
 const d=mechanics[source],balance=mechanics['public/data/balance.json'];
 if(!obj(d)||d.version!=='0.39.0'||!obj(d.extremeChallenge)||!obj(d.gacha)||!obj(balance)||!Array.isArray(balance.releases))return null;
 const e=d.extremeChallenge,g=d.gacha;
 const notice=balance.releases.find(r=>obj(r)&&r.version==='0.39.0');
 if(!obj(notice)||!Array.isArray(notice.notes)||!notice.notes.every(x=>typeof x==='string'))return null;
 const notes=notice.notes as string[];
 const t11=notes.find(n=>n.includes('極限挑戰更強裝備'));
 const tokens=notes.find(n=>n.includes('每週可取得的上限'));
 const tokenScope=notes.find(n=>n.includes('交易買到的代幣不算'));
 const back=notes.find(n=>n.includes('背飾能力'));
 const pool=notes.find(n=>n.includes('轉蛋分池'));
 if(!t11||!tokens||!tokenScope||!back||!pool||!t11.includes('約 2.3／3／3 倍')||!t11.includes('每場與每日上限')||!t11.includes('×1.25／×1.5／×2')||!tokens.includes('1,500 枚提升為 15,000 枚')||!back.includes('不能交易'))return null;
 if(!Array.isArray(e.tiers)||e.tiers.join(',')!=='1,10,30,100'||!obj(e.t11Boost)||!obj(e.bd1SetDropBoost)||!Array.isArray(e.deny))return null;
 const boost=e.t11Boost,sets=e.bd1SetDropBoost;
 const rows=challenges.map(tier=>({tier,t11Relative:boost[String(tier)],boundlessSetRelative:sets[String(tier)]}));
 if(JSON.stringify(rows.map(x=>x.t11Relative))!=='[2.3,3,3]'||JSON.stringify(rows.map(x=>x.boundlessSetRelative))!=='[1.25,1.5,2]')return null;
 if(!Array.isArray(g.pools)||g.pools.join(',')!=='裝備與道具,武器時裝,帽子時裝,背飾'||g.tokenWeeklyCap!==15000||g.tokenWeeklyCapBefore!==1500||g.weaponCostumeCount!==41||g.hatCostumeCount!==56||g.backCostumeTotal!==39||g.backNormalCount!==35||g.backGrandRate!==.001||!Array.isArray(g.backGrandPrizes)||g.backGrandPrizes.length!==4||!g.backGrandPrizes.every(x=>obj(x)&&typeof x.name==='string'))return null;
 return {
  version:'0.39.0' as const,
  challenge:{rows:rows.map(r=>({tier:r.tier,t11Relative:Number(r.t11Relative),boundlessSetRelative:Number(r.boundlessSetRelative)})),baseUpgradeChance:null,sceneCap:null,dailyCap:null,
   applies:['第四章第 5、6 周目','第五章','無際篇章'],announcementDate:'2026-12-29',scope:'relative-multiplier-not-absolute-probability' as const},
  gacha:{pools:['裝備與道具','武器時裝','帽子時裝','背飾'],weaponCount:41,hatCount:56,backTotal:39,backNormalCount:35,
   grandPrizeCount:4,grandTotalProbability:.001,tokenWeeklyCapBefore:1500,tokenWeeklyCap:15000,tradePurchasedTokensCount:false,
   tradeRestrictionOnly:'有能力的背飾不得交易',pityCount:null,individualPrizeProbability:null},
  runtimeVerified:false as const,
 };
}
