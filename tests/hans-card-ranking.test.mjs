import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
const catalog=JSON.parse(readFileSync(new URL('../public/data/catalog.json',import.meta.url),'utf8'));
// 無際篇章 · 其一（2026-12-22）新增的 75 張卡片晚於釘選的快照，基準比對時排除。
const BD1=new Set(JSON.parse(readFileSync(new URL('../docs/HANS_BD1_SOURCE.json',import.meta.url),'utf8')).cardIds);

test('all 453 ordinary scoreable cards sort before paging and match detail GS across three classes and six laps',async()=>{
 const {rankCardsByGs,cardGsContribution}=await import('../src/card-ranking.ts');
 const {gsRepresentativeJob,isRaidOnlyCard}=await import('../src/laps.ts');
 const included=catalog.cards.filter(c=>!isRaidOnlyCard(c));
 assert.equal(included.length,378+75);
 for(const type of ['melee','ranged','magic'])for(let lap=1;lap<=6;lap++){
  const job=gsRepresentativeJob(catalog.lapRules,type);
  const rows=rankCardsByGs(catalog.cards,catalog.lapRules,lap,job);
  assert.equal(rows.length,included.length);
  assert.deepEqual(new Set(rows.map(r=>r.card.id)),new Set(included.map(c=>c.id)));
  for(const row of rows)assert.equal(row.score,cardGsContribution(row.card,catalog.lapRules,lap,job));
  for(let i=1;i<rows.length;i++)assert.ok(rows[i-1].score>=rows[i].score);
  assert.equal(rows[0]?.score,Math.max(...rows.map(r=>r.score)));
 }
});

test('normal card previews and GS descending mode share score, class and lap rules',async()=>{
 const {rankCardsByGs,cardGsContribution}=await import('../src/card-ranking.ts');
 const {cardScore,gsRepresentativeJob,isRaidOnlyCard}=await import('../src/laps.ts');
 const cards=catalog.cards;
 for(const scaling of ['melee','ranged','magic'])for(let lap=1;lap<=6;lap++){
  const job=gsRepresentativeJob(catalog.lapRules,scaling);
  const previewMap=new Map(cards.map(card=>[card.id,cardGsContribution(card,catalog.lapRules,lap,job)]));
  const sorted=rankCardsByGs(cards,catalog.lapRules,lap,job);
  for(const card of cards){
   const preview=previewMap.get(card.id);
   const sourceScore=cardScore(card,catalog.lapRules,lap,job);
   const expected=isRaidOnlyCard(card)?null:sourceScore;
   assert.equal(preview,expected);
  }
  for(const row of sorted)assert.equal(row.score,previewMap.get(row.card.id));
 }
 const pureRaid=cards.find(isRaidOnlyCard);
 assert.equal(cardGsContribution(pureRaid,catalog.lapRules,1,'mage'),null);
 assert.equal(cardGsContribution(cards[0],catalog.lapRules,1,'invalid_job'),null);
});

test('ranking respects prefiltered part and attributes, includes mixed-source cards',async()=>{
 const {rankCardsByGs}=await import('../src/card-ranking.ts');
 const {cardScore,isRaidOnlyCard}=await import('../src/laps.ts');
 const subset=catalog.cards.filter(c=>c.equipSlot==='accessory'&&c.effects.some(e=>e.stat==='haste'));
 const rows=rankCardsByGs(subset,catalog.lapRules,6,'mage');
 assert.ok(rows.length>0);
 assert.ok(rows.every(r=>subset.includes(r.card)&&r.card.equipSlot==='accessory'&&!isRaidOnlyCard(r.card)));
 assert.ok(rows.every(r=>r.score===cardScore(r.card,catalog.lapRules,6,'mage')));
 assert.deepEqual(rankCardsByGs(subset,catalog.lapRules,6,'invalid_job'),[]);
 const mixed=catalog.cards.find(c=>c.raid&&!isRaidOnlyCard(c));
 assert.ok(mixed);
 assert.equal(rankCardsByGs([mixed],catalog.lapRules,1,'swordsman').length,1);
});

