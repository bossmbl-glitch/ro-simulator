# RC21 法系、聖職、靈魂技能研究（2026-12-30）
本次是資料與數值元件審核，不是宣稱所有傷害已接入。已盤點 10 個登錄職業、65 個技能，27 個有 12/29 公開客戶端孤立傷害係數，63 個有登錄冷卻，2 個無固定冷卻投影。所有 65 個仍缺少完整同版事件鏈；不能把舊版文字和未標 semver 的先行版係數相乘後當成 JERRY 傷害。

|職業|登錄技能|係數|冷卻|
|---|---:|---:|---:|
|魔法師|9|0|8|
|巫師|6|6|6|
|咒術士|6|5|6|
|賢者|6|1|6|
|元素使|6|3|6|
|服事|8|4|7|
|祭司|6|2|6|
|大主教|6|2|6|
|悟靈士|6|2|6|
|獵靈士|6|2|6|
|合計|65|27|63|

## 證據
- HANS 0.28.31 技能圖鑑 `public/data/skills.json`，來源 `soul_linker-DllBVIRO.hz85ee6d4c.js`，SHA256 `111e988304356175eb7f1e45e7903b2ff90e9162b23f264e687796612e77178c`，[原站入口](https://ro.hans-webgametw.com/)。登錄文字與 wiki-review 人工整理需區分。此快照提供基礎資料及技能名義段數，不是目前實際事件。
- [12/29 公開技能模組](https://ro.hans-webgametw.com/build/soul_linker-DllBVIRO.hz79eb5811.js)，SHA256 `e89abb2669386aaf890bf938b48e77776df3c0eb8a6a1efbe51ffac76d110f67`。既有投影 `src/data/hans-20261229-skill-components.json` 及擷取器 `scripts/audit-hans-skill-components.cjs` 固定核對 AST helper ae=(base,growth)=>level=>base*(1+growth*(level-1))；matchingCalls 是相符 AST 調用次數，並非施放命中數。與圖鑑技能 identity 配合，來源版本 unknown，不能套給 JERRY。
- [12/29 主模組](https://ro.hans-webgametw.com/build/main-BNOcv2PN.hz961db821.js)，SHA256 `3bd9cc2d735a4b3c34f88e8fab955e0501a8f7761da0001f0c575f66f5cf36dc`，`src/data/hans-20261229-job-balance.json` 靜態 M/ER/ES/K/B/S 表，僅數值參考。舊版 `src/data/hans-job-balance-layers.json` 0.18.0 和 `src/data/hans-boss-skill-multipliers.json` 0.16.0 提供歷史層級，不能跨版組裝。 `src/damage-formula.ts` 0.19.1 ATK/MATK 層只是一部分；`docs/HANS_BOSS_BALANCE_20261127.md` 明示不能推論治療、所有召喚物或最終 DPS。
- 高階三轉 V0.37.0 參考 `src/data/hans-v0370-advanced-signatures.json` 是另一時點；JERRY 可用性待核，未自動乘入任何本次數值。

## 實作
`src/magic-skill-model-reference.ts`：
- 使用 pinned 圖鑑 SHA/version、登錄職業 ancestry，不接受未註冊或異職業技能。服事技能可在其合法後繼職業看到參考，但沒有自動視為已學。
- 65 招分類及有明確描述的段數、時間、條件、比例；只回傳歷史 catalog 文字的名義值和獨立 preview scalar/cooldown，不交叉相乘。
- 獵靈士靈魂爆炸提供 0.28.31 描述的孤立基礎式 30+7×明確輸入魂數（0–10），不產生總傷害或 DPS；不假設每次滿魂。
- 聖職聖擊是物理、神聖波動為後續事件；光獵為 ATK/MATK 較高值而非一律 MATK；治療的溢出恩典不能當作固定倍率；天使祈禱等承傷提高須加入條件場景，不當作自己的直接傷害。
- 火箭/冰箭/雷擊與岩刺等逐級增加發數，但初始發數無充分證據。四屬性漩渦四段、magnus_exorcismus 六段、審判三段等僅文字名義值；重疊、幾何、敵人仍存活、每段暴擊/雙重、元素/抗性、實際 cooldown 都未證實。凍結免疫不等於傷害免疫、signum_crucis 標記對不死系加成不等於直接傷害乘三。
- 拒絕將物理 Rolling Cutter 的 ATK、爆擊、職業和模式公式套到法術。

## 尚需查核
同一個確定版本：逐技能 SKILL factory 具體事件 subtype、傷害 helper 參數、ATK/MATK 基準與武器/職業限制、各段與觸發、雙重/爆擊規則、技能詞條／天賦／卡片實際乘法排序、技能層 RO_JOBMULT/S/M/ER/ES/K 適用情況、首領免疫與機制，才可提供完整自動傷害模型。未可觀察者使用既有實測模式，並顯示待確認而非 0 或伪造 DPS。

驗證：`node --test tests/magic-skill-model-reference.test.mjs` 三項通過，涵蓋 65 技能身份、正確 ancestry、缺值與異版拒絕、段數與係數不相乘、靈魂數範圍。
