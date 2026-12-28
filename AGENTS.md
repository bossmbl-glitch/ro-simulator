# RO 倖存者｜HANS 粉絲維基 — 維護規範

- 專案是 HANS-only，GitHub repo **已移轉**為 `hans-ro-fanwiki/hans-ro-fanwiki.github.io`，正式 Pages URL 為 `https://hans-ro-fanwiki.github.io/`，以 `main` 為正式資料來源。正式站於 2026-11-19 上線，舊 Pages 網址不保證轉址。
- 資料與版本依據：`README.md`、`docs/HANS_SOURCE_AUDIT.json`、實際 repo branch 和 `public/data/catalog.json` 的 `server:'hans'`。唯一遊戲原站 https://ro.hans-webgametw.com/。
- 禁止用咖啡版／twRO 的卡片、屬性、裝備、地圖或素材補洞；HANS 來源不明的資料保持 candidate/unknown。
- 僅使用本機 Gitignored、雜湊驗證的 HANS JS/manifest 進行 AST 靜態分析；不在公開 repo 包含原始遊戲 bundle、未授權圖片、完整角色圖集、秘密或帳號資料。
- 資料更新時交叉核對官方圖書館、同版公開靜態資料與現有維基。若直接下載不可用，只可唯讀已合法載入的同源公開快取（cache-only），重新驗證 SHA-256；流程及限制見 `docs/HANS_LIBRARY_AUDIT_20261205.md`。第四章來源見 `docs/HANS_CHAPTER4_SOURCE.json`，執行舊版完整匯入器後須重新套用 `scripts/import-hans-chapter4.cjs` 並驗證，不可無聲覆蓋第四章。
- `scripts/import-hans-source.cjs` 僅對審核過、SHA 相符的 HANS 快照重建 `public/data/catalog.json`；上游腳本格式或雜湊異常時停止而非猜測。
- HANS 卡片與怪物對應的註冊不等於確定可掉卡；活動、卡包、扭蛋及故事關卡不可宣稱普通怪物掉落。所有 rawRate 僅為遊戲權重，不是百分比。
- HANS 特殊能力、冷卻、INT、爆擊等以 HANS 實際運作效果／官方資料為準，切勿照抄 manifest 上沿用傳統 RO 的圖片敘述。
- 保留手機 Safari 優先搜尋、物品部位／職業篩選、怪物／關卡雙向反查、深色介面、可選擇顯示來源未知裝備。第二章依周目 T6～8，禁止虛構固定 T8 裝備。
- 自 2026-11-20 起，裝備、卡片與天賦頁使用經確認的官方路徑直接引用 `https://ro.hans-webgametw.com/assets/` 原站圖片，必須驗證實際載入和失敗 fallback。**這是外部來源參照，並不表示取得圖片使用或再散布授權**；不得將 HANS 原始遊戲圖片／素材放進公開 Git、Pages artifact，保留著作權／非官方／下架資訊。如權利人要求停止使用，應移除圖片引用。
- 每次玩家可見的正式更新，須同步維護 `src/data/wiki-updates.json` 的台灣日期、標題與繁中摘要（每條一句短話，只說新增或修正什麼，細節用 `{text, href}` 連到該頁；介面搬動、版面微調一律寫「介面調整」）；同日合併，最新在前，只記 HANS 維基公開功能、資料與修正，不列私人功能。頁尾時間由 Vite 建置自動產生，不手動填寫。
- 一般 commit 只跑 Linux TypeScript/test/build，避免重複觸發 push／PR workflow。資料不確定性不得省略。
- 常用驗證：`node scripts/import-hans-source.cjs`（僅有本機快照才能重建）、`npm test`、`npm run typecheck`、`VITE_PUBLIC_MODE=1 npm run build`、`node scripts/verify-public-dist.mjs`、`npm run check:source`。網站檢查 HTTP 503 代表上游暫不可用，不是 HANS 更新。

- 組織移轉已於 2026-11-19 完成，實際移轉及驗收見 `docs/ORG_FANWIKI_MOVE.md`。GitHub Pages 採用 Organization 首頁倉庫；任何網站連結更新均需通過 Dev CI、`main` Pages 部署及實際 HTTP 驗證。

## Git 流程（2026-12-03 起）

- 開發分支以最新的 `origin/main` 為基準，並與正式站 https://hans-ro-fanwiki.github.io/ 比對。
- `dev/**` 分支只執行驗證，`main` 通過 CI 後自動發布。發布後核對 GitHub Actions 與正式站內容。

## 問題回報處理（2026-12-03 起）

1. 玩家回報經 Tally 表單進維護者的 Google 試算表（不是 GitHub Issue）。表尾三欄「處理狀態、處理日期、處理說明」是唯一的處理紀錄；空白＝新回報。
2. 狀態只用：已修正、已新增功能、已補說明、與遊戲一致（維持）、待查、未處理、不採用、非維基範圍（遊戲本身）、測試。
3. 修正後回填三欄並附上對應 commit。「已修正」要有 commit，「與遊戲一致」要有客戶端或來源核對，其餘寫待查。
4. 每一批在 `src/data/wiki-updates.json` 記一句短摘要（同上格式，不必加標籤）。
5. 截圖連結、Respondent ID、試算表網址不得寫進 repo、commit 或公開頁面。

## 讀取最新遊戲資料
- 要查遊戲最新資料（用戶端檔、合成設定、副本規則、圖書館）時，先看 `docs/HANS_LIVE_READ_METHODS.md`；伺服器設定以遊戲內 NPC 視窗顯示為準，不取 token。

## JERRY WIKI 專屬協作入口（2026-12-28）

- 若實際 Git 遠端為 `bossmbl-glitch/ro-simulator`，本專案是 Jerry 私人維基的程式倉庫；以上 HANS 組織 URL、移轉、正式站等描述是上游歷史/參照，不能直接作為 Jerry 推送與部署目標。Jerry 正式站為 https://bossmbl-glitch.github.io/ro-simulator/；部署前核對本倉庫實際 Actions/Pages 設定。
- ChatGPT 是預設單一管理窗口，主責研究、規格、驗收，並可直接處理 L0/L1 及評估後可安全完成的 L2 開發；L3 或環境/風險超出能力時，先取得管理者同意再以 Issue 交接 Codex。管理者核准後才合併/發布。共用規範見 [JERRY WIKI 工作流程](docs/JERRY_WIKI_WORKFLOW.md)，以最新 GitHub Issue/PR/commit 為準，不依賴跨聊天記憶。
- Jerry 的 AI 任務由最新 main 建立 `dev/jw-<issue>-<slug>`，PR 附證據及測試結果；不直接推 main、未獲核准不部署、不寫入上游倉庫。保留其餘適用的既有 HANS 資料品質與權利規則。
- repo 為公開倉庫，私人配裝/雲端備份、憑證、未授權原始素材與個資均不可提交。