test('zero GS stays, ties sort by zh-Hant card name then numeric ID; pure raid cards excluded',async()=>{
 const {rankCardsByGs}=await import('../src/card-ranking.ts');
 const {isRaidOnlyCard}=await import('../src/laps.ts');
 const seed=catalog.cards.find(c=>!c.raid);
 const zero={...seed,id:990002,name:'同分卡片',bonuses:[],effects:[],bossRank:'normal'};
 const lower={...zero,id:990001};
 const first={...zero,id:990003,name:'一卡片'};
 const raid=catalog.cards.find(isRaidOnlyCard);
 const rows=rankCardsByGs([zero,raid,lower,first],catalog.lapRules,6,'swordsman');
 assert.equal(rows.length,3);
 assert.ok(rows.every(row=>row.score===0));
 assert.deepEqual(rows.map(r=>r.card.id),[990003,990001,990002]);
});

test('the audited V0.16.0 registry keeps all 258 card modifiers and socket identities intact',()=>{
 const baseline=catalog.cards.filter(c=>!BD1.has(c.id)&&c.id!==4988&&c.id!==4463&&c.id!==4998&&!(c.id>=4640&&c.id<=4668)&&!(c.id>=4968&&c.id<=4979)&&!c.sources.some(s=>s.stageRefs.some(ref=>ref.stageId.startsWith('c4_')||ref.stageId.startsWith('c4f_')||ref.stageId.startsWith('c5_')||ref.stageId.startsWith('c5f_'))));// 4988, Hero cards, c4f_*, c5_* and c5f_* post-date the pinned V0.18.0 snapshot
 const rows=baseline.slice().sort((a,b)=>a.id-b.id)
  .map(c=>({id:c.id,monsterId:c.monsterId,equipSlot:c.equipSlot,effects:c.effects,bossRank:c.bossRank}));
 assert.equal(rows.length,258);
 assert.equal(new Set(rows.map(c=>c.id)).size,258);
 // Pinned to the 2026-11-30 SHA-reviewed HANS V0.18.0 Me registrations.
 assert.equal(createHash('sha256').update(JSON.stringify(rows)).digest('hex'),
  'f638577b2ddeb2a2ff76e4b6ee0da5cf95b6210909b6f381d49f6ad0633e7089');
 let effectsChecked=0;
 for(const card of catalog.cards){
  assert.equal(card.effects.length,card.bonuses.length);
  for(let i=0;i<card.effects.length;i++){
   const text=card.bonuses[i],effect=card.effects[i];
   const value=text.match(/[-+]\d+(?:\.\d+)?(?=%| HP\/s|$)/);
   assert.ok(value,'Missing displayed numeric modifier: '+card.id);
   const sourceValue=Number((effect.value*(text.endsWith('%')||effect.stat==='haste'||effect.stat==='castHaste'?100:1)).toFixed(2));
   assert.ok(Math.abs(Number(value[0])-sourceValue)<1e-7,
    'Source modifier differs from displayed effect: '+card.id);
   effectsChecked++;
  }
 }
 assert.equal(effectsChecked,496+42+12+41+120+94+168);
});

test('V0.28.31 GS across 259 display variants, six weeks and three scaling profiles',async()=>{
 const {catalogCardVariants}=await import('../src/card-ranking.ts');
 const {cardScore}=await import('../src/laps.ts');
 const cards=catalogCardVariants(catalog.cards,catalog.lapRules);
 const jobs=['swordsman','archer','mage'];
 const matrix=cards.filter(card=>!card.raidDifficulty).map(card=>[card.id,...jobs.flatMap(job=>[1,2,3,4,5,6].map(lap=>cardScore(card,catalog.lapRules,lap,job,undefined,0,'hans-reference')))]);
 assert.equal(matrix.length,393+75);
 assert.ok(matrix.every(([, ...scores])=>scores.every(score=>Number.isInteger(score)&&score>=0)));
 const chapter4Ids=new Set(catalog.cards.filter(c=>c.sources.some(s=>s.stageRefs.some(ref=>ref.stageId.startsWith('c4_')||ref.stageId.startsWith('c4f_')||ref.stageId.startsWith('c5_')||ref.stageId.startsWith('c5f_')))).map(c=>c.id));
 const baseline=matrix.filter(row=>!BD1.has(row[0]%1000000)&&!chapter4Ids.has(row[0])&&![4988,4463,4998].includes(row[0])&&!(row[0]%1000000>=4640&&row[0]%1000000<=4668)&&!(row[0]%1000000>=4968&&row[0]%1000000<=4979));// 4988 post-dates the pinned snapshot
 assert.equal(baseline.length,259);
 assert.equal(createHash('sha256').update(JSON.stringify(baseline)).digest('hex'),'3c1e8c8a287552a96ed157e34c48fa0de2490ac4737b93cc07f351cb40778a16');
});

