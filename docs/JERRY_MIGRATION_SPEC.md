# 存檔與遷移
現有 localStorage ro-simulator:card-loadout:v1；移機碼 ro-card-loadout-v1；Google appDataFolder既有流程，4MiB限制及無CAS需驗證。不得改認證或新增平行雲端。
遷移順序：讀原始→驗證舊schema→保存當下可恢復備份→純轉換→驗證新schema與交易重播→預覽差異→確認覆蓋→持久化→重載核對。失敗保留原始，不靜默丟棄characters/journal。首次備份不足以覆蓋後續匯入。
舊格式保留四存檔/武器方案、價格、配方、升階覆寫；選填新欄位不得破壞舊碼。舊模擬已插不能推定真實占用；pending reconciliation。手動交易歷史按固定契約或歷史版本重播，不綁未來current。
雙裝置衝突：比較版本/revision與差異，禁止靜默覆蓋；401/403/429、容量、損壞JSON測試。候選更新管理目前獨立localStorage，需納入既有備份契約或明示限制及可恢復匯入。真實Google登入仍待驗。
