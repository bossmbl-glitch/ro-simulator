import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {cardScore} from '../src/laps.ts';
import {setBonusLines,summarizeSetBonuses} from '../src/gear-sets.ts';
import {hasConfirmedAcquisition} from '../src/acquisition.ts';
import {STAGE_NOTE_DETAILS} from '../src/boundless-notes.ts';

const readJson = (rel) => JSON.parse(readFileSync(new URL('../' + rel, import.meta.url), 'utf8'));
const catalog = readJson('public/data/catalog.json');
const bd1 = readJson('src/data/hans-bd1.json');
const bd1Source = readJson('docs/HANS_BD1_SOURCE.json');
const cardSets = readJson('src/data/hans-card-sets.json');
const gearSets = readJson('src/data/hans-gear-sets.json');
const cardModel = readJson('src/data/hans-card-model.json');
const cardAbilities = readJson('src/data/hans-card-abilities.json');

test('BD1 catalog counts and stage invariants match source manifest', () => {
  const bd1Stages = catalog.stages.filter((s) => s.chapter === 60);
  assert.equal(bd1Stages.length, 13);
  assert.deepEqual(bd1Stages.map((s) => s.id), bd1Source.stageIds);
  for (const stage of bd1Stages) {
    assert.equal(stage.open, true, stage.id);
    assert.equal(stage.planned, false, stage.id);
    assert.deepEqual(stage.lapTiers, [10, 10, 10, 10, 10, 10], stage.id);
    assert.deepEqual(stage.lapGS, [17000, 17700, 18400, 19100, 19900, 20700], stage.id);
  }
  assert.equal(bd1.regions.length, 5);
  assert.equal(bd1.keys.length, 5);
  assert.equal(bd1.hiddenBosses.length, 5);
  for (const hb of bd1.hiddenBosses) {
    assert.equal(hb.at, 480, hb.id);
    assert.equal(hb.chance, 0.1, hb.id);
    assert.equal(hb.pity, 60, hb.id);
    assert.ok(catalog.cards.some((c) => c.id === hb.cardId), 'missing hidden card ' + hb.cardId);
  }
});

test('BD1 monsters, cards, and items are registered with verified evidence hashes', () => {
  const monsterIds = new Set(catalog.monsters.map((m) => m.id));
  for (const id of bd1Source.monsterIds) assert.ok(monsterIds.has(id), 'missing monster ' + id);
  const cardById = new Map(catalog.cards.map((c) => [c.id, c]));
  assert.equal(bd1Source.cardIds.length, 75);
  for (const id of bd1Source.cardIds) {
    const card = cardById.get(id);
    assert.ok(card, 'missing card ' + id);
    assert.ok(card.sources.some((s) => s.evidence?.hash === bd1Source.soul.sha256), 'bad card evidence ' + id);
    assert.ok(card.sources.every((s) => typeof s.detail === 'string' && s.detail.length > 0), 'missing card detail ' + id);
  }
  const itemIds = new Set(catalog.items.map((i) => i.id));
  assert.equal(bd1Source.itemIds.length, 54);
  for (const id of bd1Source.itemIds) assert.ok(itemIds.has(id), 'missing item ' + id);
});

test('BD1 exclusive items expose ids and official image references', () => {
  assert.equal(bd1.itemIds.length, 54);
  assert.deepEqual(bd1.itemIds, bd1Source.itemIds);
  assert.ok(bd1.itemIds.includes(19295), 'world boss headgear must be listed');
  const itemById = new Map(catalog.items.map((i) => [i.id, i]));
  for (const id of bd1.itemIds) {
    const item = itemById.get(id);
    assert.ok(item, 'missing item ' + id);
    assert.ok(hasConfirmedAcquisition(item), 'unconfirmed acquisition ' + id);
    for (const field of ['image', 'icon']) {
      const ref = item[field];
      assert.ok(ref, 'missing ' + field + ' ' + id);
      assert.equal(ref.assetId, String(id));
      assert.match(ref.officialPath, /^items\/\d+(?:_art)?\.png$/, field + ' ' + id);
      assert.equal(ref.rights, 'not-cleared');
      assert.equal(ref.renderAllowed, false);
    }
  }
});

