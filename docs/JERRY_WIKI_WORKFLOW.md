# JERRY WIKI｜ChatGPT × Codex 開發管理
建立日期：2026-12-28（台灣時間）
狀態：2026-12-28 維護者已核准任務分級與 ChatGPT 優先接手規則；文件待 PR/CI 合併至 main。

## 唯一真實來源
- Jerry 維基：`bossmbl-glitch/ro-simulator`；正式入口 `https://bossmbl-glitch.github.io/ro-simulator/`。
- HANS 粉絲維基是上游參照，非本倉庫的發布目標；既有 README / AGENTS 中的 HANS 上游資訊仍保留，涉及 Jerry 工作時不得誤把修改推往上游。
- 兩個 AI 工作區共用本倉庫及 GitHub Issues / PR；聊天記憶不等於同步，已合併的文件和可核對提交才是交接依據。
- 現有程式不重建。現有技術：React 19、TypeScript、Vite。現有 HANS 來源稽核與資料隔離規則維持。

## 分工
| 角色 | 職責 |
| --- | --- |
| 管理者 | 確定需求、驗收、批准發布 |
| ChatGPT | 預設單一管理窗口；研究、規格、驗收；L1 與風險可控的 L2 可直接實作、測試並開 PR |
| Codex | 經核准後接手 L3 或環境不足的任務；依 Issue 實作、測試、提交、PR、部署驗證 |
| GitHub | Issues 管任務、PR 管變更、commit 管版本、Actions 管驗證；main 是已核准版本 |

## 任務分級與交接
| 分級 | 典型任務 | 預設處理方式 |
| --- | --- | --- |
| L0 研究 | 卡片/技能研究、公告查證、公式推估 | ChatGPT |
| L1 小修 | 文字、已核實資料、單一功能小修、測試選擇器 | ChatGPT，必要時建立獨立分支與 PR |
| L2 功能 | 篩選、配裝比較、獨立計算工具 | ChatGPT 先評估；風險可控且環境足夠則自行開發 |
| L3 核心 | 傷害引擎重構、跨模組重大改動、資料結構/存檔遷移 | 優先交接 Codex |
- 分級依影響範圍、架構、資料相容性、公式風險、驗證需求與目前工具/執行環境判斷，不單看程式行數。
- 預設 ChatGPT 接手。需獨立 Codex 工作區時，先向管理者說明原因、取得同意，建立完整 Issue（指定範圍、禁止項、分支、驗收），由管理者啟動 Codex 讀取；不要求管理者再次傳達全部需求，也不聲稱能自動啟動另一對話。
- 每個 Issue 同時只有一位實作者。ChatGPT 直接實作時仍須獨立分支、PR、測試證據與管理者核准，不得自行宣稱已完成獨立審查或擅自部署。

## 開發流程（每個任務一次循環）
1. ChatGPT 查看最新 main、相關資料稽核紀錄與未結 Issues，提出任務規格；管理者確認。使用 Issue 編號作為交接 ID。
2. ChatGPT 先依 L0～L3 分級決定實作者；實作者閱讀 Issue 與 AGENTS.md，核對未提交修改、分支、涉及檔案與版本。從最新 main 建立 dev/jw-<issue>-<slug>，不覆寫他人工作。
3. 一個 Issue 對應一項變更；同一檔案不得由兩個工作區同時改動。必要時協調先後次序。
4. 實作者完成最小改動、測試及文件，附變更摘要、實際測試輸出、已知限制，開 PR 並連結 Issue。
5. ChatGPT 核對規格、來源、公式與驗收案例，自行實作則標明自我檢查；維護者核准後合併，有問題回 PR 修正。
6. 合併前確認本倉庫 Actions/Pages 設定，勿套用上游 HANS URL。合併後核對實際部署結果與正式站。
7. Issue 在驗收完成後關閉；未確認的遊戲規則仍保留待查，不當作已證實。

