# JERRY current special/extended job descriptors (RC21)

Only use `public/data/skills.json` archived HANS 0.28.31 (source SHA
111e988304356175eb7f1e45e7903b2ff90e9162b23f264e687796612e77178c) and the
existing JERRY current legacy model. The descriptor does not apply newer
HANS factors, attempt to derive a total DPS, or change any shared engine.

28 of the 66 registered skills have a positive archived base and a sufficiently
supported single-power route for an independent single-hit estimate.
Exact ancestry is checked; the real character job, not an inherited skill owner,
must select JERRY's existing M/K/S factors in the caller.

| Job | Declared descriptors |
|---|---:|
| bard | 1 |
| minstrel | 1 |
| monk | 5 |
| sura | 2 |
| taekwon | 0 |
| star_gladiator | 3 |
| star_emperor | 2 |
| ninja | 1 |
| kagerou_rank3 | 3 |
| gunslinger | 6 |
| rebellion_rank3 | 4 |
| super_novice | 0 |

The monk and star groups use explicit archived melee tags. For arrows,
thrown weapons and guns, ranged routing is a **model assumption from archived
physical projectile/weapon-family descriptions**, not a live-server proof.
Where the archive does not identify a single-power route (music effects,
mixed magic/physical, Taekwon), or damage depends on a missing HP/mark/soul/
stun/category/stack input, the descriptor stays null. In particular, the
Super Novice's Breakthrough is conditional on first-job categories and no
unconditional simulation is claimed. All these gaps remain in the JERRY
coverage register, not zero damage.

Base is level-one archive value. This module does not establish universal
growth, actual number of hit events, critical or double eligibility, enemy
defense, cooldown cadence, skill-specific condition effects or server damage.
The returned notes identify the baseline estimate; source version scope is
archived JERRY, not newly patched HANS. No changes to current engine or site.
