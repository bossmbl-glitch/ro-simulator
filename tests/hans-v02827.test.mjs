import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {findLookupResults} from '../src/site-lookup.ts';

const source=path=>readFileSync(new URL('../'+path,import.meta.url),'utf8');
const read=path=>JSON.parse(source(path));
const data=read('src/data/hans-v02824.json');
const date='2026-12-17',version='0.28.27',directory='hans-20261217';

test('V0.28.27 來源鏈與技能版本',()=>{
 const {mechanicsLatest,skillsSoul,skillHistory}=read('docs/HANS_SOURCE_AUDIT.json');
 let a=mechanicsLatest;
 while(a&&a.version!==version)a=a.previous;
 assert.deepEqual([a.version,a.date,a.directory,a.previous.version],[version,date,directory,'0.28.24']);
 assert.deepEqual(a.main,{file:'main-BNOcv2PN.hz175e7415.js',sha256:'75585139837e67ccf73411316cd78a9846f72e7e1b32ac4a23a78e3bb2571893'});
 assert.deepEqual(a.soul,{file:'soul_linker-DllBVIRO.hz46299086.js',sha256:'2f244288a618191f0d448212410d90cd9542bd51b3c2feeebcd1fc2b16f953b5'});
 assert.deepEqual(a.manifest,a.previous.manifest);
 assert.deepEqual(skillsSoul,{...a.soul,date,version,directory});
 assert.deepEqual(skillHistory.at(-1),skillsSoul);
 const skills=read('public/data/skills.json');
 assert.deepEqual(skills.source,{...a.soul,relativeFile:a.soul.file,version});
 assert.deepEqual([skills.reviewedAt,skills.jobs.length,skills.skills.length],[date,40,246]);
 for(const [id,cd] of [['blitz_beat',2.69],['warg_strike',9]])
  assert.equal(skills.skills.find(s=>s.id===id).cooldown,cd);
});

test('三版公告保留 12/16 原日期與完整條目',()=>{
 const docs=read('docs/HANS_BALANCE_RELEASES.json'),balance=read('public/data/balance.json');
 assert.deepEqual([docs.checkedAt,balance.checkedAt],[date,date]);
 const latest=docs.releases.slice(0,3);
 assert.deepEqual(latest,balance.releases.slice(0,3));
 assert.deepEqual(latest.map(r=>[r.version,r.notes.length]),[[version,2],['0.28.26',6],['0.28.25',5]]);
 assert.ok(latest.every(r=>r.date==='2026-12-16'&&r.title&&!r.changes.length&&!r.families.length));
 assert.equal(balance.releases[3].version,'0.28.24');
});

test('公會、傭兵、卡片、對戰與公開頻道',()=>{
 const {guildUpgrades:g,mercenary:m,rulesUpdate:r}=data;
 assert.deepEqual([r.version,r.date],[version,date]);
 assert.match(g.lastOnline,/已移除.*隱藏.*公會成員與好友列表固定顯示/);
 assert.match(g.cleanup,/剩餘清理額度.*確認視窗/);
 assert.match(g.flag,/轉生師下方/);
 assert.match(m.cardPath,/角色面板.*傭兵.*裝備.*插卡/);
 assert.match(r.cards,/一般卡片.*結算.*組隊.*卡冊/);
 assert.match(r.stealth,/1v1.*公會戰.*主戰場.*共用 5 秒.*攻擊.*扣血.*不受影響/);
 assert.match(r.chat,/暫時禁言.*完成一場.*大廳與新手.*密語、公會與隊伍/);
 assert.ok(source('src/main.tsx').includes("'#v02827'"));
 assert.ok(source('src/game-notes.tsx').includes('id="v02827"'));
 assert.ok(read('src/data/wiki-updates.json').find(entry=>entry.date===date)?.items.some(item=>item.href==='?page=events#v02827'));
});

test('穿透限制、遊俠出動與搜尋捷徑',()=>{
 const terms=source('src/TermsGuide.tsx');
 for(const page of [terms,source('src/OverflowDamageGuide.tsx')]){
  assert.match(page,/非必定全穿透.*瞄準射擊/);
  assert.match(page,/二連矢沒有穿透詞條/);
 }
 assert.match(terms,/自由獵鷹.*普攻命中.*15%.*0\.12 秒.*LUK/);
 assert.match(terms,/座狼突襲.*9 秒.*普攻不會觸發.*1\.35 秒.*0\.5 秒.*2 口.*50%.*暈眩.*40.*50%/);
 for(const term of ['獵鷹','座狼','狼突擊'])
  assert.ok(findLookupResults([],term,'route').some(r=>r.href==='?page=combat#terms'),term);
});