test('BD1 element forge exposes 10 stones and 23 fixed-element weapons', () => {
  assert.equal(bd1.eleForge.stones.length, 10);
  const regionIds = new Set(bd1.regions.map((r) => r.id));
  for (const stone of bd1.eleForge.stones) {
    assert.ok(regionIds.has(stone.region), 'unknown stone region ' + stone.id);
    assert.ok(stone.name && stone.elementName, 'missing stone labels ' + stone.id);
  }
  assert.equal(bd1.eleForge.fixedWeapons.length, 23);
  for (const weapon of bd1.eleForge.fixedWeapons) {
    assert.ok(Number.isInteger(weapon.id) && weapon.element && weapon.elementName, JSON.stringify(weapon));
  }
  assert.deepEqual(bd1.eleForge.upgrade, { maxLevel: 10, maxBonus: 0.6, handMultiplier: 1.75, exchangeRate: 3, chapterElements: ['火', '水', '風', '地', '聖', '暗', '念'] });
  assert.equal(bd1.worldBossLostDragon.id, 'giant_lost_dragon');
  assert.equal(bd1.worldBossLostDragon.headgear.id, 19295);
});

test('BD1 stageElements covers all 13 stages and replaces eleChart', () => {
  assert.equal('eleChart' in bd1, false);
  assert.deepEqual(Object.keys(bd1.stageElements).sort(), [...bd1.stageIds].sort());
  const maLake = bd1.stageElements.bd1_ma_lake;
  assert.deepEqual(maLake.monsterElements, ['暗 Lv2', '風 Lv3', '無 Lv2', '水 Lv1/4']);
  assert.deepEqual(maLake.official.map((o) => [o.target, o.attack]), [['水', ['風']], ['風', ['地']], ['暗', ['聖']]]);
  assert.deepEqual(maLake.safe, ['無']);
  assert.deepEqual(maLake.usable.map((e) => [e.name, e.min, e.max]), [['地', 0.75, 2], ['聖', 0.75, 1.5]]);
  assert.deepEqual(maLake.hidden, { id: 'leak', name: '讓特', element: '暗', level: 2, attack: ['聖'], rate: 1.5 });
  // 官方公告：馬來亞區地屬性每隻都打得動；沒有任何怪物缺少屬性標示。
  for (const [id, info] of Object.entries(bd1.stageElements)) {
    assert.ok(info.official.length && info.official.every((o) => o.min > 1), id);
    assert.ok(info.monsterElements.every((e) => !e.includes('未標示')), id);
    if (id.startsWith('bd1_ma_')) assert.ok(!info.avoidZero.some((e) => e.name === '地'), id);
    assert.equal(!!info.hidden, bd1.regions.some((r) => r.bossStage === id), id);
  }
  const lavaF1 = bd1.stageElements.bd1_lava_f1;
  assert.ok(lavaF1.specialNotes.some((n) => n.includes('鈽鐳巨人王') && n.includes('×3')));
  const lavaB = bd1.stageElements.bd1_lava_b;
  assert.deepEqual(lavaB.recommended.map((e) => [e.name, e.min, e.max]), [['水', 1, 2]]);
  assert.deepEqual(lavaB.avoidZero.map((e) => e.name), ['地', '火', '風']);
  assert.ok(lavaB.specialNotes.some((n) => n.includes('波伊塔塔') && n.includes('10%')));
  const marshB = bd1.stageElements.bd1_marsh_b;
  assert.deepEqual(marshB.recommended.map((e) => [e.name, e.min, e.max]), [['地', 1, 2]]);
  assert.deepEqual(marshB.avoidZero.map((e) => e.name), ['水', '風', '毒', '暗', '不死']);
  const relicB = bd1.stageElements.bd1_relic_b;
  assert.deepEqual(relicB.safe, ['無']);
  assert.equal(relicB.avoidZero.length, 9);
  assert.ok(relicB.specialNotes.some((n) => n.includes('墮落女武神') && n.includes('墮落')));
  const phantB = bd1.stageElements.bd1_phant_b;
  assert.deepEqual(phantB.avoidZero.map((e) => e.name), ['無', '念']);
  assert.equal(phantB.safe.length, 7);
});

