# JERRY WIKI｜ChatGPT × Codex 開發管理
建立日期：2026-12-28（台灣時間）
狀態：初始管理規範，待維護者確認。

## 唯一真實來源
- Jerry 維基：`bossmbl-glitch/ro-simulator`；正式入口 `https://bossmbl-glitch.github.io/ro-simulator/`。
- HANS 粉絲維基是上游參照，非本倉庫的發布目標；既有 README / AGENTS 中的 HANS 上游資訊仍保留，涉及 Jerry 工作時不得誤把修改推往上游。
- 兩個 AI 工作區共用本倉庫及 GitHub Issues / PR；聊天記憶不等於同步，已合併的文件和可核對提交才是交接依據。
- 現有程式不重建。現有技術：React 19、TypeScript、Vite。現有 HANS 來源稽核與資料隔離規則維持。

## 分工
| 角色 | 職責 |
| --- | --- |
| 管理者 | 確定需求、驗收、批准發布 |
| ChatGPT | 研究技能/裝備/卡片/GS/DPS 公式與來源；提出規格、介面建議、案例及驗收條件，檢查 Codex 交付 |
| Codex | 讀取最新分支與 AGENTS；檢查實際架構、實作、測試、提交、PR、部署驗證 |
| GitHub | Issues 管任務、PR 管變更、commit 管版本、Actions 管驗證；main 是已核准版本 |

## 開發流程（每個任務一次循環）
1. ChatGPT 查看最新 main、相關資料稽核紀錄與未結 Issues，提出任務規格；管理者確認。使用 Issue 編號作為交接 ID。
2. Codex 閱讀 Issue 與 AGENTS.md，先核對目前未提交的修改、分支、涉及檔案和實際版本。從最新 main 建立 dev/jw-<issue>-<slug>，不覆寫其他人的工作。
3. 一個 Issue 對應一項變更；同一檔案不得由兩個工作區同時改動。必要時協調先後次序。
4. Codex 完成最小改動、測試及文件，附變更摘要、實際測試輸出、已知限制，開 PR 並連結 Issue。
5. ChatGPT 核對規格、來源、公式與驗收案例。維護者確認後合併；有問題回到 PR 修正。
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
