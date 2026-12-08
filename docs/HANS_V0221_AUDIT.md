# HANS V0.22.1 職業平衡與遠征規則（2026-12-06）

以 V0.22.0 和 V0.22.1 兩版的主程式、技能模組、manifest 靜態比對。原始快照放在 Git 忽略的 evidence 目錄。來源檔名和 SHA-256 見 [V0.22.0](HANS_V0220_SOURCE.json) 與 [V0.22.1](HANS_V0221_SOURCE.json)。

## 職業倍率

- `RO_JOBMULT.co` 在一般遠征取 `ES`，在團本取 `ER`，缺值依序回退至 `M`、1。V0.22.1 有 25 個有效 `ES` 值上調。`ER`、`M`、首領／菁英的 `S`、普攻的 `B` 和逐技能來源的 `K` 與上一版相同。兩版解析後的 244 個技能登錄一致。
- [職業平衡](https://hans-ro-fanwiki.github.io/?page=balance) 由 `src/data/hans-v0221.json` 投影到 `public/data/balance.json`，沿用技能圖鑑的職業路徑及三轉 ID。相對增幅為（新版倍率 ÷ 舊版倍率 − 1）× 100%。例如商人 ×1.74 → ×2.15，倍率增加 23.6%，團本為 ×1.74。實戰 DPS 另受技能、裝備、天賦與目標影響。
- 副本提示以負百分比寫出指定輸出類型的減傷，例如驚駭森靈皇后的遠程 −90%。提示描述副本機制，團本職業倍率自上一版沿用。

## 公告與客戶端差異

- V0.22.1 官方公告列出一般遠征普通怪裝備拾取上限 150 × 隊伍人數、團本 100 × 隊伍人數。首領裝備與卡片另計。客戶端說明補充只計已拾取裝備及隊伍共用上限。
- 官方公告指出主戰場誤判造成的帳號限制已解除，並改善連線。
- V0.22.0 公告的開場選擇排除無限塔、團本和世界王。新版 `RO_OSK` 顯示一般遠征與無限塔初次進場使用一般開局流程，團本與世界王有各自的領取流程。10 轉以上、裝備波利卡各 +1，上限 +2，多張波利卡只計一次。PvP、公會戰、主戰場排除，重連及塔續關不再次發放。
- 本次只核對客戶端與公告。遊戲真機的技能發放、拾取名額、伺服器結算及實際傷害待實測。

## 重現

```powershell
node scripts/audit-hans-v0221.cjs C:/AI-Workspace/wiki-chapter4-live/evidence/hans-20261206
node scripts/build-hans-balance.cjs --latest-only
npm test
npm run typecheck
$env:VITE_PUBLIC_MODE='1'
npm run build
node scripts/verify-public-dist.mjs
node scripts/hans-v0221-smoke.mjs
```

稽核指令第一個路徑是 V0.22.0 快照。第二個路徑可選填 V0.22.1 快照，預設為專案根目錄下的 `evidence/hans-v0221`。
