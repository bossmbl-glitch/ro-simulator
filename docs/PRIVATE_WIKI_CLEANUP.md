# 私人維基外部連結整理

本次從 `main` 的 `c33dbe06` 建立 `dev/jw-private-wiki-cleanup`。使用者已明確要求將變更發布至正式私人維基；發布結果以對應 PR 與 GitHub Actions 紀錄為準。

- 網頁標題、分享標題、頁首、頁尾及手機安裝名稱統一為「私人維基」。canonical 改為本倉庫 Pages 網址。
- 移除前台漢斯遊戲原站連結；來源文件、原始碼及內容聯絡改指向 `bossmbl-glitch/ro-simulator`。
- 裝備、卡片、地圖、技能與天賦改用隨程式打包的 Lucide 圖示；外觀圖鑑顯示物品 ID。CSP 不再允許外部圖片。
- 原始遊戲圖片未下載或提交。未取得可再散布授權前，不將遊戲素材放入公開 Git 或 Pages。
- Google Drive 配裝備份與可設定的使用量統計依使用者指示保留；不修改公式、遊戲數值、存檔格式、來源雜湊及稽核紀錄。
- JSON 與技術文件中的來源網址保留為溯源資料，不用於載入圖片或訪客跳轉。上游更新歷史資料保留，歷史標題改以「上游版本」顯示，避免誤稱為私人維基的上線日期。

驗證：`npm test`、`npm run typecheck`、公開模式建置、`node scripts/verify-public-dist.mjs`、`CHROME_PATH=/usr/bin/chromium npm run smoke`。新增 `scripts/private-wiki-smoke.mjs` 檢查手機／桌面主要頁面不產生漢斯遊戲站或上游維基請求，並核對連結、名稱與頁面溢出。

## 本機驗證結果

- 環境：Node.js 24.22.3、npm 11.19.1、`/usr/bin/chromium`；遠端 CI 設定仍使用 Node.js 22，本次未觸發遠端 CI。
- `npm test`：356 項通過，0 失敗。
- `npm run typecheck`：通過。
- 公開建置：通過；同時啟用 Jerry 招牌參考、訓練木樁及既有 Google Drive 公開 client ID，與本倉庫 CI 功能旗標一致。
- 公開產物檢查：通過；860 裝備、467 卡片、46 關卡、487 怪物；只包含既有網站圖示，未加入遊戲原圖。
- 完整瀏覽器 smoke：22 支全數通過，0 失敗、0 逾時。既有版本跳轉測試改以「更新版本」標籤定位，修正兩個下拉選單造成的歧義。
- Google Drive 與統計的程式、遊戲資料表及來源稽核檔均無修改；未操作實際 Google 帳號或雲端存檔。
- 上述為發布前本機驗證紀錄；合併前還須通過本倉庫 Dev CI，正式發布由 main 的 Pages workflow 執行。
