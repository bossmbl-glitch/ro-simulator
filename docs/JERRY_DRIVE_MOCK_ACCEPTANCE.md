# JERRY V1 A：Google Drive appdata 本地替身驗收

本頁只記錄隔離模擬。使用者真實 Google 帳號、跨裝置實際網路、登入授權、真實 appdata 及真實庫存均未存取或修改。既有認證與 appDataFolder 範圍不變。

- 原 check-loadout-drive 測試的人工卡冊 fixture 更新 owned 而保留舊 journal，現行驗證正確拒絕不一致備份；將 fixture 明確改為舊版沒有 journal 的合法遷移情境，保留全部原斷言，不放寬產品驗證。替身驗收通過。
- 新 check-jerry-drive-races 的隔離合成卡冊含有效收入 journal、手填技能與角色歷史快照。模擬三個不可覆寫的雲端備份，延遲上傳時每次提交原始快照、期間的新編輯仍須再次保存；全新頁面載入最新備份，完整保留收入、技能及角色快照。延遲下載時新建本機角色及切換職業則阻止自動覆寫；明確取消還原維持原樣、損壞交易 receipt 拒絕載入、假 token 不存入 localStorage。所有檢查本地 Chromium 390px 通過，無 API 實際呼叫。
- 兩支為獨立 mock 驗收，使用有 dummy client ID 的本地 public build；不改現有 CI/認證，也未把 mock 當真實Google驗收。實際跨裝置需另獲授權，以測試帳號及安全備份驗證。

```sh
VITE_GOOGLE_DRIVE_CLIENT_ID=mock-local.apps.googleusercontent.com VITE_PUBLIC_MODE=1 VITE_JERRY_TRAINING_DUMMY=1 VITE_JERRY_SIGNATURE_REFERENCE=1 npm run build
CHROME_PATH=/path/to/chromium node scripts/check-loadout-drive.mjs
CHROME_PATH=/path/to/chromium node scripts/check-jerry-drive-races.mjs
```
