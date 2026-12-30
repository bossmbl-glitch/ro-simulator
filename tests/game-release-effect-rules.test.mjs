import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {releaseCardRows,releaseItemRows,releaseChanges,releaseRows} from '../src/game-release-data.ts';
import {hasReleaseCardCalculation,releaseCardEffectExample,releaseHellSetBonusExample} from '../src/game-release-effect-rules.ts';
const root='public/data/game-releases/', index=JSON.parse(readFileSync(root+'index.json'));
function bundle(v,kind){const s=index.snapshots.find(s=>s.version===v);return JSON.parse(gunzipSync(readFileSync(root+s.packs[kind].file)));}
const latest=bundle('0.38.0','mechanics');
const ex=(cardId,other={})=>releaseCardEffectExample('0.38.0',latest,{cardId,rankIndex:6,copies:1,mode:'ordinary',...other});
const near=(value,expected)=>assert.ok(Math.abs(value-expected)<1e-9, value+' != '+expected);
test('ability-only changes appear in HANS card diff without changing source catalog',()=>{
 const a={...bundle('0.34.0','catalog'),...bundle('0.34.0','mechanics')};
 const b={...bundle('0.35.0','catalog'),...bundle('0.35.0','mechanics')};
 const old=releaseCardRows(a),next=releaseCardRows(b);const diff=releaseChanges(old,next);
 assert.equal(old.length,467);assert.equal(next.length,482);
 assert.equal(diff.filter(d=>d.status==='added').length,15);
 const cardOnly=releaseChanges(releaseRows(a,'cards'),releaseRows(b,'cards'));
 for(const id of [4019,4023,4072,4074,4089,4106,4113,4122,4124,4136,4229,4230,4299,4316,4438]){
  assert.equal(cardOnly.find(r=>r.id===String(id)).status,'same');
  const changed=diff.find(r=>r.id===String(id));assert.equal(changed.status,'changed');assert.ok(changed.fields.includes('abilityLevels'));assert.ok(changed.fields.includes('specialRules'));
 }
 assert.ok(!Object.hasOwn(releaseRows(b,'cards').find(r=>r.id==='4019').record,'abilityLevels'));
 const c={...bundle('0.36.0','catalog'),...bundle('0.36.0','mechanics')};
 for(const id of [4143,4145,4456,4534,4601,4980,4983,4985]){
  const changed=releaseChanges(next,releaseCardRows(c)).find(r=>r.id===String(id));assert.ok(changed.fields.includes('abilityLevels'));
 }
 assert.throws(()=>releaseCardRows(bundle('0.36.0','catalog')));
});
test('HANS isolated card rules reject absent ID, earlier versions, and unsupported ranks',()=>{
 assert.equal(hasReleaseCardCalculation('0.34.0',latest,4700),false);
 assert.equal(hasReleaseCardCalculation('0.38.0',bundle('0.34.0','mechanics'),4700),false);
 assert.equal(hasReleaseCardCalculation('0.38.0',latest,1004700),false);
 assert.equal(ex(4700,{rankIndex:99,hpBonusPercent:200}).status,'unknown');
 assert.equal(ex(4700,{copies:2.5,hpBonusPercent:200}).status,'unknown');
 assert.equal(ex(4700,{hpBonusPercent:205}).status,'unknown');
 assert.equal(ex(4700).status,'unknown');
});
test('4700 iron-blood exact rank and source 10% HP increments, PvP half only',()=>{
 const normal=ex(4700,{hpBonusPercent:200,copies:2});
 assert.equal(normal.referenceOnly,true);near(normal.rows[0].value,180);
 near(ex(4700,{hpBonusPercent:200,copies:2,mode:'pvp'}).rows[0].value,90);
 near(ex(4700,{hpBonusPercent:200,copies:2,mode:'world-boss'}).rows[0].value,180);
 near(ex(4700,{rankIndex:1,hpBonusPercent:200}).rows[0].value,60);
});
test('4706 cooldown multiplicative and current HP cost; 4699 conditional cooldown reset caps',()=>{
 const r=ex(4706,{copies:3});near(r.rows[0].value,.567);near(r.rows[1].value,3);
 near(ex(4699,{copies:8}).rows[0].value,96);
 near(ex(4699,{copies:9}).rows[0].value,100);
 near(ex(4699,{copies:9,mode:'pvp'}).rows[0].value,0);
 near(ex(4699,{copies:9,mode:'world-boss'}).rows[0].value,100);
});
test('4705 uses explicit recent loss, 4707 distinguishes guaranteed from chance',()=>{
 assert.equal(ex(4705).status,'unknown');
 near(ex(4705,{copies:2,hpLossLastFiveSecondsPercent:15}).rows[0].value,54);
 near(ex(4705,{copies:2,hpLossLastFiveSecondsPercent:15,mode:'pvp'}).rows[0].value,27);
 const r=ex(4707,{copies:6});
 assert.equal(r.rows[0].value,1);near(r.rows[1].value,20);
 const five=ex(4707,{copies:5});assert.equal(five.rows[0].value,1);near(five.rows[1].value,0);
});

test('H5 exact version and fixed gear rules, full/mixed eligible set counts',()=>{
 const a={...bundle('0.33.2','catalog'),...bundle('0.33.2','mechanics')};
 const b={...bundle('0.34.0','catalog'),...bundle('0.34.0','mechanics')};
 const rows=releaseItemRows(b),diff=releaseChanges(releaseItemRows(a),rows);
 assert.equal(diff.filter(d=>d.status==='added').length,18);
 const piece=rows.find(r=>r.id==='18691');
 assert.deepEqual(piece.record.equipmentRule,{fixed:['dr','hp'],slot:'head_top'});
 assert.equal(piece.record.gearSetMemberships[0].id,'hell_dragon');
 const counts={hell_dragon:6,hell_crimson:0,hell_abyss:0};
 assert.equal(releaseHellSetBonusExample('0.33.2',b,counts).status,'unknown');
 const result=releaseHellSetBonusExample('0.34.0',b,counts);
 assert.equal(result.referenceOnly,true);
 assert.equal(result.bonuses.find(x=>x.name==='傷害').applied,18);
 assert.equal(result.bonuses.find(x=>x.name==='對頭目與菁英的傷害').applied,30);
 assert.equal(result.bonuses.find(x=>x.name==='最大 HP').applied,10);
 assert.equal(releaseHellSetBonusExample('0.34.0',b,{...counts,hell_abyss:2}).status,'unknown');
 const mixed=releaseHellSetBonusExample('0.34.0',b,{hell_dragon:2,hell_crimson:2,hell_abyss:2});
 assert.equal(mixed.bonuses.find(x=>x.name==='最大 HP').raw,14);
 assert.equal(mixed.bonuses.find(x=>x.name==='最大 HP').applied,10);
 assert.equal(mixed.bonuses.find(x=>x.name==='減傷').raw,7);
 assert.equal(mixed.bonuses.find(x=>x.name==='減傷').applied,5);
});
