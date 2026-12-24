import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import audit from '../docs/HANS_SOURCE_AUDIT.json' with {type:'json'};
import docs from '../docs/HANS_BALANCE_RELEASES.json' with {type:'json'};
import balance from '../public/data/balance.json' with {type:'json'};
import skills from '../public/data/skills.json' with {type:'json'};
import hero from '../src/data/hans-hero.json' with {type:'json'};
import raid from '../src/data/hans-raids.json' with {type:'json'};
import rules from '../src/data/hans-v02831.json' with {type:'json'};
import {pressureRows} from '../src/hero-pressure.ts';
import {findLookupResults} from '../src/site-lookup.ts';

const source=file=>readFileSync(new URL('../src/'+file,import.meta.url),'utf8');
const {version,date}=rules;

test('四版公告原日期、條目數與來源鏈，40 職、246 招內容不變',()=>{
 assert.deepEqual([version,date],['0.28.31','2026-12-20']);
 let snapshot=audit.mechanicsLatest;
 while(snapshot.version!==version)snapshot=snapshot.previous;
 assert.equal(snapshot.previous.version,'0.28.27');
 assert.deepEqual(snapshot.main,rules.source);
 assert.deepEqual(snapshot.main,hero.plus.source);
 const history=audit.skillHistory.find(s=>s.version===version);
 assert.deepEqual(history,{...snapshot.soul,date,version,directory:snapshot.directory,note:audit.skillsSoul.note});
 assert.ok(history.note.includes(createHash('sha256').update(JSON.stringify([skills.jobs,skills.skills])).digest('hex')));
 assert.deepEqual(audit.skillHistory.at(-1),audit.skillsSoul);
 assert.deepEqual(skills.source,{...snapshot.soul,relativeFile:snapshot.soul.file,version});
 assert.deepEqual([docs.checkedAt,balance.checkedAt,skills.reviewedAt],['2026-12-23','2026-12-23',date]);
 assert.deepEqual([skills.jobs.length,skills.skills.length],[40,246]);
 assert.equal(createHash('sha256').update(JSON.stringify([skills.jobs,skills.skills])).digest('hex'),'a7637c79c736aa733179726a8b9ddd1a8173af811bdf8fcddea8aac324d207c6');
 const at=docs.releases.findIndex(r=>r.version==='0.28.31');
 const releases=docs.releases.slice(at,at+4);
 const next=docs.releases.findIndex(r=>r.version==='0.28.42');
 assert.deepEqual(docs.releases.slice(next,next+2).map(r=>[r.version,r.date,r.notes.length]),[['0.28.42','2026-12-21',4],['0.28.41','2026-12-21',4]]);
 assert.deepEqual(docs.releases.slice(at-4,at).map(r=>r.version),['0.28.35','0.28.34','0.28.33','0.28.32']);
 assert.deepEqual(docs.releases.slice(0,10),balance.releases.slice(0,10));
 assert.deepEqual(releases.map(r=>[r.version,r.date,r.notes.length]),[
  ['0.28.31',date,2],['0.28.30',date,19],['0.28.29',date,23],['0.28.28','2026-12-19',14],
 ]);
 assert.match(releases[0].notes[0],/變異的闇●劍士卡片.*電漿卡片/);
 assert.match(releases[1].notes.join(''),/8 組卡片套裝.*各 21 件新裝備/);
 assert.match(releases[2].notes.join(''),/套裝一律撿.*預設改為關閉/);
 assert.match(releases[3].notes.join(''),/套裝一律撿.*預設開啟/);
});

test('英雄壓力依級別縮短精英間隔和預警，壓力 3 起追加中王',()=>{
 assert.deepEqual(pressureRows.map(r=>r.level),[0,1,2,3,4,5]);
 for(const r of pressureRows){
  assert.equal(r.hp,1+.1*r.level);
  assert.equal(r.bossDamage,1+.08*r.level);
  assert.equal(r.eliteInterval,.93**r.level);
  assert.equal(r.extraMid,r.level>=3);
  assert.deepEqual(r.tiers.map(t=>t.quality),[1,1.1,1.2].map(n=>n+.03*r.level));
 }
 assert.deepEqual(pressureRows.map(r=>Number(r.tiers[2].warning.toFixed(1))),[2.2,2.1,2,2,2,2]);
 const {defaults:d,bonusLimit,ultimate:u}=hero.plus;
 assert.deepEqual([d.cap1,d.cap2,d.cap3,d.capP1,d.capP2,d.capP3],[60,55,50,120,110,100]);
 assert.deepEqual([bonusLimit,d.mobHp,d.exp,d.eliteMax,d.bossMax],[1,1.25,1.3,4,3]);
 assert.deepEqual([1,2,3].map(i=>[u[i].first,u[i].cd,u[i].dmg,u[i].kill]),[[30,45,.6,0],[28,40,.9,0],[25,35,0,1]]);
 assert.match(source('HeroModeGuide.tsx'),/組隊固定壓力 0[\s\S]*都不掉卡片或寵物蛋[\s\S]*免死與復活/);
});

test('傭兵養成、洗鍊礦石與綁定扣除',()=>{
 const {mercenary:m,ore:o}=rules;
 assert.deepEqual([m.levelCap,m.resetHour,m.firstResetFree,m.skillsPerKind],[99,0,true,5]);
 assert.match(m.energyCoat,/能量外套.*降低主人受到的傷害/);
 assert.match(source('NewSystemsGuide.tsx'),/不分走角色經驗[\s\S]*自動施放[\s\S]*各種類分別保留/);
 assert.deepEqual([o.id,o.name,o.tab,o.announcedFee,o.feeKey,o.boundFirst,o.medals,o.weekly],[7542,'洗鍊礦石','洗鍊詞條',11600,'hxo.fee',true,400,1]);
 assert.match(o.description,/一定換成別的種類.*重算.*難度不變/);
 assert.match(source('SkillAffixGuide.tsx'),/地獄Ⅲ～Ⅴ副本王機率掉落/);
});

test('團隊副本獨立計次、回購、公會門檻與查詢連結',()=>{
 const {dailyNote,roll}=raid.difficultyRules;
 assert.match(dailyNote,/地獄Ⅰ、Ⅱ、Ⅲ、Ⅳ每日次數各自計算/);
 assert.deepEqual(roll,{autoSeconds:5,inviteLimit:30,inviteCooldown:60});
 assert.deepEqual(rules.towns.map(t=>t.id),['geffen','prtsouth']);
 assert.equal(rules.towns[1].map,'prt_fild08');
 assert.deepEqual(rules.buyback,{tier:10,refine:7,hours:1,priceMultiplier:2,limit:10});
 assert.deepEqual(rules.guild,{consentSeconds:60,minimum:15,friends:100});
 assert.equal(rules.lotteryMax,100);
 for(const [term,href] of Object.entries({
  洗鍊礦石:'?page=combat#reforge','#7542':'?page=combat#reforge',英雄壓力:'?page=events#hero-pressure',
  回購:'?page=combat#trading',吉芬:'?page=combat#trading',傭兵技能:'?page=combat&merc=1#newsys',
  卡片套裝:'?page=cards&mode=sets',邀請公會:'?page=stages&raid=all&rules=1',公會戰:'?page=combat&guild=1#newsys',
 }))assert.equal(findLookupResults([],term,'route')[0]?.href,href,term);
});
