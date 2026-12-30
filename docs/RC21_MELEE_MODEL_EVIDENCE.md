# RC21 近戰系技能模型證據補查（2026-12-30）

基準遠端候選 `61f8099033848b0a0bd930603f544395afec38a5`。範圍包括劍士、盜賊、商人三條職業樹，含二轉與三轉。此文件新增證據參考模組，尚未接入木樁正式執行路徑，不宣稱新增完整傷害模型。

## 資料來源與版本邊界

- `public/data/skills.json`：HANS V0.28.31，來源 `soul_linker-DllBVIRO.hz85ee6d4c.js`，SHA256 `111e988304356175eb7f1e45e7903b2ff90e9162b23f264e687796612e77178c`。技能說明、事件形狀和條件倍率由此核對。
- `src/data/hans-20261229-skill-components.json`：12/29 公開登錄快照 SHA256 `e89abb2669386aaf890bf938b48e77776df3c0eb8a6a1efbe51ffac76d110f67`。明確的 base、levelGrowth 和 cooldown 是獨立參考；實際版本欄為 null。與圖鑑核對身分，不等於兩者合併得到傷害公式。
- `src/data/hans-v0370-advanced-signatures.json` 為獨立 HANS V0.37.0 參考；不可套入 JERRY 或 V0.28.31。
- 現有 `src/current-dummy-skill.ts` 與 `src/dummy-v2-adapter.ts` 只對 rolling_cutter 有現成自動計算能力。其餘不得偷用 rolling cutter 的攻擊力／多段／暴擊／觸發規則。
- 此輪未取得雜湊相符的完整原始客戶端事件處理證據，也沒有同版遊戲內戰報。任何未知保持 unknown。

## 逐職業覆蓋

| 職業 | 圖鑑技能數 | 12/29 有獨立 base/growth | 尚缺獨立 base/growth 的技能 ID |
|---|---:|---:|---|
| 劍士 | 8 | 4 | sword_dance, provoke, endure, hp_recovery |
| 騎士 | 6 | 4 | charge_attack, bowling_bash |
| 十字軍 | 6 | 3 | spear_quicken, shield_charge, auto_guard |
| 盧恩騎士 | 6 | 4 | giant_growth, dragon_breath |
| 皇家禁衛隊 | 6 | 4 | inspiration, prestige |
| 盜賊 | 8 | 6 | hiding, shadowstep |
| 刺客 | 6 | 3 | enchant_poison, venom_dust, cloaking |
| 流氓 | 6 | 3 | back_stab, divest_weapon, graffiti |
| 十字斬首者 | 6 | 4 | poison_smoke, hallucination_walk |
| 魅影追蹤者 | 6 | 1 | masquerade, fatal_menace, feint_bomb, reproduce, auto_shadow_spell |
| 商人 | 7 | 3 | cart_rush, vending, crazy_uproar, enlarge_weight |
| 鐵匠 | 6 | 5 | weapon_perfection |
| 鍊金術師 | 6 | 1 | demonstration, call_homunculus, summon_flora, potion_pitcher, chemical_protection |
| 機械工匠 | 6 | 2 | cold_slower, flame_launcher, neutral_barrier, silver_sniper |
| 基因學者 | 6 | 4 | hells_plant, mandragora_howl |
| **合計** | **95** | **51** | **44（包含輔助、召喚、持續狀態及直接傷害；不得當成零傷害）** |

現有 rolling cutter 是上述唯一已有自動直傷路徑，另外 50 個有基礎係數的技能仍非完整模型。

## 本輪可執行新增的孤立公式

`crossRipperCounterReference` 僅接受確切圖鑑 SHA 和明確整數層數 0–5：
| 已累積迴旋 | 十字撕裂斬局部乘數 | 施放後 |
|---:|---:|---:|
| 0 | 1.00 | 0 |
| 1 | 1.12 | 0 |
| 2 | 1.24 | 0 |
| 3 | 1.36 | 0 |
| 4 | 1.48 | 0 |
| 5 | 1.60 | 0 |

依圖鑑 rolling_cutter 的「每轉一圈累積 1 層（最多 5 層）：下一次十字撕裂斬每層 +12% 傷害」及 cross_ripper_slasher「用掉全部迴旋計數」。失效／未提供層數返回 null，不假設 0。技能描述的四敵四刀與鄰敵命中不等於主目標四次；不乘四、不接全傷害。12/29 係數 71、成長 20%、冷卻 7 秒另外顯示，但不與 V0.28.31 條件乘數自動合成為有效傷害。

毒攻：venom_knife 基礎 62、成長 20%、冷卻 1.94；envenom 基礎 71.333…、成長 20%、冷卻 0.5。enchant_poison 描述有 12 秒附毒期間、每秒 5 點隨 ATK 增加、持續 3 秒，但 ATK 增長和疊加／刷新、事件時點仍缺。六個毒技能一律禁止由基礎值推算毒跳傷、總毒傷或 DPS。

其餘可核對的多段說明在 `melee-skill-model-reference.ts`，例如音速投擲八刀、十字斬首七斬、連刺三次、百矛五槍且鄰敵一半、強酸火煙瓶五瓶等，屬事件形狀證據，尚不是已驗證每擊公式。三角射擊三箭、礦石雨六礦石、十字撕裂四刀均不能自動當成單一敵人命中相等次數。

## 接入前仍須核對

每招需從同一版、可驗證的公開客戶端事件路徑或實測取得角色能力使用（ATK/MATK/HP/特殊轉換）、普通與派生事件係數／多段與目標分配、傷害類別屬性、暴擊／雙擊資格、有效冷卻與施法/延遲/持續排程、職業天賦與進階三轉倍率、額外命中狀態與卡片觸發序、JERRY／HANS 版對應、完整案例。缺少這些不能宣稱全職業自動計算完成。保留手填實測路徑與未學習，不把未知顯示 0。

測試：`node --test tests/melee-skill-model-reference.test.mjs` 3/3 通過；逐職業與圖鑑列表一致、95/51 覆蓋，正確 0–5 計數且異常輸入 fail closed，毒跳未知，事件形狀不當 DPS。