test('reference model, special ability and raid floor can each govern the score',async()=>{
 const {cardScore}=await import('../src/laps.ts');
 const {catalogCardVariants}=await import('../src/card-ranking.ts');
 const rules=catalog.lapRules;
 const cards=catalogCardVariants(catalog.cards,rules);
 const score=(id,lap=1,job='swordsman')=>cardScore(cards.find(card=>card.id===id),rules,lap,job,undefined,0,'hans-reference');
 // Poring at lap 1: maximum of linear 10 and combat 12 using ch1 evasion and crit references,
 // then the low-score lift: 12 + (20 - 12) * .25.
 assert.equal(score(4001),14);
 // Samurai uses the raw branch plus 12 special GS. Pierce gets a higher weight for ranged.
 assert.equal(score(4263),50);
 assert.equal(score(4263,1,'archer'),73);
 // The client takes the damage delta from a starting multiplier of 1.
 // At lap 5 this puts the ranged raw score just below the 181.5 rounding boundary.
 assert.deepEqual([1,2,3,4,5,6].map(lap=>score(4263,lap,'archer')),[73,104,135,167,198,230]);
 // The Hero raid uses its dedicated 30 * 7 * 1.2 floor.
 assert.equal(score(6004143),252);
 assert.equal(score(6004145,1,'mage'),187);
});

test('4144 uses lap revival effects and the separate 30% base GS increment',async()=>{
 const {cardScore,cardMultiplier,cardEffects,cardId,gsRepresentativeJob}=await import('../src/laps.ts');
 const {cardGsContribution}=await import('../src/card-ranking.ts');
 const osiris=catalog.cards.find(card=>card.id===4144),rules=catalog.lapRules;
 assert.ok(osiris);
 assert.deepEqual(rules.noScaleCardIds,[4144]);
 for(const scaling of ['melee','ranged','magic']){
  const job=gsRepresentativeJob(rules,scaling);
  for(let lap=1;lap<=6;lap++){
   assert.equal(cardMultiplier(osiris,rules,lap),lap);
   assert.deepEqual(cardEffects(osiris,rules,lap),['每局復活次數 +'+lap]);
   assert.equal(cardScore(osiris,rules,lap,job),[60,78,96,114,132,150][lap-1]);
   assert.equal(cardGsContribution(osiris,rules,lap,job),[60,78,96,114,132,150][lap-1]);
   assert.equal(cardId(osiris,rules,lap),4144+(lap-1)*1000000);
  }
 }
});

test('raw raid-only catalog entries require an explicit raid variant for display',async()=>{
 const {cardEffects,isRaidOnlyCard}=await import('../src/laps.ts');
 const {cardGsContribution}=await import('../src/card-ranking.ts');
 const cards=catalog.cards.filter(c=>c.raid),rules=catalog.lapRules;
 const expectedIds=[4143,4534,4533,4980,4981,4456,4982,4983,4984,4601,4603,4985,4986,4145,4987];
 assert.deepEqual(cards.map(c=>c.id).sort((a,b)=>a-b),expectedIds.sort((a,b)=>a-b));
 assert.equal(cards.length,15);
 assert.equal(cards.filter(isRaidOnlyCard).length,14);
 for(const card of cards){
  assert.equal(card.raid.mult,4.2);
  assert.equal(cardEffects(card,rules,1,card.raid.mult).length,card.effects.length);
  if(isRaidOnlyCard(card))assert.equal(cardGsContribution(card,rules,1,'mage'),null);
 }
});

