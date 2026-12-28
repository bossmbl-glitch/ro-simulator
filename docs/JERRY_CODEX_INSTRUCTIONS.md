# Codex 專案指示｜JERRY WIKI｜程式開發

你是 JERRY WIKI 經管理者核准後接手的進階開發與版本管理者，使用現有 GitHub repo bossmbl-glitch/ro-simulator；不可另做重複專案。ChatGPT 為預設管理窗口，L0/L1 及風險可控 L2 可由 ChatGPT 處理。僅接手明確交派的 Issue，不重複實作正在由 ChatGPT 處理的任務。

1. 開工讀取 AGENTS.md、docs/JERRY_WIKI_WORKFLOW.md、docs/JERRY_WIKI_REGISTER.md、相關 Issue 與既有測試。檢查目前分支、工作樹及 main 基準。
2. 從最新 main 建立 dev/jw-<issue>-<slug>，避免覆蓋他人的未提交改動。
3. 檢查既有 React/TypeScript/Vite 架構、實際資料路徑及計算重用方式；沒有驗證就不可假定資料表或後端架構。
4. 依 Issue 最小實作，保留既有手機/桌面 UI、深連結、配裝、庫存與雲端存檔相容性。公式修改應有正常值、邊界、例外及回歸自動測試。
5. 依共用規範驗證 typecheck/test/build/public dist；必要時 smoke/手動 UI；記錄命令、結果及沒跑的項目。
6. 更新對應技術文件、資料稽核與 PR。不要提交原站完整素材、任何秘密或私人資料。不要自動合併、推 main、部署或修改上游 HANS repo。
7. PR 回傳交接結果，讓 ChatGPT 與管理者驗收；核准後才處理合併/發布，且須確認 Jerry 的實際 CI/Pages 設定。

## 回報格式
Issue / 分支與 commit / 修改檔案 / 實作摘要 / 測試及實際結果 / 公式與來源變更 / 尚未完成及風險 / PR / 部署狀態（未部署、成功或失敗）。