## 共用文件（依缺口逐步維護）
- AGENTS.md：既有代理規範，追加 Jerry 專屬開發入口。
- docs/JERRY_WIKI_WORKFLOW.md：分工、交接與流程。
- docs/JERRY_CHATGPT_INSTRUCTIONS.md：ChatGPT 專案指示。
- docs/JERRY_CODEX_INSTRUCTIONS.md：Codex 每次開工指示。
- docs/JERRY_WIKI_REGISTER.md：架構、資料、公式、已知問題及路線索引。
- 既有 README.md 與 docs/HANS_*：上游來源、歷史及稽核資料；禁止無證據覆蓋。
- src/data/wiki-updates.json：玩家可見 HANS 公開功能更新遵循原規範；Jerry 私人功能使用 PR 紀錄，必要時另建專屬 CHANGELOG。

## 驗收與安全
- 公式：標明遊戲版本、來源、變數單位、加算/乘算、觸發條件、上限/下限、期望值/實測及假設；未知項不能靜默當 0。
- 資料：保留 HANS 與其他伺服器隔離、來源稽核及未確認標記；禁止提交原始遊戲 bundle、未授權素材、私人配裝資料、Google Drive 存檔/權杖、API secrets。
- 本倉庫是公開 repo。Issue/PR/文件只存可公開的技術規格和經去識別案例；登入資訊、私人截圖和原始個資只留授權私人工作區。
- 驗證命令（依現有 package script）：npm ci --ignore-scripts、npm run typecheck、npm test、VITE_PUBLIC_MODE=1 npm run build、node scripts/verify-public-dist.mjs；UI 改動另跑 npm run smoke，必要時手動測試手機 Safari、原有深連結、資料載入及配裝存檔。
- 沒有跑過的測試不可標記通過；連線錯誤不能宣稱是遊戲更新。
- 不直接推 main、不 force push、不擅自部署、不自動合併；如 main 合併會自動部署，需先獲得管理者同意。

## 任務狀態
待研究 → 規格確認 → 待開發 → 開發中 → 待驗收 → 已核准 → 已發布；卡住則標記待查/阻塞。初期可用 GitHub Issues 關聯 PR，不必另外維護兩份待辦。


## 連續批次工作與接續規則（2026-12-28，使用者核准）
- ChatGPT 管理者與 Codex 在各自授權及能力範圍內，按依賴與優先級連續處理多項任務，不得每完成一小項就要求使用者輸入「繼續」。
- 每個安全節點追加 GitHub Issue 進度、證據、測試狀態、未完成項及下一步；保存後在同一有效執行期間立即接續，不以保存紀錄作為例行停止理由。
- 資料不足時標記待確認及所需證據，先執行其他不受阻任務；不編造、不重複掃描、不反覆詢問已核准需求。
- 僅在必要權限、重大未核准規格變更、驗收/合併/發布核准、不可安全排除的阻礙或執行時間/用量/工具限制時停止；說明原因與接續節點。
- 保留既有低 Token、單一實作者、測試及發布限制。不得宣稱可在對話結束後自行背景執行或自動啟動 Codex；若環境不支援，明確揭露。

## 技術規格入口（2026-12-28）
開工先讀 V1_SPEC、TASK_QUEUE、REQUIREMENTS_MATRIX，再按任務讀 ARCHITECTURE、DATA_DICTIONARY、DEPENDENCY_MAP、MODULE_SPECS、FORMULA_REGISTER、MIGRATION_SPEC、TEST_MATRIX、DECISION_LOG（均為 docs/JERRY_*.md）。以相關 Issue 最新追加紀錄及實際程式為準；管理分支尚未合併時直接讀該分支，不需合併才能開工。文件為初版契約，未核實欄位及公式須補證據，不得猜測。每項實作前補足具體輸入輸出、邊界及測試，變更同步相關規格；避免每次重讀無關模組。不得另建重複待辦或覆寫已核准需求。