test('all 15 raid variants match 11/27 source scores and rank consistently for all 41 jobs',async()=>{
 const {catalogCardVariants,cardGsContribution,rankCardsByGs}=await import('../src/card-ranking.ts');
 const {cardScore,cardId,cardEffects}=await import('../src/laps.ts');
 const rules=catalog.lapRules,cards=catalogCardVariants(catalog.cards,rules);
 const expected={4143:252,4145:176,4456:158,4533:84,4534:189,4601:127,4603:84,
  4980:147,4981:84,4982:84,4983:126,4984:84,4985:202,4986:84,4987:84};
 const variants=cards.filter(c=>c.raidVariant&&!c.raidDifficulty);
 assert.equal(cards.length,483+75);
 assert.equal(variants.length,Object.keys(expected).length);
 for(const card of variants){
  const base=card.id-rules.max*rules.cardStep;
  assert.ok(Object.hasOwn(expected,base));
  for(let lap=1;lap<=6;lap++)for(const job of rules.jobs){
   const score=base===4145&&job.scaling==='magic'?187:expected[base];
   assert.equal(cardScore(card,rules,lap,job.id,undefined,0,'hans-reference'),score,card.name);
   assert.equal(cardGsContribution(card,rules,lap,job.id,'hans-reference'),score,card.name);
   // Only the one exact ordinary Jerry observation is changed.
   const current=base===4145?(job.scaling==='magic'?157:127):score;
   assert.equal(cardScore(card,rules,lap,job.id),current,card.name);
   assert.equal(cardGsContribution(card,rules,lap,job.id),current,card.name);
   assert.equal(cardId(card,rules,lap),card.id);
   assert.deepEqual(cardEffects(card,rules,lap),cardEffects(card,rules,1));
  }
 }
 for(const job of rules.jobs)for(let lap=1;lap<=6;lap++){
  const ranking=rankCardsByGs(cards,rules,lap,job.id);
  assert.equal(ranking.length,483+75);
  for(const row of ranking)assert.equal(row.score,cardGsContribution(row.card,rules,lap,job.id));
  for(let i=1;i<ranking.length;i++)assert.ok(ranking[i-1].score>=ranking[i].score);
 }
 // A score above the floor wins, even on a raid variant.
 const boosted={...variants[0],effects:[{stat:'maxHp',value:10000}]};
 assert.equal(cardScore(boosted,rules,1,'swordsman'),10510);
 const unknown={...variants[0],id:6999999};
 assert.equal(cardScore(unknown,rules,1,'swordsman'),null);
});

test('raid card variants are searchable and rank by the same score shown in details', async()=>{
 const {catalogCardVariants,cardGsContribution,rankCardsByGs}=await import('../src/card-ranking.ts');
 const {entryMatches}=await import('../src/search.ts');
 const {cardEffects,cardName}=await import('../src/laps.ts');
 const rules=catalog.lapRules;
 const cards=catalogCardVariants(catalog.cards,rules);
 const matches=cards.filter(card=>entryMatches(card,'獸人英雄','all'));
 assert.deepEqual(matches.map(card=>card.id),[4143,6004143,30004143,31004143,32004143,33004143,34004143,35004143]);
 assert.deepEqual(cards.filter(card=>entryMatches(card,'獸人英雄副本','all')).map(card=>card.id),[6004143]);
 assert.equal(cards.filter(card=>card.raidVariant).length,105);
 const [ordinary,raid]=matches;
 assert.equal(cardName(raid,rules,6),'獸人英雄卡片・副本');
 assert.deepEqual(cardEffects(raid,rules,6),['護甲 +12.6','HP +168','最大 HP +21%']);
 assert.equal(cardGsContribution(ordinary,rules,1,'swordsman'),37);
 for(let lap=1;lap<=rules.max;lap++)assert.equal(cardGsContribution(raid,rules,lap,'swordsman'),252);
 assert.deepEqual(rankCardsByGs(matches,rules,1,'swordsman').map(({score})=>score),[1008,840,756,630,504,378,252,37]);
 const hellFour=matches.at(-2);
 assert.deepEqual(cardEffects(matches.at(-1),rules,1),['護甲 +50.4','HP +672','最大 HP +84%']);
 assert.deepEqual(cardEffects(hellFour,rules,1),['護甲 +42','HP +560','最大 HP +70%']);
 assert.deepEqual(cards.filter(card=>entryMatches(card,'獸人英雄 地獄IV','all')).map(card=>card.id),[34004143]);
 assert.equal(new Set(cards.map(card=>card.id)).size,cards.length);
 assert(raid.sources.every(source=>source.sourceType==='raid'));
 assert(ordinary.sources.every(source=>source.sourceType!=='raid'));
});

