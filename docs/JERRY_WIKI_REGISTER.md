# JERRY WIKI｜開發索引與待辦
2026-12-28｜初始盤點，正式架構仍須由實作者檢閱實際程式確認（依 L0～L3 分級決定 ChatGPT 或 Codex）。

## 已確認與待確認
| 項目 | 目前資訊 | 下一步 |
| --- | --- | --- |
| 架構 | package.json：React 19、TypeScript、Vite | 盤點 src 模組、路由、資料與測試依賴，建立 ARCHITECTURE 文件 |
| 資料 | README 指向 public/data/catalog.json、來源稽核 docs/HANS_* | 盤點資料結構、來源欄位、更新管線及 Jerry 自有資料 |
| 公式 | README 已記錄卡片 GS、戰鬥、經驗、掉落與裝備機制 | 建立 FORMULAS 索引，每條連到實際實作、測試及證據 |
| 配裝存檔 | README 記錄 Google Drive appdata 備份 | 確認本機/雲端相容性、資料 schema/遷移與測試 |
| CI / 發布 | 現有 build/typecheck/test/smoke 指令 | 核對本倉庫實際 workflow、Pages 狀態與部署目標 |
| 紀錄 | 既有 README、Git 提交、Issues、PR、wiki-updates | 區分上游 HANS 及 Jerry 版本，避免重複紀錄 |

## 路線（未排程、未宣稱已完成）
- P0：建立 ChatGPT 單一管理窗口與按需 Codex 交接流程；核對 Jerry repo 與既有上游規範差異、正式發布目標。任務分級獲核准；PR #2 仍受 Issue #3 的既有 smoke test 阻塞。
- P1：架構/資料/公式盤點；建立已知問題索引（含重現方式、來源、驗收）；補足測試手冊。
- P1：驗證資料更新、卡片/裝備/GS/配裝公式與測試一致性；列出待驗證假設，不擅自填值。
- P2：依使用者核准之需求逐項改善配裝與比較功能、介面體驗和資料檢索。
- 之後每個正式需求透過 Issue/PR 管理。未指定遊戲版本、未核實資料及功能優先序由維護者確認。
