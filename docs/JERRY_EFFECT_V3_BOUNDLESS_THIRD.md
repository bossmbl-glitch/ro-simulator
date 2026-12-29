# JERRY V3 final boundless reference batch

Standalone `simulateEffectV3BoundlessThird({schema:EFFECT_V3_BOUNDLESS_THIRD_SCHEMA,mode,cards,events,cardStep})`. Four conditional numeric model handlers (27360, 300019, 300148, 300195) plus one display-only known unsupported handler (300009). No changes to previous V3 reference modules, V2, role/inventory, or publication. Shared exact source resolver preserves catalog/registry/slot ID, level, baseline numeric hash and HANS description source (numeric baseline SHA-256 af61b56281bf14056fed02d1b9766f54022ea6abc29967bb10cc2285fee23a9d; local `hans-card-abilities.json` and `hans-mvp-descriptions.json`). These five and pairing helper 27225 are exact ordinary IDs only, legal lv1–6/8–12; no fabricated raid variants. Model only, not current server verification.

| ID | Conditional model | Unresolved |
|---|---|---|
| 27360 火魔巫師 | Explicit successful eligible hit, ready interval, observed/scenario roll, confirmed damage base/origin and actual live targets within 3m registry radius. If exact unique 27225 is equipped and caller confirms pair applicability, use registered `setMult` 1.3 on base multiplier. | Origin and exact base unspecified in display, pair trigger rule requires explicit scenario confirmation. Competitive code not interpreted. |
| 300019 骷髏貝勒斯 | Explicit 8s opportunity, prior phase, confirmed forward geometry and ≤4 live selected targets within 6m; supplied base × exact level multiplier. Exact unique 300195 partner and confirmed applicability enables registered pair multiplier. | First phase, target priority, base and exact pair scope not inferred. |
| 300195 封印波伊塔塔 | Explicit 10s opportunity and source cycle, four actual confirmed indexed ticks with caller-confirmed first phase and 0.5s spacing; actual base and within 2m targets per tick. | No automatic ticks, overlapping cycles or guessed first tick. No total DPS from full theoretical uptime. |
| 300148 深海海神 | Structured levels empty; parse exact displayed level coefficient, 8 hits/5 targets cross-checked against mechanic registry (r2). Explicit 8th eligible hit, confirmed range-stat operand/unit, key effect inactive and supplied actual targets: basis × 2 × (1 + rangeStat × displayed coefficient). | No raw precision beyond displayed decimal, unknown key modifier/range-stat unit/selection/base not inferred. |
| 300009 光譜等離子體 | Display-only `known-unsupported` calculation; per-level text parse 1 target 10% DPS, double-cast coefficient, cast trigger and registry range 8/window 1 (window unit not interpreted). Explicit cast and eligible supplied target record a displayed-rule row. | No numeric DPS, duration/cadence/stat-unit or key interaction evidence. Avoid duplicate unsupported row with earlier cast-batch route. |

Exact registry pairCard metadata is retained as relation provenance (27360→27225, 300019→300195), with unknown applicability or duplicate partner not treated as a no-bonus outcome. Discovery +5%/+5%/+3%, respectively 27360/300019/300195, explicitly separate from damage and already in card panel. Restricted modes return unknown, not a zero or globally halved assumption.

## Trace consumer

Chronological events with unique IDs, observed/scenario source. `basis` includes numeric amount, basis kind and confirmation; `originConfirmed` required for area hit geometry. `targets` actual supplied list, forwardConfirmed required where relevant. Source ID, exact parameters, `precision:registry|display-rounded`, and explicit damage `basisKind` are retained. The model never generates actual combat events or adds eligibility, counter, discovery or displayed rule to damage. For integration, 300009 route should remain unknown numerical coverage and be rendered as text only, not upgraded to a computed rate.

## Verification

`node --test tests/effect-v3-boundless-third.test.mjs` covers exact IDs/levels, unsupported mode, duplicate, registered pair, readiness, hit/roll opportunities, target geometry/caps, phase/tick identity and display-rounded formula/unsupported text. No private role data or source game code shipped.