test('・改⁵+N GS estimate: monotonic, tracks multiplier ratio and respects ineligible cards',async()=>{
 const {plusCardScore,cardScore,gsRepresentativeJob}=await import('../src/laps.ts');
 const {plusMultiplier,plusLimit}=await import('../src/card-gs-rules.ts');
 assert.deepEqual([4001,4047,4123,4485].map(plusLimit),[5,5,5,5]);
 assert.deepEqual([1,2,3,4,5].map(n=>plusMultiplier(4001,n)),[7,9.1,11.2,13.3,15.4]);
 assert.deepEqual([1,2,3,4,5].map(n=>plusMultiplier(4047,n)),[7,10.5,14,17.5,21]);
 assert.deepEqual([1,2,3,4,5].map(n=>plusMultiplier(4123,n)),[7,11.9,17.85,23.205,27.86]);
 const job=gsRepresentativeJob(catalog.lapRules,'melee');
 let counted=0,skipped=0;
 for(const card of catalog.cards){
  const rows=[1,2,3,4,5].map(n=>plusCardScore(card,catalog.lapRules,n,job));
  if(card.id===4144){counted++;continue}
  if(rows[0]===null){skipped++;assert.ok(rows.every(r=>r===null));continue}
  counted++;
  const base=cardScore(card,catalog.lapRules,6,job);
  const limit=plusLimit(card.id);
  for(let i=0;i<limit;i++)assert.ok(Number.isFinite(rows[i]));
  for(let i=limit;i<5;i++)assert.equal(rows[i],null,`${card.id} +${i+1} is above the tier cap`);
  for(let i=1;i<limit;i++)assert.ok(rows[i]>=rows[i-1]);
  assert.ok(rows[0]>=base,`${card.id} plus1 below 改5`);
 }
 assert.ok(counted>100&&skipped>0);
 const find=id=>catalog.cards.find(card=>card.id===id);
 assert.ok(plusCardScore(find(4134),catalog.lapRules,3,job)>0);
 assert.ok(plusCardScore(find(4047),catalog.lapRules,3,job)>0);
 assert.equal(plusCardScore(find(4985),catalog.lapRules,1,job),null);
 assert.equal(plusCardScore(catalog.cards[0],catalog.lapRules,6,job),null);
 assert.equal(plusCardScore(catalog.cards.find(c=>c.id===4144),catalog.lapRules,1,job),240);
  assert.equal(plusCardScore(catalog.cards.find(c=>c.id===4144),catalog.lapRules,2,job),330);
  assert.equal(plusCardScore(catalog.cards.find(c=>c.id===4144),catalog.lapRules,3,job),420);
  assert.equal(plusCardScore(catalog.cards.find(c=>c.id===4144),catalog.lapRules,5,job),600);
});

test('low-score lift: a player saw 109 on 改⁵＋1 豹皮怪; Osiris is exempt',async()=>{
 const {cardScore,plusCardScore}=await import('../src/laps.ts');
 const rules=catalog.lapRules,card=id=>catalog.cards.find(c=>c.id===id);
 assert.equal(plusCardScore(card(4265),rules,1,'swordsman'),109);
 assert.equal(cardScore(card(4265),rules,6,'swordsman'),54);
 assert.equal(cardScore(card(4144),rules,6,'swordsman'),150);
});
