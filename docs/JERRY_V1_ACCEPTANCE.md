# JERRY V1 第二批驗收矩陣

以 Issue #16 的 A–G 矩陣驗收，以下是開發者自我檢查，不是獨立審查或發布核准。版本基準見 `JERRY_V1_BATCH2_PROGRESS.md`；所有遊戲值仍依原來源可信度，不以測試 fixture 當遊戲證據。

## 已保存的 GitHub 接續節點

| 任務 | Draft PR | 分支 | GitHub head | 本機 head（tree 一致） |
|---|---|---|---|---|
| #12 | [21](https://github.com/bossmbl-glitch/ro-simulator/pull/21) | dev/jw-12-ui-equipment | efcc42cf | efcc42cf |
| #13 | [22](https://github.com/bossmbl-glitch/ro-simulator/pull/22) | dev/jw-13-character-workspace | 1b08e821 | 140c82ba |
| #14 | [23](https://github.com/bossmbl-glitch/ro-simulator/pull/23) | dev/jw-14-inventory-ui | f6ddb8a9 | ee4b6446 |
| #15 | [24](https://github.com/bossmbl-glitch/ro-simulator/pull/24) | dev/jw-15-private-updates | cd1ce418 | 0bd24d51 |

本機 Git HTTPS 憑證目前不可用；既有 GitHub 連線仍具寫入權，故使用 Git Data blob/tree/commit 保存，逐檔 blob 與整個 tree 均比對本機 Git 物件，不改寫遠端歷史。GitHub 為協作進度依據；接續堆疊使用遠端 parent SHA，不把本機不同 metadata 的 commit 當同一 SHA 強推。#15 保存審查發現木樁／頁尾原有前台品牌，已改中性顯示並成功保存，內部來源檔名及 provenance 保留。

main 維持 `d744708dca25b9a2fc63900716d270b2df40b626`。CI 只有 main 才上傳 Pages artifact／deploy；本輪只寫 dev 分支與 Draft PR，沒有 workflow_dispatch 或發布。

| 範圍 | 已有證據 | 尚未驗收／阻擋 |
|---|---|---|
| A 舊 v1／Google payload | 原完整 validator 保留；新角色／交易歷史為選填；新 smoke 匯出再匯入舊格式、四存檔／owned 保留；既有 Drive 程式與認證未改 | 未登入實際 Google 帳號測試 appdata；雲端衝突解決尚未接交易核心 |
| B 同輸入面板／木樁／GS | 原公式及面板差量保留；木樁快取報告與原模擬器相等；版本核心、公式 adapter 與升階核心單元 | 面板、木樁、升階尚未全面版本化；全部職業實際技能及學習節點未接；不能宣稱跨模組全一致 |
| C 實際交易原子性 | #8 原子預覽、commit、防重送、負數／不足、撤銷相依；#14 單次收入、手動編輯、絕對數量匯入與歷史重播；實際 commit 只允許 current Jerry | 實際合成／插卸規則、跨角色占用未核，不開啟猜測轉移；手動卡冊保留 pending reconciliation |
| D 版本／歷史 | 不可變快照、明確 current ID、候選不可升現行；角色快照固定原版本；preview unknown 不 fallback；候選保存不改卡冊 | 歷史配裝可保存但完整歷史 GS／DPS 重算未接；未提供正式 current 切換 |
| E 地獄Ⅴ／Ⅳ | 原 source 難度6 與 gear roll5 分離，原 clamp 保留；比較頁不建立新 gear 係數 | Jerry 適用來源仍待遊戲證據；來源混合版本不宣稱完整同版 |
| F 傷害帳本／效能 | composite 預設、結構鍵不碰撞、tiny relative equality；快取包含數值輸入、直接命中取樣與模型，LRU 有上限；升階分組不重跑核心 | #6 獨立 WIP 未合併；現有木樁尚未全面消費 #10 事件帳本，39 特效與反事實／時間軸未全接 |
| G 舊功能／手機／public | 保留原路由、導覽與搜尋；新增第六主導覽、管理只在頁尾；收入／角色／版本手機 smoke；公開 dist 驗證 | 最終完整回歸輸出另記；未部署或線上驗收 |

