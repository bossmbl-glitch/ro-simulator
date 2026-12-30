# RC22 條件試算與資料來源界線

2026-12-30 台灣時間，RC21 候選 tree b810e5a52731965c69f9df43e4949adf37b826e3 之後的獨立開發；不得提前覆蓋 RC21 私人發布來源。

## 三來源規則

依使用者提供沿革，咖啡 → HANS → JERRY；是否只有係數不同尚未驗證。咖啡公開原始碼 https://github.com/hauserJr/coffee-surviors 僅供機制溯源（末版改過參數），不執行、不改動、不搬入原始碼或數值。不把咖啡係數或 HANS 先行資料回填 Jerry。只使用同版可核對的基值、效果與條件；共同算法亦須有同版來源或對照測試，不能因沿革直接視為相同。

- Jerry 現行：本地封存 catalog V0.28.31，公開 repo 固定版本。
- HANS 先行：公開試算站 https://ro-hans-calculator.pages.dev/#damage、/#jobs（公開 V0.37.0 參數，非實戰認證）。
- Coffee：另立來源、commit SHA、原版/末版差異及不確定項；不作玩家預設參數。

## 直接實作（非完整 DPS）

- Jerry 明示條件：獵人 3 招（含只有三次俯衝文字證據）；近戰十字撕裂 0–5 層、聖十字/審判不死條件；法系 16 招，8 招有數字基礎，8 招僅有條件倍率。所有必要條件預設未指定，無默認倍率；合適時使用既有舊版普通目標核一次。首領、混合威力或缺基傷只列已知基礎／倍率，不偽造最終命中。角色、配裝、技能切換清除選擇。
- HANS 明確事件：朔月腳、閃電衝擊、普通/定時爆散陷阱、座狼突襲，逐一指定主/副目標命中數，0 與未指定分離。正確實裝職業及普通遠征小怪可算角色普通傷害估算，未驗證的職業或模式只顯示基傷。另有「本次合計」，不是 DPS；不套用至 Jerry。
- 新增 39 項條件/相關既有單元測試已實際全通過，typecheck/build/公開產物安全檢查通過；完整 CI 與實際遊戲仍待驗。

## D51–53／G05 驗收分工（讀表、非實測）

來源：Muse D51–53，Gemini G05 分類，重核對封存技能資料。原始 ID 以實際 catalog 為準。

|技能|同版可核對條件|下一步/不可直接推定|
|---|---|---|
|blitz_beat|三次俯衝|舊基值未知，三段排程不是三次實際命中；先行主33/周23.1 不回填|
|double_strafe|CD 0.9|箭數和基值待核|
|claymore_trap|設置2、第一踩爆、12秒|第二陷阱行為、基值未知|
|bowling_bash|2連擊、後方60%|基值未知|
|cross_impact / dark_claw|54 七道 / 32 三道兩目標|不可推定每一道或整招基值|
|shadow_warrior / flame_launcher / reproduce / reverberation|3刀、3段、6次、2爆|明示段數，尚無同版基值及命中分布|
|beast_strafing / aimed_bolt|75、頭目菁英+50% / 184、暈眩×2|條件已實作，驗首領模式與實戰|
|cross_ripper_slasher|71、0–5層每層+12%、消耗|已實作並測試，尚缺自動事件串|
|soul_explosion|30+每魂7、0–10魂、周圍一半|已實作單次情境，不推整場資源產生|
|enchant_poison|每秒5、3秒|待核觸發/刷新與倍率，不能自動加入整場|
|firebolt/coldbolt/lightning/soul_strike/earth_spike/esma|每級多一段|Lv.1 固定、同版基值未知|
|hindsight / auto_shadow_spell|普攻45%/技能命中20%追加|追加招基值與實際事件判定未知|
|new_moon_kick|舊版周圍一半、基值未知|先行主440/周220可並列，不回填|

D54（盧恩、皇家、機械）及 D55（咒術、元素、獵靈士）有分支互斥、單擊與整招、技能觸發資料回報，須逐項比對來源後擴充 HANS reference；D56 其他職業待驗。D57 咖啡原始碼獨立溯源。禁止把交件或研究員說法當成程式測試/實測。

## 咖啡溯源第一批（唯讀，已核對版本固定）

- [最早可取得的保存檔 ec324af](https://github.com/hauserJr/coffee-surviors/tree/ec324affb1d1c269c1f8ae22d1ef2aa55ecfdcf2/reference)：保存清單 `reference/assets-lock.json` 指向官方原始 build 9742f92f6；`reference/shared.js` 的 SHA256 `83087b4ecd2c472c9e02047932cc336ea26aea770d78f9e86ef6396091a561ee` 與清單記錄相同。repo 最初重建原型 4de9d3b 本身不是原版官方程式。其後 reference 更換 build 7e733d390（c68cb54）；比較時不能忽略上游迭代。
- [最後 repo 9d8a8a5 admin](https://github.com/hauserJr/coffee-surviors/tree/9d8a8a5744627c3b937b49a2f166ea566c03bc88/admin)：存在可配置職業技能及運行期等級設定，二連矢 admin 冷卻 3 vs 原始 0.9、箭雨 admin 10 vs 原始 3.2，另有 damageScale 1.5。原始處理器與最終管理參數分層，不應互相替代。
- 獵人例：原始 Coffee 二連矢 31.7333、閃電衝擊 15、爆散陷阱 42、動物猛擊 30、幻影箭 46；HANS 公開先行參考分別 37.3333、33、69、75、102（所列只是相應公開基傷口徑，未宣稱各版完整係數一致）。11 個弓箭手/獵人原始基值處理器在 Coffee 保存版與兩個後期 bundle 均未變，但可配置執行參數不同。已證實不能直接使用任一 Coffee 基值填補 Jerry 缺項。
- 可參考語意：獵鷹三次排程/周圍0.7比率、陷阱普通與定時獨立事件等結構，只有查到 HANS/JERRY 同版證據時才接入各自模型。無同版證據時只列待驗假說。Coffee 原始碼不執行、不發佈、不納入站點產物。

14:12 驗證更新：條件及 HANS 明確多目標試算已接至木樁結果頁，切版互相隔離，選項皆先空白，實際 390 與 1280px smoke 通過（暈眩 ×2、獵鷹主/副基值、切版與重新選技能重置）。資料研究 D54–56 已收到，仍須來源驗證；正式 main 未變。
