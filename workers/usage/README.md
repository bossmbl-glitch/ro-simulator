# 維基使用量監控（私人）

只有站長看得到的匿名功能計數。前台不顯示任何統計。

## 做什麼
- 前台 `src/usage-tracker.ts` 在頁面切換、開詳情、搜尋、篩選等時機送出**功能代號**（清單在 `src/data/usage-features.json`）。
- 收集端是 Cloudflare Worker + D1：只存「某天某功能被觸發幾次、幾個工作階段用過」。**不存 IP、搜尋字、裝置資訊或可跨日辨識的 id**（工作階段 id 先加每日鹽雜湊）。
- 統計頁 `https://<worker>/stats?key=<STATS_KEY>`：列出所有功能，包含「沒人用」的；可看 7／30／90 天。
- 沒設 `VITE_USAGE_ENDPOINT` 時前台完全不送；localhost、瀏覽器開「請勿追蹤」時也不送。資料保留 120 天，每日排程清理。

## 要不要後台？
不用做網站後台。這個 Worker 只有收資料和一頁唯讀統計，費用在 Cloudflare 免費額度內。

## 部署（在你的 Windows 電腦，需 Cloudflare 登入；先試 dev，不影響正式）
1. `部署使用量收集端.cmd`（見專案根目錄）會依序：建立 D1 → 寫入 database_id → 套用 schema → 詢問並設定統計密碼 `STATS_KEY`，另隨機產生 `HASH_SALT`→ 部署 Worker。
2. 把印出的 Worker 網址設為建置變數 `VITE_USAGE_ENDPOINT` 後重新建置前台。
3. 驗收：手機開統計網址；開維基點幾個頁面，約 5 秒內重新整理統計頁應增加。

## 本機驗證
`npm test`（tests/usage.test.mjs 用 node:sqlite 模擬 D1，涵蓋計數、去重、上限、授權、CORS）。