## 接續原則

本輪是第二批可安全實作的增量與驗收，不是 V1 全部完工：#12 圖鑑收藏／套用與進階比較尚缺；#13 全職業技能／天賦節點對應待來源；#14 同名庫存分組、跨角色需求及成本效益尚缺；#15 全面相依與量化差異未接。這些須繼續開發，不能與已通過的測試混稱完成。

- PR 17–20 是首批，21–25 起是第二批堆疊；GitHub 實際 PR/commit 與 Issue 追加紀錄為準，不直接推 main。
- Issue #6 的本機 worktree `ro-simulator-wip6` 保留原樣，不合併、不替換。
- 遊戲規則缺證據時保持 unknown，不用舊版值或其他職業公式補洞；實際轉移 disabled，模擬不動 owned。
- 未涵蓋需求仍是未完成，不能因 smoke 通過而關閉全部 V1 Issue。下一步先補版本相依和確定規則，再接實際交易及木樁事件帳本，最後由管理者驗收合併／發布。

## 本輪實際驗證結果

- `npm test`：392/392，fail 0。包含核心、原功能、版本、收入歷史、角色、相依分類與快取測試。
- `VITE_PUBLIC_MODE=1 npm run build`／public dist：通過。首輪全站 `CHROME_PATH=/usr/bin/chromium npm run smoke` 為25/26，逾時0；唯一失敗為管理頁新增「無關規則不失效裝備」斷言對較舊產物執行。既有21支hans系列與私人維基smoke均通過，包含大型UI、320–1280導覽、搜尋、職業、天賦、升階及卡片功能。
- 修正管理頁 consumer 僅追蹤真正使用的 difficulty keys；新增任意其他規則不誤判裝備失效，最終管理smoke通過。依賴未追蹤的角色仍是untracked，沒有假的未受影響結論。
- 最終型別／建置：`VITE_PUBLIC_MODE=1 VITE_JERRY_SIGNATURE_REFERENCE=1 VITE_JERRY_TRAINING_DUMMY=1 npm run build -- --outDir /workspace/scratch/jerry-v1-ci-dist` 成功。與Actions相同的功能旗標；沒有執行Google帳號登入。公開dist檢查通過：860 equipment、467 cards、46 stages、487 monsters；4張已審核網站圖片，rawGameCodeShipped=false。
- `SMOKE_DIST_DIR=/workspace/scratch/jerry-v1-ci-dist CHROME_PATH=/usr/bin/chromium` 最終產物：角色390/1280、收入390/1280、管理390/1280、UI320/390/1280、私人維基320/1280、舊v1相容檢查均通過。
- 新木樁smoke首跑因wrapped select的精確label定位逾時，改用combobox的實際可存取名稱；重跑390/1280通過：實測輸入、明細／排名穩定、情境變更失效、卡冊不變、無前台品牌。沒有修改或削弱產品結果斷言。
- 最終7組重點smoke均取得通過結果；沒有宣稱全部28支已對同一最終產物完整重跑。遠端完整CI是合併前門檻，尚須讀取結果，不等同發布核准。自我檢查，不是獨立審查。

## 尚待完成的接續

先從 #12 尚缺的圖鑑同名版本／收藏／套用介面增量繼續；#13 補明確職業技能／天賦學習節點與來源，接 #10 事件帳本到木樁時保留 #6 獨立WIP；#14 補同名分組、跨角色需求與成本效益，再依已核實規則啟用實際轉移；#15 補跨模組完整版本相依及量化比較；#16 最後執行同產物完整CI、實際Google appdata與遊戲規則驗收。不能把目前的stub／unknown視為已完成。