test('BD1 card sets, gear sets, abilities, and GS calculations stay consistent', () => {
  const newCardSets = cardSets.sets.filter((s) => Number(s.id.slice(1)) >= 9);
  assert.equal(newCardSets.length, 9);
  for (const set of newCardSets) {
    assert.ok(set.members.every((id) => catalog.cards.some((c) => c.id === id)), set.id);
  }
  const boundlessGearSets = gearSets.sets.filter((s) => s.boundless);
  assert.deepEqual(
    boundlessGearSets.map((s) => s.id),
    ['south_sea', 'b1_lava', 'b1_marsh', 'b1_relic', 'b1_phantom'],
  );
  for (const set of boundlessGearSets) assert.equal(set.needT11, true, set.id);

  const bd1Multipliers = cardModel.bd1?.multipliers || {};
  for (const grade of ['bd1_normal', 'bd1_mini', 'bd1_mvp', 'bd1_hidden']) {
    assert.ok(Array.isArray(bd1Multipliers[grade]) && bd1Multipliers[grade].length > 0, 'missing card grade ' + grade);
  }
  let positiveGsCount = 0;
  for (const id of bd1Source.cardIds) {
    const card = catalog.cards.find((c) => c.id === id);
    const gs = cardScore(card, catalog.lapRules, 1, 'swordsman');
    assert.ok(gs === null || (Number.isFinite(gs) && gs >= 0), 'invalid GS for card ' + id + ': ' + gs);
    if (typeof gs === 'number' && gs > 0) positiveGsCount++;
  }
  assert.ok(positiveGsCount >= 70, 'expected >= 70 BD1 cards with positive GS, got ' + positiveGsCount);
  assert.equal(Object.keys(cardAbilities).length, 140);

  // Verify full gear-set special effects & decimal percentage summary merging.
  const phantom = gearSets.sets.find((s) => s.id === 'b1_phantom');
  const phantomLines = setBonusLines(phantom);
  assert.deepEqual(phantomLines.map((r) => r.pieces), [2, 3, 4]);
  assert.match(phantomLines[0].text, /技能冷卻 −5%/);
  assert.match(phantomLines[1].text, /念屬性/);
  assert.match(phantomLines[2].text, /時間超越/);
  const southSea = gearSets.sets.find((s) => s.id === 'south_sea');
  assert.match(summarizeSetBonuses(southSea.bonuses), /頭目 \+33%/);
});

test('BD1 enhanced preview, gear set eligibility, labels, and lookup shortcuts', async () => {
  const diff = await import('../src/equipment-difficulty.ts');
  const {tierLabel} = await import('../src/gear-sets.ts');
  const {findLookupResults} = await import('../src/site-lookup.ts');
  const preview = diff.BOUNDLESS_ENHANCED_PREVIEW;
  assert.equal(diff.gearVersionKey(preview), 'bd1:10:6');
  assert.equal(diff.gearVersionLabel(preview), 'T10・無際（精良品）');
  assert.equal(diff.gearVersionSuffix(preview), '・T10・無際');
  assert.equal(diff.gearEffectiveTier(preview), 11);
  assert.equal(diff.gearDifficultyMultiplier(preview), 1.08);
  assert.ok(bd1.stageIds.every(diff.isBoundlessStage));
  const southSea = gearSets.sets.find((s) => s.id === 'south_sea');
  const sand = gearSets.sets.find((s) => s.id === 'sand_dynasty');
  const piece = southSea.pieces[0][0].id;
  assert.equal(diff.gearSetPieceEligible(southSea, piece, preview), true);
  assert.equal(diff.gearSetPieceEligible(southSea, piece, diff.CHAPTER5_ENHANCED_PREVIEW), false);
  assert.equal(diff.gearSetPieceEligible(southSea, piece, {tier: 10, raid: false}), false);
  assert.equal(diff.gearSetPieceEligible(sand, sand.pieces[0][0].id, preview), false);
  assert.equal(tierLabel(southSea), '限 T10・無際');
  assert.equal(tierLabel(sand), '限 T10・第五章／英雄');
  const hrefs = (q) => findLookupResults([], q, 'route').map((r) => r.href);
  assert.ok(hrefs('無際篇章').includes('?page=stages&ch=60#boundless-summary'));
  for (const region of bd1.regions) assert.ok(hrefs(region.name).includes('?page=stages&ch=60#boundless-summary'), region.name);
  assert.ok(hrefs('屬性鍛造').includes('?page=stages&ch=60#element-forge'));
  assert.ok(hrefs('屬性石').includes('?page=stages&ch=60#element-forge'));
  for (const q of ['屬性剋制', '屬性相剋', '屬性表', '無際屬性', '波伊塔塔']) {
    const list = hrefs(q);
    assert.ok(list.includes('?page=stages&ch=60#boundless-summary'), q);
    assert.ok(!list.includes('?page=stages&ch=60#element-chart'), q + ' must not link removed chart');
  }
  for (const q of ['轉屬', '屬性轉換器', '忽克連']) assert.ok(hrefs(q).includes('?page=stages&ch=60#element-forge'), q);
  assert.ok(hrefs('失落之龍').includes('?page=events#world-boss-lost-dragon'));
  assert.ok(hrefs('黃龍天翼').includes('?page=events#world-boss-lost-dragon'));
  assert.ok(hrefs('南海秘境套裝').includes('?page=sets'));
});

