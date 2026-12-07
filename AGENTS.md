# RO 倖存者｜HANS 粉絲維基 — Agents 工作規則

- 專案是 HANS-only，GitHub repo **已移轉**為 `hans-ro-fanwiki/hans-ro-fanwiki.github.io`，正式 Pages URL 為 `https://hans-ro-fanwiki.github.io/`，以 `main` 為正式資料來源。使用者已授權 2026-11-19 上正式，並指定之後維基修改預設通過驗證後直接發布；舊 Pages 網址不保證轉址。
- Source of truth：`README.md`、`PROJECT_CONTEXT.md`、`docs/HANS_SOURCE_AUDIT.json`、實際 repo branch 和 `public/data/catalog.json` 的 `server:'hans'`。唯一遊戲原站 https://ro.hans-webgametw.com/。
- 禁止用咖啡版／twRO 的卡片、屬性、裝備、地圖或素材補洞；HANS 來源不明的資料保持 candidate/unknown。
- 僅使用本機 Gitignored、雜湊驗證的 HANS JS/manifest 進行 AST 靜態分析；不在公開 repo 包含原始遊戲 bundle、未授權圖片、完整角色圖集、秘密或帳號資料。
- 資料更新時交叉核對官方圖書館、同版公開靜態資料與現有維基。若直接下載不可用，只可唯讀已合法載入的同源公開快取（cache-only），重新驗證 SHA-256；流程及限制見 `docs/HANS_LIBRARY_AUDIT_20261205.md`。第四章來源見 `docs/HANS_CHAPTER4_SOURCE.json`，執行舊版完整匯入器後須重新套用 `scripts/import-hans-chapter4.cjs` 並驗證，不可無聲覆蓋第四章。
- `scripts/import-hans-source.cjs` 僅對審核過、SHA 相符的 HANS 快照重建 `public/data/catalog.json`；上游腳本格式或雜湊異常時停止而非猜測。
- HANS 卡片與怪物對應的註冊不等於確定可掉卡；活動、卡包、扭蛋及故事關卡不可宣稱普通怪物掉落。所有 rawRate 僅為遊戲權重，不是百分比。
- HANS 特殊能力、冷卻、INT、爆擊等以 HANS 實際運作效果／官方資料為準，切勿照抄 manifest 上沿用傳統 RO 的圖片敘述。
- 保留手機 Safari 優先搜尋、物品部位／職業篩選、怪物／關卡雙向反查、深色介面、可選擇顯示來源未知裝備。第二章依周目 T6～8，禁止虛構固定 T8 裝備。
- 2026-11-20 使用者明確要求裝備、卡片與天賦頁顯示實際 HANS 圖示；前端可對經確認的官方圖片路徑直接引用 `https://ro.hans-webgametw.com/assets/` 原站圖片，必須驗證實際載入和失敗 fallback。**這是外部來源參照，並不表示取得圖片使用或再散布授權**；不得將 HANS 原始遊戲圖片／素材放進公開 Git、Pages artifact，保留著作權／非官方／下架資訊。如權利人要求停止使用，應移除圖片引用。
- 每次玩家可見的正式更新，須同步維護 `src/data/wiki-updates.json` 的台灣日期、標題與繁中摘要（每條一句短話，只說新增或修正什麼，細節用 `{text, href}` 連到該頁；介面搬動、版面微調一律寫「介面調整」）；同日合併，最新在前，只記 HANS 維基公開功能、資料與修正，不列私人功能。頁尾時間由 Vite 建置自動產生，不手動填寫。
- 開發節省 CI：一般 commit 只跑 Linux TypeScript/test/build；`dev/**` 不部署，`main` 通過 CI 後自動發布；避免重複 push/PR workflow。大型未驗證改動仍先測試，資料不確定性不得省略。
- 常用驗證：`node scripts/import-hans-source.cjs`（僅有本機快照才能重建）、`npm test`、`npm run typecheck`、`VITE_PUBLIC_MODE=1 npm run build`、`node scripts/verify-public-dist.mjs`、`npm run check:source`。網站檢查 HTTP 503 代表上游暫不可用，不是 HANS 更新。

- 組織移轉已於 2026-11-19 完成，實際移轉及驗收見 `docs/ORG_FANWIKI_MOVE.md`。GitHub Pages 採用 Organization 首頁倉庫；任何網站連結更新均需通過 Dev CI、`main` Pages 部署及實際 HTTP 驗證。新組織若尚未授權 GitHub App，使用已授權的本機 GitHub CLI 或請使用者授權，不得假定外部工具已擁有新組織權限。

## Git 流程（2026-12-03 起，每次改維基都照做）

原因：曾兩次拿落後的本機分支當基礎，重做正式站早就有的內容。

1. 開工先 `git fetch origin`，再看 `git rev-list --left-right --count origin/main...HEAD`（左邊是落後數）。
2. 一律從最新 `origin/main` 開新的工作目錄與分支，不沿用舊分支：
   `git worktree add -b dev/<主題>-<日期> ../wiki-<主題> origin/main`
   工作目錄放在 repo 外面。新目錄要自己複製 gitignored 的 `evidence/`，快照可能分散在其他工作目錄。
3. 「網站缺什麼」只跟 `origin/main` 或正式站 https://hans-ro-fanwiki.github.io/ 比，不跟本機舊檔比。舊目錄的檔案不可整檔覆蓋過來。
4. 做完跑 `npm test`、`VITE_PUBLIC_MODE=1 npm run build`、`node scripts/verify-public-dist.mjs`。
5. 併入前再 fetch 一次並 rebase 到最新 `origin/main`。推 `main` 就會自動部署正式站。
6. 併入後確認 Actions 與正式站內容，再清掉用完的工作目錄（刪除前先確認沒有未提交修改）。

## 問題回報處理（2026-12-03 起）

1. 玩家回報經 Tally 表單進維護者的 Google 試算表（不是 GitHub Issue）。表尾三欄「處理狀態、處理日期、處理說明」是唯一的處理紀錄；空白＝新回報。
2. 狀態只用：已修正、已新增功能、已補說明、與遊戲一致（維持）、待查、未處理、不採用、非維基範圍（遊戲本身）、測試。
3. 先整理分類給使用者，使用者說「開始修」才改程式。修完當下就回填三欄，說明附 commit。「已修正」要有 commit，「與遊戲一致」要有客戶端或來源核對，其餘寫待查。
4. 每一批在 `src/data/wiki-updates.json` 記一句短摘要（同上格式，不必加標籤）。
5. 截圖連結、Respondent ID、試算表網址不得寫進 repo、commit 或公開頁面。

## 讀取最新遊戲資料
- 要查遊戲最新資料（用戶端檔、合成設定、副本規則、圖書館）時，先看 `docs/HANS_LIVE_READ_METHODS.md`；伺服器設定要請使用者開著 NPC 視窗再讀畫面，不取 token。
