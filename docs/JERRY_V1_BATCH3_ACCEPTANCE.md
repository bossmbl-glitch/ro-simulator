# JERRY V1 第三批整體驗收接續矩陣（2026-12-29 06:33，UTC+8）

本頁追加至第二批 `JERRY_V1_ACCEPTANCE.md`，保留既有歷史。依管理分支核准 V1 範圍、Issue #16 A–G 及 GitHub 實際結果；候選測試通過不等於遊戲實戰正確、完整 V1 完工或發布核准。不得以合成測試資料冒充同版遊戲證據。

## 可供審查的候選節點

- 正式站仍為 main `d744708dca25b9a2fc63900716d270b2df40b626`，未部署 V1。已核對其是 #54 祖先；截至 #54 `771a0ada05f94f5b425f332d91efc75f01feced1`，累積 44 個提交、102 個變更檔案（不是44個已交付功能）。保留原 Draft 堆疊與管理分支；不得直接推 main、force、擅自合併或發布。
- 前一完整遠端通過：[#53](https://github.com/bossmbl-glitch/ro-simulator/pull/53)，head `9ea91185da6c8e0890ef0c36b6eddaf495395f67`；[push CI 52396629117](https://github.com/bossmbl-glitch/ro-simulator/actions/runs/52396629117) 明確 verify 成功、447/447 本地單元、31/31 browser smoke、逾時 0、失敗 0、公開產物檢查成功（rawGameCodeShipped=false），deploy skipped。瀏覽器測試 31 支是腳本數，不是完整需求數。
- 最新完整遠端通過：[#54](https://github.com/bossmbl-glitch/ro-simulator/pull/54)，角色保存稿難度相依；[push CI 52398392806](https://github.com/bossmbl-glitch/ro-simulator/actions/runs/52398392806) 448/448 單元、31/31 browser smoke（失敗0、逾時0）、型別、公開 build/dist 與安全檢查全部通過，deploy skipped。
- 後續 [#55](https://github.com/bossmbl-glitch/ro-simulator/pull/55) 難度係數 A/B 候選 `a7e7076a0bd9b539fb04427c52af72d413711386`（#54 parent），450/450 本地、型別、雙旗標公開 build/dist PASS；候選係數格式及算術比較不進入任何角色計算。[push CI 52399895804](https://github.com/bossmbl-glitch/ro-simulator/actions/runs/52399895804) 已排程，尚未取得完整遠端驗收證明。
- 第三批增量細節、逐步單元與限制見 `JERRY_V1_BATCH3_PROGRESS.md`，每個 PR 須以實際 head 與匹配 push run 核對，不可混用其他提交的綠燈。

## A–G 現況與遺留驗收

| #16 驗收面向 | 實際候選證據（截至上述節點） | 仍未完成／限制 |
|---|---|---|
| A 舊 v1／移機碼／Google appdata | #25–28 角色、原始備份、庫存交易保存，損毀拒絕；#31–32 收藏與圖鑑帶入相容；#34–35 歷史快照；#47–48 管理備份僅同前綴或空白；#51 已提交跨分頁防覆寫，舊輸入保留。#53 對應完整舊 v1／公開狀態 smoke 過。 | 沒有實際 Google 帳號登入、跨裝置同步實測或全部同時寫入 CAS 安全保證。管理備份未加密，不混入角色與卡冊。保持原認證。 |
| B 同輸入面板、GS、DPS、技能與共用公式 | #32 觀測基準區隔，#33–35 freeze GS／原木樁 DPS；#52–53 exact 40 職業祖系技能與已計專屬增傷來源；#36–42 v2 對照；#44–46 診斷事件及比較。 | 不是全部職業實際已學/等級/被動／進階三轉效果；非完整同版實戰推估。v1 預設不變；v2 仍唯讀，伊芙莉特刷新在 16/320 合成比較案例與 v1 不同，未有遊戲實證釐清。未知不能當零。 |
| C 實際庫存交易及模擬隔離 | #26–28、#43 收入／絕對張數／撤銷與防重送、不相關異動、保存失敗；#49 同名分組及目前方案升階缺口；#50 exact 卡冊反查，角色武器方案分列；#51 兩頁防止陳舊快照覆寫新提交。 | 真實合成與插卸規則未核，不啟用推測物理轉移；raw 反查不視為真實占用或跨角色總數。實際角色、跨角色可用數量與成本效益、跨裝置交易仍待驗。 |
| D 版本／快取／歷史與相依 | #29–30 裝備比較串版本、預覽不 fallback；#33–35 歷史當時數值凍結；#47–48 候選及管理備份；#54 角色引用 exact 難度規則相依（遠端全過）；#55 係數 A/B 僅算術（本地過、遠端待驗）。 | 角色面板/木樁/升階尚無全量版本量化與正式 current 切換。候選 known 值不是經領域證據核實的遊戲值，不能套用 GS/DPS。 |
| E 地獄Ⅴ／Ⅳ、升階與裝備圖鑑 | #29 同名 exact ID 分組、#30 階級/難度 A/B，#31 帶入模擬、#32 收藏；原地獄Ⅴ來源與Ⅳ擲骰分離；#49 缺口引用既有配方。 | Jerry 適用係數及同版配方需實測證據。強化/升階尚有未核值，沒有就地補舊伺服器公式。 |
| F 傷害帳本及效能 | #36–46 報告 contract、paired scene、來源記錄、選擇性背景 Worker、停止/分頁/事件差值；保留舊模型，原木樁快取與合成檢查。 | 即使31支 smoke 過，39效果與真實觸發交互作用、四方案同條件/單卡反事實、完整時間軸、實測誤差尚未全驗收。v2 不得替換 v1 或寫正式模型歷史，除非差異已核。 |
| G 原功能、手機、安全公開 | #53 full verify 包含原 HANS 系列、私wiki及角色、木樁、收支、管理 smoke；320/390/1280涵蓋依腳本，公開 dist 檢查、無原始遊戲程式出包。 | 待最終同一候選完整CI，及管理者核准後的主線部署、線上驗收；不復原上游品牌/未清素材、不改認證。P2時間軸/估值/收益統計按凍結範圍另行細化。 |

## 接續與正式發布門檻

1. #54 已完整通過且 #55 已建立 Draft；查 #55 matching push run，失敗必看實際日志修正原因、重測，不削弱驗收。
2. 新的整合審查應比對 main 與最終精確候選的 ancestry/tree/diff、舊 routes、安全公開資產、功能影響清單及未完成門檻。若有現存總體 Draft，沿用或依管理規範追加，否則可建立對 main 的整體 Draft 供審閱，與正式合併隔離。
3. #13／#14／#15 等仍有未驗證需求，維持 Issues 不關閉。優先解決確定可完成的配置與驗收；遊戲實測、雲端同步、同版數值證據不足時，保持未完成，而不是補假值。
4. 每次候選完整 CI 綠燈後記錄 exact head/run，完成當前可驗收範圍後，由管理者提供最終審查結論和使用者核准。正式修改 main、合併、部署不得自行執行。

以上是實作接續的可追查清單，不是獨立審核或發布建議。

## 2026-12-29 06:47（UTC+8）整體審查節點補記

- [#55](https://github.com/bossmbl-glitch/ro-simulator/pull/55) head `a7e7076a0bd9b539fb04427c52af72d413711386`；[matching push CI 52399895804](https://github.com/bossmbl-glitch/ro-simulator/actions/runs/52399895804) 已以實際 job log 核對：450/450 單元、0 fail，31/31 browser smoke、失敗0、逾時0；型別、公開安全建置及產物檢查全通過，rawGameCodeShipped=false，deploy skipped。確切係數格式／ID 和 A/B 算術的合成驗收通過，仍不等於角色最終 GS/DPS 版本量化或實際遊戲證據。
- 整體審查分支基於這個已通過的 #55 程式碼 tree `ca213a6ba87d64de4d07e916e39050082894eb08`，只新增此驗收矩陣，目標是把已完成候選放在同一個 review diff 供管理者查閱，而不是拆開要求逐個手動批准。查核 main 仍為 `d744708dca25b9a2fc63900716d270b2df40b626`，原首批 #17 和管理規範 #2 仍是獨立 Draft，未關閉或改寫。原候選堆疊依 GitHub 保留。
- 整體審查自己的 exact head 仍須取得完整 CI；即使該次 CI 全過，表列未完成需求仍未變。沒有完成正式發布的核准，**禁止合併至 main 或部署**。管理規範 #2 另有審閱與整合門檻，不能假定已合併。

## 2026-12-29 07:05（UTC+8）整體候選 CI 補記

- [#56](https://github.com/bossmbl-glitch/ro-simulator/pull/56) head `6741bb6dc26f76a737a0d45c71d868080eedda3b` 的 [matching push CI 52402244302](https://github.com/bossmbl-glitch/ro-simulator/actions/runs/52402244302) 已核對實際 job log：450/450 單元、31/31 browser smoke、失敗0、逾時0、rawGameCodeShipped=false、deploy skipped。這是整體候選的 CI，不是表內未完成遊戲實證／V1 正式驗收。仍保留 Draft、未發布。
- [#57](https://github.com/bossmbl-glitch/ro-simulator/pull/57) head `712669d05a0bed96d334f58a19e8f2ac0cee82ab` 為獨立延伸候選，角色／職業／技能手填觀測等級，不等於實際已學或套用模型；452/452 本地與公開建置通過，完整遠端驗收待核。後續增量須通過 matching CI 才能加入同一整體審查分支；不可直接合併或發布。
