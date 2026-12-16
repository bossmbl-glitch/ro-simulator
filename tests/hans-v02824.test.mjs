import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {findLookupResults} from '../src/site-lookup.ts';

const source=path=>readFileSync(new URL('../'+path,import.meta.url),'utf8');
const read=path=>JSON.parse(source(path));
const data=read('src/data/hans-v02824.json');
const date='2026-12-15';
const version='0.28.24';

test('V0.28.24 遠征勳章、傭兵與掛網場',()=>{
 assert.deepEqual(data.medals,{weeklyCap:2500,normalStageDropRange:[1,8],raidIncreased:true,thornsMarker:'🌵'});
 const {mercenary:m,idleGrounds:g}=data;
 assert.deepEqual([m.defaultHireCost,m.defaultSwapCost,m.gsSharePercent],[300000,50000,30]);
 assert.deepEqual(m.modes,['單人遠征','個人副本']);
 assert.deepEqual(m.slots,['武器','身體','飾品','頭上']);
 assert.deepEqual(m.classes.map(c=>[c.id,c.damageType,c.aoe,c.weapons]),[
  ['warrior','物理',false,['單手劍','雙手劍','單手矛','雙手矛']],
  ['mage','魔法',true,['杖']],['archer','物理',false,['弓']],
  ['thief','物理',false,['短劍']],['priest','魔法／輔助',false,['鈍器','杖']]
 ]);
 assert.equal(m.classes.at(-1).role,'補血、祝福與加速術');
 assert.deepEqual(g.defaults,{onlineMinutes:6,offlineMinutes:15,dailyLimit:60,weeklyLimit:300,offlineHoldHours:12});
 assert.deepEqual(g.places.map(p=>p.action),['開始挖礦','開始釣魚']);
 assert.match(g.rules.join(''),/離開掛網場會暫停/);
});

test('個人副本進度、每日王、圖鑑、公會與閃避',()=>{
 const {soloRaidV2:s,dailyBoss:b,setCodex:c,guildUpgrades:g}=data;
 assert.deepEqual(s.chaptersAdded,[4,5]);
 assert.deepEqual(s.finalStages.map(x=>x.id),['c4_biolab3','c5_rift']);
 assert.deepEqual(s.difficultiesAdded,['惡夢','地獄']);
 assert.equal(s.dailyPerDifficulty,1);
 assert.deepEqual([b.stageCount,b.dailyLimit,b.tabName],[26,1,'每日王']);
 assert.match(b.winRewards[0],/保底 1 件可交易裝備/);
 assert.deepEqual([c.totalSets,c.gsMaxMult,c.bonusKinds.length],[19,1.1,6]);
 assert.match(c.rules.join(''),/無法還原/);
 assert.equal(g.features.length,5);
 assert.match(g.features.join(''),/每週一季抽籤配對.*公會王/);
 assert.match(g.storage,/剩餘領取次數.*會長不限.*副會長.*每日上限.*無法復原/);
 assert.match(g.lastOnline,/隱藏/);
 assert.deepEqual(data.fleeOverflow,{selfCapPercent:50,pvpFactor:0.5,serverControlled:true});
});

test('12/15 來源與技能紀錄',()=>{
 const {mechanicsLatest:a,skillsSoul,skillHistory}=read('docs/HANS_SOURCE_AUDIT.json');
 const skills=read('public/data/skills.json');
 const directory='hans-20261215';
 assert.deepEqual([a.version,a.date,a.directory,a.previous.version],[version,date,directory,'0.28.2']);
 assert.deepEqual([data.version,data.date],[version,date]);
 assert.deepEqual(a.main,{file:'main-BNOcv2PN.hz83bbb9be.js',sha256:'fba94d64719a7c55e218f5571d47cde6b97319c3dab85f01e9bd5d6ff7308cd6'});
 assert.deepEqual(a.soul,{file:'soul_linker-DllBVIRO.hz55d94807.js',sha256:'a302853d92e8f5a4d70bca1819d3b39cd30e6a2ef063b72d911b67bd6415affe'});
 assert.deepEqual(a.manifest,{file:'manifest.json',sha256:'4ecddedd6e309b93c90b410b10fe68bca93ebe652479645c65521af3cd5e40c7'});
 assert.deepEqual(skillsSoul,{...a.soul,date,version,directory});
 assert.deepEqual(skillHistory.at(-1),skillsSoul);
 assert.deepEqual([skills.reviewedAt,skills.source.file,skills.source.relativeFile,skills.source.sha256,skills.source.version],[date,a.soul.file,a.soul.file,a.soul.sha256,version]);
 assert.deepEqual([skills.jobs.length,skills.skills.length],[40,246]);
});

test('22 版公告依版本排列，保留原公告日期',()=>{
 const docs=read('docs/HANS_BALANCE_RELEASES.json');
 const balance=read('public/data/balance.json');
 for(const history of [docs,balance]){
  assert.equal(history.checkedAt,date);
  assert.deepEqual(history.releases.slice(0,23).map(r=>r.version),Array.from({length:23},(_,i)=>'0.28.'+(24-i)));
  assert.ok(history.releases.slice(0,22).every(r=>r.notes.length&&r.title&&!r.changes.length&&!r.families.length));
 }
 assert.deepEqual(docs.releases.slice(0,22),balance.releases.slice(0,22));
});

test('更新頁錨點、六個搜尋捷徑與更新紀錄',()=>{
 const update=read('src/data/wiki-updates.json').find(entry=>entry.date===date);
 assert.ok(update,'missing '+date+' update entry');
 assert.equal(update.items.length,7);
 assert.match(source('src/main.tsx'),/const EVENT_ANCHORS=\[[^\]]*'#v02824'/);
 assert.ok(source('src/game-notes.tsx').includes('id="v02824"'));
 const guide=source('src/NewSystemsGuide.tsx');
 for(const [term,key] of Object.entries({傭兵:'merc',掛網場:'idle',每日個人王:'dboss',套裝圖鑑:'codex',公會:'guild',個人副本:'solo'})){
  const href='?page=combat&'+key+'=1#newsys';
  assert.ok(findLookupResults([],term,'route').some(r=>r.href===href),term);
  assert.ok(update.items.some(item=>item.href===href),term);
  assert.ok(guide.includes("linked('"+key+"')"),key);
 }
});