test('BD1 stage note details cover all 13 stages with concise labels and expandable items', () => {
  assert.deepEqual(Object.keys(STAGE_NOTE_DETAILS).sort(), [...bd1.stageIds].sort());
  const stageById = new Map(catalog.stages.map((s) => [s.id, s]));
  const clock = (sec) => Math.floor(sec / 60) + ':' + String(sec % 60).padStart(2, '0');
  for (const id of bd1.stageIds) {
    const note = STAGE_NOTE_DETAILS[id];
    assert.ok(note && note.short.trim().length > 0, 'missing short label for ' + id);
    assert.ok(note.summary.trim().length > 0, 'missing summary for ' + id);
    assert.ok(Array.isArray(note.details) && note.details.length >= 2, 'missing details for ' + id);
    assert.ok(note.details.every((line) => typeof line === 'string' && line.trim().length > 0), 'empty detail line for ' + id);
    const stage = stageById.get(id);
    const finalBoss = stage.bossSchedule?.filter((b) => !b.intruder).at(-1);
    if (finalBoss) {
      const joined = note.details.join('\n');
      assert.ok(joined.includes(clock(finalBoss.seconds)), `${id} boss time mismatch, expected ${clock(finalBoss.seconds)}`);
    }
  }
  const banned = /客戶端|用戶端|伺服器|預設|參數|圖書館記載|參考血量|S12|S13|S14|S15|卡套|熔岩獸皮|雷吉亞狩獵|時間超越套裝|卡片）|×1\.05|×0\.8|1\.05×0\.8/;
  for (const id of bd1.stageIds) {
    const note = STAGE_NOTE_DETAILS[id];
    const all = [note.short, note.summary, ...note.details].join('\n');
    assert.doesNotMatch(all, banned, id + ' contains non-gameplay wording');
    assert.ok(note.details.length <= 3, id + ' should keep at most 3 detail lines');
    assert.ok(note.short.length <= 24, id + ' short label too long: ' + note.short);
    assert.ok(note.summary.length <= 30, id + ' summary too long: ' + note.summary);
    for (const line of note.details) assert.ok(line.length <= 110, id + ' detail line too long: ' + line);
  }
  const regionBossStages = new Set(bd1.regions.map((r) => r.bossStage));
  for (const hb of bd1.hiddenBosses) {
    const region = bd1.regions.find((r) => r.id === hb.region);
    const joined = STAGE_NOTE_DETAILS[region.bossStage].details.join('\n');
    assert.ok(joined.includes('8:00 隱藏王「' + hb.name + '」（10% 闖入，60 殺保底卡）'), region.bossStage + ' hidden boss line');
  }
  for (const id of bd1.stageIds) {
    if (!regionBossStages.has(id)) assert.doesNotMatch(STAGE_NOTE_DETAILS[id].details.join('\n'), /隱藏王/, id);
  }
  const relicB = STAGE_NOTE_DETAILS.bd1_relic_b.details.join('\n');
  assert.match(relicB, /暗 200%.*不死 175%/);
  assert.doesNotMatch(relicB, /其餘 \d+ 屬性 0%/);
  assert.match(relicB, /審判.*真實傷害/);
  assert.match(STAGE_NOTE_DETAILS.bd1_relic_b.short, /審判真傷.*半血轉不死/);
  assert.match(STAGE_NOTE_DETAILS.bd1_lava_b.short, /非水僅 10%.*地脈/);
  assert.match(STAGE_NOTE_DETAILS.bd1_phant_b.details.join('\n'), /虛無斬.*25%.*聖遺物碎片.*10 秒前/);
  assert.doesNotMatch(STAGE_NOTE_DETAILS.bd1_phant_f1.details.join('\n'), /隱藏王/);
  assert.doesNotMatch(STAGE_NOTE_DETAILS.bd1_relic_f1.short + STAGE_NOTE_DETAILS.bd1_relic_f1.summary, /攻速|降攻降速/);
});
