# RC21 ranged and special professions — isolated skill evidence

Scope: existing JERRY private wiki, draft 61f8099, no upstream changes or
formal deployment. Complements the Archer/Hunter/Ranger, melee and magic
reference modules. This is evidence coverage, **not automatic DPS coverage**.

| Catalog group | Registered skills | Dec29 base + growth found | Dec29 cooldown found |
| --- | ---: | ---: | ---: |
| 吟遊詩人／舞孃 bard | 6 | 2 | 6 |
| 宮廷樂師／浪姬舞者 minstrel | 6 | 3 | 6 |
| 武道家 monk | 6 | 5 | 6 |
| 修羅 sura | 6 | 4 | 6 |
| 跆拳少年 taekwon | 5 | 4 | 4 |
| 拳聖 star_gladiator | 6 | 3 | 6 |
| 拳皇 star_emperor | 6 | 2 | 6 |
| 忍者 ninja | 5 | 3 | 5 |
| 影狼／朧 kagerou_rank3 | 6 | 4 | 6 |
| 神槍手 gunslinger | 6 | 5 | 6 |
| 叛亂者 rebellion_rank3 | 6 | 5 | 6 |
| 超級初心者 super_novice | 2 | 1 | 2 |
| **Total** | **66** | **41** | **65** |

## Sources / scope

* Existing `public/data/skills.json`: reviewed HANS V0.28.31 descriptions,
  catalog source SHA 111e988304356175eb7f1e45e7903b2ff90e9162b23f264e687796612e77178c.
  Counts are stated waves/projectiles/opportunities, not actual event counts.
* Existing `src/data/hans-20261229-skill-components.json`: separate HANS
  snapshot, source SHA e89abb2669386aaf890bf938b48e77776df3c0eb8a6a1efbe51ffac76d110f67,
  checked 2026-12-29. Its version label is null. It is not the V0.28.31 source
  and cannot be represented as having that version. The value from
  `hansSkillComponent` is an isolated numeric component for an explicit level,
  not a complete hit or cast.
* Exact job ancestry via `jobSkillReference`: no false "Sniper" or separate
  unavailable Dancer/Wanderer job IDs; only catalog identities. Existing
  kagerou/rebellion aliases resolve to their actual third job.
* 25 missing components include damaging skills (shuriken, kunai,
  dragon_tail, reverberation, shadow_warrior, flash_kick, nova_explosion,
  plus reactive/control damage); **unknown is not 0 or support-only**.
  The missing cooldown is counter_kick (a conditional reaction).

## Implemented interfaces

* `rangedSpecialSkillReference(catalog, job, skill, level)` returns separate
  description evidence and new snapshot numeric components, ancestry-checked.
  All 66 have old descriptions. `fullDamage` and `dps` explicitly stay null.
* `specialConditionalReference(catalog, job, skill, input)` is old-description
  only, requiring explicit scenario conditions:
  * 叛亂者 神之雷鎚: pre-existing mark, true ×1.5, false ×1.
  * 浪姬／宮廷樂師 金屬之音: stunned target, true ×1.5, false ×1.
  * 超級初心者 破格一擊: explicit number of distinct first-rank skill categories,
    ×(1 + 0.08 × min(count, 6)). No inference from skills or gear.
  * 跆拳少年 還擊踢: positive explicit level, reference trigger interval
    max(1, 3.6 − 0.4 × (level−1)) seconds. This is not auto-cast cooldown.
  * 叛亂者 龍尾: explicit marked enemy count; up to 3; if 0, strongest
    enemy 60%; if marked, primary 100% and nearby 40%. Not hit totals.

These facts must not automatically multiply the newer Dec29 components or
a measured hit, nor be applied to JERRY without same-version validation.
Future full damage models need exact attack/MATK selection, source-backed
coefficient/group overlap, level rules, hit-event logic, crit/double behavior,
cooldown and timing, target selection/position/geometry, gear/talent effects,
and both mode/version rules. Mark and soul/HP dependencies are not guessed.

Tests: exact 12/66 counts; 41 numeric bases; 65 cooldowns; ancestry and alias
checks; rejected wrong SHA/job/invalid levels; multi-wave count not used to
multiply damage; isolated conditional boundaries. No existing file edits.
