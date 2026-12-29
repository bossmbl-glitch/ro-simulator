# JERRY V1 A：Google Drive appdata 本地替身驗收

本頁只記錄隔離模擬。使用者真實 Google 帳號、跨裝置實際網路、登入授權、真實 appdata 及真實庫存均未存取或修改。既有認證與 appDataFolder 範圍不變。

- 原 check-loadout-drive 測試的人工卡冊 fixture 更新 owned 而保留舊 journal，現行驗證正確拒絕不一致備份；將 fixture 明確改為舊版沒有 journal 的合法遷移情境，保留全部原斷言，不放寬產品驗證。替身驗收通過。
- 新 check-jerry-drive-races 的隔離合成卡冊含有效收入 journal、手填技能與角色歷史快照。模擬三個不可覆寫的雲端備份，延遲上傳時每次提交原始快照、期間的新編輯仍須再次保存；全新頁面載入最新備份，完整保留收入、技能及角色快照。延遲下載時新建本機角色及切換職業則阻止自動覆寫；明確取消還原維持原樣、損壞交易 receipt 拒絕載入、假 token 不存入 localStorage。所有檢查本地 Chromium 390px 通過，無 API 實際呼叫。
- 兩支為獨立 mock 驗收，使用有 dummy client ID 的本地 public build；不改現有 CI/認證，也未把 mock 當真實Google驗收。實際跨裝置需另獲授權，以測試帳號及安全備份驗證。

### 2026-12-29 15:36 跨分頁確認覆寫的獨立驗收

- 基準總候選 bf6a9fd3（#56）。原有單頁下載競態、雙分頁寫入衝突均保留。新增真實使用入口的交叉案例：A 分頁延遲讀取合成舊雲端備份期間，B 同 origin 分頁新增一名模擬角色並保存；A 收到舊備份並接受覆寫確認，仍因已保存基準變更而取消載入。新角色、完整本機快照均保留；不修改產品、真實帳號、庫存或外部 API。
- 另在既有 CI 的雙分頁測試，先產生有效舊存檔碼再更新另一分頁的收入，從陳舊分頁明確確認匯入舊碼，實際拒絕覆寫及保留新 journal；重新載入後仍可安全編輯。本機 Chromium 驗收通過；兩個 case 以不同入口核對同一個保護，不代表實際 Google 授權及跨裝置網路測試已完成。
- 順便補強批次換卡材料不足：直接對不足的 fixture 儲存 JSON 作前後一致斷言，原測試保留；4/4 相關單元通過。來源：獨立分項研究 MUSE-05、07。

```sh
VITE_GOOGLE_DRIVE_CLIENT_ID=mock-local.apps.googleusercontent.com VITE_PUBLIC_MODE=1 VITE_JERRY_TRAINING_DUMMY=1 VITE_JERRY_SIGNATURE_REFERENCE=1 npm run build
CHROME_PATH=/path/to/chromium node scripts/check-loadout-drive.mjs
CHROME_PATH=/path/to/chromium node scripts/check-jerry-drive-races.mjs
```
