import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {releaseCardRankLabel} from '../src/game-release-data.ts';
import {releaseOrdinaryCardExample,releaseOrdinaryCardSpec} from '../src/game-release-ordinary-effects.ts';
const root='public/data/game-releases/',index=JSON.parse(readFileSync(root+'index.json'));
function bundle(version){const s=index.snapshots.find(s=>s.version===version);return JSON.parse(gunzipSync(readFileSync(root+s.packs.mechanics.file)));}
const v='0.38.0',data=bundle(v);
const ex=(cardId,other={})=>releaseOrdinaryCardExample(v,data,{cardId,rankIndex:1,copies:1,mode:'ordinary',event:'confirmed',damage:100,targets:3,maxHp:10000,hpBonus:200,hp:29,targetHp:1.9,targetKind:'normal',...other});
const val=(r,l)=>{assert.equal(r.status,'known');return r.rows.find(x=>x.label===l).value;};
const near=(actual,expected)=>assert.ok(Math.abs(actual-expected)<1e-8, actual+' != '+expected);
test('all fifteen exact single-card events have reference-only results, no version fallback or multi-card guess',()=>{
 const ids=[4019,4023,4072,4074,4089,4106,4113,4122,4124,4136,4229,4230,4299,4316,4438];
 for(const id of ids){
  assert.ok(releaseOrdinaryCardSpec(id));
  assert.equal(ex(id).referenceOnly,true,id);
  assert.equal(ex(id,{copies:2}).status,'unknown');
  assert.equal(ex(id,{rankIndex:23}).status,'unknown');
  assert.equal(ex(id,{event:'unspecified'}).status,'unknown');
  assert.equal(ex(id,{event:'not-triggered'}).rows.length,0);
  assert.equal(ex(id,{mode:'pvp'}).status,'unknown');
  assert.equal(releaseOrdinaryCardExample('0.34.0',data,{cardId:id,rankIndex:1,copies:1,mode:'ordinary',event:'confirmed'}).status,'unknown');
  // Every listed exact row has an independently valid numerical scenario.
  for(const rankIndex of [1,7,12,13,17,18,22])assert.equal(ex(id,{rankIndex}).status,'known',id+' row '+rankIndex);
 }
});
test('source-confirmed single event, no repeat quarter multiplication or automatic trigger',()=>{
 near(val(ex(4019,{targets:4}),'本次特效傷害合計'),244.96);
 assert.equal(ex(4019,{targets:5}).status,'unknown');
 near(val(ex(4113),'一次明示技能傷害'),15);
 near(val(ex(4136,{targetHp:2,targetKind:'elite'}),'本次獲得嗜血層數'),3);
 near(val(ex(4136,{targetHp:2.1}),'本次斬殺'),0);
 near(val(ex(4136,{targetHp:1,targetKind:'boss'}),'本次斬殺'),0);
 near(val(ex(4229),'本次技能剩餘冷卻縮短'),0.0142);
 near(val(ex(4229,{targetKind:'boss'}),'本次技能剩餘冷卻縮短'),0.355);
 near(val(ex(4316),'每秒回復'),36);
 near(val(ex(4122),'單次回血量'),41);
 near(val(ex(4122,{hp:30}),'低血傷害額外加成'),0);
 near(val(ex(4438,{targetHp:14.9,targetKind:'boss'}),'明示單次傷害'),107.5);
 near(val(ex(4438,{targetHp:15}),'明示單次傷害'),100);
 near(val(ex(4074,{targets:1}),'單一目標特效傷害'),81.65*1.4082);
 near(val(ex(4074,{targets:1,mode:'world-boss'}),'單一目標特效傷害'),81.65*1.4082/2);
 near(val(ex(4299),'其他連結敵人傷害合計'),24.86);
 assert.equal(ex(4106,{damage:undefined}).status,'unknown');
 assert.equal(ex(4136,{targetKind:undefined}).status,'unknown');
 assert.ok(ex(4023).rows.every(r=>r.unit!=='傷害'));
});
test('rank labels distinguish exact 22-row branches and preserve unknown versions',()=>{
 assert.deepEqual([1,6,7,8,12,13,14,15,16,17,18,22].map(i=>releaseCardRankLabel(v,i,22)),['未改造（1）','改 5（6）','副本版（7）','改⁵＋1（8）','改⁵＋5（12）','惡夢（13）','地獄（14）','地獄Ⅱ（15）','地獄Ⅲ（16）','地獄Ⅳ／Ⅴ（17）','副本＋1（18）','副本＋5（22）']);
 assert.equal(releaseCardRankLabel('0.39.0',17,22),'17');
 assert.equal(releaseCardRankLabel(v,17,18),'17');
});
