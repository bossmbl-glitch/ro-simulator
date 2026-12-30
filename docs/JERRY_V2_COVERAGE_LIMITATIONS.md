# JERRY V2 既有 39 特效查核（RC3 可審計證據）

範圍：凍結 `dummy-v2-engine.ts`、`dummy-v2-triggers.ts`、`dummy-v2-scene.ts` 的 39 個 canonical 模型，另 9 種英雄精確登錄。兩個 V2 分支在同場景使用**同一參數登錄**，以 `newer=false/true` 控制部分程式公式，不是同版遊戲 A/B 實測或兩歷史遊戲版本的準確重播。既有來源在 `hans-card-abilities.json` 基準 SHA af61b56281bf14056fed02d1b9766f54022ea6abc29967bb10cc2285fee23a9d；描述由專案 card-abilities.ts template / HANS 0.28.40 expansion 值生成。未將這些來源提升為可確認現行 Jerry 實戰數值。

## 共同限制
- 固定圓周位置、唯一主頭目旗標、固定 HP、規律傷害與技能波，不提供實際每目標菁英／不死／死亡、命中來源與 AoE、閃避、攻擊者與施法狀態。
- 暴擊是確定性 carry，平均命中是 0.97/0.03 平滑、近期3秒DPS只包含直接命中及其條件增傷/伏擊，不是全傷害。
- 同類只取一項、英雄優先／同旗標最高登錄階，是模型決策而非已核實遊戲疊卡或英雄優先。特效二次命中、套裝及增傷乘區互動未核。
- v2 raid/expedition 場景不具 PVP/公會戰/主戰場/世界王或傭兵完整限制旗標。
- 現有「已建模」為參考部分而非「遊戲已驗證」；本次不修改原引擎、版本、DPS結果或凍結歷史。

## 優先缺項

| 特效 | 可核對的來源與不同 |
|---|---|
| 能量線 4374 | 圖鑑頭目及菁英優先，實作純距離最近；缺所有目標種類與真實連結清單 |
| 永夜標記 4485 | 圖鑑王或菁英，實作只有 mainBoss；缺標記候選與有效時間 |
| 地獄火柱4487 / 範圍持續4330 | 圖鑑為範圍技能（火柱另需暴擊），模型無AoE/傭兵事件旗標 |
| 變異連射4675 | 圖鑑 killAdd/maxB，模型只有固定初始彈跳次數 |
| 王之詛咒4601 | 圖鑑頭目或不死系，模型僅主頭目 |
| 守衛反擊4673 / 免傷反射4128 | 每攻擊者冷卻／攻擊者反射，模型用全局冷卻及固定主目標 |
| 化身4990 / 孵化4682 | 需要明示閃避與攻擊類型；現模型只規律受擊（捕捉條件亦拒零傷受擊） |
| 炸彈4243／魔王之血4989／冥犬4689 | 治療、HP代價及護盾等非直接輸出部分未接真實HP |
| 暗影領域4691 | 非頭目真實凍結及完整期間傷害事件缺；可變debt遇重疊會重置，但基準登錄25s/2s自身不重疊，不宣稱現有基準一定發生 |

## 兩模型自身分支差異

九卡具有自身 `newer` 分支：4430 伊夫利特、4997 火山爆竹、4675 變異連射、4147 惡魔之鐮、4487 火柱、4993 冬至、4485 永夜、4677 沙狼、4682 孵化。其餘30卡自身相同，仍可能因共同基礎命中／招牌／其他卡的交互而數值不同。精確的每卡實作、缺項、必要場景輸入與分支差異全部記錄為 `src/effect-v2-coverage-limitations.ts` 的 `V2_COVERAGE_LIMITATIONS`，一對一對應39效果（不重複列 direct 或 pillarBurn）。

## 介面整合

- `V2_SHARED_MODEL_LIMITATIONS` 可列於模型說明；`V2_COVERAGE_LIMITATIONS[effect]` 回傳 id、severity、modeled、limits、missingInputs、branches。
- `v2CoverageEvidence(registrationId, level)` 使用登錄 ID（不是隨意加偏移的 catalog id）與明示登錄階 1–22，回傳精確基礎/英雄 param、cardAbilityText、來源hash、runtimeVerified:false。沒有精確參數則 undefined，不補英雄原卡或將未知等同0。
- `V2_SOURCE_READY_CANDIDATES` 為新版本改善清單。缺場景事件輸入者需新契約；沒有缺欄也不可默默改凍結模型，應另版本驗證。此批不修歷史輸出，不傳參數到計算器，純 display evidence。
- 測試 `tests/effect-v2-coverage-limitations.test.mjs`：39 canonical、9 hero ×22 exact ranks、來源SHA、九個分支、具體缺項與 evidence lookup 不變更引擎/registry。

## 迴旋斬雙重施放（RC27 查核，非實機）
既有 0–100% 雙重施放率不會產生額外命中；大於 100% 只按既有溢出模型增加同一筆直傷。若卡片讀取該命中，也只會讀較大的原事件傷害，而非第二個命中事件。這是現有模擬器的限制，不是 JERRY/HANS 遊戲規則的結論。真正獨立第二波的施放時序、命中/暴擊收據與天賦伏擊資格尚未取得同版證據；不修改引擎或歷史戰報，不以另一版補洞。
