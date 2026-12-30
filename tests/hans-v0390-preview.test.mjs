import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {createHash} from 'node:crypto';
import {exactRelease,validateReleaseIndex,releaseRows,releaseCardEvidence} from '../src/game-release-data.ts';
import {frozenJerryReference,frozenJerryCatalogBundle} from '../src/jerry-reference-checkpoint.ts';
import {makeHans039Preview,hans039CardStatus,hans039SetPaused} from '../src/hans-v0390-preview.ts';
const base='public/data/game-releases/';
const index=validateReleaseIndex(JSON.parse(fs.readFileSync(base+'index.json')));
const s=exactRelease(index,'0.39.0'),old=frozenJerryReference(index);
function pack(s,k){const raw=gunzipSync(fs.readFileSync(base+s.packs[k].file));assert.equal(createHash('sha256').update(raw).digest('hex'),s.packs[k].sha256);return JSON.parse(raw)}
const c=pack(s,'catalog'),m=pack(s,'mechanics'),oc=pack(old,'catalog'),om=pack(old,'mechanics');
test('0.39 exact public records, all ten candidate only, two disabled sets',()=>{
 const r=makeHans039Preview(s,c,m);assert.ok(r);assert.equal(r.cards.length,10);assert.equal(r.cards.filter(x=>x.status==='domain-unopened').length,7);assert.equal(r.cards.filter(x=>x.status==='raid-unverified').length,3);assert.deepEqual(r.cards.filter(x=>x.registeredEffectLevels===22).map(x=>x.id),['4604','4605']);
 assert.deepEqual(r.sets.map(x=>[x.id,x.status,x.members.length,x.tiers]),[['S18','paused',10,[2,4,6]],['S19','paused',8,[3,5,7]]]);
 assert.equal(r.cards.filter(x=>x.raidName).length,3);assert.equal(r.cards.find(x=>x.id==='4604').effectDescriptions.length,22);assert.ok(r.sets.every(x=>x.announcedRuleText.includes('暫時關閉')));
 assert.equal(r.runtimeVerified,false);assert.equal(hans039SetPaused(s,'S18'),true);assert.equal(hans039SetPaused(old,'S18'),false);assert.equal(hans039CardStatus(old,'4604'),null);
});
test('0.38 frozen corrected cards remain unchanged, 0.39 not promoted into role source',()=>{
 assert.equal(old.version,'0.38.0');assert.equal(index.latestReference,'0.39.0');assert.equal(s.packs.profession.sha256,old.packs.profession.sha256);
 const corrected=frozenJerryCatalogBundle(old,oc,om);assert.ok(corrected);
 const correctedCards=releaseRows(corrected,'cards'),latest=releaseRows(c,'cards');
 assert.equal(correctedCards.length,482);assert.equal(latest.length,492);
 for(const row of correctedCards){const n=latest.find(x=>x.id===row.id);assert.deepEqual(n.record.bonuses,row.record.bonuses);assert.deepEqual(n.record.effects,row.record.effects)}
 for(const id of ['4604','4605','4608']){assert.equal(correctedCards.some(r=>r.id===id),false);assert.equal(releaseCardEvidence(om,id).levels.length,0);}
 assert.ok(!frozenJerryCatalogBundle(s,c,m));assert.equal(releaseRows(m,'cardSets').length,19);assert.equal(releaseRows(om,'cardSets').length,17);
});
test('unknown or inconsistent evidence fails closed',()=>{
 assert.equal(makeHans039Preview(old,c,m),null);
 const broken=structuredClone(m);broken['src/data/hans-v0390.json'].raidSetsPaused=[];assert.equal(makeHans039Preview(s,c,broken),null);
 const invalid=structuredClone(c);invalid['public/data/catalog.json'].cards.find(x=>x.id===4604).sources[0].verificationState='verified';assert.equal(makeHans039Preview(s,invalid,m),null);
});

test('0.39 never promotes older audited standalone calculators to new mechanics',async()=>{
 const rules=await import('../src/game-release-rules.ts');
 const effects=await import('../src/game-release-effect-rules.ts');
 const ordinary=await import('../src/game-release-ordinary-effects.ts');
 assert.deepEqual(rules.releaseStackCards('0.39.0',m),[]);
 assert.equal(rules.releaseStackExtraGs('0.39.0',m,4699,2,495).status,'unknown');
 assert.equal(rules.releaseRoleStackPreview('0.39.0',m,[4694,4694],495),null);
 assert.ok(rules.releaseStackCards('0.38.0',om).length>0);
 assert.equal(effects.hasReleaseCardCalculation('0.39.0',m,4700),false);
 assert.equal(effects.releaseCardEffectExample('0.39.0',m,{cardId:4700,rankIndex:6,copies:2,mode:'ordinary',hpBonusPercent:200}).status,'unknown');
 assert.equal(effects.releaseHellSetBonusExample('0.39.0',m,{hell_dragon:6,hell_crimson:0,hell_abyss:0}).status,'unknown');
 assert.equal(ordinary.releaseOrdinaryCardExample('0.39.0',m,{cardId:4019,rankIndex:1,copies:1,mode:'ordinary',event:'confirmed',damage:100,targets:4}).status,'unknown');
});
