# 系統架構
基準：main d744708；第二批候選 PR25 cb56eb4，非正式版。以 V1_SPEC 為需求權威。
現有 React19/TS/Vite 靜態站：main.tsx 路由與 catalog → CardLoadout.tsx 配裝工作區 → loadout-attributes/talents/damage、equipment-stats/gs、loadout-ascension/cost → UI。localStorage 與 loadout-drive.ts 負責既有備份。
候選核心：version-core.ts 解析不可變規則；formula-engine.ts 公式與trace；damage-event-ledger.ts 傷害事件；inventory-ledger.ts 原子交易；simulation-workspace.ts 角色；manual-inventory.ts 手動卡冊；version-management.ts 候選管理。尚未全面串接。
目標依賴方向：UI→應用操作→共用計算/交易→版本資料；UI不得自行重算權威數值。純計算不得寫庫存。實際交易才寫入；持久化失敗需提示且可恢復。#6 WIP保留，接事件帳本不重寫。公開建置與私人本機資料隔離。
驗收：相同版本及輸入跨頁一致；舊路由、四存檔、四武器方案保留；禁止新增平行資料庫。
