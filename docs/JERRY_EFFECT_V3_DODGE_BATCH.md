# JERRY V3 受傷／閃避事件參考（獨立候選）

本批 4457、4509、4510、4516、4525、4672：使用既有 catalog 的普通卡精確 ID，登錄階 1–22 僅供來源數值參照，不宣告合法實裝。保存既有參數 SHA 與描述版本/SHA；4457/4509 的數值 levels 陣列實為 22 個空物件，只有逐階描述文字的顯示精度，標記 `display-rounded`，沒有捏造高精度數值。其餘 `registry`。4525 文字取自專案模板，4672 取自 0.28.40 expansion 文案，provenance 使用各自本機來源 SHA，並非誤標同一份 HANS MVP 文案。所有測試是合成案例，未驗證遊戲 runtime。

|卡片 | 可核算的參考事件 | 保留待核 |
|---|---|---|
|4457 月蝕夢魘|確認受傷 HP loss、實際 active stack 數；獨立穩定窗的 (DPS × 5% × stack × (1 + 持續傷害率 × 顯示係數))|來源 `trigger.stacks=6, secs=5, r=3, max=5`；不猜 max 語意、疊層/刷新/目標數/首相位；蜂后王漿 `stk=2` 觸發規則未核|
|4509 蜂群|明示實際蜂數/召喚事件；確認窗內固定蜂數後 (DPS × 5% × 蜂數 × (1 + 閃避率數值 × 顯示係數))|來源 `every=2, life=8,maxN=4,range=8`；every 是召喚/攻擊週期和首相位未核，不自行排程；時之沙漏 `life=3` 組合規則未核|
|4510 獅鷲俯衝|已確認 CD ready 的閃避，移速作獨立狀態；下一次合格命中、已 armed 的倍率|移速時間後下一擊強化是否逾期、未消耗的重疊重置未核；不把移速當傷害|
|4516 香蕉雨|已確認 CD ready、獨立 RNG、實際範圍活目標以及呼叫方獨立傷害基礎 × 登錄倍率|基礎究竟是平均傷害/該次傷害未核，不自選。女王之針 27209 與 setMult 組合未核及特殊場景未知|
|4525 墨汁|已確認 CD ready、明示受擊與 roll，實際範圍非頭目暈眩時間|未核實際控制抗性，不把暈眩當額外 DPS|
|4672 原型殘影|已確認 CD ready 的閃避/殘影視窗，明示 copy 是傷害比例的獨立情境，實際匹配消失事件之範圍爆炸|複製命中是否傷害比例或其他機制未核，不能當 RNG；閃避系數組合方式需明示獨立運算假設，不自動適用，特殊場景減半聯動細節未核|

## 整合接口
- `replayEffectDodgeBatch({schema:EFFECT_DODGE_SCHEMA,mode,cards,events,activeKeys})` 是獨立純函數，接受 start(time=0)、hurt、dodge、hit、rate-window 和 decoy-expire；事件各自唯一 ID、有序、證據標籤 observed/scenario，合格事件必須明示。初相位不預設 ready，`readyBefore` 屬實際/情境條件；確認後才可依最短 CD 判斷，未明示 roll 不產生 RNG。命中傷害、機率、閃避、HP 與目標皆是外部輸入。
- rate-window 必須明示整段 `confirmedThroughout`、active count、獨立 DPS 基礎與已標準化 stat fraction；duration 不超過登錄的單次效期。回傳獨立 referenceRate / referenceAmount，不按目標數擴張、不合成實戰總量。兩張與無際鑰匙有關的卡必須明示 `activeKeys`；若已持有相關鑰匙或不知持有狀態，保留 unknown。
- 所有半徑 target list 的距離須以呼叫方已確認的效果中心提供；輸出只計活且範圍內目標。沒有已知實際範圍、傷害基礎、爆炸消失或時間相位，不推測。
- 同類重複／英雄／不明副本偏移 ID 不套用普通卡，非 ordinary 模式一律 unknown。輸出是可獨立映射到主事件表格的 referenceOnly trace；state、rate、modifier、damage、control、eligibility 分開，不改 V2、角色、歷史、卡冊、GS 或正式網站。
