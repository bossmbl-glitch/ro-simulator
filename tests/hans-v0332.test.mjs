import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import catalog from '../public/data/catalog.json' with {type:'json'};
import balance from '../public/data/balance.json' with {type:'json'};
import abilities from '../src/data/hans-card-abilities.json' with {type:'json'};
import model from '../src/data/hans-card-model.json' with {type:'json'};
import audit from '../docs/HANS_SOURCE_AUDIT.json' with {type:'json'};
import source from '../docs/HANS_V0332_SOURCE.json' with {type:'json'};
import {cardAbilityText,cardSetEffect} from '../src/card-abilities.ts';
import {findLookupResults} from '../src/site-lookup.ts';

const read=file=>readFileSync(new URL('../src/'+file,import.meta.url),'utf8');

test('V0.33.2 來源鏈與四版公告',()=>{
 const cur=audit.mechanicsLatest;
 assert.deepEqual([cur.version,cur.date,cur.directory],['0.33.2','2026-12-23','hans-20261223']);
 for(const key of ['main','soul','manifest'])assert.deepEqual(cur[key],source[key]);
 assert.equal(cur.previous.directory,'hans-20261222b');
 assert.deepEqual(balance.releases.slice(0,5).map(r=>r.version),[...source.releases,'0.28.42']);
 assert.deepEqual(balance.releases.slice(0,5).map(r=>r.notes.length),[7,8,7,7,4]);
 assert.ok(balance.releases.slice(0,5).every(r=>r.notes.every(n=>/^\[/.test(n))));
 assert.equal(new Set(balance.releases.map(r=>r.version)).size,balance.releases.length);
});

test('暴擊系核心卡 6 張：22 階參數完整，說明列出暴擊加成與對戰限制',()=>{
 for(const id of source.coreCardIds){
  assert.equal(abilities[id].levels.length,22);
  assert.ok(abilities[id].levels.every(p=>p.xK>0),String(id));
  for(let level=1;level<=22;level++){
   const text=cardAbilityText(id,level);
   assert.match(text,/1＋暴擊率 × [\d.]+%/);
   assert.match(text,/世界王/);
   assert.doesNotMatch(text,/undefined|NaN|Infinity/);
  }
 }
 assert.match(cardAbilityText(4147,1),/30% ×（1＋暴擊率 × 95\.1%）.*沒有其他敵人時，目標自己受到單隻傷害的 40%.*不到 2 隻時，依缺少的比例/);
 assert.match(cardAbilityText(4993,1),/開場強度 80%，晝長 5 層以上為 100%.*81\.08%/);
 assert.match(cardAbilityText(4997,1),/單隻傷害的 66\.7%.*不到 3 隻.*各自間隔 0\.6 秒/);
 assert.match(cardAbilityText(4997,6),/不到 4 隻/);
 for(const id of [4485,4487,4993,4997])assert.match(cardAbilityText(id,1),/併進下一次（只保留 2 秒）/);
 assert.match(cardSetEffect(4487,1),/25%（同樣再乘暴擊加成）/);
});

test('小王卡改版：監視者為常駐砲台，舊連動說明已移除',()=>{
 for(const id of [4392,4640]){
  const text=cardAbilityText(id,1);
  assert.match(text,/身邊常駐 1 座哨兵砲台.*普攻 40%.*最多 6 座/);
  assert.doesNotMatch(text,/站定|攻速越快/);
 }
 assert.deepEqual([model.MX['4392'][0],model.MX['4640'][0]],[8.7,7.7]);
 assert.match(cardAbilityText(4675,1),/1＋暴擊率 × 82\.5%/);
 assert.match(cardAbilityText(4677,1),/近 3 秒每秒傷害/);
 assert.match(cardAbilityText(4682,1),/每被攻擊 10 次/);
 for(const id of [4675,4677])assert.doesNotMatch(cardAbilityText(id,1),/可以暴擊/);
 for(const id of source.templateCardIds)for(let level=1;level<=22;level++)assert.doesNotMatch(cardAbilityText(id,level),/[{}]|undefined|NaN/);
});

test('鍛造範圍、世界王輪替、回收員與新功能入口',()=>{
 const forge=read('BoundlessSummary.tsx');
 assert.doesNotMatch(forge,/可鍛造（僅無際有效）/);
 assert.match(forge,/副本、世界王、公會戰、主戰場、PVP、無限之塔不算/);
 assert.match(read('LibraryReferenceGuide.tsx'),/週一、週五巴風特，週二、週六蛇王，週三安東尼奧，週四、週日失落之龍/);
 assert.match(read('RecyclerGuide.tsx'),/74 張無際卡/);
 assert.match(read('main.tsx'),/const EVENT_ANCHORS=\[[^\]]*'#v0332'/);
 assert.match(read('game-notes.tsx'),/id="v0332"/);
 const hrefs=q=>findLookupResults([],q,'route').map(r=>r.href);
 assert.ok(hrefs('屬性鍛造').includes('?page=stages&ch=60#element-forge'));
 assert.ok(hrefs('轉移卡片').includes('?page=events#v0332'));
 assert.equal(catalog.cards.length,467);
});
